import Link from 'next/link'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { createProject } from '@/app/actions4'
import { getServerDict } from '@/lib/i18n-server'
import PageBanner from '@/components/PageBanner'
import { FolderIcon, LightbulbIcon, PlusIcon, UsersIcon } from '@/components/Icons'
import { getPageMetadata } from '@/lib/seo'

function pct(tasks = []) {
  return tasks.length ? Math.round((tasks.filter((task) => task.done).length / tasks.length) * 100) : 0
}

export function generateMetadata() {
  return getPageMetadata('projects', { path: '/projects', robots: { index: false, follow: false } })
}

export default async function Projects({ searchParams = {} }) {
  const supabase = createClient()
  const dict = getServerDict().projects
  const t = dict.list
  const { data: { user }, error: authError } = await supabase.auth.getUser()
  if (authError) console.error('Projects page auth check failed:', authError)
  if (!user) redirect('/login')

  const status = ['active', 'done'].includes(searchParams.status || searchParams.durum) ? (searchParams.status || searchParams.durum) : ''
  const { data: memberships, error } = await supabase
    .from('project_members')
    .select('role,projects!project_members_project_id_fkey(id,idea_id,owner_id,title,tasks,status,created_at,updated_at,ideas!projects_idea_id_fkey(title))')
    .eq('user_id', user.id)
    .order('created_at', { ascending: false })
    .limit(100)
  if (error) console.error('Project membership list query failed:', error)
  const allProjects = (memberships || []).map((membership) => ({
    ...membership.projects,
    role: membership.role,
  })).filter((project) => project.id)
  const projects = status ? allProjects.filter((project) => project.status === status) : allProjects

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <PageBanner title={t.title} subtitle={t.subtitle} icon={FolderIcon}>
        <div className="flex flex-nowrap gap-2 overflow-x-auto overscroll-x-contain pb-2 [scrollbar-width:none]">
          {[
            ['', t.all],
            ['active', t.active],
            ['done', t.done],
          ].map(([value, label]) => (
            <Link
              key={value}
              href={value ? `/projects?status=${value}` : '/projects'}
              className={status === value ? 'pill-active' : 'pill'}
            >
              {label}
            </Link>
          ))}
          <Link href="/find-team" className="pill inline-flex items-center gap-2">
            <UsersIcon className="h-4 w-4" />{dict.directory.title}
          </Link>
        </div>
      </PageBanner>

      {searchParams.error && (
        <p role="alert" className="rounded-xl bg-red-50 p-4 text-sm text-red-700">
          {searchParams.error === 'title' ? t.titleError : t.createError}
        </p>
      )}

      <details className="card rounded-3xl p-5">
        <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 font-bold text-ink">
          <span className="inline-flex items-center gap-2.5">
            <span className="grid h-8 w-8 place-items-center rounded-xl bg-heat text-ink">
              <PlusIcon className="h-4 w-4" />
            </span>
            <span>{t.createTitle}</span>
          </span>
          <span className="text-xs font-medium text-steel">{t.toggle}</span>
        </summary>
        <form action={createProject} className="mt-4 flex flex-wrap gap-2 border-t border-line pt-4">
          <label className="sr-only" htmlFor="project-title">{t.titlePlaceholder}</label>
          <input id="project-title" name="title" required minLength={3} maxLength={120} className="input min-w-0 flex-1" placeholder={t.titlePlaceholder} />
          <button className="btn min-h-11 rounded-full px-6">{t.create}</button>
        </form>
      </details>

      {error ? (
        <div role="alert" className="card rounded-3xl p-8 text-center text-sm text-red-700">{t.loadError}</div>
      ) : projects.length === 0 ? (
        <div className="card rounded-3xl p-10 text-center">
          <FolderIcon className="mx-auto h-10 w-10 text-steel/50" />
          <h2 className="mt-3 text-lg font-bold text-ink">{t.emptyTitle}</h2>
          <p className="mt-1 text-sm text-steel">
            <Link href="/ideas" className="font-semibold text-ink underline">{t.ideaLink}</Link> {t.emptyBody}
          </p>
        </div>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2">
          {projects.map((project) => {
            const tasks = Array.isArray(project.tasks) ? project.tasks : []
            const progress = pct(tasks)
            const doneTasks = tasks.filter((task) => task.done).length
            return (
              <li key={project.id}>
                <Link href={`/projects/${project.id}`} className="card-hover flex h-full min-w-0 flex-col rounded-2xl p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${
                      project.status === 'done' ? 'bg-emerald-100 text-emerald-800' : 'bg-heat/25 text-ink'
                    }`}>
                      <span className={`h-1.5 w-1.5 rounded-full ${project.status === 'done' ? 'bg-emerald-600' : 'bg-heat-dark'}`} />
                      {dict.status[project.status]}
                    </span>
                    <span className="font-mono text-xs font-bold text-ink">{progress}%</span>
                  </div>

                  <h2 className="mt-3 break-words text-lg font-extrabold tracking-tight text-ink [overflow-wrap:anywhere]">{project.title}</h2>
                  {project.ideas?.title && (
                    <p className="mt-1 inline-flex min-w-0 items-center gap-1 text-xs text-steel">
                      <LightbulbIcon className="h-3.5 w-3.5 shrink-0 text-heat-dark" />
                      <span className="truncate">{project.ideas.title}</span>
                    </p>
                  )}
                  {project.role !== 'owner' && (
                    <span className="mt-2 self-start rounded-full border border-line px-3 py-1 text-xs text-steel">
                      {dict.memberRoles[project.role]}
                    </span>
                  )}

                  <div className="mt-auto pt-5">
                    <div className="h-2 overflow-hidden rounded-full bg-paper">
                      <div className="h-full rounded-full bg-heat transition-all duration-300" style={{ width: `${progress}%` }} />
                    </div>
                    <p className="mt-2 text-xs text-steel">{doneTasks}/{tasks.length} {t.taskCount}</p>
                  </div>
                </Link>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
