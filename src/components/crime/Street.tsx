/* La rue derrière la fenêtre (expérience complète) et le regard par la fenêtre.
   - StreetScene : rue haussmannienne bouclée sous la pluie, premier étage.
     Dans la maquette, elle ne se voit QUE par la fenêtre : une coque invisible
     (qui n'écrit que la profondeur) l'entoure, percée à l'endroit de la vitre.
   - WindowTrip : clic sur la fenêtre, la vitre ondule comme un reflet, on la
     traverse, on regarde la rue, on revient vers la fenêtre éclairée, on rentre.
   Modèles de la rue conçus avec Gemini (dossier street/). Chronologie : trip.ts. */
import { Suspense, lazy, useEffect, useMemo, useState } from "react"
import { useFrame, useThree } from "@react-three/fiber"
import * as THREE from "three"
import { findEgg } from "./eggs"
import { quality, useQuality } from "./quality"
import { PrerenderedStreet, STREET_VIDEO } from "./PrerenderedStreet"
import { APPROACH_S, EXIT_S, EYE, EYE_PITCH, STREET_LIGHT_LAYER, lookingOut, setTripPhase, tickTrip, trip, tripActive } from "./trip"

const clamp01 = (v: number) => Math.min(1, Math.max(0, v))
const easeInOut = (p: number) => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2)

/* ─── La rue (module chargé à part) ─── */
const loadStreet = () => import("./StreetScene")
const StreetSceneContent = lazy(loadStreet)
// expérience complète : téléchargée dès le départ, prête (et compilée) avant l'intro
if (typeof window !== "undefined" && quality() === "full" && !STREET_VIDEO) void loadStreet()

export function StreetScene() {
  const q = useQuality()
  const [onTrip, setOnTrip] = useState(false)
  useEffect(() => {
    const on = (e: Event) => setOnTrip((e as CustomEvent<string>).detail !== "off")
    window.addEventListener("mb:trip", on)
    return () => window.removeEventListener("mb:trip", on)
  }, [])
  // mode léger : pas de rue (sauf le temps de la sortie par la fenêtre)
  if (q !== "full" && !onTrip) return null
  // rue précalculée (vidéo + profondeur) ; la scène 3D ne sert plus qu'au précalcul
  if (STREET_VIDEO) return <PrerenderedStreet />
  return (
    <Suspense fallback={null}>
      <StreetSceneContent />
    </Suspense>
  )
}

/* ─── Regarder par la fenêtre : la caméra vient au bord de la vitre, puis la
   tête suit la souris (ou le doigt) pour regarder la rue, en bas, à gauche,
   à droite. Sortie : Échap / Retour, la vue d'ensemble reprend la main. ─── */
const EYE_V = new THREE.Vector3(EYE.x, EYE.y, EYE.z)
// cadré sur le carreau bas droit : il remplit l'écran
const LOOK_FOV = 44

export function WindowTrip({ peek }: { peek: string | null }) {
  const { camera } = useThree()
  const cam = camera as THREE.PerspectiveCamera
  const s = useMemo(
    () => ({
      fromPos: new THREE.Vector3(),
      fromLook: new THREE.Vector3(),
      fov: 30,
      lookFov: LOOK_FOV,
      yaw: 0,
      pitch: EYE_PITCH,
      look: new THREE.Vector3(),
      dir: new THREE.Vector3(),
      // départ du recul (là où l'on était à la vitre)
      backPos: new THREE.Vector3(),
      backLook: new THREE.Vector3(),
      backFov: 44,
      euler: new THREE.Euler(0, 0, 0, "YXZ"),
    }),
    []
  )
  useEffect(() => {
    if (peek === "street" && trip.phase === "off") {
      s.fov = cam.fov
      s.lookFov = cam.aspect < 1 ? 66 : LOOK_FOV
      s.fromPos.copy(camera.position)
      camera.getWorldDirection(s.dir)
      s.fromLook.copy(camera.position).addScaledVector(s.dir, camera.position.distanceTo(EYE_V))
      s.yaw = 0
      s.pitch = EYE_PITCH
      setTripPhase("approach")
    } else if (peek !== "street" && tripActive()) {
      // recul : le même mouvement que l'approche, à l'envers (voir useFrame)
      s.backPos.copy(camera.position)
      camera.getWorldDirection(s.dir)
      s.backLook.copy(camera.position).add(s.dir)
      s.backFov = cam.fov
      setTripPhase("exit")
      findEgg("window")
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [peek])

  /** direction du regard : face à la vitre (-x), tournée de yaw / pitch */
  const lookDir = (yaw: number, pitch: number, out: THREE.Vector3) => {
    s.euler.set(pitch, Math.PI / 2 + yaw, 0)
    return out.set(0, 0, -1).applyEuler(s.euler)
  }

  useFrame(({ pointer }, dt) => {
    tickTrip(dt)
    // lumières de la rue : seulement le nez à la vitre
    if (lookingOut()) camera.layers.enable(STREET_LIGHT_LAYER)
    else camera.layers.disable(STREET_LIGHT_LAYER)
    const ph = trip.phase
    const t = trip.t
    if (ph === "exit") {
      // on recule de la vitre jusqu'à la vue d'ensemble, champ qui s'ouvre, même
      // courbe que l'approche ; la vue reprend ensuite la main sans à-coup
      const e = easeInOut(clamp01(t / EXIT_S))
      camera.position.lerpVectors(s.backPos, s.fromPos, e)
      s.look.lerpVectors(s.backLook, s.fromLook, e)
      cam.fov = THREE.MathUtils.lerp(s.backFov, s.fov, e)
      cam.updateProjectionMatrix()
      camera.up.set(0, 1, 0)
      camera.lookAt(s.look)
      if (t > EXIT_S) {
        cam.fov = s.fov
        cam.updateProjectionMatrix()
        setTripPhase("off")
      }
      return
    }
    if (ph === "approach") {
      const e = easeInOut(clamp01(t / APPROACH_S))
      camera.position.lerpVectors(s.fromPos, EYE_V, e)
      lookDir(0, EYE_PITCH, s.dir)
      s.look.lerpVectors(s.fromLook, s.dir.add(EYE_V), e)
      cam.fov = THREE.MathUtils.lerp(s.fov, s.lookFov, e)
      cam.updateProjectionMatrix()
      camera.up.set(0, 1, 0)
      camera.lookAt(s.look)
      if (t >= APPROACH_S) setTripPhase("window")
      return
    }
    if (ph !== "window") return
    // dev : caméra libre pour inspecter la rue (window.__tripCam = { pos, look })
    const dbg = import.meta.env.DEV ? (window as unknown as { __tripCam?: { pos: number[]; look: number[] } }).__tripCam : undefined
    if (dbg) {
      camera.position.fromArray(dbg.pos)
      camera.lookAt(s.look.fromArray(dbg.look))
      return
    }
    // la tête suit le pointeur : ~40° à gauche / à droite (au-delà on verrait la
    // pièce), en bas jusqu'au trottoir, un peu vers le haut pour les toits
    const k = 1 - Math.exp(-4 * dt)
    s.yaw += (-pointer.x * 0.5 - s.yaw) * k
    s.pitch += (THREE.MathUtils.clamp(EYE_PITCH + pointer.y * 0.5, -0.62, 0.14) - s.pitch) * k
    // pour voir la rue en bas, on colle le front à la vitre (à hauteur des
    // carreaux du bas : au-dessus, la traverse du milieu barre la vue)
    const lean = clamp01((EYE_PITCH - s.pitch) / 0.3)
    camera.position.set(EYE.x - lean * 0.12, EYE.y, EYE.z - s.yaw * 0.06)
    lookDir(s.yaw, s.pitch, s.dir)
    camera.up.set(0, 1, 0)
    camera.lookAt(s.look.copy(camera.position).add(s.dir))
  })
  return null
}
