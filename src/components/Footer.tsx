import { useI18n } from "@/context/i18n"
import { PROFILE } from "@/data/portfolio"

export function Footer() {
  const { t } = useI18n()

  return (
    <footer className="relative z-10 border-t border-border/70">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-8 gap-y-3 px-5 py-8 text-[0.8rem] text-faint sm:px-8">
        <span>© 2026 Matéo Busalli · Montpellier, France</span>
        <span className="hidden sm:inline">
          {t({
            fr: (
              <>
                <kbd className="rounded border border-border bg-card px-1.5 py-0.5 text-[0.7rem] text-muted-foreground">
                  T
                </kbd>{" "}
                ouvre le terminal ·{" "}
                <kbd className="rounded border border-border bg-card px-1.5 py-0.5 text-[0.7rem] text-muted-foreground">
                  ?
                </kbd>{" "}
                les raccourcis
              </>
            ),
            en: (
              <>
                <kbd className="rounded border border-border bg-card px-1.5 py-0.5 text-[0.7rem] text-muted-foreground">
                  T
                </kbd>{" "}
                opens the terminal ·{" "}
                <kbd className="rounded border border-border bg-card px-1.5 py-0.5 text-[0.7rem] text-muted-foreground">
                  ?
                </kbd>{" "}
                shortcuts
              </>
            ),
          })}
        </span>
        <div className="flex gap-5">
          <a
            href={PROFILE.github}
            target="_blank"
            rel="noopener noreferrer"
            className="text-muted-foreground transition-colors hover:text-foreground"
          >
            GitHub
          </a>
          <a
            href={PROFILE.linkedin}
            target="_blank"
            rel="noopener noreferrer"
            className="text-muted-foreground transition-colors hover:text-foreground"
          >
            LinkedIn
          </a>
          <a
            href={`mailto:${PROFILE.email}`}
            className="text-muted-foreground transition-colors hover:text-foreground"
          >
            Email
          </a>
        </div>
        <div className="w-full border-t border-border/50 pt-4 text-[0.74rem] text-faint/90">
          {t({
            fr: "Conçu et codé à la main. React, TypeScript, Three.js. Pas de template.",
            en: "Designed and hand-coded. React, TypeScript, Three.js. No template.",
          })}
        </div>
      </div>
    </footer>
  )
}
