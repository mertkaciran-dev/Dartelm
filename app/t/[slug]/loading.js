import { getServerDict } from '@/lib/i18n-server'

export default function CommunityLoading() {
  const label = getServerDict().community.loading
  return (
    <div role="status" aria-label={label} className="mx-auto max-w-6xl animate-pulse space-y-6">
      <span className="sr-only">{label}</span>
      <div className="h-64 rounded-3xl bg-paper" />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_19rem]">
        <div className="h-[40rem] rounded-2xl bg-paper" />
        <div className="h-80 rounded-2xl bg-paper" />
      </div>
    </div>
  )
}
