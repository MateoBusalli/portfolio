/* HUD de la scène : en-tête, registre des pièces, réglet, étiquette
   de survol, fiche + dock en mode focus, écran de chargement.
   Styles : scene.css (.cs-*). */
import { forwardRef, useEffect, useState } from "react"
import { ArrowLeft, ArrowRight, CornerUpLeft } from "lucide-react"
import { useI18n } from "@/context/i18n"
import { PROFILE } from "@/data/portfolio"
import { EVIDENCE, evidenceById, type EvidenceId } from "./evidence"
import { BLACKOUT_MS, EGG_COUNT, EGGS, foundEggs, type EggId } from "./eggs"
import { touchText, useCompact } from "./useCompact"
import { FRAGMENTS, IMAGE_HASH, caseState, fragCount, useCase, type CaseState } from "./investigation"
import { setQuality, useQuality } from "./quality"

const pad = (n: number) => String(n).padStart(2, "0")
const d = (s: number) => ({ "--d": `${s}s` }) as React.CSSProperties

export function Key({ children }: { children: React.ReactNode }) {
  return <kbd className="cs-kbd">{children}</kbd>
}

/** Bouton avec infobulle (CSS seul : survol ou focus clavier) */
export function Tip({ label, k, children }: { label: string; k?: string; children: React.ReactElement }) {
  return (
    <span className="cs-tipw">
      {children}
      <span className="cs-tip" role="tooltip">
        {label}
        {k && <Key>{k}</Key>}
      </span>
    </span>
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
    <div
      inert={!visible}
      aria-hidden={!visible}
      className={`cs-overview pointer-events-none absolute inset-0 transition-opacity duration-300 ${visible ? "opacity-100" : "opacity-0 is-hidden"}`}
    >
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
        <h1 className="cs-title cs-rise mt-3 text-[2.1rem] font-semibold leading-none tracking-[-0.01em] sm:text-[3.4rem]" style={at(0.08)}>
          {PROFILE.name}
        </h1>
        <p className="cs-rise mt-2 text-[15px] text-[var(--dim)] sm:text-[17px]" style={at(0.16)}>
          {t(PROFILE.role)}
          <span className="mx-2 text-[var(--faint)]">/</span>
          DFIR, OSINT
        </p>
      </header>

      <nav className="cs-rise pointer-events-auto absolute right-5 top-6 flex items-center gap-2 sm:right-9 sm:top-8" style={at(0.24)}>
        <QualitySwitch />
        <div className="cs-seg rounded-[2px]" role="group" aria-label={t({ fr: "Langue", en: "Language" })}>
          {(["fr", "en"] as const).map((l) => (
            <button
              key={l}
              type="button"
              className="h-full rounded-none"
              data-state={lang === l ? "on" : "off"}
              aria-pressed={lang === l}
              onClick={() => l !== lang && toggleLang()}
            >
              {l.toUpperCase()}
            </button>
          ))}
        </div>
      </nav>


      {/* registre des pièces : dans la scène (porte-bloc du poteau avant gauche) ;
          liste invisible gardée pour le clavier et les lecteurs d'écran */}
      <nav className="sr-only" aria-label={t({ fr: "Registre des pièces", en: "Evidence log" })}>
        {EVIDENCE.map((ev) => (
          <button
            key={ev.id}
            className="pointer-events-auto"
            onClick={() => onOpen(ev.id)}
            onFocus={() => onHover(ev.id)}
            onBlur={() => onHover(hovered === ev.id ? null : hovered)}
          >
            {ev.n}. {t(ev.label)} ({t(ev.item)})
          </button>
        ))}
      </nav>

      <div className="cs-help cs-rise absolute bottom-8 right-9 hidden flex-col items-end gap-3 md:flex" style={at(0.45)}>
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
  const compact = useCompact()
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
          {touchText(hint, compact)}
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

/* ─── Chargement : acquisition forensique de la scène ───
   Une image disque est prise (une piste par pièce), le SHA-256 se calcule en
   direct ; quand tout est chargé l'empreinte est vérifiée, puis l'écran
   « monte » l'image : il s'écrase en une ligne de lumière qui s'ouvre sur la scène. */
const HASH = IMAGE_HASH // la même empreinte que l'image de la clé USB (enquête 26-MB)
const HEX = "0123456789abcdef"

export function Loader({ step, ready, gone }: { step: number; ready: boolean; gone: boolean }) {
  const { t } = useI18n()
  const total = EVIDENCE.length
  // avancement affiché : lissé, bloqué à 96 % tant que la scène n'est pas prête
  const [pct, setPct] = useState(0)
  const [noise, setNoise] = useState("")
  const target = Math.min(step / total, ready ? 1 : 0.96)
  useEffect(() => {
    if (gone) return // scène affichée : on arrête de calculer
    let raf = 0
    let last = performance.now()
    const tick = (now: number) => {
      // la première image peut dater d'avant `last` : jamais de pas négatif
      const dt = Math.min(0.05, Math.max(0, (now - last) / 1000))
      last = now
      setPct((p) => (Math.abs(target - p) < 0.002 ? target : p + (target - p) * (1 - Math.exp(-9 * dt))))
      setNoise(Array.from({ length: 64 }, () => HEX[(Math.random() * 16) | 0]).join(""))
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [target, gone])
  const done = pct >= 0.999
  const known = Math.floor(pct * 64)
  const hash = done ? HASH : HASH.slice(0, known) + noise.slice(known)
  const BAR = 28
  const filled = Math.min(BAR, Math.max(0, Math.round(pct * BAR)))
  const speed = done ? "0.00" : (1.1 + Math.sin(pct * 23) * 0.18).toFixed(2)
  const file = (i: number) => `${EVIDENCE[i].id}.e01`
  return (
    <div className={`cs-loader absolute inset-0 z-50 grid place-items-center bg-[var(--ink)] ${gone ? "gone" : ""}`} aria-busy={!gone}>
      <div className="cs-acq w-[min(440px,calc(100vw-32px))]">
        <p className="cs-kicker">{t({ fr: "Dossier 26-MB · acquisition", en: "Case 26-MB · acquisition" })}</p>
        <pre className="cs-acq-term" aria-hidden>
          <span className="p">$</span> dc3dd if=/dev/sdb of=26-MB.img hash=sha256{"\n"}
          {EVIDENCE.map((e, i) => {
            const st = i < step ? "ok" : i === step ? "run" : "wait"
            return (
              <span key={e.id} className={`row ${st}`}>
                [{pad(i + 1)}] {file(i).padEnd(18, " ")}
                {st === "ok" ? "OK" : st === "run" ? t({ fr: "lecture", en: "reading" }) : "··"}
                {"\n"}
              </span>
            )
          })}
          {"\n"}
          <span className="bar">{"█".repeat(filled)}</span>
          <span className="rest">{"░".repeat(BAR - filled)}</span> {String(Math.round(pct * 100)).padStart(3, " ")} %{"  "}
          <span className="dim">{speed} GB/s</span>
          {"\n"}
          <span className="dim">sha256 </span>
          <span className={done ? "hash ok" : "hash"}>
            {hash.slice(0, 32)}
            {"\n       "}
            {hash.slice(32)}
          </span>
        </pre>
        <p className={`cs-acq-verdict ${done ? "on" : ""}`}>
          <span className="dot" />
          {done
            ? t({ fr: "Empreinte vérifiée · image intègre", en: "Hash verified · image intact" })
            : t({ fr: "Calcul de l'empreinte…", en: "Computing hash…" })}
        </p>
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
      timer = window.setTimeout(() => setEgg(null), d.fresh ? 6500 : 3500)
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
    <div
      key={egg.key}
      className="cs-egg"
      role="status"
      onClick={() => setEgg(null)}
      style={{ "--dur": egg.fresh ? "6.5s" : "3.5s" } as React.CSSProperties}
    >
      <div className="body">
        <p className="k">
          <span>
            <b>Easter egg</b> {egg.count}/{EGG_COUNT}
            {egg.fresh ? "" : t({ fr: " · déjà trouvé", en: " · found" })}
          </span>
          <span className="pips" aria-hidden>
            {Array.from({ length: EGG_COUNT }, (_, i) => (
              <i key={i} className={i < egg.count ? (egg.fresh && i === egg.count - 1 ? "on new" : "on") : ""} />
            ))}
          </span>
        </p>
        <p className="v">{t(e.title)}</p>
        <p className="x">{t(e.text)}</p>
      </div>
      <div className="timer" />
    </div>
  )
}

/* Coupure de courant : éclair de surtension au moment où ça claque, puis
   bords de l'image assombris pendant le noir ; message si l'on essaie
   d'ouvrir un appareil hors tension. */
export function BlackoutFx() {
  const { t } = useI18n()
  const [phase, setPhase] = useState<"off" | "flash" | "dark">("off")
  const [msg, setMsg] = useState<{ id: string; key: number } | null>(null)
  useEffect(() => {
    const timers: number[] = []
    const clear = () => timers.splice(0).forEach((x) => window.clearTimeout(x))
    const onCut = () => {
      clear()
      setPhase("off")
      timers.push(window.setTimeout(() => setPhase("flash"), 420))
      timers.push(window.setTimeout(() => setPhase("dark"), 520))
      timers.push(window.setTimeout(() => setPhase("off"), 420 + BLACKOUT_MS))
    }
    let msgTimer: number | undefined
    const onNoPower = (e: Event) => {
      setMsg({ id: (e as CustomEvent<string>).detail, key: Date.now() })
      window.clearTimeout(msgTimer)
      msgTimer = window.setTimeout(() => setMsg(null), 2600)
    }
    window.addEventListener("mb:blackout", onCut)
    window.addEventListener("mb:nopower", onNoPower)
    return () => {
      clear()
      window.clearTimeout(msgTimer)
      window.removeEventListener("mb:blackout", onCut)
      window.removeEventListener("mb:nopower", onNoPower)
    }
  }, [])
  return (
    <>
      {phase !== "off" && <div className={`cs-cut is-${phase}`} aria-hidden />}
      {msg && (
        <p key={msg.key} className="cs-nopower" role="status">
          {msg.id === "projets"
            ? t({ fr: "Coupure de courant : le portable est hors tension.", en: "Power cut: the laptop is off." })
            : t({ fr: "Coupure de courant : le serveur est hors tension.", en: "Power cut: the server is off." })}
        </p>
      )}
    </>
  )
}

/* ─── Enquête 26-MB : dossier en cours, avancées et affaire classée ─── */

export function CaseHud({ show }: { show: boolean }) {
  const { t } = useI18n()
  const c = useCase()
  const started = c.usb !== "none" || c.frags.some(Boolean)
  if (!started || !show) return null
  const usb =
    c.usb === "held" ? t({ fr: "Clé USB en main", en: "USB key in hand" }) : c.usb === "plugged"
        ? c.unlocked
          ? t({ fr: "Clé USB analysée", en: "USB key imaged" })
          : t({ fr: "Clé USB chiffrée, verrouillée", en: "USB key encrypted, locked" })
        : null
  return (
    <div className={`cs-case ${c.solved ? "solved" : ""}`} aria-label={t({ fr: "Enquête 26-MB", en: "Case 26-MB" })}>
      <p className="k">
        <span>{t({ fr: "Enquête 26-MB", en: "Case 26-MB" })}</span>
        <span>{c.solved ? t({ fr: "Classée", en: "Closed" }) : `${fragCount(c)}/3`}</span>
      </p>
      <div className="frags">
        {FRAGMENTS.map((f, i) => (
          <span key={f} className={c.frags[i] ? "on" : ""}>
            {c.frags[i] ? f : "· · ·"}
          </span>
        ))}
      </div>
      {usb && !c.solved && <p className="item">{usb}</p>}
    </div>
  )
}

/** Fin de l'enquête : tampon « Affaire classée » (pas de notification aux étapes) */
export function CaseToast() {
  const { t } = useI18n()
  const [stamp, setStamp] = useState(0)
  const [keys, setKeys] = useState(0)
  useEffect(() => {
    const timers: number[] = []
    let was = caseState()
    const on = (e: Event) => {
      const d = (e as CustomEvent<{ state: CaseState }>).detail
      if (d.state.solved && !was.solved) {
        setStamp(Date.now())
        timers.push(window.setTimeout(() => setStamp(0), 3400))
      }
      // double des clés : légende sous les clés au premier plan (KeysTrophy)
      if (d.state.keys && !was.keys) {
        setKeys(Date.now())
        timers.push(window.setTimeout(() => setKeys(0), 3500))
      }
      was = d.state
    }
    window.addEventListener("mb:case", on)
    return () => {
      window.removeEventListener("mb:case", on)
      timers.forEach((x) => window.clearTimeout(x))
    }
  }, [])
  return (
    <>
      {stamp > 0 && (
        <div key={stamp} className="cs-stamp" aria-hidden>
          <span>{t({ fr: "Affaire classée", en: "Case closed" })}</span>
          <small>26-MB · {t({ fr: "03h14, tout est dans les détails", en: "03:14, it's all in the details" })}</small>
        </div>
      )}
      {keys > 0 && (
        <div key={keys} className="cs-keys" role="status">
          <span>{t({ fr: "Double des clés retrouvé", en: "Spare keys found" })}</span>
          <small>{t({ fr: "Pièce à conviction n° 26-MB-09", en: "Exhibit no. 26-MB-09" })}</small>
        </div>
      )}
    </>
  )
}

/* Expérience complète (rue derrière la fenêtre, pluie) ou mode léger */
function QualitySwitch() {
  const { t } = useI18n()
  const q = useQuality()
  const opts = [
    { id: "full" as const, label: t({ fr: "Complet", en: "Full" }), title: t({ fr: "Expérience complète : la rue sous la pluie derrière la fenêtre", en: "Full experience: the rainy street behind the window" }) },
    { id: "perf" as const, label: t({ fr: "Léger", en: "Lite" }), title: t({ fr: "Mode performance : plus fluide sur les petites machines", en: "Performance mode: smoother on smaller devices" }) },
  ]
  return (
    <div className="cs-seg rounded-[2px]" role="group" aria-label={t({ fr: "Qualité d'affichage", en: "Display quality" })}>
      {opts.map((o) => (
        <button key={o.id} type="button" className="h-full rounded-none" title={o.title} data-state={q === o.id ? "on" : "off"} aria-pressed={q === o.id} onClick={() => q !== o.id && setQuality(o.id)}>
          {o.label}
        </button>
      ))}
    </div>
  )
}
