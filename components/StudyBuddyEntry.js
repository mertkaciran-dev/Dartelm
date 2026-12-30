import Link from 'next/link'
import { SparklesIcon } from './Icons'

// Link card that opens StudyBuddy AI with a project or idea as study context.
export default function StudyBuddyEntry({ href, title, hint, className = '' }) {
  return (
    <Link href={href} className={`group flex items-center gap-4 rounded-2xl border border-heat/40 bg-gradient-to-r from-heat/15 via-white to-white p-4 transition-transform hover:-translate-y-0.5 sm:p-5 ${className}`}>
      <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-ink text-heat" aria-hidden="true">
        <SparklesIcon className="h-6 w-6" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-extrabold text-ink">{title}</span>
        <span className="mt-0.5 block text-xs text-steel">{hint}</span>
      </span>
      <span className="text-heat-dark transition-transform group-hover:translate-x-1" aria-hidden="true">→</span>
    </Link>
  )
}
