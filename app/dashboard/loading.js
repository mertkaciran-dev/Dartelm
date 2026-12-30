import { getServerDict } from '@/lib/i18n-server'

export default function PanelLoading() {
  const label = getServerDict().auth.panel.loading

  return (
    <div role="status" aria-label={label} className="mx-auto max-w-4xl animate-pulse rounded-3xl border border-line bg-ink p-6 sm:p-10">
      <span className="sr-only">{label}</span>
      <div className="h-4 w-24 rounded-full bg-white/15" />
      <div className="mt-6 h-9 max-w-md rounded-xl bg-white/15" />
      <div className="mt-4 h-4 max-w-xl rounded-full bg-white/10" />
      <div className="mt-8 flex flex-col gap-3 sm:flex-row">
        <div className="h-11 w-full rounded-full bg-white/15 sm:w-48" />
        <div className="h-11 w-full rounded-full bg-white/10 sm:w-48" />
      </div>
    </div>
  )
}
