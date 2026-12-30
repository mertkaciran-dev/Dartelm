'use server'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { isRateLimited } from '@/lib/rate-limit'

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const TAG_PATTERN = /^[\p{L}\p{N}][\p{L}\p{N} .+#-]*$/u
const ROLES = ['frontend', 'backend', 'design', 'marketing', 'product', 'other']

async function getUser(supabase) {
  const { data: { user }, error } = await supabase.auth.getUser()
  if (error) console.error('Collaboration action auth check failed:', error)
  if (!user) redirect('/login')
  return user
}

function parseTags(raw, maxCount = 20) {
  if (typeof raw !== 'string' || raw.length > 1200) return null
  const tags = raw.split(',').map((item) => item.trim()).filter(Boolean)
  if (tags.length > maxCount || tags.some((tag) => tag.length > 50 || !TAG_PATTERN.test(tag))) return null
  return [...new Set(tags)]
}

export async function updateProjectCollaboration(projectId, formData) {
  const supabase = createClient()
  await getUser(supabase)
  if (typeof projectId !== 'string' || !UUID_PATTERN.test(projectId)) {
    redirect('/projects?error=project')
  }
  const open = formData.get('open_to_collaborators') === 'on'
  const rawRoles = formData.getAll('seeking_roles')
  if (rawRoles.some((role) => typeof role !== 'string')) redirect(`/projects/${projectId}?team=invalid`)
  const roles = [...new Set(rawRoles)]
  const rawSkills = formData.get('collaboration_skills')
  const commitmentValue = formData.get('time_commitment')
  const rawRevenueShareNote = formData.get('revenue_share_note')
  if ([rawSkills, commitmentValue, rawRevenueShareNote].some((value) => typeof value !== 'string')) {
    redirect(`/projects/${projectId}?team=invalid`)
  }
  const skills = parseTags(rawSkills, 20)
  const commitment = commitmentValue === 'none' ? null : commitmentValue
  const revenueShareNote = rawRevenueShareNote.trim()
  if (
    roles.length > 10 ||
    roles.some((role) => !ROLES.includes(role)) ||
    !skills ||
    (open && roles.length === 0) ||
    ![null, '1-5', '5-10', '10+'].includes(commitment) ||
    revenueShareNote.length > 1000
  ) redirect(`/projects/${projectId}?team=invalid`)

  const { data, error } = await supabase.rpc('update_project_collaboration_settings', {
    p_project_id: projectId,
    p_open: open,
    p_roles: roles,
    p_skills: skills,
    p_time_commitment: commitment,
    p_revenue_share_note: revenueShareNote,
  })
  if (error || !data) {
    if (error) console.error('Project collaboration settings update failed:', error)
    redirect(`/projects/${projectId}?team=failed`)
  }
  revalidatePath('/find-team')
  revalidatePath(`/projects/${projectId}`)
  redirect(`/projects/${projectId}?team=updated`)
}

export async function applyToProject(projectId, formData) {
  const supabase = createClient()
  await getUser(supabase)
  if (typeof projectId !== 'string' || !UUID_PATTERN.test(projectId)) {
    return { error: 'invalid_request' }
  }
  const desiredRole = formData.get('desired_role')
  const rawMessage = formData.get('message')
  if (typeof desiredRole !== 'string' || typeof rawMessage !== 'string') {
    return { error: 'invalid_application' }
  }
  const message = rawMessage.trim()
  if (!ROLES.includes(desiredRole) || message.length < 10 || message.length > 2000) {
    return { error: 'invalid_application' }
  }
  const { error } = await supabase.rpc('create_project_application', {
    p_project_id: projectId,
    p_desired_role: desiredRole,
    p_message: message,
  })
  if (error) {
    if (error.code === '23505') return { error: 'already_applied' }
    console.error('Project collaboration application failed:', error)
    return { error: 'application_failed' }
  }
  revalidatePath(`/projects/${projectId}`)
  revalidatePath('/find-team')
  return { ok: true }
}

export async function respondToProjectApplication(projectId, applicationId, decision, formData) {
  const supabase = createClient()
  await getUser(supabase)
  if (
    typeof projectId !== 'string' ||
    !UUID_PATTERN.test(projectId) ||
    typeof applicationId !== 'string' ||
    !UUID_PATTERN.test(applicationId) ||
    !['accepted', 'rejected'].includes(decision)
  ) redirect(`/projects/${projectId}?applications=failed`)
  const rawRole = decision === 'accepted' ? formData.get('member_role') : null
  if (decision === 'accepted' && typeof rawRole !== 'string') {
    redirect(`/projects/${projectId}?applications=failed`)
  }
  const role = rawRole
  if (decision === 'accepted' && !['editor', 'viewer'].includes(role)) {
    redirect(`/projects/${projectId}?applications=failed`)
  }
  const { data, error } = await supabase.rpc('respond_project_application', {
    p_application_id: applicationId,
    p_decision: decision,
    p_member_role: role,
  })
  if (error || !data) {
    if (error) console.error('Project application decision failed:', error)
    redirect(`/projects/${projectId}?applications=failed`)
  }
  revalidatePath(`/projects/${projectId}`)
  revalidatePath('/projects')
  revalidatePath('/find-team')
  redirect(`/projects/${projectId}?applications=${decision}`)
}

export async function removeProjectMember(projectId, userId) {
  const supabase = createClient()
  await getUser(supabase)
  if (
    typeof projectId !== 'string' ||
    !UUID_PATTERN.test(projectId) ||
    typeof userId !== 'string' ||
    !UUID_PATTERN.test(userId)
  ) redirect('/projects?error=project')
  const { data, error } = await supabase.rpc('remove_project_member', {
    p_project_id: projectId,
    p_user_id: userId,
  })
  if (error || !data) {
    if (error) console.error('Project member removal failed:', error)
    redirect(`/projects/${projectId}?member=failed`)
  }
  revalidatePath(`/projects/${projectId}`)
  revalidatePath('/projects')
  revalidatePath('/find-team')
  redirect(`/projects/${projectId}?member=removed`)
}

export async function assignProjectTask(projectId, taskId, formData) {
  const supabase = createClient()
  await getUser(supabase)
  if (
    typeof projectId !== 'string' ||
    !UUID_PATTERN.test(projectId) ||
    typeof taskId !== 'string' ||
    !UUID_PATTERN.test(taskId)
  ) redirect('/projects?error=project')
  const rawAssignee = String(formData.get('assignee_id') || '')
  const assigneeId = rawAssignee || null
  if (assigneeId && !UUID_PATTERN.test(assigneeId)) redirect(`/projects/${projectId}?assignment=failed`)
  const { error } = await supabase.rpc('modify_project_task', {
    p_project_id: projectId,
    p_action: 'assign',
    p_task_id: taskId,
    p_text: null,
    p_assignee_id: assigneeId,
  })
  if (error) {
    console.error('Project task assignment failed:', error)
    redirect(`/projects/${projectId}?assignment=failed`)
  }
  revalidatePath(`/projects/${projectId}`)
  redirect(`/projects/${projectId}?assignment=updated`)
}

export async function sendProjectMessage(projectId, body) {
  const supabase = createClient()
  const user = await getUser(supabase)
  if (typeof projectId !== 'string' || !UUID_PATTERN.test(projectId) || typeof body !== 'string') {
    return { error: 'invalid_request' }
  }
  const message = body.trim()
  if (message.length < 1 || message.length > 4000) return { error: 'invalid_message' }
  const { data, error } = await supabase
    .from('project_messages')
    .insert({ project_id: projectId, author_id: user.id, body: message })
    .select('id,project_id,author_id,body,created_at,profiles!project_messages_author_id_fkey(username,display_name,avatar_path)')
    .single()
  if (error || !data) {
    if (error) console.error('Project message send failed:', error)
    return { error: isRateLimited(error) ? 'rate_limited' : 'send_failed' }
  }
  revalidatePath(`/projects/${projectId}`)
  return { message: data }
}
