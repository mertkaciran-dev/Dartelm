import { getServerDict } from '@/lib/i18n-server'

export default function SellerDashboardLoading() {
  const label = getServerDict().market.seller.title
  return (
    <div role="status" aria-label={label} className="mx-auto max-w-6xl animate-pulse space-y-6">
      <span className="sr-only">{label}</span>
      <div className="h-24 rounded-3xl bg-paper" />
      <div className="grid gap-4 sm:grid-cols-3">{Array.from({ length: 3 }, (_, i) => <div key={i} className="h-24 rounded-2xl bg-paper" />)}</div>
      <div className="h-72 rounded-2xl bg-paper" />
    </div>
  )
}
