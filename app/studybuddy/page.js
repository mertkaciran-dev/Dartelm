import { createClient } from '@/lib/supabase/server'
import { getPageMetadata } from '@/lib/seo'
import { aiConfigured } from '@/lib/studybuddy-ai'
import { loadMyWork, loadStudyContext } from '@/lib/studybuddy-context'
import StudyBuddy from '@/components/StudyBuddy'
import { DEMO_WORK, demoEnabled } from '@/lib/studybuddy-demo'

export const dynamic = 'force-dynamic'

export function generateMetadata() {
  return getPageMetadata('studybuddy', { path: '/studybuddy' })
}

export default async function StudyBuddyPage({ searchParams }) {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()

  const fileId = typeof searchParams?.file === 'string' ? searchParams.file : null
  let context = null
  if (searchParams?.project) context = await loadStudyContext(supabase, 'project', searchParams.project, fileId)
  else if (searchParams?.idea) context = await loadStudyContext(supabase, 'idea', searchParams.idea)

  const topic = typeof searchParams?.topic === 'string' ? searchParams.topic.slice(0, 200) : ''
  const tab = ['ask', 'quiz', 'cards', 'plan'].includes(searchParams?.tab) ? searchParams.tab : 'ask'
  // Preview deployments only: ?demo=1 shows the signed-in screens with sample answers.
  const demo = demoEnabled() && searchParams?.demo === '1'
  const myWork = demo ? DEMO_WORK : user ? await loadMyWork(supabase, user.id) : { projects: [], ideas: [] }

  return (
    <StudyBuddy
      demo={demo}
      signedIn={demo || Boolean(user)}
      aiReady={demo || aiConfigured()}
      initialTab={tab}
      context={context ? { kind: context.kind, id: context.id, title: context.title, files: context.files, file: context.file } : null}
      myWork={myWork}
      initialTopic={topic || (context ? context.title : '')}
    />
  )
}
