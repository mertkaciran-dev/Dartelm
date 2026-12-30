// Loads a project or idea the learner can see, as short study context for StudyBuddy.
// Row level security decides visibility: the caller passes its own Supabase client.
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

const short = (value, max) => String(value == null ? '' : value).replace(/\s+/g, ' ').trim().slice(0, max)

async function studioFiles(supabase, projectId, fileId) {
  try {
    const { data, error } = await supabase
      .from('project_files')
      .select('id,path,content')
      .eq('project_id', projectId)
      .order('path')
      .limit(120)
    if (error || !Array.isArray(data)) return { files: [], file: null }
    const files = data.map((f) => ({ id: f.id, path: short(f.path, 160) }))
    const picked = fileId && UUID.test(String(fileId)) ? data.find((f) => f.id === fileId) : null
    return { files, file: picked ? { id: picked.id, path: short(picked.path, 160), content: String(picked.content || '').slice(0, 6000) } : null }
  } catch {
    return { files: [], file: null }
  }
}

export async function loadStudyContext(supabase, type, id, fileId) {
  if (!['project', 'idea'].includes(type) || !UUID.test(String(id || ''))) return null
  if (type === 'project') {
    const { data, error } = await supabase
      .from('projects')
      .select('id,title,notes,tasks,seeking_roles,collaboration_skills')
      .eq('id', id)
      .maybeSingle()
    if (error) console.error('StudyBuddy project context failed:', error.code)
    if (!data) return null
    const tasks = (Array.isArray(data.tasks) ? data.tasks : []).filter((t) => t && t.text && !t.done).slice(0, 8).map((t) => short(t.text, 120))
    const { files, file } = await studioFiles(supabase, data.id, fileId)
    const lines = [
      `Project: ${short(data.title, 150)}`,
      data.notes ? `Notes: ${short(data.notes, 500)}` : '',
      Array.isArray(data.seeking_roles) && data.seeking_roles.length ? `Roles needed: ${data.seeking_roles.slice(0, 8).join(', ')}` : '',
      Array.isArray(data.collaboration_skills) && data.collaboration_skills.length ? `Skills: ${data.collaboration_skills.slice(0, 12).join(', ')}` : '',
      tasks.length ? `Open tasks: ${tasks.join('; ')}` : '',
      files.length ? `Studio files: ${files.slice(0, 40).map((f) => f.path).join(', ')}` : '',
    ].filter(Boolean)
    let text = lines.join('\n').slice(0, 1800)
    if (file) text += `\nThe learner has opened the studio file ${file.path}:\n<file>\n${file.content}\n</file>`
    return { kind: 'project', id: data.id, title: short(data.title, 150), text, files, file: file ? { id: file.id, path: file.path } : null }
  }
  const { data, error } = await supabase.from('ideas').select('id,title,description,category,status').eq('id', id).maybeSingle()
  if (error) console.error('StudyBuddy idea context failed:', error.code)
  if (!data) return null
  const lines = [
    `Idea: ${short(data.title, 150)}`,
    data.category ? `Category: ${short(data.category, 60)}` : '',
    data.status ? `Status: ${short(data.status, 30)}` : '',
    data.description ? `Description: ${short(data.description, 900)}` : '',
  ].filter(Boolean)
  return { kind: 'idea', id: data.id, title: short(data.title, 150), text: lines.join('\n').slice(0, 1500), files: [], file: null }
}

// The signed-in learner's own projects and ideas, for the context picker.
export async function loadMyWork(supabase, userId) {
  if (!userId) return { projects: [], ideas: [] }
  const [members, ideas] = await Promise.all([
    supabase
      .from('project_members')
      .select('projects!project_members_project_id_fkey(id,title,status)')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(20),
    supabase.from('ideas').select('id,title').eq('author_id', userId).order('created_at', { ascending: false }).limit(20),
  ])
  const projects = (members.data || []).map((m) => m.projects).filter((p) => p && p.id).map((p) => ({ id: p.id, title: short(p.title, 100) }))
  return { projects, ideas: (ideas.data || []).map((i) => ({ id: i.id, title: short(i.title, 100) })) }
}
