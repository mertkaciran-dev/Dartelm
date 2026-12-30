'use client'
import Link from 'next/link'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useLang } from './LanguageProvider'
import { STUDIO_TEMPLATES } from '@/lib/studio-templates'

const PATH_RE = /^[A-Za-z0-9_.-]+(\/[A-Za-z0-9_.-]+){0,5}$/
const MAX_BYTES = 200000
const LANGS = { html: 'HTML', htm: 'HTML', css: 'CSS', js: 'JavaScript', jsx: 'JavaScript', ts: 'TypeScript', tsx: 'TypeScript', json: 'JSON', md: 'Markdown', py: 'Python', txt: 'Text', sql: 'SQL', svg: 'SVG' }
const DOT = { html: 'bg-orange-400', css: 'bg-sky-400', js: 'bg-yellow-300', jsx: 'bg-yellow-300', ts: 'bg-blue-400', tsx: 'bg-blue-400', json: 'bg-amber-300', md: 'bg-slate-300', py: 'bg-emerald-400' }



const ext = (path) => (path.split('.').pop() || '').toLowerCase()
const bytes = (text) => new Blob([text]).size

function buildTree(files) {
  const root = { folders: {}, files: [] }
  for (const file of files) {
    const parts = file.path.split('/')
    let node = root
    parts.slice(0, -1).forEach((part, index) => {
      const key = parts.slice(0, index + 1).join('/')
      node.folders[part] = node.folders[part] || { key, folders: {}, files: [] }
      node = node.folders[part]
    })
    node.files.push(file)
  }
  return root
}

function resolvePath(base, ref) {
  if (!ref || /^[a-z]+:|^\/\//i.test(ref)) return null
  const parts = (ref.startsWith('/') ? [] : base.split('/').slice(0, -1))
  for (const part of ref.replace(/^\.?\//, '').split('/')) {
    if (part === '..') parts.pop()
    else if (part && part !== '.') parts.push(part)
  }
  return parts.join('/')
}

function buildPreview(htmlFile, contentOf) {
  if (!htmlFile) return ''
  let html = contentOf(htmlFile)
  html = html.replace(/<link\b[^>]*href=["']([^"']+)["'][^>]*>/gi, (tag, href) => {
    if (!/stylesheet/i.test(tag)) return tag
    const css = contentOf(resolvePath(htmlFile.path, href))
    return css == null ? tag : `<style>\n${css}\n</style>`
  })
  html = html.replace(/<script\b([^>]*)src=["']([^"']+)["']([^>]*)>\s*<\/script>/gi, (tag, a, src, b) => {
    const js = contentOf(resolvePath(htmlFile.path, src))
    return js == null ? tag : `<script${a}${b}>\n${js.replace(/<\/script/gi, '<\\/script')}\n</script>`
  })
  return html
}

export default function TeamStudio({ projectId, projectTitle, userId, initialFiles, loadError }) {
  const { t } = useLang()
  const s = t.studio
  const supabase = useMemo(() => createClient(), [])
  const [files, setFiles] = useState(initialFiles)
  const [tabs, setTabs] = useState(initialFiles[0] ? [initialFiles[0].id] : [])
  const [activeId, setActiveId] = useState(initialFiles[0]?.id || null)
  const [drafts, setDrafts] = useState({})
  const [status, setStatus] = useState({})
  const [remote, setRemote] = useState({})
  const [closed, setClosed] = useState({})
  const [creating, setCreating] = useState(null)
  const [renaming, setRenaming] = useState(null)
  const [deleting, setDeleting] = useState(null)
  const [message, setMessage] = useState(loadError ? s.saveError : '')
  const [showPreview, setShowPreview] = useState(true)
  const [cursor, setCursor] = useState({ line: 1, col: 1 })
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const gutterRef = useRef(null)
  const areaRef = useRef(null)
  const timers = useRef({})
  const draftsRef = useRef(drafts)
  draftsRef.current = drafts

  const byId = useMemo(() => Object.fromEntries(files.map((f) => [f.id, f])), [files])
  const active = activeId ? byId[activeId] : null
  const text = active ? (drafts[active.id] ?? active.content) : ''
  const lineCount = text.split('\n').length

  const contentOf = useCallback((pathOrFile) => {
    const file = typeof pathOrFile === 'string' ? files.find((f) => f.path === pathOrFile) : pathOrFile
    if (!file) return null
    return draftsRef.current[file.id] ?? file.content
  }, [files])

  const htmlFile = active && ['html', 'htm'].includes(ext(active.path))
    ? active
    : files.filter((f) => /(^|\/)index\.html?$/i.test(f.path)).sort((a, b) => a.path.length - b.path.length)[0]
  const [previewDoc, setPreviewDoc] = useState('')
  useEffect(() => {
    const id = window.setTimeout(() => setPreviewDoc(buildPreview(htmlFile, contentOf)), 400)
    return () => window.clearTimeout(id)
  }, [htmlFile, contentOf, drafts])

  // Live updates from teammates
  useEffect(() => {
    const channel = supabase
      .channel(`studio:${projectId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'project_files', filter: `project_id=eq.${projectId}` }, ({ eventType, new: row, old }) => {
        if (eventType === 'DELETE') {
          const id = old?.id
          if (!id) return
          setFiles((list) => list.filter((f) => f.id !== id))
          setTabs((list) => list.filter((x) => x !== id))
          setActiveId((current) => (current === id ? null : current))
          return
        }
        if (!row?.id) return
        setFiles((list) => {
          const existing = list.find((f) => f.id === row.id)
          if (!existing) return [...list, row].sort((a, b) => a.path.localeCompare(b.path))
          if (row.updated_by === userId) return list.map((f) => (f.id === row.id ? { ...f, path: row.path, updated_at: row.updated_at } : f))
          const draft = draftsRef.current[row.id]
          if (draft !== undefined && draft !== existing.content && draft !== row.content) {
            setRemote((r) => ({ ...r, [row.id]: row }))
            return list.map((f) => (f.id === row.id ? { ...f, path: row.path } : f))
          }
          return list.map((f) => (f.id === row.id ? { ...f, ...row } : f))
        })
      })
      .subscribe()
    return () => { supabase.removeChannel(channel) }
  }, [supabase, projectId, userId])

  const save = useCallback(async (id) => {
    const draft = draftsRef.current[id]
    if (draft === undefined) return
    if (bytes(draft) > MAX_BYTES) { setStatus((st) => ({ ...st, [id]: 'error' })); setMessage(s.limit); return }
    setStatus((st) => ({ ...st, [id]: 'saving' }))
    const { data, error } = await supabase.from('project_files').update({ content: draft }).eq('id', id).select('id,path,content,updated_at').maybeSingle()
    if (error || !data) {
      console.error('Studio save failed:', error)
      setStatus((st) => ({ ...st, [id]: 'error' }))
      setMessage(s.saveError)
      return
    }
    setFiles((list) => list.map((f) => (f.id === id ? { ...f, ...data } : f)))
    setDrafts((d) => {
      if (d[id] !== draft) return d
      const next = { ...d }
      delete next[id]
      return next
    })
    setRemote((r) => { const next = { ...r }; delete next[id]; return next })
    setStatus((st) => ({ ...st, [id]: 'saved' }))
    setMessage('')
  }, [supabase, s])

  function edit(value) {
    if (!active) return
    const id = active.id
    setDrafts((d) => ({ ...d, [id]: value }))
    setStatus((st) => ({ ...st, [id]: 'dirty' }))
    window.clearTimeout(timers.current[id])
    timers.current[id] = window.setTimeout(() => save(id), 1200)
  }

  function onKeyDown(event) {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's') {
      event.preventDefault()
      if (active) { window.clearTimeout(timers.current[active.id]); save(active.id) }
      return
    }
    if (event.key === 'Tab' && !event.shiftKey) {
      event.preventDefault()
      const el = event.currentTarget
      const { selectionStart: a, selectionEnd: b, value } = el
      const next = `${value.slice(0, a)}  ${value.slice(b)}`
      edit(next)
      window.requestAnimationFrame(() => { el.selectionStart = el.selectionEnd = a + 2 })
    }
  }

  function trackCursor(el) {
    const before = el.value.slice(0, el.selectionStart).split('\n')
    setCursor({ line: before.length, col: before[before.length - 1].length + 1 })
  }

  function openFile(id) {
    setTabs((list) => (list.includes(id) ? list : [...list, id]))
    setActiveId(id)
    setSidebarOpen(false)
  }

  function closeTab(id) {
    if (drafts[id] !== undefined) save(id)
    setTabs((list) => {
      const next = list.filter((x) => x !== id)
      if (activeId === id) setActiveId(next[next.length - 1] || null)
      return next
    })
  }

  function validName(path) {
    const clean = path.trim().replace(/^\/+/, '')
    if (!PATH_RE.test(clean) || clean.split('/').some((p) => p === '.' || p === '..') || clean.length > 160) return [null, s.invalidName]
    if (files.some((f) => f.path === clean)) return [null, s.exists]
    return [clean, '']
  }

  async function createFile(path, content = '') {
    const [clean, err] = validName(path)
    if (!clean) { setMessage(err); return null }
    const { data, error } = await supabase
      .from('project_files')
      .insert({ project_id: projectId, path: clean, content, created_by: userId })
      .select('id,path,content,updated_at,updated_by')
      .single()
    if (error) { console.error('Studio create failed:', error); setMessage(s.saveError); return null }
    setFiles((list) => (list.some((f) => f.id === data.id) ? list : [...list, data].sort((a, b) => a.path.localeCompare(b.path))))
    setMessage('')
    return data
  }

  async function submitCreate(event) {
    event.preventDefault()
    const file = await createFile(creating || '')
    if (file) { setCreating(null); openFile(file.id) }
  }

  async function createStarter(key = 'blank') {
    const template = STUDIO_TEMPLATES.find((item) => item.key === key) || STUDIO_TEMPLATES[0]
    let first = null
    for (const [path, content] of template.files) {
      if (files.some((f) => f.path === path)) continue
      const file = await createFile(path, content)
      if (file && !first) first = file
    }
    if (first) openFile(first.id)
  }

  function renderTemplates(compact) {
    const names = { blank: s.tplBlank, landing: s.tplLanding, portfolio: s.tplPortfolio, docs: s.tplDocs }
    return (
      <div className={compact ? 'mt-2 space-y-1.5' : 'mx-auto mt-4 grid max-w-md gap-2 sm:grid-cols-2'}>
        {!compact && <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 sm:col-span-2">{s.tplTitle}</p>}
        {STUDIO_TEMPLATES.map((item, index) => (
          <button
            key={item.key}
            type="button"
            onClick={() => createStarter(item.key)}
            className={`w-full rounded-lg px-3 py-2 text-left text-xs font-bold ${index === 0 ? 'bg-heat text-ink' : 'border border-white/15 text-slate-200 hover:bg-white/10'}`}
          >
            {names[item.key] || item.key}
          </button>
        ))}
      </div>
    )
  }

  async function submitRename(event) {
    event.preventDefault()
    const file = byId[renaming?.id]
    if (!file) return setRenaming(null)
    if (renaming.value.trim() === file.path) return setRenaming(null)
    const [clean, err] = validName(renaming.value)
    if (!clean) { setMessage(err); return }
    const { error } = await supabase.from('project_files').update({ path: clean }).eq('id', file.id)
    if (error) { console.error('Studio rename failed:', error); setMessage(s.saveError); return }
    setFiles((list) => list.map((f) => (f.id === file.id ? { ...f, path: clean } : f)).sort((a, b) => a.path.localeCompare(b.path)))
    setRenaming(null)
    setMessage('')
  }

  async function confirmDelete() {
    const id = deleting
    setDeleting(null)
    const { error } = await supabase.from('project_files').delete().eq('id', id)
    if (error) { console.error('Studio delete failed:', error); setMessage(s.saveError); return }
    setFiles((list) => list.filter((f) => f.id !== id))
    setTabs((list) => list.filter((x) => x !== id))
    if (activeId === id) setActiveId(null)
  }

  function loadRemote(id) {
    const row = remote[id]
    if (!row) return
    setFiles((list) => list.map((f) => (f.id === id ? { ...f, ...row } : f)))
    setDrafts((d) => { const next = { ...d }; delete next[id]; return next })
    setRemote((r) => { const next = { ...r }; delete next[id]; return next })
    setStatus((st) => ({ ...st, [id]: 'saved' }))
  }

  function download() {
    if (!active) return
    const url = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }))
    const a = document.createElement('a')
    a.href = url
    a.download = active.path.split('/').pop()
    a.click()
    URL.revokeObjectURL(url)
  }

  const tree = useMemo(() => buildTree(files), [files])

  function renderFolder(node, depth) {
    return (
      <>
        {Object.entries(node.folders).sort(([a], [b]) => a.localeCompare(b)).map(([name, child]) => (
          <li key={child.key}>
            <button type="button" onClick={() => setClosed((c) => ({ ...c, [child.key]: !c[child.key] }))} className="flex min-h-9 w-full items-center gap-1.5 rounded px-2 text-left text-[13px] text-slate-300 hover:bg-white/5" style={{ paddingLeft: 8 + depth * 12 }}>
              <span className="w-3 text-[10px] text-slate-500">{closed[child.key] ? '▸' : '▾'}</span>
              <span className="truncate font-semibold">{name}</span>
            </button>
            {!closed[child.key] && <ul>{renderFolder(child, depth + 1)}</ul>}
          </li>
        ))}
        {node.files.map((file) => (
          <li key={file.id} className="group relative">
            {renaming?.id === file.id ? (
              <form onSubmit={submitRename} className="px-2 py-1" style={{ paddingLeft: 8 + depth * 12 }}>
                <input autoFocus value={renaming.value} onChange={(e) => setRenaming({ id: file.id, value: e.target.value })} onBlur={submitRename} className="w-full rounded border border-heat/60 bg-[#0b1222] px-2 py-1 font-mono text-xs text-white outline-none" />
              </form>
            ) : (
              <button type="button" onClick={() => openFile(file.id)} onDoubleClick={() => setRenaming({ id: file.id, value: file.path })} className={`flex min-h-9 w-full items-center gap-2 rounded px-2 pr-16 text-left font-mono text-[13px] ${activeId === file.id ? 'bg-white/10 text-white' : 'text-slate-300 hover:bg-white/5'}`} style={{ paddingLeft: 20 + depth * 12 }}>
                <span className={`h-2 w-2 shrink-0 rounded-full ${DOT[ext(file.path)] || 'bg-slate-500'}`} />
                <span className="truncate">{file.path.split('/').pop()}</span>
                {drafts[file.id] !== undefined && <span className="ml-auto h-1.5 w-1.5 shrink-0 rounded-full bg-heat" aria-label={s.unsaved} />}
              </button>
            )}
            <span className="absolute right-1 top-1/2 hidden -translate-y-1/2 gap-0.5 group-hover:flex">
              <button type="button" onClick={() => setRenaming({ id: file.id, value: file.path })} className="rounded px-1.5 py-0.5 text-[11px] text-slate-400 hover:bg-white/10 hover:text-white" title={s.rename}>✎</button>
              <button type="button" onClick={() => setDeleting(file.id)} className="rounded px-1.5 py-0.5 text-[11px] text-slate-400 hover:bg-red-500/20 hover:text-red-300" title={s.delete}>✕</button>
            </span>
          </li>
        ))}
      </>
    )
  }

  const activeStatus = active ? status[active.id] || (drafts[active.id] !== undefined ? 'dirty' : 'saved') : null
  const statusLabel = { saved: s.saved, saving: s.saving, dirty: s.unsaved, error: s.saveError }[activeStatus]

  return (
    <div className="-mx-4 -my-8 flex h-[calc(100dvh-8.5rem)] min-h-[520px] flex-col overflow-hidden bg-[#0b1222] text-slate-200 sm:-mx-6 lg:mx-0 lg:my-0 lg:h-[calc(100dvh-9rem)] lg:rounded-2xl lg:border lg:border-white/10 lg:shadow-elevated">
      <header className="flex items-center gap-2 border-b border-white/10 bg-[#0f172a] px-3 py-2">
        <button type="button" onClick={() => setSidebarOpen((v) => !v)} className="grid h-9 w-9 place-items-center rounded-lg text-slate-300 hover:bg-white/10 md:hidden" aria-label={s.explorer}>☰</button>
        <Link href={`/projects/${projectId}`} className="hidden rounded-lg px-2 py-1 text-xs font-semibold text-slate-400 hover:bg-white/10 hover:text-white sm:inline">← {s.back}</Link>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-extrabold text-white">{projectTitle}</p>
          <p className="truncate text-[11px] text-slate-400">{s.title}</p>
        </div>
        <span className="hidden items-center gap-1.5 rounded-full bg-emerald-500/15 px-2.5 py-1 text-[11px] font-bold text-emerald-300 sm:inline-flex"><span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />{s.live}</span>
        <Link href={`/studybuddy?project=${projectId}${active ? `&file=${active.id}` : ''}`} className="rounded-lg bg-heat px-2.5 py-1.5 text-xs font-bold text-ink hover:bg-heat-dark">✨ <span className="hidden sm:inline">{t.studyBuddy.studioAsk}</span><span className="sm:hidden">AI</span></Link>
        <button type="button" onClick={() => setShowPreview((v) => !v)} className="rounded-lg border border-white/10 px-2.5 py-1.5 text-xs font-semibold text-slate-200 hover:bg-white/10">{showPreview ? s.hidePreview : s.preview}</button>
      </header>

      {message && <p role="alert" className="border-b border-amber-400/30 bg-amber-400/10 px-3 py-2 text-xs text-amber-200">{message}</p>}

      <div className="relative flex min-h-0 flex-1">
        <aside className={`${sidebarOpen ? 'flex' : 'hidden'} absolute inset-y-0 left-0 z-20 w-64 flex-col border-r border-white/10 bg-[#0f172a] md:static md:flex md:w-60`}>
          <div className="flex items-center justify-between px-3 py-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">{s.explorer}</span>
            <button type="button" onClick={() => setCreating('')} className="rounded px-2 py-1 text-xs font-semibold text-slate-300 hover:bg-white/10" title={s.newFile}>+ {s.newFile}</button>
          </div>
          {creating !== null && (
            <form onSubmit={submitCreate} className="space-y-1.5 px-3 pb-2">
              <input autoFocus value={creating} onChange={(e) => setCreating(e.target.value)} placeholder={s.newFilePrompt} className="w-full rounded border border-heat/60 bg-[#0b1222] px-2 py-1.5 font-mono text-xs text-white outline-none" />
              <div className="flex gap-1.5">
                <button className="rounded bg-heat px-2.5 py-1 text-xs font-bold text-ink">{s.create}</button>
                <button type="button" onClick={() => setCreating(null)} className="rounded px-2.5 py-1 text-xs text-slate-300 hover:bg-white/10">{s.cancel}</button>
              </div>
            </form>
          )}
          <ul className="min-h-0 flex-1 overflow-y-auto px-1 pb-3">
            {renderFolder(tree, 0)}
          </ul>
          {files.length === 0 && (
            <div className="px-3 pb-4 text-xs text-slate-400">
              <p>{s.empty}</p>
              {renderTemplates(true)}
            </div>
          )}
        </aside>

        <section className="flex min-w-0 flex-1 flex-col">
          <div className="flex overflow-x-auto border-b border-white/10 bg-[#0f172a] [scrollbar-width:none]">
            {tabs.map((id) => byId[id] && (
              <div key={id} className={`flex shrink-0 items-center border-r border-white/10 ${id === activeId ? 'bg-[#0b1222] text-white' : 'text-slate-400'}`}>
                <button type="button" onClick={() => setActiveId(id)} className="flex items-center gap-2 py-2 pl-3 pr-1 font-mono text-xs">
                  <span className={`h-2 w-2 rounded-full ${DOT[ext(byId[id].path)] || 'bg-slate-500'}`} />
                  {byId[id].path.split('/').pop()}
                  {drafts[id] !== undefined && <span className="h-1.5 w-1.5 rounded-full bg-heat" />}
                </button>
                <button type="button" onClick={() => closeTab(id)} className="px-2 py-2 text-xs text-slate-500 hover:text-white" aria-label="×">×</button>
              </div>
            ))}
          </div>

          {active && remote[active.id] && (
            <div className="flex items-center justify-between gap-2 border-b border-sky-400/30 bg-sky-400/10 px-3 py-1.5 text-xs text-sky-200">
              <span>{s.remoteChanged}</span>
              <button type="button" onClick={() => loadRemote(active.id)} className="rounded bg-sky-400/20 px-2 py-1 font-semibold">{s.loadRemote}</button>
            </div>
          )}

          <div className={`flex min-h-0 flex-1 ${showPreview ? 'flex-col xl:flex-row' : ''}`}>
            {active ? (
              <div className="flex min-h-0 min-w-0 flex-1">
                <pre ref={gutterRef} aria-hidden="true" className="m-0 select-none overflow-hidden bg-[#0b1222] py-3 pl-3 pr-2 text-right font-mono text-[13px] leading-5 text-slate-600">
                  {Array.from({ length: lineCount }, (_, i) => i + 1).join('\n')}
                </pre>
                <textarea
                  ref={areaRef}
                  value={text}
                  onChange={(e) => { edit(e.target.value); trackCursor(e.target) }}
                  onKeyDown={onKeyDown}
                  onKeyUp={(e) => trackCursor(e.currentTarget)}
                  onClick={(e) => trackCursor(e.currentTarget)}
                  onScroll={(e) => { if (gutterRef.current) gutterRef.current.scrollTop = e.currentTarget.scrollTop }}
                  spellCheck={false}
                  autoCapitalize="off"
                  autoCorrect="off"
                  wrap="off"
                  aria-label={active.path}
                  className="min-h-0 flex-1 resize-none overflow-auto whitespace-pre bg-[#0b1222] py-3 pr-4 font-mono text-[13px] leading-5 text-slate-100 caret-heat outline-none [tab-size:2] selection:bg-sky-500/30"
                />
              </div>
            ) : (
              <div className="grid flex-1 place-items-center p-6 text-center text-sm text-slate-400">
                <div>
                  <p>{s.noFile}</p>
                  {files.length === 0 && renderTemplates(false)}
                </div>
              </div>
            )}
            {showPreview && htmlFile && (
              <div className="flex min-h-[220px] flex-1 flex-col border-t border-white/10 bg-white xl:border-l xl:border-t-0">
                <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-3 py-1.5 text-[11px] font-semibold text-slate-500">
                  <span>{s.preview} · {htmlFile.path}</span>
                </div>
                <iframe title={s.preview} sandbox="allow-scripts" srcDoc={previewDoc} className="min-h-0 w-full flex-1 bg-white" />
              </div>
            )}
          </div>

          <footer className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-white/10 bg-heat px-3 py-1 text-[11px] font-semibold text-ink">
            {active ? (
              <>
                <span>{LANGS[ext(active.path)] || 'Text'}</span>
                <span>{s.line} {cursor.line}, {s.col} {cursor.col}</span>
                <span>{statusLabel}</span>
                <button type="button" onClick={download} className="underline">{s.download}</button>
              </>
            ) : <span>{s.title}</span>}
            <span className="ml-auto hidden sm:inline">{s.shortcuts}</span>
          </footer>
        </section>
      </div>

      {deleting && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 grid place-items-center bg-black/60 p-4">
          <div className="w-full max-w-sm rounded-2xl bg-[#0f172a] p-5 text-center text-slate-200 shadow-elevated ring-1 ring-white/10">
            <p className="font-mono text-sm text-white">{byId[deleting]?.path}</p>
            <p className="mt-2 text-sm">{s.confirmDelete}</p>
            <div className="mt-4 flex justify-center gap-2">
              <button type="button" onClick={() => setDeleting(null)} className="rounded-lg px-4 py-2 text-sm hover:bg-white/10">{s.cancel}</button>
              <button type="button" onClick={confirmDelete} className="rounded-lg bg-red-500 px-4 py-2 text-sm font-bold text-white">{s.delete}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
