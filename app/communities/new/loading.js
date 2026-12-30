import { getServerDict } from '@/lib/i18n-server'

export default function CreateCommunityLoading() {
  const label = getServerDict().community.loading
  return (
    <div role="status" aria-label={label} className="mx-auto max-w-3xl animate-pulse space-y-6">
      <span className="sr-only">{label}</span>
      <div className="h-32 rounded-3xl bg-paper" />
      <div className="h-[34rem] rounded-3xl bg-paper" />
    </div>
  )
}
