import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { getServerDict } from '@/lib/i18n-server'
import { getPageMetadata } from '@/lib/seo'
import TeamStudio from '@/components/TeamStudio'

export const dynamic = 'force-dynamic'

export function generateMetadata({ params }) {
  return getPageMetadata('project', {
    title: getServerDict().studio.title,
    path: `/projects/${encodeURIComponent(params.id)}/studio`,
    robots: { index: false, follow: false },
  })
}

export default async function StudioPage({ params }) {
  const supabase = createClient()
  const s = getServerDict().studio
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: isMember, error: memberError } = await supabase.rpc('is_project_member', { p_project_id: params.id })
  if (memberError) console.error('Studio membership check failed:', memberError)
  if (!isMember) {
    return (
      <div className="mx-auto max-w-xl py-10 text-center">
        <h1 className="text-2xl font-extrabold text-ink">{s.title}</h1>
        <p className="mt-3 text-sm text-steel">{s.membersOnly}</p>
        <Link href={`/projects/${params.id}`} className="btn mt-6 min-h-11 rounded-full px-5">{s.back}</Link>
      </div>
    )
  }

  const [projectResult, filesResult] = await Promise.all([
    supabase.from('projects').select('id,title').eq('id', params.id).maybeSingle(),
    supabase.from('project_files').select('id,path,content,updated_at,updated_by').eq('project_id', params.id).order('path'),
  ])
  if (projectResult.error) console.error('Studio project lookup failed:', projectResult.error)
  if (filesResult.error) console.error('Studio files lookup failed:', filesResult.error)
  if (!projectResult.data) notFound()

  return (
    <TeamStudio
      projectId={params.id}
      projectTitle={projectResult.data.title}
      userId={user.id}
      initialFiles={filesResult.data || []}
      loadError={Boolean(filesResult.error)}
    />
  )
}
