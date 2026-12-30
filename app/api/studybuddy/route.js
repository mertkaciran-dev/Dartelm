import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { getServerLang } from '@/lib/i18n-server'
import { aiConfigured, cleanImage, clip, LANG_NAMES, LIMITS, runCards, runPlan, runQuiz, runTranslate, streamChat, STYLES } from '@/lib/studybuddy-ai'
import { loadStudyContext } from '@/lib/studybuddy-context'
import { demoChatStream, demoEnabled, demoPageStream, demoResult, demoTranslate } from '@/lib/studybuddy-demo'

export const dynamic = 'force-dynamic'
export const maxDuration = 60

// Best-effort limits per server instance. They keep one account (or one network) from using up the shared AI quota.
// Costs: a chat message 1, a chat message with a photo 3, a quiz, deck or plan 2.
const PER_MINUTE = 10
const PER_DAY = 100
const IP_PER_MINUTE = 40
// Chat translation has its own, larger allowance so it never eats the tutor quota.
const TRANSLATE_PER_MINUTE = 30
const TRANSLATE_PER_DAY = 400
const users = new Map()
const translators = new Map()
const ips = new Map()

function take(map, key, cost, perMinute, perDay) {
  const now = Date.now()
  const day = new Date().toISOString().slice(0, 10)
  if (map.size > 8000) map.clear()
  const entry = map.get(key) || { day, used: 0, recent: [] }
  if (entry.day !== day) { entry.day = day; entry.used = 0 }
  entry.recent = entry.recent.filter((t) => now - t < 60000)
  if (perDay && entry.used + cost > perDay) return { limited: 'daily' }
  if (entry.recent.length >= perMinute) return { limited: 'minute' }
  entry.used += cost
  entry.recent.push(now)
  map.set(key, entry)
  return { remaining: perDay ? Math.max(0, perDay - entry.used) : null }
}

const headersFor = (remaining) => ({ 'Cache-Control': 'no-store', ...(remaining != null ? { 'X-StudyBuddy-Remaining': String(remaining) } : {}) })
const fail = (error, status) => NextResponse.json({ error }, { status, headers: { 'Cache-Control': 'no-store' } })

export async function POST(request) {
  const origin = request.headers.get('origin')
  if (origin && origin !== new URL(request.url).origin) return fail('origin', 403)
  if (Number(request.headers.get('content-length') || 0) > 2500000) return fail('too_large', 413)

  // Preview deployments only: sample answers for checking the screens. Never runs in production.
  if (demoEnabled() && request.headers.get('x-studybuddy-demo') === '1') {
    let demoBody = {}
    try { demoBody = await request.json() } catch {}
    const demoLang = getServerLang()
    if (demoBody.mode === 'chat' || demoBody.mode === 'page') {
      const demoStream = demoBody.mode === 'page' ? demoPageStream(demoLang, demoBody.page) : demoChatStream(demoLang)
      return new Response(demoStream, { headers: { ...headersFor(97), 'Content-Type': 'text/plain; charset=utf-8' } })
    }
    if (demoBody.mode === 'translate') return NextResponse.json(demoTranslate(demoBody.texts), { headers: headersFor(null) })
    return NextResponse.json(demoResult(demoBody.mode, demoLang), { headers: headersFor(95) })
  }

  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return fail('auth', 401)
  if (!aiConfigured()) return fail('ai_unavailable', 503)

  let body
  try { body = await request.json() } catch { return fail('bad_request', 400) }
  body = body && typeof body === 'object' ? body : {}

  const mode = String(body.mode || '')
  if (!['chat', 'page', 'quiz', 'cards', 'plan', 'translate'].includes(mode)) return fail('bad_request', 400)
  const level = ['beginner', 'intermediate', 'advanced'].includes(body.level) ? body.level : 'beginner'
  const lang = getServerLang()
  const answerLang = body.answerLang === 'auto' || LANG_NAMES[body.answerLang] ? body.answerLang : lang
  const ip = (request.headers.get('x-forwarded-for') || '').split(',')[0].trim() || 'unknown'

  if (mode === 'translate') {
    const texts = (Array.isArray(body.texts) ? body.texts : []).slice(0, LIMITS.translateCount).map((text) => clip(text, LIMITS.translateItem))
    if (!texts.length || texts.some((text) => !text)) return fail('missing', 400)
    const target = LANG_NAMES[body.target] ? body.target : lang
    const byIpT = take(ips, ip, 1, IP_PER_MINUTE, 0)
    if (byIpT.limited) return fail('limit_minute', 429)
    const byUserT = take(translators, user.id, 1, TRANSLATE_PER_MINUTE, TRANSLATE_PER_DAY)
    if (byUserT.limited) return fail(byUserT.limited === 'daily' ? 'limit_daily' : 'limit_minute', 429)
    const out = await runTranslate({ texts, target })
    if (out.error) return fail(out.error, out.error === 'busy' ? 429 : out.error === 'ai_unavailable' ? 503 : out.error === 'timeout' ? 504 : 502)
    return NextResponse.json(out, { headers: { 'Cache-Control': 'no-store' } })
  }

  const page = mode === 'page' && body.page && typeof body.page === 'object'
    ? { title: clip(body.page.title, 200).replace(/\s+/g, ' '), path: clip(body.page.path, 300).replace(/\s+/g, ''), text: clip(body.page.text, LIMITS.page) }
    : null
  if (mode === 'page' && !page) return fail('missing', 400)
  const topic = clip(body.topic, LIMITS.topic).replace(/\s+/g, ' ')
  const notes = clip(body.notes, LIMITS.notes)
  const message = clip(body.message, LIMITS.message)
  const image = mode === 'chat' ? cleanImage(body.image) : null
  if (mode === 'chat' && body.image && !image) return fail('bad_image', 400)

  if (mode === 'chat' || mode === 'page') {
    if (!message && !image) return fail('missing', 400)
  } else if (!topic && !notes) {
    return fail('missing', 400)
  }

  const cost = mode === 'chat' || mode === 'page' ? (image ? 3 : 1) : 2
  const byIp = take(ips, ip, 1, IP_PER_MINUTE, 0)
  if (byIp.limited) return fail('limit_minute', 429)
  const byUser = take(users, user.id, cost, PER_MINUTE, PER_DAY)
  if (byUser.limited) return fail(byUser.limited === 'daily' ? 'limit_daily' : 'limit_minute', 429)

  const context = mode === 'page' ? null : await loadStudyContext(supabase, body.contextType, body.contextId, body.fileId)
  const opts = { lang, answerLang, level, context, page }

  if (mode === 'chat' || mode === 'page') {
    const style = STYLES.includes(body.style) ? body.style : 'explain'
    const history = (Array.isArray(body.history) ? body.history : [])
      .slice(-LIMITS.history)
      .map((t) => ({ role: t && t.role === 'assistant' ? 'assistant' : 'user', text: clip(t && t.text, LIMITS.historyItem) }))
      .filter((t) => t.text)
    const out = await streamChat({ ...opts, style, history, message, image })
    if (out.error) {
      const status = out.error === 'busy' ? 429 : out.error === 'ai_unavailable' ? 503 : out.error === 'timeout' ? 504 : 502
      return fail(out.error, status)
    }
    return new Response(out.stream, {
      headers: { ...headersFor(byUser.remaining), 'Content-Type': 'text/plain; charset=utf-8', 'X-Content-Type-Options': 'nosniff' },
    })
  }

  let result
  if (mode === 'quiz') {
    const count = [5, 10, 15].includes(Number(body.count)) ? Number(body.count) : 5
    result = await runQuiz({ ...opts, topic, notes, count })
  } else if (mode === 'cards') {
    const count = [8, 12, 20].includes(Number(body.count)) ? Number(body.count) : 8
    result = await runCards({ ...opts, topic, notes, count })
  } else {
    const days = [3, 5, 7, 14].includes(Number(body.days)) ? Number(body.days) : 7
    const minutes = [15, 30, 45, 60].includes(Number(body.minutes)) ? Number(body.minutes) : 30
    result = await runPlan({ ...opts, topic, notes, days, minutes })
  }

  if (result.error) {
    const status = result.error === 'busy' ? 429 : result.error === 'ai_unavailable' ? 503 : result.error === 'timeout' ? 504 : 502
    return fail(result.error, status)
  }
  return NextResponse.json(result, { headers: headersFor(byUser.remaining) })
}
