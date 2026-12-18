/* Navigateur sans WebGL : pas de scène 3D. Une page simple, dans la même
   direction artistique (encre, IBM Plex, jaune des chevalets), qui donne
   l'essentiel : qui, ce que je cherche, le CV, les projets, le contact. */
import { useI18n } from "@/context/i18n"
import { PROFILE, PROJECTS } from "@/data/portfolio"
import { CATEGORY_LABEL } from "@/components/crime/LaptopApps"
import "@/components/crime/scene.css"

export function NoWebglPage() {
  const { t, lang, toggleLang } = useI18n()
  const featured = [...PROJECTS].sort((a, b) => Number(!!b.featured) - Number(!!a.featured))
  const btn = "inline-flex items-center gap-2 border border-[var(--line-2)] px-3.5 py-2 text-[14px] font-medium transition-colors hover:border-[var(--marker)] hover:text-[var(--marker)]"
  return (
    <div className="cs min-h-screen bg-[var(--ink)]">
      <div className="mx-auto max-w-3xl px-5 py-10 sm:px-8 sm:py-14">
        <div className="flex items-start justify-between gap-4">
          <p className="cs-kicker flex items-center gap-2">
            <span className="inline-block h-[7px] w-[7px] bg-[var(--red)]" />
            {t({ fr: "Dossier 26-MB · version sans 3D", en: "Case 26-MB · no-3D version" })}
          </p>
          <button onClick={toggleLang} className="mono border border-[var(--line-2)] px-2.5 py-1 text-[12px] text-[var(--dim)] hover:text-[var(--paper)]">
            {lang === "fr" ? "EN" : "FR"}
          </button>
        </div>

        <h1 className="mt-4 text-[2.4rem] font-semibold leading-none sm:text-[3.2rem]">{PROFILE.name}</h1>
        <p className="mt-2 text-[16px] text-[var(--dim)]">
          {t(PROFILE.role)} <span className="mx-1.5 text-[var(--faint)]">/</span> DFIR, OSINT
        </p>

        <p className="mt-6 border-l-2 border-[var(--marker)] bg-[var(--panel)] px-4 py-3 text-[15px]">{t(PROFILE.availability)}</p>
        <p className="mt-4 max-w-2xl text-[15px] leading-relaxed text-[var(--dim)]">{t(PROFILE.bio)}</p>

        <div className="mt-6 flex flex-wrap gap-2">
          <a href="/Mateo_Busalli_CV.pdf" download className={`${btn} border-[var(--marker)] bg-[var(--marker)] text-black hover:text-black`}>
            {t({ fr: "Télécharger le CV (PDF)", en: "Download the CV (PDF)" })}
          </a>
          <a href={`mailto:${PROFILE.email}`} className={btn}>
            {PROFILE.email}
          </a>
          <a href={PROFILE.linkedin} target="_blank" rel="noreferrer" className={btn}>
            LinkedIn
          </a>
          <a href={PROFILE.github} target="_blank" rel="noreferrer" className={btn}>
            GitHub
          </a>
        </div>

        <h2 className="cs-kicker mt-12">{t({ fr: "Projets", en: "Projects" })}</h2>
        <ul className="mt-3 border-t border-[var(--line)]">
          {featured.map((p) => (
            <li key={p.id} className="border-b border-[var(--line)] py-4">
              <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                <h3 className="text-[17px] font-semibold">{t(p.title)}</h3>
                <span className="mono text-[12px] text-[var(--faint)]">
                  {t(CATEGORY_LABEL[p.category])} · {t(p.context)}
                </span>
              </div>
              <p className="mt-1.5 text-[14.5px] leading-relaxed text-[var(--dim)]">{t(p.description)}</p>
              {p.github && (
                <a href={p.github} target="_blank" rel="noreferrer" className="mt-2 inline-block text-[13.5px] text-[var(--marker)] hover:underline">
                  {t({ fr: "Voir le code sur GitHub →", en: "View the code on GitHub →" })}
                </a>
              )}
            </li>
          ))}
        </ul>

        <p className="mt-10 text-[13px] text-[var(--faint)]">
          {t({
            fr: "Ce portfolio est normalement une scène de crime en 3D. Votre navigateur ne prend pas en charge WebGL : voici l'essentiel en version simple.",
            en: "This portfolio is normally a 3D crime scene. Your browser does not support WebGL: here is the essentials in a simple version.",
          })}
        </p>
      </div>
    </div>
  )
}
