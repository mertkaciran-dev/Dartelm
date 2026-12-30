import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import PageBanner from '@/components/PageBanner'
import LocalTime from '@/components/LocalTime'
import { createClient } from '@/lib/supabase/server'
import { getServerDict } from '@/lib/i18n-server'
import { getPageMetadata } from '@/lib/seo'

export const dynamic = 'force-dynamic'

const PAGE_SIZE = 50

export function generateMetadata() {
  const t = getServerDict().admin
  return getPageMetadata('adminReports', {
    path: '/admin/reports',
    title: t.title,
    description: t.description,
    robots: { index: false, follow: false },
  })
}

// Access is enforced in the database: is_admin() reads admin_users (no user can write it),
// reports RLS only lets admins read other people's reports, and admin_list_reports
// refuses non-admins. This page only adds a friendly 404 for everyone else.
export default async function AdminReportsPage({ searchParams = {} }) {
  const supabase = createClient()
  const t = getServerDict().admin
  const { data: { user }, error: authError } = await supabase.auth.getUser()
  if (authError) console.error('Admin reports auth check failed:', authError)
  if (!user) redirect('/login')

  const { data: isAdmin, error: adminError } = await supabase.rpc('is_admin')
  if (adminError) console.error('Admin check failed:', adminError)
  if (!isAdmin) notFound()

  const before = typeof searchParams.once === 'string' && !Number.isNaN(Date.parse(searchParams.once))
    ? searchParams.once
    : null
  const { data: reports, error } = await supabase.rpc('admin_list_reports', {
    p_limit: PAGE_SIZE,
    p_before: before,
  })
  if (error) console.error('Admin report list failed:', error)
  const rows = reports || []
  const last = rows.length === PAGE_SIZE ? rows[rows.length - 1] : null

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <PageBanner title={t.title} subtitle={t.intro} />
      <section className="card overflow-x-auto rounded-3xl p-4 sm:p-6">
        {error ? (
          <p role="alert" className="text-sm text-red-700">{t.loadError}</p>
        ) : rows.length === 0 ? (
          <p className="text-sm text-steel">{t.empty}</p>
        ) : (
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead>
              <tr className="border-b border-line text-xs uppercase tracking-wider text-steel">
                <th className="py-2 pr-4 font-bold">{t.columns.date}</th>
                <th className="py-2 pr-4 font-bold">{t.columns.type}</th>
                <th className="py-2 pr-4 font-bold">{t.columns.reporter}</th>
                <th className="py-2 pr-4 font-bold">{t.columns.target}</th>
                <th className="py-2 font-bold">{t.columns.reason}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((report) => (
                <tr key={report.id} className="border-b border-line/60 align-top">
                  <td className="whitespace-nowrap py-3 pr-4 text-steel"><LocalTime value={report.created_at} mode="datetime" /></td>
                  <td className="py-3 pr-4"><span className="tag">{t.types[report.target_type] || report.target_type}</span></td>
                  <td className="py-3 pr-4">
                    {report.reporter_username
                      ? <Link href={`/u/${encodeURIComponent(report.reporter_username)}`} className="font-semibold text-ink hover:underline">@{report.reporter_username}</Link>
                      : <span className="text-steel">{t.unknownUser}</span>}
                  </td>
                  <td className="py-3 pr-4">
                    {report.target_username
                      ? <Link href={`/u/${encodeURIComponent(report.target_username)}`} className="font-semibold text-ink hover:underline">@{report.target_username}</Link>
                      : <span className="font-mono text-xs text-steel">{report.target_id}</span>}
                  </td>
                  <td className="max-w-md whitespace-pre-wrap break-words py-3 text-ink [overflow-wrap:anywhere]">{report.reason}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <div className="mt-4 flex flex-wrap gap-3 text-sm">
          {before ? <Link href="/admin/reports" className="pill">{t.newest}</Link> : null}
          {last ? <Link href={`/admin/reports?once=${encodeURIComponent(last.created_at)}`} className="pill">{t.older}</Link> : null}
        </div>
      </section>
    </div>
  )
}
