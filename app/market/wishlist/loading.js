import { getServerDict } from '@/lib/i18n-server'

export default function ProductWishlistLoading() {
  const label = getServerDict().market.wishlist.title
  return (
    <div role="status" aria-label={label} className="mx-auto max-w-6xl animate-pulse space-y-6">
      <span className="sr-only">{label}</span>
      <div className="h-16 rounded-2xl bg-paper" />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{Array.from({ length: 6 }, (_, i) => <div key={i} className="h-64 rounded-2xl bg-paper" />)}</div>
    </div>
  )
}
