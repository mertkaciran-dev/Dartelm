import Link from 'next/link'
import { redirect } from 'next/navigation'
import { getServerDict, getServerLang } from '@/lib/i18n-server'
import { createClient } from '@/lib/supabase/server'
import { getPageMetadata } from '@/lib/seo'
import AvatarFill from '@/components/AvatarFill'
import { FolderIcon, LightbulbIcon, MessageIcon, PlusIcon, StoreIcon, TrophyIcon, SparklesIcon, UploadIcon, UsersIcon } from '@/components/Icons'

export function generateMetadata() {
  return getPageMetadata('dashboard', { path: '/dashboard', robots: { index: false, follow: false } })
}

const fill = (text, values) => Object.entries(values).reduce((out, [k, v]) => out.replaceAll(`{${k}}`, v), text)

export default async function DashboardPage() {
  const supabase = createClient()
  const { data: { user }, error } = await supabase.auth.getUser()
  if (error && error.name !== 'AuthSessionMissingError') console.error('Dashboard auth check failed:', error)
  if (!user) redirect('/login')

  const dict = getServerDict()
  const t = dict.dashboard
  const lang = getServerLang()
  const nf = new Intl.NumberFormat(lang)
  const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString()
  const count = (query) => query.then((r) => (r.error ? (console.error('Dashboard count failed:', r.error), 0) : r.count || 0))

  const [profileResult, ideas, videos, products, followers, unreadMessages, unreadNotifications, weekIdeas, weekVideos, membershipResult] = await Promise.all([
    supabase.from('profiles').select('username,display_name,avatar_path,reputation,status_text').eq('id', user.id).maybeSingle(),
    count(supabase.from('ideas').select('id', { count: 'exact', head: true }).eq('author_id', user.id)),
    count(supabase.from('videos').select('id', { count: 'exact', head: true }).eq('author_id', user.id)),
    count(supabase.from('products').select('id', { count: 'exact', head: true }).eq('seller_id', user.id)),
    count(supabase.from('follows').select('follower_id', { count: 'exact', head: true }).eq('following_id', user.id)),
    count(supabase.from('messages').select('id', { count: 'exact', head: true }).eq('recipient_id', user.id).is('read_at', null)),
    count(supabase.from('notifications').select('id', { count: 'exact', head: true }).eq('user_id', user.id).is('read_at', null)),
    count(supabase.from('ideas').select('id', { count: 'exact', head: true }).eq('author_id', user.id).gte('created_at', weekAgo)),
    count(supabase.from('videos').select('id', { count: 'exact', head: true }).eq('author_id', user.id).gte('created_at', weekAgo)),
    supabase
      .from('project_members')
      .select('role,projects!project_members_project_id_fkey(id,title,tasks,status,updated_at)')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .limit(50),
  ])

  if (profileResult.error) console.error('Dashboard profile query failed:', profileResult.error)
  if (membershipResult.error) console.error('Dashboard project query failed:', membershipResult.error)
  const profile = profileResult.data || {}
  const name = profile.display_name || profile.username || dict.auth.panel.defaultName
  const projects = (membershipResult.data || []).map((m) => m.projects).filter((p) => p && p.id)
  const activeProjects = projects.filter((p) => p.status !== 'done').slice(0, 4)
  const myTasks = projects.flatMap((p) => (Array.isArray(p.tasks) ? p.tasks : [])
    .filter((task) => task && !task.done && task.assignee_id === user.id)
    .map((task) => ({ ...task, projectId: p.id, projectTitle: p.title }))).slice(0, 6)
  const weekCount = weekIdeas + weekVideos

  const stats = [
    { label: t.stats.ideas, value: ideas, icon: LightbulbIcon },
    { label: t.stats.videos, value: videos, icon: UploadIcon },
    { label: t.stats.products, value: products, icon: StoreIcon },
    { label: t.stats.followers, value: followers, icon: UsersIcon },
    { label: t.stats.reputation, value: profile.reputation || 0, icon: TrophyIcon },
  ]
  const actions = [
    { href: '/ideas/new', label: t.newIdea, icon: LightbulbIcon },
    { href: '/discover/upload', label: t.uploadVideo, icon: UploadIcon },
    { href: '/market/new', label: t.sellProduct, icon: StoreIcon },
    { href: '/find-team', label: t.findTeam, icon: UsersIcon },
    { href: '/studybuddy', label: dict.studyBuddy.entry.cta, icon: SparklesIcon },
  ]

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <section className="relative overflow-hidden rounded-3xl border border-line bg-gradient-to-br from-ink via-[#25324C] to-[#3E3154] p-6 text-white shadow-elevated sm:p-8">
        <div className="pointer-events-none absolute -right-12 -top-16 h-64 w-64 rounded-full bg-heat/20 blur-3xl" />
        <div className="relative z-10 flex flex-col gap-5 sm:flex-row sm:items-center">
          <div className="relative grid h-16 w-16 shrink-0 place-items-center overflow-hidden rounded-2xl bg-white/10 text-2xl font-extrabold text-heat">
            <AvatarFill path={profile.avatar_path || null} letter={(profile.username || 'D')[0].toUpperCase()} />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-heat">{t.title}</p>
            <h1 className="mt-1 break-words text-2xl font-extrabold tracking-tight sm:text-3xl">{fill(t.hello, { name })}</h1>
            <p className="mt-1 text-sm text-white/70">{t.subtitle}</p>
          </div>
          {profile.username && (
            <Link href={`/u/${profile.username}`} className="inline-flex min-h-11 items-center justify-center rounded-full border border-white/25 px-5 text-sm font-bold text-white transition hover:bg-white/10">
              {t.profile}
            </Link>
          )}
        </div>
        <div className="relative z-10 mt-5 rounded-2xl bg-white/10 p-4 text-sm">
          <p className="text-xs font-semibold uppercase tracking-wider text-white/60">{t.status}</p>
          <p className="mt-1 break-words font-semibold">{profile.status_text || <span className="font-normal text-white/70">{t.noStatus}</span>}</p>
          <Link href="/settings#status" className="mt-2 inline-flex min-h-11 items-center text-xs font-bold text-heat underline">{t.editStatus}</Link>
        </div>
      </section>

      <section className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        {stats.map(({ label, value, icon: Icon }) => (
          <div key={label} className="card rounded-2xl p-4">
            <div className="flex items-center justify-between text-xs font-semibold text-steel">
              <span>{label}</span>
              <Icon className="h-4 w-4" />
            </div>
            <p className="mt-2 font-mono text-2xl font-extrabold text-ink">{nf.format(value)}</p>
          </div>
        ))}
      </section>

      <div className="grid gap-6 lg:grid-cols-3">
        <section className="card rounded-3xl p-6 lg:col-span-2">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-lg font-extrabold text-ink">{t.myProjects}</h2>
            <Link href="/projects" className="inline-flex min-h-11 items-center text-sm font-semibold text-steel hover:text-ink">{t.allProjects} →</Link>
          </div>
          {activeProjects.length === 0 ? (
            <div className="mt-4 rounded-2xl bg-paper p-5 text-sm text-steel">
              <p>{t.noProjects}</p>
              <Link href="/projects" className="btn mt-3 min-h-11 rounded-full px-5"><PlusIcon className="h-4 w-4" />{t.startProject}</Link>
            </div>
          ) : (
            <ul className="mt-3 divide-y divide-line">
              {activeProjects.map((project) => {
                const tasks = Array.isArray(project.tasks) ? project.tasks : []
                const done = tasks.filter((task) => task.done).length
                const pct = tasks.length ? Math.round((done / tasks.length) * 100) : 0
                return (
                  <li key={project.id} className="flex flex-wrap items-center gap-3 py-3">
                    <FolderIcon className="h-5 w-5 shrink-0 text-steel" />
                    <div className="min-w-0 flex-1">
                      <Link href={`/projects/${project.id}`} className="block truncate font-semibold text-ink hover:underline">{project.title}</Link>
                      <div className="mt-1.5 flex items-center gap-2">
                        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-paper"><div className="h-full rounded-full bg-heat" style={{ width: `${pct}%` }} /></div>
                        <span className="shrink-0 font-mono text-xs text-steel">{fill(t.tasksDone, { done: nf.format(done), total: nf.format(tasks.length) })}</span>
                      </div>
                    </div>
                    <Link href={`/projects/${project.id}/studio`} className="inline-flex min-h-11 items-center rounded-full bg-ink px-4 text-xs font-bold text-white hover:bg-ink/90">{'</>'} {t.studio}</Link>
                  </li>
                )
              })}
            </ul>
          )}

          <h2 className="mt-6 text-lg font-extrabold text-ink">{t.myTasks}</h2>
          {myTasks.length === 0 ? (
            <p className="mt-2 text-sm text-steel">{t.noTasks}</p>
          ) : (
            <ul className="mt-2 space-y-2">
              {myTasks.map((task) => (
                <li key={`${task.projectId}-${task.id}`}>
                  <Link href={`/projects/${task.projectId}`} className="flex min-h-11 items-center gap-3 rounded-xl bg-paper px-3 py-2 text-sm hover:bg-paper/70">
                    <span className="h-2 w-2 shrink-0 rounded-full bg-heat" />
                    <span className="min-w-0 flex-1 break-words font-medium text-ink">{task.text}</span>
                    <span className="max-w-[40%] truncate text-xs text-steel">{task.projectTitle}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <div className="space-y-6">
          <section className="card rounded-3xl p-6">
            <h2 className="text-lg font-extrabold text-ink">{t.inbox}</h2>
            {unreadMessages + unreadNotifications === 0 ? (
              <p className="mt-2 text-sm text-steel">{t.inboxEmpty}</p>
            ) : (
              <ul className="mt-2 space-y-1 text-sm text-ink">
                {unreadMessages > 0 && <li>{fill(t.messages, { n: nf.format(unreadMessages) })}</li>}
                {unreadNotifications > 0 && <li>{fill(t.notifications, { n: nf.format(unreadNotifications) })}</li>}
              </ul>
            )}
            <Link href="/messages" className="mt-3 inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-ink underline"><MessageIcon className="h-4 w-4" />{t.openMessages}</Link>
          </section>

          <section className="card rounded-3xl p-6">
            <h2 className="text-lg font-extrabold text-ink">{t.week}</h2>
            <p className="mt-2 text-sm text-steel">{weekCount > 0 ? fill(t.weekBody, { n: nf.format(weekCount) }) : t.weekZero}</p>
          </section>

          <section className="card rounded-3xl p-6">
            <h2 className="text-lg font-extrabold text-ink">{t.quick}</h2>
            <div className="mt-3 grid grid-cols-2 gap-2">
              {actions.map(({ href, label, icon: Icon }) => (
                <Link key={href} href={href} className="flex min-h-11 items-center gap-2 rounded-xl border border-line px-3 py-2 text-xs font-semibold text-ink hover:border-ink/40">
                  <Icon className="h-4 w-4 shrink-0 text-heat-dark" />
                  <span className="min-w-0">{label}</span>
                </Link>
              ))}
            </div>
          </section>
        </div>
      </div>
    </div>
  )
}
