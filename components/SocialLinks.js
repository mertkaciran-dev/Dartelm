const LINKS = [
  {
    label: 'TikTok',
    href: 'https://www.tiktok.com/@dartelmofficial',
    icon: (
      <>
        <path d="M14 3v11.5a3.5 3.5 0 1 1-3.5-3.5" />
        <path d="M14 3c.5 2.6 2.4 4.5 5 4.8" />
      </>
    ),
  },
  {
    label: 'Instagram',
    href: 'https://www.instagram.com/dartelmofficial/',
    icon: (
      <>
        <rect x="3" y="3" width="18" height="18" rx="5" />
        <circle cx="12" cy="12" r="4" />
        <path d="M17.5 6.5h.01" />
      </>
    ),
  },
  {
    label: 'X',
    href: 'https://x.com/dartelmofficial/',
    icon: <path d="M5 4l14 16M19 4L5 20" />,
  },
  {
    label: 'LinkedIn',
    href: 'https://www.linkedin.com/in/dartelm-offıcıal/',
    icon: (
      <>
        <rect x="3" y="3" width="18" height="18" rx="3" />
        <path d="M8 10.5V17M8 7.5v.01M12 17v-6.5M12 13.5a2.5 2.5 0 0 1 5 0V17" />
      </>
    ),
  },
]

export default function SocialLinks() {
  return (
    <div className="mt-5 flex items-center gap-2">
      {LINKS.map((link) => (
        <a
          key={link.label}
          href={link.href}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`DARTELM ${link.label}`}
          title={link.label}
          className="grid h-11 w-11 place-items-center rounded-full border border-line bg-white text-steel transition-colors hover:border-ink/40 hover:text-ink"
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4" aria-hidden="true">
            {link.icon}
          </svg>
        </a>
      ))}
    </div>
  )
}
