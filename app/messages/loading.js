import { getServerDict } from '@/lib/i18n-server'

export default function MessagesLoading() {
  const label = getServerDict().messages.loading

  return (
    <div role="status" aria-label={label} className="mx-auto max-w-5xl animate-pulse">
      <span className="sr-only">{label}</span>
      <div className="h-9 w-40 rounded-xl bg-paper" />
      <div className="mt-2 h-4 w-64 rounded-full bg-paper" />
      <div className="mt-6 grid gap-4 lg:grid-cols-[19rem_minmax(0,1fr)]">
        <div className="h-[30rem] rounded-2xl bg-paper" />
        <div className="hidden h-[30rem] rounded-2xl bg-paper lg:block" />
      </div>
    </div>
  )
}
