import Link from 'next/link'
import PageBanner from '@/components/PageBanner'
import { FolderIcon, UsersIcon } from '@/components/Icons'
import { createClient } from '@/lib/supabase/server'
import { getServerDict } from '@/lib/i18n-server'
import { getPageMetadata } from '@/lib/seo'
import AvatarFill from '@/components/AvatarFill'

const ROLES = ['frontend', 'backend', 'design', 'marketing', 'product', 'other']
const COMMITMENTS = ['1-5', '5-10', '10+']
const TAG_PATTERN = /^[\p{L}\p{N}][\p{L}\p{N} .+#-]*$/u
const PAGE_SIZE = 20

export function generateMetadata() {
  return getPageMetadata('teamDirectory', { path: '/find-team' })
}

function pageNumber(value) {
  const parsed = Number(value)
  return Number.isInteger(parsed) ? Math.min(100, Math.max(0, parsed)) : 0
}

function pageHref(key, nextPage, filters) {
  const query = new URLSearchParams()
  if (filters.role) query.set('role', filters.role)
  if (filters.skill) query.set('skill', filters.skill)
  if (filters.commitment) query.set('commitment', filters.commitment)
  query.set(key, String(nextPage))
  return `/find-team?${query.toString()}`
}

function Pager({ current, hasNext, queryKey, filters, t }) {
  if (current === 0 && !hasNext) return null
  return (
    <nav aria-label={`${t.page} ${current + 1}`} className="mt-4 flex flex-wrap items-center justify-between gap-3">
      {current > 0
        ? <Link className="btn-ghost min-h-11 rounded-full px-4" href={pageHref(queryKey, current - 1, filters)}>{t.previous}</Link>
        : <span />}
      <span className="text-xs text-steel">{t.page} {current + 1}</span>
      {hasNext
        ? <Link className="btn-ghost min-h-11 rounded-full px-4" href={pageHref(queryKey, current + 1, filters)}>{t.next}</Link>
        : <span />}
    </nav>
  )
}

export default async function TeamDirectory({ searchParams = {} }) {
  const t = getServerDict().projects.directory
  const supabase = createClient()
  const role = ROLES.includes(searchParams.role) ? searchParams.role : ''
  const rawSkill = typeof searchParams.skill === 'string' ? searchParams.skill.trim() : ''
  const skill = rawSkill.length <= 50 && TAG_PATTERN.test(rawSkill) ? rawSkill : ''
  const commitment = COMMITMENTS.includes(searchParams.commitment) ? searchParams.commitment : ''
  const projectsPage = pageNumber(searchParams.projects_page)
  const makersPage = pageNumber(searchParams.makers_page)
  const filters = { role, skill, commitment }

  const projectsQuery = supabase.rpc('list_open_collaboration_projects', {
    p_role: role || null,
    p_skill: skill || null,
    p_time_commitment: commitment || null,
    p_limit: PAGE_SIZE + 1,
    p_offset: projectsPage * PAGE_SIZE,
  })

  let makersQuery = supabase
    .from('profiles')
    .select('id,username,display_name,bio,skills,reputation,avatar_path')
    .eq('collaboration_open', true)
    .order('reputation', { ascending: false })
    .order('created_at', { ascending: false })
    .range(makersPage * PAGE_SIZE, makersPage * PAGE_SIZE + PAGE_SIZE)
  if (skill) makersQuery = makersQuery.contains('skills', [skill])

  const [projectsResult, makersResult] = await Promise.all([projectsQuery, makersQuery])
  if (projectsResult.error) console.error('Team-finding project query failed:', projectsResult.error)
  if (makersResult.error) console.error('Collaboration-ready creator query failed:', makersResult.error)
  const projects = (projectsResult.data || []).slice(0, PAGE_SIZE)
  const makers = (makersResult.data || []).slice(0, PAGE_SIZE)
  const filtersError = Boolean(projectsResult.error || makersResult.error)
  const projectHasNext = (projectsResult.data || []).length > PAGE_SIZE
  const makersHasNext = (makersResult.data || []).length > PAGE_SIZE

  return (
    <div className="mx-auto max-w-6xl space-y-7">
      <PageBanner title={t.title} subtitle={t.subtitle} icon={UsersIcon}>
        <form action="/find-team" className="grid gap-3 rounded-2xl border border-white/30 bg-white/15 p-4 sm:grid-cols-2 lg:grid-cols-4">
          <label className="text-xs font-semibold text-ink">
            {t.roleFilter}
            <select name="role" defaultValue={role} className="input mt-1.5 min-h-11 bg-white text-ink">
              <option value="">{t.anyRole}</option>
              {ROLES.map((value) => <option key={value} value={value}>{getServerDict().projects.roles[value]}</option>)}
            </select>
          </label>
          <label className="text-xs font-semibold text-ink">
            {t.skillFilter}
            <input name="skill" defaultValue={skill} maxLength={50} className="input mt-1.5 min-h-11 bg-white text-ink" />
          </label>
          <label className="text-xs font-semibold text-ink">
            {t.commitmentFilter}
            <select name="commitment" defaultValue={commitment} className="input mt-1.5 min-h-11 bg-white text-ink">
              <option value="">{t.anyCommitment}</option>
              {COMMITMENTS.map((value) => <option key={value} value={value}>{getServerDict().projects.commitments[value]}</option>)}
            </select>
          </label>
          <div className="flex items-end">
            <button className="btn min-h-11 w-full rounded-full">{t.filter}</button>
          </div>
        </form>
      </PageBanner>

      {filtersError && <p role="alert" className="rounded-xl bg-red-50 p-4 text-sm text-red-700">{t.loadError}</p>}

      <section>
        <h2 className="text-xl font-extrabold text-ink">{t.projects}</h2>
        {projects.length ? (
          <ul className="mt-4 grid gap-4 md:grid-cols-2">
            {projects.map((project) => (
              <li key={project.id} className="card flex min-w-0 flex-col rounded-2xl p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="break-words text-lg font-extrabold text-ink">{project.title}</h3>
                    <Link href={`/u/${project.owner_username}`} className="mt-1 inline-flex min-h-11 items-center text-sm text-steel hover:underline">
                      {project.owner_display_name || `@${project.owner_username}`}
                    </Link>
                  </div>
                  {project.time_commitment && (
                    <span className="rounded-full bg-paper px-3 py-1 text-xs font-semibold text-ink">
                      {getServerDict().projects.commitments[project.time_commitment]}
                    </span>
                  )}
                </div>
                <ul className="mt-2 flex flex-wrap gap-2" aria-label={getServerDict().projects.detail.rolesLabel}>
                  {project.seeking_roles.map((item) => (
                    <li key={item} className="rounded-full bg-heat/25 px-3 py-1 text-xs font-semibold text-ink">{getServerDict().projects.roles[item]}</li>
                  ))}
                </ul>
                {project.collaboration_skills.length > 0 && (
                  <ul className="mt-2 flex flex-wrap gap-2" aria-label={getServerDict().projects.detail.skillsLabel}>
                    {project.collaboration_skills.map((item) => <li key={item} className="rounded-full border border-line px-3 py-1 text-xs text-steel">{item}</li>)}
                  </ul>
                )}
                {project.revenue_share_note && (
                  <p className="mt-3 break-words text-sm text-steel [overflow-wrap:anywhere]">{project.revenue_share_note}</p>
                )}
                <Link href={`/projects/${project.id}#apply`} className="btn mt-auto min-h-11 rounded-full px-5 pt-3">
                  <FolderIcon className="h-4 w-4" />{t.openProject}
                </Link>
              </li>
            ))}
          </ul>
        ) : !filtersError ? (
          <div className="card mt-4 rounded-2xl p-6 text-sm text-steel">{t.emptyProjects}</div>
        ) : null}
        <Pager current={projectsPage} hasNext={projectHasNext} queryKey="projects_page" filters={filters} t={t} />
      </section>

      <section>
        <h2 className="text-xl font-extrabold text-ink">{t.makers}</h2>
        {makers.length ? (
          <ul className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {makers.map((maker) => (
              <li key={maker.id} className="card flex min-w-0 flex-col rounded-2xl p-5">
                <Link href={`/u/${maker.username}`} className="inline-flex min-h-11 items-center gap-3 font-bold text-ink hover:underline">
                  <span className="relative overflow-hidden grid h-10 w-10 shrink-0 place-items-center rounded-full bg-ink font-bold text-heat">
                    <AvatarFill path={maker?.avatar_path} letter={(maker.display_name || maker.username)[0].toUpperCase()} />
                  </span>
                  <span className="min-w-0 break-words">{maker.display_name || `@${maker.username}`}</span>
                </Link>
                {maker.bio && <p className="mt-2 line-clamp-3 break-words text-sm text-steel">{maker.bio}</p>}
                <ul className="mt-3 flex flex-wrap gap-2">
                  {(maker.skills || []).map((item) => <li key={item} className="rounded-full bg-paper px-3 py-1 text-xs text-ink">{item}</li>)}
                </ul>
                <Link href={`/u/${maker.username}`} className="btn-ghost mt-auto min-h-11 rounded-full px-4">{t.profile}</Link>
              </li>
            ))}
          </ul>
        ) : !filtersError ? (
          <div className="card mt-4 rounded-2xl p-6 text-sm text-steel">{t.emptyMakers}</div>
        ) : null}
        <Pager current={makersPage} hasNext={makersHasNext} queryKey="makers_page" filters={filters} t={t} />
      </section>
    </div>
  )
}
