'use client'
import { SearchIcon } from './Icons'

export default function CommandPaletteTrigger({ label }) {
  return (
    <button
      type="button"
      onClick={() => window.dispatchEvent(new Event('dartelm:open-cmd'))}
      className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-full p-2 text-steel hover:bg-paper hover:text-ink lg:hidden"
      aria-label={label}
    >
      <SearchIcon className="h-4 w-4" />
    </button>
  )
}
