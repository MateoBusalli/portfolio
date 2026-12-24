/* Intro du site (remplace l'écran de chargement), entièrement en 3D :
   pendant le chargement, un écran noir, puis la scène se lance d'elle-même :
   travelling en contre-plongée vers le bureau, le dossier tombe (pouf), s'ouvre
   (le diorama se déplie avec sa page), briefing sur la fiche, recul sur le
   diorama (IntroFolder, Diorama et Rig de CrimeScene, chronologie : paths.ts).
   Passer : bouton, Échap, Espace ou Entrée (à tout moment).
   Mouvements réduits : pas d'intro. Pas de son. */
import { useCallback, useEffect, useRef, useState } from "react"
import { useI18n } from "@/context/i18n"
import { INTRO_END } from "./paths"
import { introSync } from "./popup"
import "./intro.css"

type Phase = "wait" | "done"
const TOUCH = typeof window !== "undefined" && window.matchMedia("(pointer: coarse)").matches
export function Intro({
  ready,
  reduced,
  onDone,
  onEnd,
}: {
  ready: boolean
  reduced: boolean
  onDone: () => void
  onEnd: () => void
}) {
  const { t } = useI18n()
  const [phase, setPhase] = useState<Phase>("wait")
  const phaseRef = useRef(phase)
  phaseRef.current = phase
  const timers = useRef<number[]>([])
  // barre de chargement : suit le préchauffage de la scène (voir loadProgress)
  const bar = useRef<HTMLElement>(null)
  useEffect(() => {
    let v = 0.04
    const set = (x: number) => {
      v = Math.max(v, x)
      if (bar.current) bar.current.style.width = `${Math.round(v * 100)}%`
    }
    const on = (e: Event) => set((e as CustomEvent<number>).detail)
    window.addEventListener("mb:load", on)
    // avant que la scène ne commence à se charger (téléchargement du code) : elle avance doucement
    const id = window.setInterval(() => v < 0.1 && set(v + 0.01), 150)
    set(v)
    return () => {
      window.removeEventListener("mb:load", on)
      window.clearInterval(id)
    }
  }, [])
  if (import.meta.env.DEV) (window as unknown as Record<string, unknown>).__introUi = { phase, ready }

  const later = (fn: () => void, s: number) => timers.current.push(window.setTimeout(fn, Math.max(0, s) * 1000))
  const clear = () => {
    timers.current.forEach(clearTimeout)
    timers.current = []
  }
  useEffect(() => clear, [])

  // la scène attend, dossier en haut, tant que l'intro n'a pas commencé
  useEffect(() => {
    introSync.pending = !reduced
    introSync.skipped = false
    return () => {
      introSync.pending = false
      introSync.videoTime = null
    }
  }, [reduced])

  // la scène 3D démarre sous l'écran d'accueil ou sous la vidéo, dès qu'elle est prête
  const started = useRef(false)
  const start3D = useCallback(() => {
    if (started.current) return
    started.current = true
    onDone()
  }, [onDone])
  useEffect(() => {
    if (ready && phase !== "done") start3D()
  }, [ready, phase, start3D])
  // fin du montage (interface de la page) : à la fin de la partie 3D, ou tout de suite si passé
  const [ended, setEnded] = useState(false)
  const endedRef = useRef(false)
  const end = useCallback(() => {
    if (endedRef.current) return
    endedRef.current = true
    setEnded(true)
    onEnd()
  }, [onEnd])

  // fin du montage, calée sur le temps de l'intro
  const schedule = () => later(() => end(), INTRO_END + 1.2)

  // lancement : dès que la scène est prête (tout de suite, en général), l'intro 3D démarre
  useEffect(() => {
    if (phase === "wait" && ready && !endedRef.current) {
      start3D()
      introSync.pending = false
      schedule()
      setPhase("done")
    } else if (phase === "wait" && ready) {
      // passée : la scène arrive directement sur le diorama
      start3D()
      introSync.pending = false
      setPhase("done")
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, ready, start3D])

  /** passer : avant la scène 3D, ou pendant (le dossier est alors posé, ouvert) */
  const skip = useCallback(() => {
    if (endedRef.current) return
    clear()
    introSync.videoTime = null
    introSync.pending = false
    introSync.skip = true
    introSync.skipped = true
    end()
    if (phaseRef.current !== "done") setPhase("wait")
  }, [end])

  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      if (endedRef.current) return
      if (e.key === "Escape" || e.key === " " || e.key === "Enter") {
        e.preventDefault()
        skip()
      }
    }
    window.addEventListener("keydown", on)
    return () => window.removeEventListener("keydown", on)
  }, [skip])

  if (reduced && phase === "done") return null
  return (
    <>
      <div className={`ix-root ${phase === "done" ? "gone open" : ""}`} aria-busy={phase !== "done"}>
        {phase === "wait" && (
          <div className="ix-loading">
            <p className="ix-wait">{t({ fr: "OUVERTURE DU DOSSIER 26-MB", en: "OPENING CASE FILE 26-MB" })}</p>
            <div className="ix-bar" role="progressbar" aria-label={t({ fr: "Chargement", en: "Loading" })}>
              <i ref={bar} />
            </div>
          </div>
        )}
      </div>
      {/* « passer » reste là pendant la partie 3D, jusqu'à la fin du montage */}
      {!ended && (
        <div className="ix-ui">
          <button type="button" onClick={skip}>
            {t({ fr: "Passer l'intro", en: "Skip intro" })}
            {/* pas de clavier sur un écran tactile */}
            {!TOUCH && <kbd>{t({ fr: "Échap", en: "Esc" })}</kbd>}
          </button>
        </div>
      )}
    </>
  )
}
