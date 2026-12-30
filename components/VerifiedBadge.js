// Dartelm's own badge: an eight-point star in the brand colours.
// "official" = gold star (Dartelm's own accounts), "verified" = navy star.
// The badge value comes only from profiles.badge, which users cannot set themselves.
import { badgeLabel } from '@/lib/badge-labels'
import VerifiedBadgeIcon from './VerifiedBadgeIcon'

export { badgeLabel }

// Without a lang prop the icon reads the visitor's language on the client.
export default function VerifiedBadge(props) {
  if (props.badge !== 'official' && props.badge !== 'verified') return null
  return <VerifiedBadgeIcon {...props} />
}

export function BadgePill({ badge, lang = 'en' }) {
  if (badge !== 'official' && badge !== 'verified') return null
  const official = badge === 'official'
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-bold shadow-sm ${
        official ? 'border-heat bg-heat/10 text-ink' : 'border-ink/20 bg-paper text-ink'
      }`}
    >
      <VerifiedBadge badge={badge} lang={lang} className="h-3.5 w-3.5" />
      {badgeLabel(badge, lang, true)}
    </span>
  )
}
