/* HUD de la scène : en-tête, registre des pièces, réglet, étiquette
   de survol, fiche + dock en mode focus, écran de chargement.
   Styles : scene.css (.cs-*). */
import { forwardRef, useEffect, useState } from "react"
import { ArrowLeft, ArrowRight, CornerUpLeft } from "lucide-react"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { useI18n } from "@/context/i18n"
import { PROFILE } from "@/data/portfolio"
import { EVIDENCE, evidenceById, type EvidenceId } from "./evidence"
import { EGG_COUNT, EGGS, foundEggs, type EggId } from "./eggs"

const pad = (n: number) => String(n).padStart(2, "0")
const d = (s: number) => ({ "--d": `${s}s` }) as React.CSSProperties

export function Key({ children }: { children: React.ReactNode }) {
  return <kbd className="cs-kbd">{children}</kbd>
}

/** Bouton avec infobulle (shadcn Tooltip) */
export function Tip({ label, k, children }: { label: string; k?: string; children: React.ReactElement }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>{children}</TooltipTrigger>
      <TooltipContent side="bottom" sideOffset={6} className="cs-tip [&>svg]:hidden">
        {label}
        {k && <Key>{k}</Key>}
      </TooltipContent>
    </Tooltip>
  )
}

/* ─── Vue d'ensemble ─── */

export function OverviewHud({
  visible,
  delay,
  hovered,
  onHover,
  onOpen,
}: {
  visible: boolean
  delay: number
  hovered: EvidenceId | null
  onHover: (id: EvidenceId | null) => void
  onOpen: (id: EvidenceId) => void
}) {
  const { t, lang, toggleLang } = useI18n()
  const at = (s: number) => d(delay + s)
  return (
    <div className={`pointer-events-none absolute inset-0 transition-opacity duration-300 ${visible ? "opacity-100" : "opacity-0"}`}>
      <div className="cs-frame">
        <i style={at(0)} />
        <i style={at(0.05)} />
        <i style={at(0.1)} />
        <i style={at(0.15)} />
      </div>

      <header className="absolute left-6 top-6 sm:left-9 sm:top-8">
        <p className="cs-kicker cs-rise flex items-center gap-2" style={at(0)}>
          <span className="inline-block h-[7px] w-[7px] bg-[var(--red)]" />
          {t({ fr: "Dossier 26-MB · scène figée à 03:14", en: "Case 26-MB · scene frozen at 03:14" })}
        </p>
        <h1 className="cs-rise mt-3 text-[2.1rem] font-semibold leading-none tracking-[-0.01em] sm:text-[3.4rem]" style={at(0.08)}>
          {PROFILE.name}
        </h1>
        <p className="cs-rise mt-2 text-[15px] text-[var(--dim)] sm:text-[17px]" style={at(0.16)}>
          {t(PROFILE.role)}
          <span className="mx-2 text-[var(--faint)]">/</span>
          DFIR, OSINT
        </p>
      </header>

      <nav className="cs-rise pointer-events-auto absolute right-5 top-6 flex items-center gap-2 sm:right-9 sm:top-8" style={at(0.24)}>
        <ToggleGroup
          type="single"
          value={lang}
          onValueChange={(v) => v && v !== lang && toggleLang()}
          className="cs-seg rounded-[2px]"
          aria-label={t({ fr: "Langue", en: "Language" })}
        >
          <ToggleGroupItem value="fr" className="h-full rounded-none">FR</ToggleGroupItem>
          <ToggleGroupItem value="en" className="h-full rounded-none">EN</ToggleGroupItem>
        </ToggleGroup>
      </nav>

      <aside className="cs-rise pointer-events-auto absolute bottom-6 left-5 right-5 sm:bottom-8 sm:left-9 sm:right-auto" style={at(0.32)}>
        <div className="cs-log">
          <div className="cs-log-head">
            <span className="cs-kicker">{t({ fr: "Registre des pièces", en: "Evidence log" })}</span>
            <span className="cs-kicker text-[var(--faint)]">06</span>
          </div>
          <div className="grid grid-cols-2 sm:block">
            {EVIDENCE.map((ev) => (
              <button
                key={ev.id}
                onClick={() => onOpen(ev.id)}
                onPointerEnter={() => onHover(ev.id)}
                onPointerLeave={() => onHover(null)}
                className={`cs-log-row ${hovered === ev.id ? "on" : ""}`}
              >
                <span className="cs-num">{ev.n}</span>
                <b>{t(ev.label)}</b>
                <small>{t(ev.item)}</small>
              </button>
            ))}
          </div>
        </div>
      </aside>

      <div className="cs-rise absolute bottom-8 right-9 hidden flex-col items-end gap-3 md:flex" style={at(0.45)}>
        <div className="flex items-center gap-4 text-[13px] text-[var(--dim)]">
          <span className="flex items-center gap-2">
            <Key>1</Key>
            <span className="text-[var(--faint)]">–</span>
            <Key>6</Key>
            {t({ fr: "ouvrir une pièce", en: "open an exhibit" })}
          </span>
          <span>{t({ fr: "Glisser pour pivoter", en: "Drag to orbit" })}</span>
        </div>
        <EggCounter />
        <div className="cs-ruler">
          <div className="bar" />
          <div className="ticks">
            <span>0</span>
            <span>5</span>
            <span>10 cm</span>
          </div>
        </div>
      </div>
    </div>
  )
}

/* Étiquette qui suit le pointeur au survol d'une pièce */
export const EvidenceTag = forwardRef<HTMLDivElement, { id: EvidenceId | null; visible: boolean }>(function EvidenceTag(
  { id, visible },
  ref
) {
  const { t } = useI18n()
  const ev = id ? evidenceById(id) : null
  return (
    <div
      ref={ref}
      className={`pointer-events-none fixed left-0 top-0 z-40 transition-opacity duration-100 ${visible && ev ? "opacity-100" : "opacity-0"}`}
    >
      {ev && (
        <div className="cs-tag">
          <span className="hole" />
          <span className="num">{ev.n}</span>
          <div className="body">
            <p className="k">{t(ev.item)}</p>
            <p className="v">{t(ev.label)}</p>
          </div>
        </div>
      )}
    </div>
  )
})

/* ─── Mode focus ─── */

export function Dock({
  onBack,
  backLabel,
  onPrev,
  onNext,
  prevLabel,
  nextLabel,
  children,
}: {
  onBack: () => void
  backLabel: string
  onPrev: () => void
  onNext: () => void
  prevLabel: string
  nextLabel: string
  children?: React.ReactNode
}) {
  return (
    <div className="cs-dock">
      <button onClick={onBack} aria-label={backLabel}>
        <CornerUpLeft className="h-3.5 w-3.5" />
        <span className="hidden sm:inline">{backLabel}</span>
        <Key>Esc</Key>
      </button>
      <Tip label={prevLabel} k="←">
        <button onClick={onPrev} aria-label={prevLabel}>
          <ArrowLeft className="h-4 w-4" />
        </button>
      </Tip>
      {children}
      <Tip label={nextLabel} k="→">
        <button onClick={onNext} aria-label={nextLabel}>
          <ArrowRight className="h-4 w-4" />
        </button>
      </Tip>
    </div>
  )
}

export function EvidencePages({ current, onGoto }: { current: EvidenceId; onGoto: (id: EvidenceId) => void }) {
  const { t } = useI18n()
  return (
    <div className="pages">
      {EVIDENCE.map((e) => (
        <Tip key={e.id} label={t(e.label)} k={String(e.n)}>
          <button onClick={() => e.id !== current && onGoto(e.id)} className={e.id === current ? "on" : ""} aria-label={t(e.label)}>
            {e.n}
          </button>
        </Tip>
      ))}
    </div>
  )
}

export function SceneControls({
  current,
  closing,
  hint,
  onBack,
  onNav,
  onGoto,
}: {
  current: EvidenceId
  closing: boolean
  hint?: string
  onBack: () => void
  onNav: (dir: 1 | -1) => void
  onGoto: (id: EvidenceId) => void
}) {
  const { t } = useI18n()
  const ev = evidenceById(current)
  return (
    <>
      <div className={`cs-chip ${closing ? "is-closing" : ""}`}>
        <span className="num">{ev.n}</span>
        <div className="body">
          <p className="cs-kicker">
            {t({ fr: "Pièce", en: "Exhibit" })} {pad(ev.n)} / {t(ev.item)}
          </p>
          <p className="v">{t(ev.label)}</p>
        </div>
      </div>
      {hint && (
        <p key={hint} className={`cs-hint ${closing ? "is-closing" : ""}`}>
          {hint}
        </p>
      )}
      <div className={`cs-dock-wrap ${closing ? "is-closing" : ""}`}>
        <Dock
          onBack={onBack}
          backLabel={t({ fr: "Retour", en: "Back" })}
          onPrev={() => onNav(-1)}
          onNext={() => onNav(1)}
          prevLabel={t({ fr: "Pièce précédente", en: "Previous exhibit" })}
          nextLabel={t({ fr: "Pièce suivante", en: "Next exhibit" })}
        >
          <EvidencePages current={current} onGoto={onGoto} />
        </Dock>
      </div>
    </>
  )
}

/* ─── Chargement : les six pièces sont mises sous scellés ─── */

export function Loader({ step, gone }: { step: number; gone: boolean }) {
  const { t } = useI18n()
  const cur = EVIDENCE[Math.min(step, EVIDENCE.length) - 1]
  return (
    <div className={`cs-loader absolute inset-0 z-50 grid place-items-center bg-[var(--ink)] ${gone ? "gone" : ""}`}>
      <div className="w-[300px]">
        <p className="cs-kicker">{t({ fr: "Dossier 26-MB", en: "Case 26-MB" })}</p>
        <p className="mt-2 text-[22px] font-semibold">{t({ fr: "Mise sous scellés", en: "Sealing the evidence" })}</p>
        <div className="cs-seals mt-5">
          {EVIDENCE.map((e, i) => (
            <span key={e.id} className={i < step ? "on" : ""}>
              {e.n}
            </span>
          ))}
        </div>
        <div className="mt-3 flex justify-between font-[family-name:var(--f-mono)] text-[11px] text-[var(--dim)]">
          <span>{cur ? t(cur.item) : "…"}</span>
          <span>
            {pad(Math.min(step, EVIDENCE.length))}/{pad(EVIDENCE.length)}
          </span>
        </div>
      </div>
    </div>
  )
}

/* ─── Easter eggs : compteur et message de découverte ─── */

function useEggCount() {
  const [n, setN] = useState(() => foundEggs().length)
  useEffect(() => {
    const on = (e: Event) => setN((e as CustomEvent<{ count: number }>).detail.count)
    window.addEventListener("mb:egg", on)
    return () => window.removeEventListener("mb:egg", on)
  }, [])
  return n
}

export function EggCounter() {
  const n = useEggCount()
  return (
    <span className="cs-kicker text-[var(--faint)]">
      Easter eggs {String(n).padStart(2, "0")}/{String(EGG_COUNT).padStart(2, "0")}
    </span>
  )
}

export function EggToast() {
  const { t } = useI18n()
  const [egg, setEgg] = useState<{ id: EggId; fresh: boolean; count: number; key: number } | null>(null)
  useEffect(() => {
    let timer: number | undefined
    const on = (e: Event) => {
      const d = (e as CustomEvent<{ id: EggId; fresh: boolean; count: number }>).detail
      if (EGGS[d.id].silent) return
      setEgg({ ...d, key: Date.now() })
      window.clearTimeout(timer)
      timer = window.setTimeout(() => setEgg(null), 6500)
    }
    window.addEventListener("mb:egg", on)
    return () => {
      window.removeEventListener("mb:egg", on)
      window.clearTimeout(timer)
    }
  }, [])
  if (!egg) return null
  const e = EGGS[egg.id]
  return (
    <div key={egg.key} className="cs-egg" role="status" onClick={() => setEgg(null)}>
      <span className="hole" />
      <div className="body">
        <p className="k">
          Easter egg {egg.count}/{EGG_COUNT}
          {egg.fresh ? "" : t({ fr: " · déjà trouvé", en: " · already found" })}
        </p>
        <p className="v">{t(e.title)}</p>
        <p className="x">{t(e.text)}</p>
      </div>
    </div>
  )
}
