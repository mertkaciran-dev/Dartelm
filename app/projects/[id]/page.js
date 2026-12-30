import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { getServerDict, getServerLang } from '@/lib/i18n-server'
import { saveNotes, addTask, toggleTask, removeTask, setProjectStatus } from '@/app/actions4'
import {
  assignProjectTask,
  removeProjectMember,
  respondToProjectApplication,
  updateProjectCollaboration,
} from '@/app/actions-projects'
import ProjectApplicationForm from '@/components/ProjectApplicationForm'
import ProjectChat from '@/components/ProjectChat'
import { CheckIcon, LightbulbIcon, StoreIcon } from '@/components/Icons'
import { getPageMetadata } from '@/lib/seo'
import LocalTime from '@/components/LocalTime'
import AvatarFill from '@/components/AvatarFill'
import StudyBuddyEntry from '@/components/StudyBuddyEntry'

export function generateMetadata({ params }) {
  return getPageMetadata('project', {
    path: `/projects/${encodeURIComponent(params.id)}`,
    robots: { index: false, follow: false },
  })
}

export default async function Project({ params, searchParams = {} }) {
  const supabase = createClient()
  const dict = getServerDict().projects
  const t = dict.detail
  const lang = getServerLang()
  const studioT = getServerDict().studio
  const [{ data: { user }, error: authError }, projectResult] = await Promise.all([
    supabase.auth.getUser(),
    supabase
      .from('projects')
      .select('id,idea_id,owner_id,title,notes,tasks,status,created_at,open_to_collaborators,seeking_roles,collaboration_skills,time_commitment,revenue_share_note,updated_at,ideas!projects_idea_id_fkey(id,title)')
      .eq('id', params.id)
      .maybeSingle(),
  ])
  if (authError) console.error('Project detail auth check failed:', authError)
  if (!user) redirect('/login')
  if (projectResult.error) console.error('Project detail lookup failed:', projectResult.error)
  let project = projectResult.data
  const isPublicListing = !project
  if (!project) {
    const { data: publicProjects, error: publicProjectError } = await supabase.rpc('get_open_project_details', {
      p_project_id: params.id,
    })
    if (publicProjectError) console.error('Public collaboration project lookup failed:', publicProjectError)
    const publicProject = publicProjects?.[0]
    project = publicProject
      ? { ...publicProject, notes: '', tasks: [] }
      : null
  }
  if (!project) notFound()

  const isOwner = project.owner_id === user.id
  const [membersResult, applicationsResult, activityResult, messagesResult, ownApplicationResult] = await Promise.all([
    supabase
      .from('project_members')
      .select('user_id,role,profiles!project_members_user_id_fkey(username,display_name,avatar_path)')
      .eq('project_id', project.id)
      .order('created_at', { ascending: true }),
    isOwner
      ? supabase
        .from('project_applications')
        .select('id,applicant_id,desired_role,message,status,created_at,profiles!project_applications_applicant_id_fkey(username,display_name,avatar_path)')
        .eq('project_id', project.id)
        .eq('status', 'pending')
        .order('created_at', { ascending: true })
        .limit(50)
      : Promise.resolve({ data: [], error: null }),
    supabase
      .from('project_activity')
      .select('id,actor_id,action,details,created_at,profiles!project_activity_actor_id_fkey(username,display_name,avatar_path)')
      .eq('project_id', project.id)
      .order('created_at', { ascending: false })
      .limit(30),
    supabase
      .from('project_messages')
      .select('id,author_id,body,created_at,profiles!project_messages_author_id_fkey(username,display_name,avatar_path)')
      .eq('project_id', project.id)
      .order('created_at', { ascending: false })
      .limit(50),
    supabase
      .from('project_applications')
      .select('id,status')
      .eq('project_id', project.id)
      .eq('applicant_id', user.id)
      .maybeSingle(),
  ])
  if (membersResult.error) console.error('Project member list query failed:', membersResult.error)
  if (applicationsResult.error) console.error('Project application queue query failed:', applicationsResult.error)
  if (activityResult.error) console.error('Project activity query failed:', activityResult.error)
  if (messagesResult.error) console.error('Project chat history query failed:', messagesResult.error)
  if (ownApplicationResult.error) console.error('Own project application query failed:', ownApplicationResult.error)

  const members = membersResult.data || []
  const member = members.find((item) => item.user_id === user.id)
  const isMember = isOwner || Boolean(member)
  const canEdit = isOwner || member?.role === 'editor'
  const applications = applicationsResult.data || []
  const tasks = Array.isArray(project.tasks) ? project.tasks : []
  const completedTasks = tasks.filter((task) => task.done).length
  const progress = tasks.length ? Math.round((completedTasks / tasks.length) * 100) : 0
  const nextStatus = project.status === 'done' ? 'active' : 'done'
  const memberNames = Object.fromEntries(members.map((item) => [
    item.user_id,
    item.profiles?.display_name || `@${item.profiles?.username || ''}`,
  ]))
  const messages = (messagesResult.data || []).reverse()

  let notice = ''
  if (searchParams.team) notice = searchParams.team === 'updated' ? t.teamUpdated : t.teamError
  else if (searchParams.member) notice = searchParams.member === 'removed' ? t.memberRemoved : t.memberRemoveError
  else if (searchParams.assignment) notice = searchParams.assignment === 'updated' ? t.assignmentUpdated : t.assignmentError
  else if (searchParams.task) notice = searchParams.task === 'invalid' ? t.taskTooLong : t.taskError
  else if (searchParams.notes) notice = t.notesError
  else if (searchParams.status) notice = dict.list.statusError
  else if (searchParams.applications === 'accepted') notice = t.applicationAccepted
  else if (searchParams.applications === 'rejected') notice = t.applicationRejected
  else if (searchParams.applications) notice = t.applicationDecisionError

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <Link href="/projects" className="inline-flex min-h-11 items-center rounded-full px-3 text-sm font-medium text-steel hover:bg-paper">
        ← {t.back}
      </Link>

      {notice && <p role="status" aria-live="polite" className="rounded-xl bg-paper p-4 text-sm text-ink">{notice}</p>}

      <section className="card min-w-0 rounded-3xl p-6 sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${
                project.status === 'done' ? 'bg-emerald-100 text-emerald-800' : 'bg-heat/25 text-ink'
              }`}>
                {dict.status[project.status]}
              </span>
              {project.ideas && (
                <Link href={`/ideas/${project.ideas.id}`} className="inline-flex min-h-11 items-center gap-1 rounded-full border border-line bg-paper px-3 text-xs font-medium text-ink hover:border-ink/40">
                  <LightbulbIcon className="h-3 w-3 text-heat-dark" />
                  <span className="max-w-56 truncate">{project.ideas.title}</span>
                </Link>
              )}
            </div>
            <h1 className="mt-3 break-words text-3xl font-extrabold tracking-tight text-ink [overflow-wrap:anywhere]">{project.title}</h1>
            {!isOwner && isMember && (
              <p className="mt-2 text-sm text-steel">
                {dict.memberRoles[member?.role] || dict.memberRoles.viewer}
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {isOwner && (
              <form action={setProjectStatus.bind(null, project.id, nextStatus)}>
                <button className="btn-ghost min-h-11 rounded-full px-4 text-xs">
                  {project.status === 'done' ? t.reopen : t.markDone}
                </button>
              </form>
            )}
            {isOwner && project.status === 'done' && (
              <Link href={`/market/new?proje=${project.id}`} className="btn-heat min-h-11 rounded-full px-4 text-xs">
                <StoreIcon className="h-4 w-4" />
                <span>{t.sell}</span>
              </Link>
            )}
          </div>
        </div>

        {isMember && (
          <Link href={`/projects/${project.id}/studio`} className="group mt-6 flex items-center gap-4 rounded-2xl bg-[#0b1222] p-4 text-white shadow-elevated transition-transform hover:-translate-y-0.5 sm:p-5">
            <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-heat font-mono text-lg font-extrabold text-ink" aria-hidden="true">{'</>'}</span>
            <span className="min-w-0 flex-1">
              <span className="block font-extrabold">{studioT.open}</span>
              <span className="mt-0.5 block text-xs text-slate-300">{studioT.openHint}</span>
            </span>
            <span className="text-heat transition-transform group-hover:translate-x-1" aria-hidden="true">→</span>
          </Link>
        )}

        <StudyBuddyEntry
          href={`/studybuddy?project=${project.id}`}
          title={getServerDict().studyBuddy.entry.cta}
          hint={getServerDict().studyBuddy.entry.project}
          className="mt-4"
        />

        {isMember && <div className="mt-6">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold text-steel">
            <span>{t.progress}</span>
            <span className="font-mono text-ink">{progress}% · {completedTasks}/{tasks.length}</span>
          </div>
          <div
            className="mt-2 h-2.5 overflow-hidden rounded-full bg-paper"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={progress}
            aria-label={t.progress}
          >
            <div className="h-full rounded-full bg-heat transition-all duration-300" style={{ width: `${progress}%` }} />
          </div>
        </div>}
      </section>

      {isPublicListing && (
        <section className="card min-w-0 space-y-4 rounded-3xl p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg font-extrabold text-ink">{t.projectDetails}</h2>
            <Link href={`/u/${project.owner_username}`} className="inline-flex min-h-11 items-center rounded-full bg-paper px-4 text-sm font-semibold text-ink hover:underline">
              {t.projectOwner}: {project.owner_display_name || `@${project.owner_username}`}
            </Link>
          </div>
          <div>
            <h3 className="text-sm font-bold text-ink">{t.rolesLabel}</h3>
            <ul className="mt-2 flex flex-wrap gap-2">
              {project.seeking_roles.map((role) => (
                <li key={role} className="rounded-full bg-heat/25 px-3 py-1 text-xs font-semibold text-ink">{dict.roles[role]}</li>
              ))}
            </ul>
          </div>
          {project.collaboration_skills.length > 0 && (
            <div>
              <h3 className="text-sm font-bold text-ink">{t.skillsLabel}</h3>
              <ul className="mt-2 flex flex-wrap gap-2">
                {project.collaboration_skills.map((skill) => (
                  <li key={skill} className="rounded-full border border-line px-3 py-1 text-xs text-steel">{skill}</li>
                ))}
              </ul>
            </div>
          )}
          {project.time_commitment && (
            <p className="text-sm text-steel">{t.commitment}: {dict.commitments[project.time_commitment]}</p>
          )}
          {project.revenue_share_note && <p className="whitespace-pre-wrap break-words text-sm text-steel [overflow-wrap:anywhere]">{project.revenue_share_note}</p>}
        </section>
      )}

      {isMember && <div className="grid min-w-0 gap-6 lg:grid-cols-2">
        <section className="card min-w-0 rounded-3xl p-5 sm:p-6">
          <h2 className="text-lg font-extrabold text-ink">{t.tasks}</h2>
          <ul className="mt-4 divide-y divide-line">
            {tasks.length === 0 && <li className="py-6 text-center text-sm text-steel">{t.noTasks}</li>}
            {tasks.map((task) => (
              <li key={task.id} className="flex min-w-0 flex-wrap items-center gap-3 py-3">
                {canEdit ? (
                  <form action={toggleTask.bind(null, project.id, task.id)}>
                    <button
                      type="submit"
                      aria-label={t.taskDone}
                      aria-pressed={Boolean(task.done)}
                      className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl border transition-colors ${
                        task.done ? 'border-ink bg-ink text-heat' : 'border-steel/60 hover:border-ink'
                      }`}
                    >
                      {task.done && <CheckIcon className="h-4 w-4" />}
                    </button>
                  </form>
                ) : (
                  <span aria-label={task.done ? t.taskDone : undefined} className={`grid h-8 w-8 shrink-0 place-items-center rounded border ${
                    task.done ? 'border-ink bg-ink text-heat' : 'border-steel/60'
                  }`}>
                    {task.done && <CheckIcon className="h-3.5 w-3.5" />}
                  </span>
                )}
                <span className={`min-w-0 flex-1 break-words text-sm [overflow-wrap:anywhere] ${
                  task.done ? 'text-steel line-through' : 'font-medium text-ink'
                }`}>
                  {task.text}
                  {task.assignee_id && memberNames[task.assignee_id] && (
                    <span className="ml-2 inline-flex rounded-full bg-paper px-2 py-0.5 text-[11px] font-medium text-steel">
                      {memberNames[task.assignee_id]}
                    </span>
                  )}
                </span>
                {canEdit && (
                  <div className="flex w-full flex-wrap items-center gap-2 pl-14 sm:w-auto sm:pl-0">
                    <form action={assignProjectTask.bind(null, project.id, task.id)} className="flex min-w-0 flex-1 items-center gap-2 sm:flex-initial">
                      <label className="sr-only" htmlFor={`assignee-${task.id}`}>{t.assign}</label>
                      <select id={`assignee-${task.id}`} name="assignee_id" defaultValue={task.assignee_id || ''} className="input min-h-11 min-w-0 flex-1 text-xs sm:max-w-40">
                        <option value="">{t.unassigned}</option>
                        {members.map((item) => (
                          <option key={item.user_id} value={item.user_id}>
                            {item.profiles?.display_name || `@${item.profiles?.username}`}
                          </option>
                        ))}
                      </select>
                      <button className="min-h-11 rounded-full border border-line px-3 text-xs font-semibold text-ink">{t.assign}</button>
                    </form>
                    <form action={removeTask.bind(null, project.id, task.id)}>
                      <button className="min-h-11 rounded-full px-3 text-xs text-steel hover:text-red-600">{t.removeTask}</button>
                    </form>
                  </div>
                )}
              </li>
            ))}
          </ul>
          {canEdit ? (
            <form action={addTask.bind(null, project.id)} className="mt-4 flex flex-wrap gap-2 border-t border-line pt-4 sm:flex-nowrap">
              <label className="sr-only" htmlFor="project-task">{t.taskPlaceholder}</label>
              <input id="project-task" name="text" required minLength={1} maxLength={300} placeholder={t.taskPlaceholder} className="input min-w-0 flex-1" />
              <button className="btn min-h-11 shrink-0 rounded-full px-5">{t.addTask}</button>
            </form>
          ) : (
            <p className="mt-4 border-t border-line pt-4 text-xs text-steel">{t.viewerNotice}</p>
          )}
        </section>

        <section className="card min-w-0 rounded-3xl p-5 sm:p-6">
          <h2 className="text-lg font-extrabold text-ink">{t.notes}</h2>
          {canEdit ? (
            <form action={saveNotes.bind(null, project.id)} className="mt-4 space-y-3">
              <label className="sr-only" htmlFor="project-notes">{t.notesPlaceholder}</label>
              <textarea
                id="project-notes"
                name="notes"
                rows={10}
                maxLength={10000}
                defaultValue={project.notes || ''}
                className="input min-h-56 font-mono text-xs leading-relaxed"
                placeholder={t.notesPlaceholder}
              />
              <button className="btn min-h-11 w-full rounded-full">{t.saveNotes}</button>
            </form>
          ) : (
            <p className="mt-4 whitespace-pre-wrap break-words text-sm leading-relaxed text-ink [overflow-wrap:anywhere]">
              {project.notes || t.viewerNotice}
            </p>
          )}
        </section>
      </div>}

      {isMember && <section className="card min-w-0 rounded-3xl p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-extrabold text-ink">{t.collaborators}</h2>
          {isOwner && <span className="rounded-full bg-paper px-3 py-1 text-xs font-semibold text-ink">{dict.memberRoles.owner}</span>}
        </div>
        {membersResult.error ? (
          <p role="alert" className="mt-3 text-sm text-red-700">{dict.list.loadError}</p>
        ) : members.length ? (
          <ul className="mt-4 grid gap-3 sm:grid-cols-2">
            {members.map((item) => (
              <li key={item.user_id} className="flex min-w-0 flex-wrap items-center justify-between gap-3 rounded-2xl border border-line p-3">
                <Link href={`/u/${item.profiles?.username}`} className="inline-flex min-h-11 min-w-0 items-center gap-2 font-semibold text-ink hover:underline">
                  <span className="relative overflow-hidden grid h-8 w-8 shrink-0 place-items-center rounded-full bg-ink text-xs font-bold text-heat">
                    <AvatarFill path={item.profiles?.avatar_path} letter={(item.profiles?.display_name || item.profiles?.username || '?')[0].toUpperCase()} />
                  </span>
                  <span className="min-w-0 break-words">{item.profiles?.display_name || `@${item.profiles?.username}`}</span>
                </Link>
                <div className="flex items-center gap-2">
                  <span className="rounded-full bg-paper px-3 py-1 text-xs text-steel">{dict.memberRoles[item.role]}</span>
                  {isOwner && item.role !== 'owner' && (
                    <form action={removeProjectMember.bind(null, project.id, item.user_id)}>
                      <button className="min-h-11 rounded-full px-3 text-xs font-semibold text-red-700">{t.removeMember}</button>
                    </form>
                  )}
                </div>
              </li>
            ))}
          </ul>
        ) : <p className="mt-3 text-sm text-steel">{t.noMembers}</p>}
      </section>}

      {isOwner ? (
        <section className="card min-w-0 rounded-3xl p-5 sm:p-6">
          <h2 className="text-lg font-extrabold text-ink">{t.teamSettings}</h2>
          <p className="mt-1 text-sm text-steel">{t.ownerOnly}</p>
          <form action={updateProjectCollaboration.bind(null, project.id)} className="mt-4 space-y-4">
            <label className="flex min-h-11 items-center gap-3 text-sm font-semibold text-ink">
              <input type="checkbox" name="open_to_collaborators" defaultChecked={project.open_to_collaborators} className="h-5 w-5 accent-ink" />
              {t.teamOpen}
            </label>
            <fieldset>
              <legend className="text-sm font-semibold text-ink">{t.rolesLabel}</legend>
              <div className="mt-2 flex flex-wrap gap-2">
                {Object.entries(dict.roles).map(([value, label]) => (
                  <label key={value} className={`inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full border border-line px-3 text-xs font-semibold text-ink ${
                    project.seeking_roles.includes(value) ? 'bg-heat/25' : 'bg-white'
                  }`}>
                    <input type="checkbox" name="seeking_roles" value={value} defaultChecked={project.seeking_roles.includes(value)} className="accent-ink" />
                    {label}
                  </label>
                ))}
              </div>
            </fieldset>
            <label className="block text-sm font-semibold text-ink">
              {t.skillsLabel}
              <input name="collaboration_skills" maxLength={1200} defaultValue={project.collaboration_skills.join(', ')} placeholder={t.skillsPlaceholder} className="input mt-1.5" />
            </label>
            <label className="block text-sm font-semibold text-ink">
              {t.commitment}
              <select name="time_commitment" defaultValue={project.time_commitment || 'none'} className="input mt-1.5 min-h-11">
                <option value="none">{t.commitmentNone}</option>
                {Object.entries(dict.commitments).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </select>
            </label>
            <label className="block text-sm font-semibold text-ink">
              {t.revenueShare}
              <textarea name="revenue_share_note" maxLength={1000} rows={3} defaultValue={project.revenue_share_note} placeholder={t.revenueSharePlaceholder} className="input mt-1.5" />
            </label>
            <button className="btn min-h-11 w-full rounded-full">{t.saveTeam}</button>
          </form>
        </section>
      ) : !isMember && project.open_to_collaborators && project.status === 'active' ? (
        <section id="apply" className="card min-w-0 scroll-mt-24 space-y-4 rounded-3xl p-5 sm:p-6">
          <h2 className="text-lg font-extrabold text-ink">{t.applyTitle}</h2>
          {ownApplicationResult.error ? (
            <p role="alert" className="rounded-xl bg-red-50 p-4 text-sm text-red-700">{t.applicationFailed}</p>
          ) : ownApplicationResult.data ? (
            <p role="status" className="rounded-xl bg-paper p-4 text-sm text-ink">
              {ownApplicationResult.data.status === 'pending'
                ? t.applicationPending
                : ownApplicationResult.data.status === 'accepted'
                  ? t.applicationAccepted
                  : t.applicationRejected}
            </p>
          ) : (
            <ProjectApplicationForm projectId={project.id} roles={project.seeking_roles} />
          )}
        </section>
      ) : !isMember ? (
        <p className="rounded-xl bg-paper p-4 text-sm text-steel">{t.teamClosed}</p>
      ) : null}

      {isOwner && (
        <section className="card min-w-0 rounded-3xl p-5 sm:p-6">
          <h2 className="text-lg font-extrabold text-ink">{t.applications}</h2>
          {applicationsResult.error ? (
            <p role="alert" className="mt-3 text-sm text-red-700">{dict.list.loadError}</p>
          ) : applications.length ? (
            <ul className="mt-4 space-y-3">
              {applications.map((application) => (
                <li key={application.id} className="min-w-0 rounded-2xl border border-line p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Link href={`/u/${application.profiles?.username}`} className="min-h-11 inline-flex items-center font-bold text-ink hover:underline">
                      {application.profiles?.display_name || `@${application.profiles?.username}`}
                    </Link>
                    <span className="rounded-full bg-heat/25 px-3 py-1 text-xs font-semibold text-ink">
                      {dict.roles[application.desired_role]}
                    </span>
                  </div>
                  <p className="mt-2 whitespace-pre-wrap break-words text-sm text-steel [overflow-wrap:anywhere]">{application.message}</p>
                  <div className="mt-3 flex flex-wrap items-end gap-3">
                    <form action={respondToProjectApplication.bind(null, project.id, application.id, 'accepted')} className="flex flex-wrap items-end gap-2">
                      <label className="text-xs font-semibold text-ink">
                        {t.memberAccess}
                        <select name="member_role" defaultValue="editor" className="input mt-1 min-h-11">
                          <option value="editor">{dict.memberRoles.editor}</option>
                          <option value="viewer">{dict.memberRoles.viewer}</option>
                        </select>
                      </label>
                      <button className="btn min-h-11 rounded-full px-4">{t.accept}</button>
                    </form>
                    <form action={respondToProjectApplication.bind(null, project.id, application.id, 'rejected')}>
                      <button className="min-h-11 rounded-full border border-line px-4 text-sm font-semibold text-ink">{t.reject}</button>
                    </form>
                  </div>
                </li>
              ))}
            </ul>
          ) : <p className="mt-3 text-sm text-steel">{t.noApplications}</p>}
        </section>
      )}

      {isMember && <section className="card min-w-0 rounded-3xl p-5 sm:p-6">
        <h2 className="text-lg font-extrabold text-ink">{t.activity}</h2>
        {activityResult.error ? (
          <p role="alert" className="mt-3 text-sm text-red-700">{dict.list.loadError}</p>
        ) : activityResult.data?.length ? (
          <ol className="mt-4 space-y-3">
            {activityResult.data.map((event) => (
              <li key={event.id} className="flex min-w-0 flex-wrap items-start gap-2 border-l-2 border-heat pl-3 text-sm">
                <span className="font-semibold text-ink">{event.profiles?.display_name || `@${event.profiles?.username || ''}`}</span>
                <span className="text-steel">{dict.activity[event.action] || event.action}</span>
                {event.details && <span className="min-w-0 break-words text-steel [overflow-wrap:anywhere]">{event.details}</span>}
                <time className="ml-auto shrink-0 text-xs text-steel" dateTime={event.created_at}>
                  <LocalTime value={event.created_at} mode="datetime" />
                </time>
              </li>
            ))}
          </ol>
        ) : <p className="mt-3 text-sm text-steel">{t.noActivity}</p>}
      </section>}

      {isMember && <ProjectChat
        projectId={project.id}
        currentUserId={user.id}
        initialMessages={messages}
        initialLoadError={Boolean(messagesResult.error)}
      />}
    </div>
  )
}
