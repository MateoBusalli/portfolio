/* Accueil : la pièce en diorama, scène de crime DFIR.
   Chaque chevalet numéroté ouvre un dossier physique. */
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react"
import { NoWebglPage } from "@/pages/NoWebglPage"
import { useI18n } from "@/context/i18n"
import { EVIDENCE, type EvidenceId } from "@/components/crime/evidence"
import { CABINET_COUNT } from "@/components/crime/cabinet"
import { isFramed, isPortal } from "@/components/crime/portals"
import { loadPortalViews, PortalSurface } from "@/components/crime/PortalSurface"
import { touchText, useCompact } from "@/components/crime/useCompact"
import { useCase } from "@/components/crime/investigation"
import { BlackoutFx, CaseHud, CaseToast, Dock, EggToast, EvidencePages, EvidenceTag, Key, Loader, OverviewHud, SceneControls } from "@/components/crime/SceneHud"
import { findEgg, fx, powerOff, startBlackout } from "@/components/crime/eggs"
import { CornerUpLeft } from "lucide-react"
import "@/components/crime/scene.css"

/** sheet : dossier de l'armoire ouvert en livre, contenu collé sur ses pages */
type View = { id: EvidenceId; kind: "portal" | "scene" | "sheet" }

const CrimeScene = lazy(() => import("@/components/crime/CrimeScene"))

function hasWebGL() {
  try {
    const c = document.createElement("canvas")
    return !!(c.getContext("webgl2") || c.getContext("webgl"))
  } catch {
    return false
  }
}

export function CrimeScenePage() {
  const { t, lang } = useI18n()
  const reduced = useMemo(() => window.matchMedia("(prefers-reduced-motion: reduce)").matches, [])
  const webgl = useMemo(() => hasWebGL(), [])

  const [hovered, setHovered] = useState<EvidenceId | null>(null)
  /** gros plan hors registre (coffre-fort) */
  const [peek, setPeek] = useState<string | null>(null)
  const compact = useCompact()
  const kase = useCase()
  // PIN tapé sur la clé USB chiffrée (nombre de chiffres, -1 : refusé)
  const [usbEntry, setUsbEntry] = useState(0)
  useEffect(() => {
    const on = (e: Event) => setUsbEntry((e as CustomEvent<number>).detail)
    window.addEventListener("mb:usb-entry", on)
    return () => window.removeEventListener("mb:usb-entry", on)
  }, [])
  const peekRef = useRef<string | null>(null)
  peekRef.current = peek
  const [focused, setFocused] = useState<EvidenceId | null>(null)
  const [view, setView] = useState<View | null>(null)
  /** tiroir de la baie serveur inspecté */
  const [sub, setSub] = useState<number | null>(null)
  const subRef = useRef<number | null>(null)
  subRef.current = sub
  const [closing, setClosing] = useState(false)
  const [ready, setReady] = useState(false)
  const [loaded, setLoaded] = useState(false)
  const [line, setLine] = useState(0)
  const timers = useRef<number[]>([])
  const tip = useRef<HTMLDivElement>(null)
  const busy = useRef(false)
  /** action demandée pendant une fermeture : jouée à la fin */
  const pending = useRef<(() => void) | null>(null)
  const focusedRef = useRef<EvidenceId | null>(null)
  focusedRef.current = focused
  const viewRef = useRef<View | null>(null)
  viewRef.current = view

  const later = (fn: () => void, ms: number) => {
    timers.current.push(window.setTimeout(fn, reduced ? 0 : ms))
  }
  const clearTimers = () => {
    timers.current.forEach(clearTimeout)
    timers.current = []
  }
  useEffect(() => clearTimers, [])

  // applis du portable / téléphone : préchargées une fois l'intro jouée, au repos
  useEffect(() => {
    if (!loaded) return
    const id = window.setTimeout(() => {
      const ric = (window as { requestIdleCallback?: (cb: () => void) => number }).requestIdleCallback
      if (ric) ric(() => void loadPortalViews())
      else void loadPortalViews()
    }, 6000)
    return () => window.clearTimeout(id)
  }, [loaded])

  // iOS Safari ignore parfois touch-action sur le pincement : on l'empêche de
  // zoomer la page quand le geste démarre sur la scène 3D (le pincement zoome la pièce)
  useEffect(() => {
    const block = (e: Event) => {
      if ((e.target as HTMLElement | null)?.closest?.("canvas")) e.preventDefault()
    }
    document.addEventListener("gesturestart", block, { passive: false })
    return () => document.removeEventListener("gesturestart", block)
  }, [])

  // Liens imprimés sur les dossiers 3D
  useEffect(() => {
    const on = (e: Event) => {
      const href = (e as CustomEvent<string>).detail
      // rapport complet : il se lit dans le portable (pièce 2)
      if (href === "app:report") {
        fx.laptopApp = "report"
        gotoRef.current("projets")
        return
      }
      window.location.assign(href)
    }
    window.addEventListener("mb:navigate", on)
    return () => window.removeEventListener("mb:navigate", on)
  }, [])

  // En quittant la scène : modes de la pièce remis à zéro (UV, coupure, billet)
  useEffect(
    () => () => {
      fx.uv = false
      fx.blackoutAt = 0
      fx.blackoutUntil = 0
      fx.b = 0
      fx.noteOut = false
      fx.boardCard = null
      fx.peek = null
      fx.idle = true
    },
    []
  )

  // Écran de chargement : acquisition, une piste par pièce (~1,5 s)
  useEffect(() => {
    if (reduced) {
      setLine(EVIDENCE.length)
      return
    }
    const iv = window.setInterval(() => setLine((l) => Math.min(l + 1, EVIDENCE.length)), 240)
    return () => window.clearInterval(iv)
  }, [reduced])
  useEffect(() => {
    if (ready && line >= EVIDENCE.length) {
      const id = window.setTimeout(() => setLoaded(true), reduced ? 0 : 900) // le temps de lire « vérifié »
      return () => window.clearTimeout(id)
    }
  }, [ready, line, reduced])

  /* Ouvrir une pièce : la caméra part d'abord, le contenu suit.
     - portable, badge, téléphone, serveur : interface collée sur l'objet
     - disque dur : dossier qui tombe sur la table
     - armoire : vue plongeante sur le tiroir, on choisit un dossier
       qui en sort (onArrive) puis s'ouvre */
  const select = useCallback(
    (id: EvidenceId) => {
      if (busy.current) return
      // coupure de courant : le portable et le serveur sont hors tension
      if ((id === "projets" || id === "competences") && powerOff()) {
        window.dispatchEvent(new CustomEvent("mb:nopower", { detail: id }))
        return
      }
      busy.current = true
      setHovered(null)
      setPeek(null)
      setSub(null)
      setFocused(id)
      if (isFramed(id) && !isPortal(id)) {
        later(() => {
          setView({ id, kind: "scene" })
          busy.current = false
        }, 650)
      } else if (isPortal(id)) {
        // le badge se retourne d'abord : le verso n'apparaît qu'une fois posé
        later(() => {
          setView({ id, kind: "portal" })
          busy.current = false
        }, 650)
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [reduced]
  )

  /* Armoire : le dossier choisi sort, se pose et s'ouvre en livre (3D).
     Le contenu est imprimé sur ses papiers : onArrive n'affiche que le dock */
  const onArrive = useCallback((id: EvidenceId) => {
    if (focusedRef.current !== id || subRef.current === null) return
    setView({ id, kind: "sheet" })
  }, [])

  const pickFolder = useCallback((i: number | null) => {
    if (busy.current) return
    setSub(i)
  }, [])

  /* Ranger (i = null) ou passer à un autre dossier : le contenu s'efface,
     puis le dossier se referme et retourne au tiroir (3D, à l'envers) */
  const fileBack = useCallback(
    (next: number | null = null) => {
      if (busy.current) return
      if (viewRef.current?.kind !== "sheet") {
        setSub(next)
        return
      }
      const id = viewRef.current.id
      busy.current = true
      setClosing(true)
      later(() => {
        setView({ id, kind: "scene" })
        setClosing(false)
        setSub(next)
        busy.current = false
      }, 260)
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [reduced]
  )

  const close = useCallback(
    (then?: () => void) => {
      if (!view) {
        // la caméra est encore en route : on annule simplement
        clearTimers()
        busy.current = false
        if (then) then()
        else setFocused(null)
        return
      }
      if (busy.current) {
        if (then) pending.current = then
        return
      }
      busy.current = true
      pending.current = then ?? null
      setSub(null)
      setClosing(true)
      later(
        () => {
          setView(null)
          setClosing(false)
          busy.current = false
          const next = pending.current
          pending.current = null
          if (next) next()
          else setFocused(null)
        },
        300
      )
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [view, reduced]
  )

  const goto = useCallback(
    (id: EvidenceId) => {
      if (focusedRef.current === id) return // déjà ouverte
      if (focusedRef.current) close(() => select(id))
      else select(id)
    },
    [close, select]
  )

  const gotoRef = useRef(goto)
  gotoRef.current = goto

  const nav = useCallback(
    (dir: 1 | -1) => {
      const cur = focusedRef.current
      if (!cur) return
      const i = EVIDENCE.findIndex((e) => e.id === cur)
      goto(EVIDENCE[(i + dir + EVIDENCE.length) % EVIDENCE.length].id)
    },
    [goto]
  )

  // Clavier : 1-6, Échap, flèches
  useEffect(() => {
    const KONAMI = ["ArrowUp", "ArrowUp", "ArrowDown", "ArrowDown", "ArrowLeft", "ArrowRight", "ArrowLeft", "ArrowRight", "b", "a"]
    let seq: string[] = []
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return
      // code Konami (vue d'ensemble) : coupure de courant
      if (!focusedRef.current) {
        seq = [...seq, e.key.length === 1 ? e.key.toLowerCase() : e.key].slice(-KONAMI.length)
        if (seq.join() === KONAMI.join()) {
          seq = []
          startBlackout()
          findEgg("konami")
          return
        }
      }
      // fiche du tableau décrochée : Échap la repunaise d'abord
      if (e.key === "Escape" && fx.boardCard) {
        fx.boardCard = null
        return
      }
      if (peekRef.current && e.key === "Escape") {
        // billet du trench sorti : on le remet d'abord dans la poche
        if (fx.noteOut) fx.noteOut = false
        else setPeek(peekRef.current === "usb" ? "kit" : null) // clavier de la clé : retour au kit
        return
      }
      if (peekRef.current === "case" || peekRef.current === "coat" || peekRef.current === "safe-in") return
      // gros plan sur le coffre : le clavier tape le code
      if (peekRef.current === "safe" || peekRef.current === "usb") {
        const k = /^[0-9]$/.test(e.key) ? e.key : e.key === "Enter" ? "OK" : e.key === "Backspace" || e.key === "Delete" ? "C" : null
        if (k) {
          e.preventDefault()
          window.dispatchEvent(new CustomEvent(peekRef.current === "usb" ? "mb:usb-key" : "mb:safe-key", { detail: k }))
        }
        return
      }
      if (e.key === "Escape" && focusedRef.current) {
        ;(document.activeElement as HTMLElement | null)?.blur?.()
        // d'abord on range le dossier / repose le tiroir, ensuite on quitte
        if (subRef.current !== null) {
          if (focusedRef.current === "parcours" || focusedRef.current === "enquete") fileBack()
          else setSub(null)
        } else close()
        return
      }
      // dossier de l'armoire ouvert : les flèches changent de dossier
      if (focusedRef.current === "parcours" && subRef.current !== null) {
        const d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0
        if (d) {
          fileBack((subRef.current + d + CABINET_COUNT) % CABINET_COUNT)
          return
        }
      }
      const tag = (e.target as HTMLElement | null)?.tagName?.toLowerCase()
      if (tag === "input" || tag === "textarea") return
      const n = Number(e.key)
      if (n >= 1 && n <= EVIDENCE.length) goto(EVIDENCE[n - 1].id)
      else if (e.key === "ArrowRight" && focusedRef.current) nav(1)
      else if (e.key === "ArrowLeft" && focusedRef.current) nav(-1)
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [close, goto, nav, fileBack])

  // Infobulle qui suit le pointeur
  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      if (tip.current) tip.current.style.transform = `translate(${e.clientX + 18}px, ${e.clientY + 14}px)`
    }
    window.addEventListener("pointermove", onMove)
    return () => window.removeEventListener("pointermove", onMove)
  }, [])

  // Pas de défilement sur la scène
  useEffect(() => {
    const prev = document.body.style.overflow
    document.body.style.overflow = "hidden"
    return () => {
      document.body.style.overflow = prev
    }
  }, [])

  if (!webgl) return <NoWebglPage />

  // armoire et tableau : un dossier physique sort puis s'ouvre en livre
  const onSub = (i: number | null) =>
    focusedRef.current === "parcours" || focusedRef.current === "enquete" ? pickFolder(i) : setSub(i)
  const back = () => {
    if (fx.boardCard) {
      fx.boardCard = null
      return
    }
    if (subRef.current !== null) {
      if (focusedRef.current === "parcours" || focusedRef.current === "enquete") fileBack()
      else setSub(null)
    } else close()
  }

  return (
    <div className="cs fixed inset-0 select-none overflow-hidden bg-[var(--ink)]">
      <Suspense fallback={null}>
        <CrimeScene
          hovered={hovered}
          focused={focused}
          onHover={setHovered}
          onSelect={goto}
          onArrive={onArrive}
          onBack={back}
          lang={lang}
          sub={sub}
          onSub={onSub}
          reduced={reduced}
          playing={loaded}
          onReady={() => setReady(true)}
          peek={peek}
          onPeek={(id) => !focusedRef.current && setPeek(id)}
        />
      </Suspense>

      {loaded && (
        <OverviewHud
          visible={!focused && !peek}
          delay={reduced ? 0 : 3.1}
          hovered={hovered}
          onHover={setHovered}
          onOpen={select}
        />
      )}

      <EvidenceTag ref={tip} id={hovered} visible={!!hovered && !focused && !peek} />
      <EggToast />
      <CaseToast />
      <CaseHud show={!focused && loaded} />
      <BlackoutFx />

      {peek && (
        <>
          <div className="cs-chip">
            <span className="num">?</span>
            <div className="body">
              <p className="cs-kicker">{t({ fr: "Hors registre", en: "Off the record" })}</p>
              <p className="v">
                {peek === "safe" || peek === "safe-in"
                  ? t({ fr: "Coffre-fort", en: "Safe" })
                  : peek === "registry"
                    ? t({ fr: "Registre des pièces", en: "Evidence log" })
                  : peek === "kit"
                    ? t({ fr: "Kit d'acquisition", en: "Acquisition kit" })
                  : peek === "usb"
                    ? t({ fr: "Clé USB chiffrée", en: "Encrypted USB key" })
                  : peek === "drawer"
                    ? t({ fr: "Tiroir du bureau", en: "Desk drawer" })
                  : peek === "street"
                    ? t({ fr: "Par la fenêtre", en: "Through the window" })
                  : peek === "coat"
                    ? t({ fr: "Portemanteau", en: "Coat rack" })
                    : t({ fr: "Mallette DFIR", en: "DFIR kit" })}
              </p>
            </div>
          </div>
          <p className="cs-hint">
            {touchText(
              peek === "safe"
              ? t({ fr: "Tapez le code à 4 chiffres (clavier ou touches), puis OK", en: "Enter the 4-digit code (keyboard or keypad), then OK" })
              : peek === "safe-in"
                ? kase.usb === "none"
                  ? t({ fr: "Fragment 1/3 relevé. Cliquez la clé USB pour la saisir", en: "Fragment 1/3 noted. Click the USB key to seize it" })
                  : t({ fr: "Fragment 1/3 relevé : 03h14_", en: "Fragment 1/3 noted: 03h14_" })
              : peek === "registry"
                ? t({ fr: "Cliquez une ligne pour ouvrir la pièce (ou touches 1 à 6)", en: "Click a line to open the exhibit (or keys 1 to 6)" })
              : peek === "kit"
                ? kase.usb === "none"
                  ? t({ fr: "Bloqueur d'écriture et disque scellé. Il manque un support à analyser", en: "Write-blocker and sealed drive. Something to analyse is missing" })
                  : kase.usb === "held"
                    ? t({ fr: "Cliquez le bloqueur d'écriture pour y brancher la clé USB du coffre", en: "Click the write-blocker to plug in the USB key from the safe" })
                    : !kase.unlocked
                      ? t({ fr: "La clé est chiffrée et verrouillée : cliquez-la pour taper son PIN sur son clavier", en: "The key is encrypted and locked: click it to enter its PIN on its keypad" })
                      : t({ fr: "Acquisition sur le portable : image hachée, puis fichier effacé récupéré", en: "Acquisition on the laptop: image hashed, then a deleted file recovered" })
              : peek === "usb"
                ? kase.unlocked
                  ? t({ fr: "Voyant vert : clé déverrouillée", en: "Green light: key unlocked" })
                  : usbEntry < 0
                    ? t({ fr: "Voyant rouge : PIN refusé", en: "Red light: PIN rejected" })
                    : `${t({ fr: "PIN à 4 chiffres (clavier ou touches), puis la touche clé", en: "4-digit PIN (keyboard or keypad), then the key button" })}  ${"●".repeat(usbEntry)}${"○".repeat(4 - usbEntry)}`
              : peek === "drawer"
                ? kase.drawer
                  ? t({ fr: "Tiroir ouvert : un carnet, un téléphone jetable, un reçu d'hôtel", en: "Drawer open: a notebook, a burner phone, a hotel receipt" })
                  : t({ fr: "Cadenas à 4 molettes : cliquez une molette pour la tourner. Le code n'est écrit nulle part sur ce bureau", en: "4-wheel padlock: click a wheel to turn it. The code isn't written anywhere on this desk" })
              : peek === "street"
                ? compact
                  ? t({ fr: "Glissez le doigt pour regarder la rue : en bas, à gauche, à droite", en: "Drag your finger to look at the street: down, left, right" })
                  : t({ fr: "Bougez la souris pour regarder la rue : en bas, à gauche, à droite", en: "Move the mouse to look at the street: down, left, right" })
              : peek === "coat"
                ? t({ fr: "Un billet dépasse de la poche droite : cliquez-le pour le lire, recliquez pour le ranger", en: "A note sticks out of the right pocket: click to read it, click again to put it back" })
                : t({ fr: "Cliquez le couvercle pour ouvrir ou fermer la mallette ; la lampe UV (lentille violette) pour la prendre, sa découpe pour la reposer", en: "Click the lid to open or close the case; the UV lamp (violet lens) to take it, its slot to put it back" }),
              compact
            )}
          </p>
          <div className="cs-dock-wrap">
            <div className="cs-dock">
              <button onClick={() => setPeek(peek === "usb" ? "kit" : null)}>
                <CornerUpLeft className="h-3.5 w-3.5" />
                {t({ fr: "Retour", en: "Back" })}
                <Key>Esc</Key>
              </button>
            </div>
          </div>
        </>
      )}

      {(view?.kind === "portal" || view?.kind === "scene") && (
        <>
          {view.kind === "portal" && <PortalSurface id={view.id} closing={closing} />}
          <SceneControls
            current={view.id}
            closing={closing}
            hint={
              view.id === "competences"
                ? sub === null
                  ? t({ fr: "Cliquez un tiroir pour l'inspecter", en: "Click a drawer to inspect it" })
                  : t({ fr: "Échap pour reposer le tiroir", en: "Esc to put the drawer back" })
                : view.id === "enquete"
                  ? sub === null
                    ? t({ fr: "Cliquez une fiche pour la lire, ou le dossier punaisé pour le rapport complet", en: "Click a card to read it, or the pinned folder for the full report" })
                    : undefined
                  : view.id === "profil"
                  ? t({ fr: "Cliquez la carte pour la retourner", en: "Click the card to flip it" })
                  : view.id === "parcours" && sub === null
                  ? t({ fr: "Un dossier par expérience : cliquez un onglet", en: "One folder per position: click a tab" })
                  : undefined
            }
            onBack={back}
            onNav={nav}
            onGoto={goto}
          />
        </>
      )}
      {view?.kind === "sheet" && view.id === "enquete" && (
        <div className={`cs-dock-wrap ${closing ? "is-closing" : ""}`}>
          <Dock
            onBack={() => fileBack()}
            backLabel={t({ fr: "Ranger le dossier", en: "Put it back" })}
            onPrev={() => nav(-1)}
            onNext={() => nav(1)}
            prevLabel={t({ fr: "Pièce précédente", en: "Previous exhibit" })}
            nextLabel={t({ fr: "Pièce suivante", en: "Next exhibit" })}
          >
            <EvidencePages current="enquete" onGoto={goto} />
          </Dock>
        </div>
      )}
      {view?.kind === "sheet" && view.id === "parcours" && sub !== null && (
        <>
          <div className={`cs-dock-wrap ${closing ? "is-closing" : ""}`}>
            <Dock
              onBack={() => fileBack()}
              backLabel={t({ fr: "Ranger le dossier", en: "File it back" })}
              onPrev={() => fileBack((sub - 1 + CABINET_COUNT) % CABINET_COUNT)}
              onNext={() => fileBack((sub + 1) % CABINET_COUNT)}
              prevLabel={t({ fr: "Dossier précédent", en: "Previous folder" })}
              nextLabel={t({ fr: "Dossier suivant", en: "Next folder" })}
            >
              <span className="count">
                {t({ fr: "Dossier", en: "Folder" })} {sub + 1}/{CABINET_COUNT}
              </span>
            </Dock>
          </div>
        </>
      )}

      {/* mobile en portrait : les surfaces larges se parcourent au doigt */}
      {((view && ["projets", "enquete", "parcours"].includes(view.id)) || peek === "case") && !closing && (
        <p className="cs-swipe">{t({ fr: "Glissez pour parcourir", en: "Swipe to explore" })}</p>
      )}

      <Loader step={line} ready={ready} gone={loaded} />
    </div>
  )
}
