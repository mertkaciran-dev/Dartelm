import { PixelCloudsBackdrop } from './SkyClouds'

export default function PageBanner({ title, subtitle, icon: Icon, action, children }) {
  return (
    <section className="relative overflow-hidden rounded-3xl border border-line/70 bg-gradient-to-br from-[#66ACF6]/25 via-[#89C3FA]/15 to-white p-6 shadow-soft sm:p-8">
      <div className="pointer-events-none opacity-55">
        <PixelCloudsBackdrop />
      </div>
      <div className="relative z-10 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="flex items-center gap-2.5 text-3xl font-extrabold tracking-tight text-ink sm:text-4xl">
            {Icon && (
              <span className="grid h-10 w-10 place-items-center rounded-2xl bg-white shadow-sm ring-1 ring-line/60">
                <Icon className="h-5 w-5 text-heat-dark" />
              </span>
            )}
            <span>{title}</span>
          </h1>
          {subtitle && <p className="mt-2 max-w-2xl text-sm leading-relaxed text-steel sm:text-base">{subtitle}</p>}
        </div>
        {action && <div className="shrink-0">{action}</div>}
      </div>
      {children && <div className="relative z-10 mt-5">{children}</div>}
    </section>
  )
}
