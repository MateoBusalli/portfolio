import { Link } from "react-router-dom"
import { useI18n } from "@/context/i18n"

/* Page volontairement absente de la navigation : on n'y arrive
   qu'en lisant robots.txt. C'est l'indice 2 du jeu de piste. */

interface Entry {
  version: string
  date: string
  note: { fr: string; en: string }
}

const ENTRIES: Entry[] = [
  {
    version: "v1",
    date: "2026",
    note: {
      fr: "Site statique, HTML et CSS écrits à la main. Sobre, un peu trop.",
      en: "Static site, hand-written HTML and CSS. Sober, a bit too much.",
    },
  },
  {
    version: "v2",
    date: "2026",
    note: {
      fr: "Habillage dossier d'enquête : encre ivoire, tampon rouge, terminal. Trop théâtral, retiré.",
      en: "Case-file theme: ivory ink, red stamp, terminal. Too theatrical, removed.",
    },
  },
  {
    version: "v3",
    date: "2026",
    note: {
      fr: "Refonte React, studio minimal sombre, constellation 3D. Celle que vous lisez.",
      en: "React rebuild, dark minimal studio, 3D constellation. The one you are reading.",
    },
  },
]

export function ArchivesPage() {
  const { t } = useI18n()

  return (
    <div className="relative mx-auto max-w-3xl px-5 pt-[64px] pb-24 sm:px-8">
      <div className="glow-section inset-x-0 top-0 h-[360px]" aria-hidden="true" />

      <header className="pt-16 sm:pt-20">
        <p className="enter eyebrow">{t({ fr: "Hors index", en: "Off index" })}</p>
        <h1 className="display enter mt-3 text-4xl sm:text-5xl" style={{ animationDelay: "80ms" }}>
          Archives
        </h1>
        <p
          className="enter mt-5 max-w-xl text-[0.95rem] leading-relaxed text-muted-foreground"
          style={{ animationDelay: "160ms" }}
        >
          {t({
            fr: "Cette page n'est reliée à rien. Si vous la lisez, c'est que vous avez ouvert robots.txt, et qu'une interdiction d'indexer vous a semblé être une invitation. Bon réflexe d'investigation.",
            en: "This page links from nowhere. If you are reading it, you opened robots.txt and read a no-index rule as an invitation. Good investigative instinct.",
          })}
        </p>
      </header>

      <section className="enter mt-12" style={{ animationDelay: "240ms" }}>
        <h2 className="text-[0.8rem] font-medium tracking-wide text-faint">
          {t({
            fr: "Versions précédentes de ce site",
            en: "Previous versions of this site",
          })}
        </h2>
        <div className="mt-4 divide-y divide-border/70 rounded-lg border border-border bg-card px-6">
          {ENTRIES.map((entry) => (
            <div
              key={entry.version}
              className="flex flex-wrap items-baseline gap-x-5 gap-y-1 py-4"
            >
              <span className="font-mono text-[0.85rem] text-accent-soft">
                {entry.version}
              </span>
              <span className="text-[0.88rem] text-muted-foreground">
                {t(entry.note)}
              </span>
              <span className="ml-auto text-[0.78rem] text-faint">{entry.date}</span>
            </div>
          ))}
        </div>
        <p className="mt-3 text-[0.78rem] leading-relaxed text-faint">
          {t({
            fr: "L'historique complet existe dans Git. Rien ne se perd, tout se committe.",
            en: "The full history lives in Git. Nothing is lost, everything gets committed.",
          })}
        </p>
      </section>

      <section
        className="enter mt-10 rounded-lg border border-primary/30 bg-primary/5 p-6"
        style={{ animationDelay: "320ms" }}
      >
        <p className="font-mono text-[0.85rem] text-foreground">
          {t({ fr: "Indice 2/4 : KRAKEN", en: "Clue 2/4: KRAKEN" })}
        </p>
        <p className="mt-2 text-[0.85rem] leading-relaxed text-muted-foreground">
          {t({
            fr: "Sur n'importe quelle page : touche T, puis \"indice KRAKEN\".",
            en: "On any page: press T, then \"indice KRAKEN\".",
          })}
        </p>
      </section>

      <div className="enter mt-12" style={{ animationDelay: "400ms" }}>
        <Link
          to="/"
          className="link-grow text-[0.88rem] font-medium text-accent-soft hover:text-foreground"
        >
          {t({ fr: "Retour à la surface", en: "Back to the surface" })}
        </Link>
      </div>
    </div>
  )
}
