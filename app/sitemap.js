import { createClient } from '@supabase/supabase-js'

const siteUrl = 'https://dartelm.vercel.app'

const publicPaths = [
  '/',
  '/discover',
  '/ideas',
  '/community',
  '/communities',
  '/market',
  '/find-team',
  '/creators',
  '/studybuddy',
  '/signup',
  '/privacy',
  '/terms',
  '/contact',
]

const LANGS = { tr: 'tr', en: 'en', es: 'es', ru: 'ru', de: 'de', 'zh-Hans': 'zh' }

function languageAlternates(path) {
  const languages = {}
  for (const [hreflang, code] of Object.entries(LANGS)) {
    languages[hreflang] = `${siteUrl}${path}${path.includes('?') ? '&' : '?'}lang=${code}`
  }
  languages['x-default'] = `${siteUrl}${path}`
  return languages
}

export const dynamic = 'force-dynamic'

export default async function sitemap() {
  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } },
  )

  const [ideasResult, productsResult, profilesResult, postsResult, communitiesResult] = await Promise.all([
    supabase.from('ideas').select('id').order('created_at', { ascending: false }).limit(1000),
    supabase.from('products').select('id').eq('status', 'published').order('created_at', { ascending: false }).limit(1000),
    supabase.from('profiles').select('username').order('username').limit(1000),
    supabase.from('posts').select('id').is('community_id', null).order('created_at', { ascending: false }).limit(1000),
    supabase.from('communities').select('slug').eq('visibility', 'public').order('created_at', { ascending: false }).limit(1000),
  ])
  const results = [
    ['ideas', ideasResult],
    ['products', productsResult],
    ['profiles', profilesResult],
    ['posts', postsResult],
    ['communities', communitiesResult],
  ]
  for (const [resource, result] of results) {
    if (result.error) {
      console.error(`Sitemap ${resource} query failed:`, result.error)
      throw new Error(`Could not load public ${resource} for sitemap`)
    }
  }

  const contentPaths = [
    ...ideasResult.data.map(({ id }) => `/ideas/${encodeURIComponent(id)}`),
    ...productsResult.data.map(({ id }) => `/market/${encodeURIComponent(id)}`),
    ...profilesResult.data.map(({ username }) => `/u/${encodeURIComponent(username)}`),
    ...postsResult.data.map(({ id }) => `/community/${encodeURIComponent(id)}`),
    ...communitiesResult.data.map(({ slug }) => `/t/${encodeURIComponent(slug)}`),
  ]

  return [...publicPaths, ...contentPaths].map((path) => ({
    url: `${siteUrl}${path}`,
    alternates: { languages: languageAlternates(path) },
  }))
}
