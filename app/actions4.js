'use server'
import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const TAG_PATTERN = /^[\p{L}\p{N}][\p{L}\p{N} .+#-]*$/u

async function ctx() {
  const s = createClient()
  const { data: { user }, error } = await s.auth.getUser()
  if (error) console.error('Project action auth check failed:', error)
  if (!user) redirect('/login')
  return { s, user }
}

function validId(id) {
  return typeof id === 'string' && UUID_PATTERN.test(id)
}

function formText(formData, name) {
  const value = formData.get(name)
  return typeof value === 'string' ? value : null
}

async function mutateTask(projectId, action, taskId = null, text = null) {
  const { s } = await ctx()
  if (!validId(projectId) || (taskId !== null && !validId(taskId))) redirect('/projects?error=project')
  const { error } = await s.rpc('modify_project_task', {
    p_project_id: projectId,
    p_action: action,
    p_task_id: taskId,
    p_text: text,
    p_assignee_id: null,
  })
  if (error) {
    console.error('Project task mutation failed:', error)
    redirect(`/projects/${projectId}?task=failed`)
  }
  revalidatePath(`/projects/${projectId}`)
  revalidatePath('/projects')
}

export async function createProject(formData) {
  const { s, user } = await ctx()
  const rawTitle = formText(formData, 'title')
  const title = rawTitle?.trim() || ''
  if (title.length < 3 || title.length > 120) redirect('/projects?error=title')
  const { data, error } = await s.from('projects')
    .insert({ owner_id: user.id, title })
    .select('id')
    .single()
  if (error || !data) {
    if (error) console.error('Project creation failed:', error)
    redirect('/projects?error=create')
  }
  redirect(`/projects/${data.id}`)
}

export async function createProjectFromIdea(ideaId, title) {
  const { s, user } = await ctx()
  const cleanTitle = typeof title === 'string' ? title.trim() : ''
  if (!validId(ideaId) || cleanTitle.length < 3 || cleanTitle.length > 120) {
    redirect('/projects?error=project')
  }
  const { data: idea, error: ideaError } = await s.from('ideas')
    .select('id')
    .eq('id', ideaId)
    .eq('author_id', user.id)
    .maybeSingle()
  if (ideaError || !idea) {
    if (ideaError) console.error('Project idea ownership check failed:', ideaError)
    redirect('/projects?error=project')
  }
  const { data, error } = await s.from('projects')
    .insert({ owner_id: user.id, idea_id: ideaId, title: cleanTitle })
    .select('id')
    .single()
  if (error || !data) {
    if (error) console.error('Project from idea creation failed:', error)
    redirect('/projects?error=create')
  }
  const { error: updateError } = await s.from('ideas')
    .update({ status: 'building' })
    .eq('id', ideaId)
    .eq('author_id', user.id)
  if (updateError) console.error('Could not mark source idea as in progress:', updateError)
  revalidatePath(`/ideas/${ideaId}`)
  redirect(`/projects/${data.id}`)
}

export async function saveNotes(projectId, formData) {
  const { s } = await ctx()
  if (!validId(projectId)) redirect('/projects?error=project')
  const notes = formText(formData, 'notes')
  if (notes === null) redirect(`/projects/${projectId}?notes=invalid`)
  if (notes.length > 10000) redirect(`/projects/${projectId}?notes=invalid`)
  const { error } = await s.rpc('save_project_notes', {
    p_project_id: projectId,
    p_notes: notes,
  })
  if (error) {
    console.error('Project notes save failed:', error)
    redirect(`/projects/${projectId}?notes=failed`)
  }
  revalidatePath(`/projects/${projectId}`)
}

export async function addTask(projectId, formData) {
  const rawText = formText(formData, 'text')
  if (rawText === null) redirect(`/projects/${projectId}?task=invalid`)
  const text = rawText.trim()
  if (text.length < 1 || text.length > 300) redirect(`/projects/${projectId}?task=invalid`)
  return mutateTask(projectId, 'add', null, text)
}

export async function toggleTask(projectId, taskId) {
  return mutateTask(projectId, 'toggle', taskId)
}

export async function removeTask(projectId, taskId) {
  return mutateTask(projectId, 'remove', taskId)
}

export async function setProjectStatus(projectId, status) {
  const { s } = await ctx()
  if (!validId(projectId) || !['active', 'done'].includes(status)) redirect('/projects?error=project')
  const { data, error } = await s.rpc('set_project_status', {
    p_project_id: projectId,
    p_status: status,
  })
  if (error || !data) {
    if (error) console.error('Project status update failed:', error)
    redirect(`/projects/${projectId}?status=failed`)
  }
  revalidatePath(`/projects/${projectId}`)
  revalidatePath('/projects')
}

export async function updateProfile(formData) {
  const { s, user } = await ctx()
  const rawDisplayName = formText(formData, 'display_name')
  const rawBio = formText(formData, 'bio')
  const rawSkills = formText(formData, 'skills')
  const rawPortfolioLinks = formText(formData, 'portfolio_links')
  if ([rawDisplayName, rawBio, rawSkills, rawPortfolioLinks].some((value) => value === null)) {
    redirect('/settings?error=profile')
  }
  const displayName = rawDisplayName.trim()
  const bio = rawBio.trim()
  const skills = rawSkills
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean)
  const portfolioLinks = rawPortfolioLinks
    .split(/\r?\n/)
    .map((item) => item.trim())
    .filter(Boolean)
  const collaborationOpen = formData.get('collaboration_open') === 'on'
  if (
    displayName.length > 60 ||
    bio.length > 300 ||
    skills.length > 20 ||
    skills.some((skill) => skill.length > 50 || !TAG_PATTERN.test(skill)) ||
    portfolioLinks.length > 10 ||
    portfolioLinks.some((link) => {
      try {
        const url = new URL(link)
        return url.protocol !== 'https:' || !url.hostname || url.username || url.password || link.length > 2048
      } catch {
        return true
      }
    })
  ) redirect('/settings?error=profile')

  const { data, error } = await s.rpc('update_creator_profile', {
    p_display_name: displayName,
    p_bio: bio,
    p_skills: skills,
    p_collaboration_open: collaborationOpen,
    p_portfolio_links: portfolioLinks,
  })
  if (error || !data) {
    if (error) console.error('Profile collaboration update failed:', error)
    redirect('/settings?error=profile')
  }
  const { data: profile } = await s.from('profiles').select('username').eq('id', user.id).maybeSingle()
  if (profile?.username) revalidatePath(`/u/${profile.username}`)
  revalidatePath('/settings')
  revalidatePath('/find-team')
  revalidatePath('/', 'layout')
  redirect('/settings?kaydedildi=1')
}
