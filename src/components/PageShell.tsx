import type { ReactNode } from "react"

/* Gabarit des pages internes : halo discret, libellé accent,
   titre serré, chapeau. */
export function PageShell({
  kicker,
  title,
  lead,
  children,
}: {
  kicker: string
  title: string
  lead?: string
  children: ReactNode
}) {
  return (
    <div className="relative mx-auto max-w-6xl px-5 pt-[64px] sm:px-8">
      <div
        className="glow-section inset-x-0 top-0 h-[360px]"
        aria-hidden="true"
      />
      <header className="relative border-b border-border/70 py-14 sm:py-18">
        <span className="enter eyebrow block">{kicker}</span>
        <h1
          className="display enter mt-3 text-4xl sm:text-5xl"
          style={{ animationDelay: "80ms" }}
        >
          {title}
        </h1>
        {lead && (
          <p
            className="enter mt-4 max-w-2xl text-[0.98rem] leading-relaxed text-muted-foreground sm:text-base"
            style={{ animationDelay: "160ms" }}
          >
            {lead}
          </p>
        )}
      </header>
      <div
        className="enter relative py-12 pb-20 sm:py-14 sm:pb-24"
        style={{ animationDelay: "240ms" }}
      >
        {children}
      </div>
    </div>
  )
}
