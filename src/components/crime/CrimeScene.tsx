/* Scène de crime DFIR en diorama. Tout est procédural (géométries +
   textures canvas). Chargée en lazy depuis la page d'accueil.
   Pas de drei <Html> (son démontage casse au changement de route) :
   l'interface vit dans le DOM, à côté du canvas. */
import { useContext, useEffect, useMemo, useRef, useState } from "react"
import { useI18n } from "@/context/i18n"
import { Canvas, useFrame, useThree, type ThreeElements, type ThreeEvent } from "@react-three/fiber"
import {
  Bloom,
  EffectComposer,
  Noise,
  Outline,
  Select,
  Selection,
  Vignette,
} from "@react-three/postprocessing"
import { PerformanceMonitor } from "@react-three/drei"
import * as THREE from "three"
import { EVIDENCE, evidenceById, type EvidenceId } from "./evidence"
import { anchorRef, anchors, ReplicaCtx, WORK_LIGHT, FOLDER_READ, isFramed, PEEKS, PHONE_SCREEN_RADIUS, portalEls, PORTALS, quadMatrix, RACK_UNIT, SURFACES } from "./portals"
import { PROFILE, SKILL_GROUPS } from "@/data/portfolio"
import { clickable, pickable, CoatRack, Duck, Mug, Outlined, Safe, UvDecal, UvTraces } from "./Extras"
import { Box, Ctx, Cyl, type V3 } from "./primitives"
import { darkness, findEgg, fx, powerOff, sinceCut } from "./eggs"
import { Plant } from "./Plant"
import { ForensicTeam } from "./Forensics"
import { CaseBase, CaseLid } from "./CaseShell"
import { LaptopBase, LaptopLid } from "./LaptopModel"
import { EvidenceDrive, KitCables, WriteBlocker } from "./DriveKitModel"
import { ClockBody, HourHand, MinuteHand } from "./ClockModel"
import { BadgeHolder, lanyardGeometry, useLanyardTexture } from "./BadgeModel"
import { AcqScreen, DeskDrawer, KeysTrophy, UsbKeypad, UsbStick } from "./CaseProps"
import { Registry } from "./Registry"
import { isCompact, useCompact } from "./useCompact"
import { WindowModel } from "./WindowModel"
import { WindowTapeX } from "./WindowTape"
import { TapePost } from "./TapePost"
import { BackWall, buildFloorBoards, LeftWall } from "./RoomShell"
import { NamePlate } from "./NamePlate"
import { PaperSheet } from "./SmallProps"
import { USB_PIN, caseState, setCase, useCase } from "./investigation"
import { StreetScene, WindowTrip } from "./Street"
import { noSpecular } from "./noSpecular"
import { PHOTO_Y, POPUP, applyIntroClip, dive, fold, loadProgress, shadowBoost, folderProto, introClip, introSync, popupState } from "./intro/popup"
import { DeskProps } from "./intro/DeskProps"
import { IntroFolder } from "./intro/IntroFolder"
import { BRIEF0, BRIEF_S, DESK_ORIGIN, DESK_SCALE, FOLDER_SPOT, FOLDER_Y, INTRO_END, SCALE, SHOT_A, SPINE_X, briefingCam, coverAngle, ease, introCam, openView, popUnfold, sheetRect } from "./intro/paths"

const fallPos = new THREE.Vector3()
const fallLook = new THREE.Vector3()
const openPos = new THREE.Vector3()
const openLook = new THREE.Vector3()
import { BEACON_SPEED, VAN_TO_WINDOW, VEHICLE_PHASES, cameraOnTrip, lookingOut, streetClock, trip } from "./trip"
import { useQuality } from "./quality"
import { cabinetFolders, folderDoc, INVESTIGATION_FOLDER, investigationDoc, type CabinetFolder, type FolderDoc } from "./cabinet"
import {
  badgeBackInfoTexture,
  badgeTexture,
  corkboardTexture,
  boardForumTexture,
  boardHeaderTexture,
  boardNoteTexture,
  boardBackTexture,
  type BoardBackRow,
  boardPostItTexture,
  boardVectorTexture,
  caseFoamTexture,
  eggCrateTexture,
  evidenceBagTexture,
  folderPagesTextures,
  photoScaleTexture,
  type Pocket,
  folderStickerTexture,
  PAGE_H,
  PAGE_W,
  kraftTexture,
  sheetTexture,
  tabInsertTexture,
  labelTexture,
  markerTexture,
  phoneTexture,
  plaqueEngravingTexture,
  baseGlowTexture,
  rackTitleTexture,
  rackLabelTexture,
  rackTagTexture,
  rng,
  screenTexture,
  tapeTexture,
  TAPE_ASPECT,
} from "./textures"

export interface CrimeSceneProps {
  hovered: EvidenceId | null
  focused: EvidenceId | null
  onHover: (id: EvidenceId | null) => void
  onSelect: (id: EvidenceId) => void
  reduced: boolean
  /** L'intro démarre quand ce flag passe à true (fin du chargement) */
  playing: boolean
  onReady?: () => void
  /** Le dossier 3D de l'armoire est arrivé devant la caméra */
  onArrive?: (id: EvidenceId) => void
  /** Clic dans le vide pendant un zoom */
  onBack?: () => void
  lang: "fr" | "en"
  /** Tiroir de la baie inspecté (compétences) */
  sub: number | null
  onSub: (i: number | null) => void
  /** Gros plan hors registre (coffre-fort) */
  peek: string | null
  onPeek: (id: string | null) => void
}

/* Appareils tactiles (mobiles, tablettes) : ombres moins définies, beaucoup
   moins coûteuses, sans différence visible sur un petit écran */
const TOUCH = typeof window !== "undefined" && window.matchMedia("(pointer: coarse)").matches
const SHADOW_LG = TOUCH ? 1024 : 2048
const SHADOW_MD = TOUCH ? 512 : 1024

/* ─── Animation helpers ─────────────────────────────────────── */

const clamp01 = (x: number) => Math.min(1, Math.max(0, x))
const easeOutCubic = (p: number) => 1 - Math.pow(1 - p, 3)
const easeInOutCubic = (p: number) =>
  p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2
const easeOutBack = (p: number) => {
  const c1 = 1.9
  return 1 + (c1 + 1) * Math.pow(p - 1, 3) + c1 * Math.pow(p - 1, 2)
}
const easeOutBounce = (p: number) => {
  const n = 7.5625
  const d = 2.75
  if (p < 1 / d) return n * p * p
  if (p < 2 / d) return n * (p -= 1.5 / d) * p + 0.75
  if (p < 2.5 / d) return n * (p -= 2.25 / d) * p + 0.9375
  return n * (p -= 2.625 / d) * p + 0.984375
}

function useProgress(delay: number, duration: number) {
  const { reduced, t0 } = useContext(Ctx)
  return (t: number) => (reduced ? 1 : clamp01((t - t0.current - delay) / duration))
}

/* Tombe du ciel et rebondit */
/* Montage échelonné : chaque groupe de meubles est construit dans sa propre
   tâche (quelques dizaines de ms) au lieu d'un seul bloc de ~1 s qui fige la
   page. Le préchauffage attend que tout soit monté (stagger.mounted). */
const stagger = { queue: [] as (() => void)[], busy: false, pending: 0 }
// un seul groupe construit à la fois, chacun dans sa propre tâche ; file d'attente
// robuste au double montage de React (StrictMode) et au rechargement à chaud
function pump() {
  if (stagger.busy) return
  const next = stagger.queue.shift()
  if (!next) return
  stagger.busy = true
  window.setTimeout(next, 0)
}
function release() {
  stagger.busy = false
  stagger.pending--
  pump()
}
function useStaggered() {
  const [on, setOn] = useState(false)
  useEffect(() => {
    if (on) return
    let alive = true
    stagger.pending++
    const go = () => {
      if (alive) setOn(true)
      else release()
    }
    stagger.queue.push(go)
    pump()
    return () => {
      alive = false
      const i = stagger.queue.indexOf(go)
      if (i >= 0) {
        stagger.queue.splice(i, 1)
        stagger.pending--
      }
    }
  }, [on])
  useEffect(() => {
    if (on) release()
  }, [on])
  return on
}

function Drop({
  delay,
  height = 3,
  spin = 0,
  children,
  ...props
}: { delay: number; height?: number; spin?: number; children: React.ReactNode } & ThreeElements["group"]) {
  const inner = useRef<THREE.Group>(null)
  const progress = useProgress(delay, 0.95)
  /* Avant l'apparition : on masque les maillages, mais les lumières restent
     dans la scène à intensité nulle. Changer le nombre de lumières visibles
     forcerait three.js à recompiler tous les matériaux (saccade en pleine intro). */
  const saved = useRef<{ meshes: [THREE.Object3D, boolean][]; lights: [THREE.Light, number][] } | null>(null)
  const shown = useRef(false)
  const ready = useStaggered()
  useFrame(({ clock }) => {
    const g = inner.current
    if (!g || !ready) return
    const p = progress(clock.elapsedTime)
    const e = easeOutBounce(p)
    if (!shown.current) {
      if (!saved.current) {
        const meshes: [THREE.Object3D, boolean][] = []
        const lights: [THREE.Light, number][] = []
        g.traverse((o) => {
          if ((o as THREE.Light).isLight) lights.push([o as THREE.Light, (o as THREE.Light).intensity])
          else if ((o as THREE.Mesh).isMesh || (o as THREE.Points).isPoints) meshes.push([o, o.visible])
        })
        saved.current = { meshes, lights }
      }
      if (p > 0) {
        // apparition : on rend l'état d'origine une fois, puis on ne touche plus à rien
        shown.current = true
        saved.current.meshes.forEach(([o, v]) => (o.visible = v))
        saved.current.lights.forEach(([l, i]) => (l.intensity = i))
      } else {
        saved.current.meshes.forEach(([o]) => (o.visible = false))
        saved.current.lights.forEach(([l]) => (l.intensity = 0))
      }
    }
    // l'objet sort de la page du dossier (coupé net au niveau du papier, voir introClip)
    void e
    g.position.y = -(1 - easeOutBack(p)) * height
    g.rotation.y = (1 - easeOutCubic(p)) * spin * 0.25
  })
  return (
    <group {...props}>
      <group ref={inner}>
        {ready && children}
      </group>
    </group>
  )
}

/* Mur qui tombe du ciel en piqué (chute qui accélère), puis l'impact : petit
   écrasement, rebond sec, nuage de poussière au pied et secousse de caméra.
   En attente, il patiente très haut hors champ (jamais masqué : il porte des
   lumières, les masquer changerait leur nombre et ferait tout recompiler). */
const WALL_FALL = 0.7
/** hauteur dont le mur remonte (il attend sous la page, invisible grâce au plan de coupe) */
const WALL_RISE = 3.6
const DUST_N = 46
let dustSprite: THREE.Texture | null = null
function dustTexture() {
  if (dustSprite) return dustSprite
  const cv = document.createElement("canvas")
  cv.width = cv.height = 64
  const c = cv.getContext("2d")!
  const g = c.createRadialGradient(32, 32, 0, 32, 32, 32)
  g.addColorStop(0, "rgba(255,255,255,0.9)")
  g.addColorStop(0.45, "rgba(255,255,255,0.35)")
  g.addColorStop(1, "rgba(255,255,255,0)")
  c.fillStyle = g
  c.fillRect(0, 0, 64, 64)
  dustSprite = new THREE.CanvasTexture(cv)
  return dustSprite
}
function Hinge({
  delay,
  span,
  children,
  ...props
}: { delay: number; span: "x" | "z"; children: React.ReactNode } & ThreeElements["group"]) {
  const { reduced, t0 } = useContext(Ctx)
  const ref = useRef<THREE.Group>(null)
  const landed = useRef(false)
  const ready = useStaggered()
  // poussière soulevée au pied du mur : départ le long de la base, vers la pièce et vers le haut
  const dust = useMemo(() => {
    const r = rng(span === "x" ? 77 : 78)
    const base = new Float32Array(DUST_N * 3)
    const vel = new Float32Array(DUST_N * 3)
    for (let i = 0; i < DUST_N; i++) {
      const along = (r() - 0.5) * 6
      const out = 0.4 + r() * 1.4
      const side = (r() - 0.5) * 0.6
      base.set(span === "x" ? [along, 0.04, 0.06] : [0.06, 0.04, along], i * 3)
      vel.set(span === "x" ? [side, 0.35 + r() * 0.9, out] : [out, 0.35 + r() * 0.9, side], i * 3)
    }
    const geo = new THREE.BufferGeometry()
    geo.setAttribute("position", new THREE.BufferAttribute(base.slice(), 3))
    const mat = new THREE.PointsMaterial({
      map: dustTexture(),
      color: "#9a8f7c",
      size: 0.42,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    })
    return { geo, mat, base, vel }
  }, [span])
  useEffect(
    () => () => {
      dust.geo.dispose()
      dust.mat.dispose()
    },
    [dust]
  )
  useFrame(({ clock }) => {
    const g = ref.current
    if (!g) return
    const t = reduced ? 99 : clock.elapsedTime - t0.current - delay
    const u = clamp01(t / WALL_FALL)
    const k = t - WALL_FALL // temps depuis l'impact
    // le mur sort de la page du dossier (coupé au niveau du papier, voir introClip)
    if (k < 0) {
      g.position.y = -WALL_RISE * Math.pow(1 - u, 3)
      g.scale.y = 1
    } else {
      // petit rebond en butée, écrasement qui se relâche
      g.position.y = Math.abs(Math.sin(k * 22)) * 0.04 * Math.exp(-k * 11)
      g.scale.y = 1 - 0.03 * Math.exp(-k * 14) * Math.cos(k * 40)
      if (!landed.current && !reduced) {
        landed.current = true
        fx.shake = Math.min(1.4, fx.shake + 1)
      }
    }
    // nuage de poussière (1,3 s)
    const p = dust.geo.attributes.position as THREE.BufferAttribute
    if (k > 0 && k < 1.3 && !reduced) {
      const drag = (1 - Math.exp(-k * 2.6)) / 2.6 // ralentit dans l'air
      for (let i = 0; i < DUST_N; i++) {
        p.setXYZ(
          i,
          dust.base[i * 3] + dust.vel[i * 3] * drag,
          dust.base[i * 3 + 1] + dust.vel[i * 3 + 1] * drag * 0.8,
          dust.base[i * 3 + 2] + dust.vel[i * 3 + 2] * drag
        )
      }
      p.needsUpdate = true
      dust.mat.opacity = 0.55 * Math.min(1, k * 12) * (1 - k / 1.3)
      dust.mat.size = 0.3 + k * 0.5
    } else dust.mat.opacity = 0
  })
  return (
    <group {...props}>
      <group ref={ref} position={[0, -WALL_RISE, 0]}>
        {ready && children}
      </group>
      <points geometry={dust.geo} material={dust.mat} raycast={() => null} frustumCulled={false} />
    </group>
  )
}

/* ─── Primitives ───────────────────────────────────────────── */




/* Feuille volante (modèle Gemini). À l'intro elle tombe comme une feuille :
   balancier d'un côté à l'autre, elle penche dans le sens où elle glisse,
   tourne sur elle-même, ralentit et se pose à plat. */
function Paper({ seed, position, delay }: { seed: number; position: V3; delay: number }) {
  const { reduced, t0 } = useContext(Ctx)
  const r = rng(seed)
  const yaw = r() * Math.PI * 2
  const dir = r() < 0.5 ? -1 : 1
  const phase = r() * Math.PI * 2
  const g = useRef<THREE.Group>(null)
  const FALL = 1.9
  const H = 2.3
  useFrame(({ clock }) => {
    const o = g.current
    if (!o) return
    const p = reduced ? 1 : clamp01((clock.elapsedTime - t0.current - delay) / FALL)
    o.visible = p > 0
    const rest = 1 - p
    // descente presque régulière (la feuille plane), qui se tasse à l'arrivée
    const y = H * rest * (1 - 0.35 * p)
    // balancier : trois allers-retours qui s'amortissent
    const w = p * Math.PI * 6 + phase
    const amp = rest * rest
    o.position.set(position[0] + Math.sin(w) * 0.32 * amp, position[1] + y, position[2] + Math.sin(w * 0.5 + 1) * 0.18 * amp)
    // elle penche dans le sens de la glissade et pivote doucement
    o.rotation.set(Math.cos(w) * 0.75 * amp, yaw + dir * rest * 2.4, Math.cos(w) * 0.45 * amp * dir)
  })
  return (
    <group ref={g} position={position} rotation={[0, yaw, 0]} visible={false}>
      <PaperSheet seed={seed} onDesk={position[1] > 0.5} />
    </group>
  )
}

/* Toutes les feuilles éparpillées : elles arrivent une fois les meubles posés */
function Papers() {
  return (
    <>
      <Paper seed={1} position={[-0.4, 0.792, -2.4]} delay={2.45} />
      <Paper seed={21} position={[-2.0, 0.003, -0.85]} delay={2.3} />
      <Paper seed={22} position={[-1.85, 0.004, -1.25]} delay={2.55} />
      <Paper seed={23} position={[-2.15, 0.005, -0.55]} delay={2.85} />
      <Paper seed={31} position={[0.3, 0.003, 0.2]} delay={2.6} />
      <Paper seed={32} position={[-0.4, 0.004, -0.2]} delay={3.0} />
    </>
  )
}

/* ─── Pièces à conviction ─────────────────────────────────── */

function Hit({
  id,
  hovered,
  focused,
  onHover,
  onSelect,
  children,
}: {
  id: EvidenceId
  hovered: EvidenceId | null
  focused: EvidenceId | null
  onHover: (id: EvidenceId | null) => void
  onSelect: (id: EvidenceId) => void
  children: React.ReactNode
}) {
  return (
    <Select enabled={focused !== id ? hovered === id : !isFramed(id)}>
      <group
        onPointerOver={(e: ThreeEvent<PointerEvent>) => {
          e.stopPropagation()
          onHover(id)
        }}
        onPointerOut={() => onHover(null)}
        onClick={(e: ThreeEvent<MouseEvent>) => {
          e.stopPropagation()
          if (e.delta > 6) return
          onSelect(id)
        }}
      >
        {children}
      </group>
    </Select>
  )
}

/* Téléphone : une zone de toucher invisible (~40 cm) autour de chaque pièce du
   registre. Le badge ou le téléphone font 10 à 15 px à l'écran : trop petits
   pour un doigt. Matériau invisible : rien n'est dessiné, le toucher marche. */
function TouchTargets({
  focused,
  onHover,
  onSelect,
}: {
  focused: EvidenceId | null
  onHover: (id: EvidenceId | null) => void
  onSelect: (id: EvidenceId) => void
}) {
  const compact = useCompact()
  if (!compact || focused) return null
  return (
    <group>
      {EVIDENCE.map((ev) => (
        <mesh
          key={ev.id}
          position={ev.at}
          onPointerOver={(e: ThreeEvent<PointerEvent>) => {
            if (!fx.idle || fx.peek) return
            e.stopPropagation()
            onHover(ev.id)
          }}
          onPointerOut={() => onHover(null)}
          onClick={(e: ThreeEvent<MouseEvent>) => {
            if (!fx.idle || fx.peek || e.delta > 10) return
            e.stopPropagation()
            onSelect(ev.id)
          }}
        >
          <sphereGeometry args={[ev.id === "enquete" ? 0.6 : 0.42, 12, 8]} />
          <meshBasicMaterial visible={false} />
        </mesh>
      ))}
    </group>
  )
}

function Laptop() {
  const replica = useContext(ReplicaCtx)
  const screen = useMemo(() => screenTexture(), [])
  const last = useRef(0)
  const black = useRef<THREE.Mesh>(null)
  const crt = useRef<THREE.Mesh>(null)
  useFrame(({ clock }) => {
    // coupure : l'écran s'éteint comme un vieux tube (il se replie en ligne puis en point)
    const off = powerOff()
    const sc = sinceCut()
    if (black.current) black.current.visible = off
    if (crt.current) {
      const a = clamp01(sc / 140) // repli vertical
      const b = clamp01((sc - 140) / 160) // repli horizontal
      crt.current.visible = off && sc < 320
      crt.current.scale.set(Math.max(0.004, 1 - b * b), Math.max(0.008, 1 - a), 1)
    }
    const t = clock.elapsedTime
    if (t - last.current > 0.12) {
      last.current = t
      if (Math.random() < 0.35) screen.tick()
      screen.update(t)
    }
  })
  return (
    <group position={[0.15, 0.79, -2.35]} rotation={[0, -0.18, 0]}>
      <LaptopBase />
      <group position={[0, 0.025, -0.21]} rotation={[-0.32, 0, 0]}>
        <LaptopLid />
        <mesh ref={replica ? undefined : anchorRef("projets")} position={[0, 0.205, 0.0101]}>
          <planeGeometry args={[0.57, 0.355]} />
          <meshStandardMaterial
            map={screen.tex}
            emissiveMap={screen.tex}
            emissive="#ffffff"
            emissiveIntensity={1.7}
            toneMapped={false}
          />
        </mesh>
        {/* acquisition de la clé USB (enquête 26-MB) */}
        <AcqScreen w={0.57} h={0.355} position={[0, 0.205, 0.0102]} />
        {/* écran éteint (coupure de courant) + trait lumineux du tube qui se replie */}
        <mesh ref={black} position={[0, 0.205, 0.0104]} visible={false} raycast={() => null}>
          <planeGeometry args={[0.57, 0.355]} />
          <meshBasicMaterial color="#050608" />
        </mesh>
        <mesh ref={crt} position={[0, 0.205, 0.0107]} visible={false} raycast={() => null}>
          <planeGeometry args={[0.57, 0.355]} />
          <meshBasicMaterial color="#e8f4ff" toneMapped={false} />
        </mesh>
      </group>
    </group>
  )
}

function DriveKit({ onPeek }: { onPeek: (id: string | null) => void }) {
  const kase = useCase()
  const replica = useContext(ReplicaCtx)
  const led = useRef<THREE.MeshStandardMaterial>(null)
  useFrame(({ clock }) => {
    if (led.current)
      led.current.emissiveIntensity = powerOff() ? 0 : Math.random() < 0.5 + Math.sin(clock.elapsedTime * 9) * 0.3 ? 6 : 0.3
  })
  const { lang: tagLang } = useI18n()
  const sealTex = useMemo(() => labelTexture(tagLang === "en" ? ["EXHIBIT 07", "HDD 2 TB"] : ["SCELLÉ 07", "HDD 2 To"], "#f3f0e6", "#b01c1c"), [tagLang])
  return (
    <group>
      <KitCables />
      {/* gros plan : le kit ET le portable, pour voir l'acquisition se faire */}
      <mesh ref={replica ? undefined : anchorRef("kit")} position={[0.66, 0.98, -2.3]} rotation={[-0.55, 0, 0]} raycast={() => null}>
        <planeGeometry args={[0.1, 0.1]} />
        <meshBasicMaterial visible={false} />
      </mesh>
      <Outlined enabled={() => (fx.idle && !fx.peek) || (fx.peek === "kit" && kase.usb === "held")}>
        <group
          position={[1.25, 0.79, -2.2]}
          rotation={[0, 0.3, 0]}
          {...clickable(
            () => {
              if (!fx.peek) return onPeek("kit")
              // la clé du coffre en main : on la branche sur le bloqueur d'écriture.
              // Elle est chiffrée : l'acquisition attend son PIN (UsbKeypad)
              setCase({ usb: "plugged" })
            },
            () => fx.idle && (!fx.peek || (fx.peek === "kit" && kase.usb === "held"))
          )}
        >
          <group position={[-0.05, 0, 0]}>
            <WriteBlocker ledRef={led} />
          </group>
          <group position={[0.13, 0, 0.02]}>
            <EvidenceDrive sealTex={sealTex} />
          </group>
          {/* clé du coffre branchée sur le port avant */}
          {kase.usb === "plugged" && (
            <group
              {...clickable(
                () => onPeek("usb"),
                () => fx.idle && fx.peek === "kit" && !caseState().unlocked
              )}
            >
              <UsbStick position={[-0.05, 0.022, 0.09]} rotation={[0, Math.PI / 2, 0]}>
                <UsbKeypad live={!replica} onUnlock={() => onPeek("kit")} />
              </UsbStick>
              {/* gros plan sur le clavier de la clé (vue plongeante, connecteur en haut) */}
              <mesh ref={replica ? undefined : anchorRef("usb")} position={[-0.05, 0.029, 0.087]} rotation={[-Math.PI / 2 + 0.5, 0, 0]} raycast={() => null}>
                <planeGeometry args={[0.02, 0.02]} />
                <meshBasicMaterial visible={false} />
              </mesh>
            </group>
          )}
        </group>
      </Outlined>
    </group>
  )
}

/* Tiroir serveur 2U et intérieur de la baie (modèle conçu avec Gemini) :
   chaque compétence a son voyant, qui clignote lentement et irrégulièrement */
const RACK_BAY = { cols: 2, rows: 3, bw: 0.168, bh: 0.042, gx: 0.008, gy: 0.004, x0: -0.088, y0: 0.036, ledOx: -0.057 }
const LED_OFF = new THREE.Color("#14181e")
const LED_TMP = new THREE.Color()

function RackUnit({
  index,
  title,
  items,
  open,
  selected,
  onPick,
  reduced,
}: {
  index: number
  title: string
  items: string[]
  open: { current: number }
  selected: boolean
  onPick: () => void
  reduced?: boolean
}) {
  const ctx = useContext(Ctx)
  const isReduced = reduced ?? ctx.reduced
  const group = useRef<THREE.Group>(null)
  const titleMat = useRef<THREE.MeshStandardMaterial>(null)
  const skillLeds = useRef<THREE.InstancedMesh>(null)
  const vents = useRef<THREE.InstancedMesh>(null)
  const pull = useRef(0)
  const [hover, setHover] = useState(false)
  const skills = useMemo(() => items.slice(0, 6), [items])

  const titleTex = useMemo(() => rackTitleTexture(index, title), [index, title])
  const tagTex = useMemo(() => rackTagTexture(index), [index])
  const labelTexs = useMemo(() => skills.map((s, k) => rackLabelTexture(s, k)), [skills])
  useEffect(() => () => titleTex.dispose(), [titleTex])
  useEffect(() => () => tagTex.dispose(), [tagTex])
  useEffect(() => () => labelTexs.forEach((t) => t.dispose()), [labelTexs])

  const mats = useMemo(
    () => ({
      mDark: new THREE.MeshStandardMaterial({ color: "#1b1e23", metalness: 0.65, roughness: 0.38 }),
      mMid: new THREE.MeshStandardMaterial({ color: "#23262d", metalness: 0.6, roughness: 0.35 }),
      mLight: new THREE.MeshStandardMaterial({ color: "#2b2f37", metalness: 0.75, roughness: 0.3 }),
      mChrome: new THREE.MeshStandardMaterial({ color: "#767d89", metalness: 0.85, roughness: 0.25 }),
      mVoid: new THREE.MeshStandardMaterial({ color: "#090b0f", metalness: 0.2, roughness: 0.82 }),
      mOrange: new THREE.MeshStandardMaterial({ color: "#c4452b", metalness: 0.25, roughness: 0.42 }),
      mBlue: new THREE.MeshStandardMaterial({ color: "#1e74d4", metalness: 0.2, roughness: 0.4 }),
      mLabel: new THREE.MeshStandardMaterial({ color: "#eeece4", metalness: 0.05, roughness: 0.75 }),
      mBoot: new THREE.MeshStandardMaterial({ color: "#ffb000", emissive: "#ffb000", emissiveIntensity: 4, toneMapped: false }),
      mPost: new THREE.MeshStandardMaterial({ color: "#14181e", emissive: "#3bff8a", emissiveIntensity: 0, toneMapped: false }),
      mPower: new THREE.MeshStandardMaterial({ color: "#182420", emissive: "#38e8b0", emissiveIntensity: 0.15, toneMapped: false }),
      mSkillLed: new THREE.MeshBasicMaterial({ toneMapped: false }),
    }),
    []
  )
  const geos = useMemo(
    () => ({
      box: new THREE.BoxGeometry(1, 1, 1),
      cyl12: new THREE.CylinderGeometry(1, 1, 1, 12),
      cyl6: new THREE.CylinderGeometry(1, 1, 1, 6),
      sphere: new THREE.SphereGeometry(1, 10, 10),
      torus: new THREE.TorusGeometry(0.006, 0.0011, 8, 24),
    }),
    []
  )
  useEffect(() => () => { Object.values(mats).forEach((m) => m.dispose()); Object.values(geos).forEach((g) => g.dispose()) }, [mats, geos])

  const slots = useMemo(
    () =>
      Array.from({ length: 6 }, (_, k) => ({
        k,
        cx: RACK_BAY.x0 + (k % RACK_BAY.cols) * (RACK_BAY.bw + RACK_BAY.gx),
        cy: RACK_BAY.y0 - Math.floor(k / RACK_BAY.cols) * (RACK_BAY.bh + RACK_BAY.gy),
      })),
    []
  )

  const bays = useMemo(() => {
    const r = rng(300 + index * 17)
    return skills.map((_, k) => {
      const s = slots[k]
      const p1 = 1.2 + r() * 1.8
      return {
        x: s.cx + RACK_BAY.ledOx,
        y: s.cy,
        p1,
        p2: p1 * (1.63 + r() * 0.55),
        ph1: r() * Math.PI * 2,
        ph2: r() * Math.PI * 2,
        col: new THREE.Color(r() < 0.24 ? "#ffb020" : "#3bff8a"),
      }
    })
  }, [skills, slots, index])

  const ventSlots = useMemo(() => {
    const out: { p: V3; s: V3 }[] = []
    for (let r = 0; r < 3; r++) {
      const n = r === 1 ? 35 : 36
      const ox = r === 1 ? -0.1613 : -0.166
      for (let c = 0; c < n; c++) out.push({ p: [ox + c * 0.00948, -0.0982 + r * 0.0052, 0.156], s: [0.0054, 0.003, 0.0012] })
    }
    slots.forEach(({ k, cx, cy }) => {
      if (k < skills.length) {
        for (let row = 0; row < 6; row++)
          for (let col = 0; col < 3; col++)
            out.push({ p: [cx + 0.064 + col * 0.0072, cy - 0.014 + row * 0.0056, 0.1586], s: [0.004, 0.0028, 0.0012] })
        for (let g = 0; g < 3; g++)
          out.push({ p: [cx - 0.073, cy - 0.0025 - g * 0.005, 0.1631], s: [0.0115, 0.0018, 0.001] })
      } else {
        for (let row = 0; row < 4; row++)
          for (let col = 0; col < 16; col++)
            out.push({ p: [cx - 0.056 + col * 0.0088, cy - 0.011 + row * 0.0073, 0.156], s: [0.0052, 0.0032, 0.0012] })
      }
    })
    return out
  }, [slots, skills.length])

  useEffect(() => {
    const im = skillLeds.current
    if (!im) return
    const dummy = new THREE.Object3D()
    bays.forEach((b, k) => {
      dummy.position.set(b.x, b.y, 0.1604)
      dummy.scale.set(0.0048, 0.0068, 0.003)
      dummy.updateMatrix()
      im.setMatrixAt(k, dummy.matrix)
      im.setColorAt(k, LED_OFF)
    })
    im.instanceMatrix.needsUpdate = true
    if (im.instanceColor) im.instanceColor.needsUpdate = true
  }, [bays])

  useEffect(() => {
    const im = vents.current
    if (!im) return
    const dummy = new THREE.Object3D()
    ventSlots.forEach((v, i) => {
      dummy.position.set(...v.p)
      dummy.scale.set(...v.s)
      dummy.updateMatrix()
      im.setMatrixAt(i, dummy.matrix)
    })
    im.instanceMatrix.needsUpdate = true
  }, [ventSlots])

  useFrame(({ clock }, dt) => {
    const g = group.current
    if (!g) return
    const t = clock.elapsedTime
    const a = open.current
    // rangé : façade (poignées comprises) derrière la porte fermée (z 0,34)
    const base = easeOutBack(clamp01(a * 2.4 - 0.9 - index * 0.22)) * 0.195
    const extra = selected ? 0.16 : hover && a > 0.9 ? 0.035 : 0
    pull.current = THREE.MathUtils.damp(pull.current, extra, 7, dt)
    g.position.z = 0.16 + base + pull.current
    const booted = a * 2.4 - 1.2 - index * 0.22 > 0
    mats.mBoot.color.set(booted ? "#3bff8a" : "#ffb000")
    mats.mBoot.emissive.set(booted ? "#3bff8a" : "#ffb000")
    mats.mBoot.emissiveIntensity = Math.sin(t * 7 + index * 2) > -0.3 ? 6 : 1.5
    mats.mPost.color.set(booted ? "#3bff8a" : "#14181e")
    mats.mPost.emissiveIntensity = booted ? 2.6 : 0
    mats.mPower.emissiveIntensity = booted ? (selected || hover ? 2.8 : 1.8) : 0.12
    if (titleMat.current) titleMat.current.emissiveIntensity = booted ? (selected || hover ? 0.55 : 0.34) : 0.05
    const im = skillLeds.current
    if (im) {
      for (let k = 0; k < bays.length; k++) {
        const b = bays[k]
        if (!booted) LED_TMP.copy(LED_OFF)
        else if (isReduced) LED_TMP.copy(b.col).multiplyScalar(1.6)
        else {
          const w = 0.65 * Math.sin((t / b.p1) * Math.PI * 2 + b.ph1) + 0.35 * Math.sin((t / b.p2) * Math.PI * 2 + b.ph2)
          LED_TMP.copy(b.col).multiplyScalar(0.14 + THREE.MathUtils.smoothstep(w, -0.15, 0.72) * 2.4)
        }
        im.setColorAt(k, LED_TMP)
      }
      if (im.instanceColor) im.instanceColor.needsUpdate = true
    }
  })

  const B = (p: V3, s: V3, m: THREE.Material, cast = false) => (
    <mesh geometry={geos.box} material={m} position={p} scale={s} castShadow={cast} receiveShadow />
  )
  const C = (p: V3, s: V3, m: THREE.Material, g = geos.cyl12, rot: V3 = [Math.PI / 2, 0, 0]) => (
    <mesh geometry={g} material={m} position={p} scale={s} rotation={rot} receiveShadow />
  )

  return (
    <group
      ref={group}
      position={[0, 0.96 - index * 0.255, 0.16]}
      onPointerOver={(e: ThreeEvent<PointerEvent>) => {
        if (open.current < 0.9) return
        e.stopPropagation(); setHover(true); document.body.style.cursor = "pointer"
      }}
      onPointerOut={() => { setHover(false); document.body.style.cursor = "" }}
      onClick={(e: ThreeEvent<MouseEvent>) => {
        if (open.current < 0.9 || e.delta > 6) return
        e.stopPropagation(); onPick()
      }}
    >
      {B([0, 0, 0], [0.4, 0.22, 0.3], mats.mMid, true)}
      <mesh ref={anchorRef(`unit-${index}`)} position={[0, 0, 0.151]}>
        <planeGeometry args={[0.4, 0.22]} />
        <meshBasicMaterial visible={false} />
      </mesh>
      {/* recessed bezel backplate, perimeter frame & section dividers */}
      {B([0, 0, 0.1517], [0.358, 0.212, 0.001], mats.mVoid)}
      {B([0, 0.107, 0.1546], [0.362, 0.006, 0.0056], mats.mDark)}
      {B([0, -0.107, 0.1546], [0.362, 0.006, 0.0056], mats.mDark)}
      {B([0, 0.062, 0.1542], [0.354, 0.0036, 0.0046], mats.mDark)}
      {B([0, -0.081, 0.1542], [0.354, 0.003, 0.0046], mats.mDark)}
      {/* raised rack ears, hex screws & tubular pull handles */}
      {([-1, 1] as const).map((s) => (
        <group key={s}>
          {B([s * 0.179, 0, 0.1546], [0.006, 0.214, 0.0056], mats.mDark)}
          {B([s * 0.191, 0, 0.154], [0.018, 0.218, 0.005], mats.mLight)}
          {B([s * 0.19, 0.042, 0.1618], [0.0052, 0.0055, 0.011], mats.mDark)}
          {B([s * 0.19, -0.042, 0.1618], [0.0052, 0.0055, 0.011], mats.mDark)}
          {C([s * 0.19, 0, 0.1665], [0.0028, 0.092, 0.0028], mats.mLight, geos.cyl12, [0, 0, 0])}
          {C([s * 0.191, 0.088, 0.1578], [0.0042, 0.0028, 0.0042], mats.mChrome, geos.cyl6)}
          {C([s * 0.191, -0.088, 0.1578], [0.0042, 0.0028, 0.0042], mats.mChrome, geos.cyl6)}
        </group>
      ))}
      {/* header strip: boot LED, nameplate, POST OK light-pipe, evidence tag, 2x USB 3.0, power button */}
      {B([0, 0.084, 0.1528], [0.352, 0.04, 0.0014], mats.mDark)}
      {C([-0.165, 0.084, 0.1545], [0.0078, 0.0028, 0.0078], mats.mLight)}
      {C([-0.165, 0.084, 0.1554], [0.0058, 0.002, 0.0058], mats.mVoid)}
      <mesh geometry={geos.sphere} material={mats.mBoot} position={[-0.165, 0.084, 0.1562]} scale={0.005} />
      {B([-0.078, 0.084, 0.1546], [0.148, 0.038, 0.0032], mats.mMid)}
      <mesh position={[-0.078, 0.084, 0.1565]} receiveShadow>
        <planeGeometry args={[0.144, 0.036]} />
        <meshStandardMaterial ref={titleMat} map={titleTex} emissiveMap={titleTex} emissive="#c8e0ff" emissiveIntensity={0.05} metalness={0.25} roughness={0.45} />
      </mesh>
      {B([0.044, 0.0955, 0.1546], [0.074, 0.0085, 0.0032], mats.mDark)}
      {B([0.044, 0.0955, 0.1564], [0.066, 0.0034, 0.0026], mats.mPost)}
      {B([0.044, 0.0765, 0.1544], [0.074, 0.024, 0.0024], mats.mLabel)}
      <mesh position={[0.044, 0.0765, 0.1559]} receiveShadow>
        <planeGeometry args={[0.072, 0.0225]} />
        <meshStandardMaterial map={tagTex} roughness={0.78} metalness={0.05} />
      </mesh>
      {[0.0925, 0.0755].map((uy) => (
        <group key={uy}>
          {B([0.106, uy, 0.1546], [0.028, 0.0115, 0.0036], mats.mLight)}
          {B([0.106, uy, 0.1556], [0.024, 0.0075, 0.0026], mats.mVoid)}
          {B([0.106, uy + 0.0014, 0.1564], [0.021, 0.0022, 0.003], mats.mBlue)}
        </group>
      ))}
      {C([0.15, 0.084, 0.1548], [0.0138, 0.004, 0.0138], mats.mLight)}
      {C([0.15, 0.084, 0.1562], [0.0108, 0.0026, 0.0108], mats.mVoid)}
      {C([0.15, 0.084, 0.1574], [0.0092, 0.0036, 0.0092], mats.mMid)}
      <mesh geometry={geos.torus} material={mats.mPower} position={[0.15, 0.084, 0.1595]} />
      {B([0.15, 0.0862, 0.1596], [0.0015, 0.0052, 0.0012], mats.mPower)}
      {/* 2x3 hot-swap drive caddies & blank filler panels */}
      {slots.map(({ k, cx, cy }) =>
        k < skills.length ? (
          <group key={k}>
            {B([cx, cy, 0.1552], [RACK_BAY.bw, RACK_BAY.bh, 0.0065], mats.mMid, true)}
            {B([cx - 0.073, cy, 0.1602], [0.016, 0.036, 0.0055], mats.mDark, true)}
            {B([cx - 0.073, cy + 0.0095, 0.1626], [0.013, 0.011, 0.0045], mats.mOrange)}
            {B([cx + RACK_BAY.ledOx, cy, 0.1592], [0.0076, 0.0105, 0.0024], mats.mVoid)}
            {B([cx + 0.003, cy, 0.1591], [0.106, 0.028, 0.0014], mats.mLabel)}
            <mesh position={[cx + 0.003, cy, 0.1602]} receiveShadow>
              <planeGeometry args={[0.104, 0.026]} />
              <meshStandardMaterial map={labelTexs[k]} roughness={0.78} metalness={0.05} />
            </mesh>
          </group>
        ) : (
          <group key={k}>
            {B([cx, cy, 0.1538], [RACK_BAY.bw, RACK_BAY.bh, 0.004], mats.mDark)}
            {B([cx - 0.073, cy, 0.1566], [0.014, 0.032, 0.0024], mats.mMid)}
          </group>
        )
      )}
      {/* bottom perforated intake strip housing + instanced vent/intake perforations + per-skill LEDs */}
      {B([0, -0.093, 0.1538], [0.35, 0.019, 0.004], mats.mMid)}
      <instancedMesh key={`v-${ventSlots.length}`} ref={vents} args={[geos.box, mats.mVoid, ventSlots.length]} frustumCulled={false} />
      {bays.length > 0 && (
        <instancedMesh key={`l-${bays.length}`} ref={skillLeds} args={[geos.box, mats.mSkillLed, bays.length]} frustumCulled={false} />
      )}
    </group>
  )
}

function RackInterior() {
  const holes = useRef<THREE.InstancedMesh>(null)
  const ports = useMemo(() => {
    const xs: number[] = []
    for (let k = 0; k < 6; k++) xs.push(-0.152 + k * 0.025)
    for (let k = 0; k < 6; k++) xs.push(0.027 + k * 0.025)
    return xs
  }, [])
  const cables = useMemo(() => {
    const mk = (pts: V3[], rad: number, color: string) => ({
      geo: new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), 14, rad, 5, false),
      color,
    })
    return [
      // short looping patch cables on 1U patch panel (all y >= 1.09, z <= 0.332)
      mk([[-0.152, 1.112, 0.314], [-0.127, 1.096, 0.331], [-0.102, 1.112, 0.314]], 0.0026, "#2f74c0"),
      mk([[-0.052, 1.112, 0.314], [-0.012, 1.093, 0.332], [0.027, 1.112, 0.314]], 0.0026, "#d9a026"),
      mk([[0.077, 1.112, 0.314], [0.102, 1.097, 0.33], [0.127, 1.112, 0.314]], 0.0026, "#2ca8b8"),
      mk([[-0.127, 1.112, 0.314], [-0.172, 1.104, 0.326], [-0.19, 1.114, 0.25], [-0.175, 1.11, -0.28]], 0.0026, "#b83232"),
      mk([[0.152, 1.112, 0.314], [0.184, 1.106, 0.324], [0.188, 1.118, 0.23], [0.165, 1.11, -0.28]], 0.0026, "#2f74c0"),
      // rear vertical cable bundle + PDU power feeds (all z <= -0.25)
      mk([[-0.162, 1.11, -0.295], [-0.158, 0.72, -0.292], [-0.16, 0.35, -0.295], [-0.148, 0.08, -0.285]], 0.008, "#121418"),
      mk([[-0.146, 1.1, -0.3], [-0.142, 0.68, -0.286], [-0.145, 0.32, -0.292], [-0.135, 0.08, -0.28]], 0.006, "#1f4268"),
      mk([[-0.154, 1.08, -0.282], [-0.15, 0.62, -0.278], [-0.152, 0.28, -0.282], [-0.142, 0.08, -0.272]], 0.005, "#2b2f37"),
      mk([[-0.145, 0.84, -0.29], [0, 0.82, -0.308], [0.148, 0.83, -0.286]], 0.0045, "#171a20"),
      mk([[-0.145, 0.42, -0.29], [0, 0.4, -0.308], [0.148, 0.43, -0.286]], 0.0045, "#171a20"),
    ]
  }, [])
  useEffect(() => () => cables.forEach((c) => c.geo.dispose()), [cables])
  useEffect(() => {
    const im = holes.current
    if (!im) return
    const dummy = new THREE.Object3D()
    let i = 0
    for (const s of [-1, 1]) {
      for (let r = 0; r < 24; r++) {
        dummy.position.set(s * 0.2025, 0.095 + r * 0.044, 0.3248)
        dummy.updateMatrix()
        im.setMatrixAt(i++, dummy.matrix)
      }
    }
    im.instanceMatrix.needsUpdate = true
  }, [])
  return (
    <group>
      {/* front mounting rails (outside x ±0.200 unit slide path) + rear posts */}
      {([-1, 1] as const).map((s) => (
        <group key={s}>
          <Box size={[0.004, 1.1, 0.018]} color="#2b2f37" metal={0.75} rough={0.35} position={[s * 0.2025, 0.61, 0.315]} shadow={false} />
          <Box size={[0.012, 1.1, 0.014]} color="#23262d" metal={0.65} rough={0.4} position={[s * 0.197, 0.61, -0.305]} shadow={false} />
        </group>
      ))}
      <instancedMesh ref={holes} args={[undefined, undefined, 48]} frustumCulled={false}>
        <boxGeometry args={[0.0028, 0.007, 0.0016]} />
        <meshStandardMaterial color="#090b0e" roughness={0.8} metalness={0.2} />
      </instancedMesh>
      {/* 1U top patch panel + 12 RJ45 ports */}
      <Box size={[0.4, 0.064, 0.04]} color="#1b1e23" metal={0.65} rough={0.35} position={[0, 1.116, 0.295]} />
      <Box size={[0.396, 0.005, 0.004]} color="#2b2f37" metal={0.7} rough={0.3} position={[0, 1.142, 0.316]} shadow={false} />
      {ports.map((px, k) => (
        <Box key={k} size={[0.015, 0.014, 0.005]} color="#080a0d" rough={0.6} metal={0.3} position={[px, 1.112, 0.314]} shadow={false} />
      ))}
      {/* blanking panels in the gaps between units */}
      {[0.8325, 0.5775, 0.3225].map((y) => (
        <Box key={y} size={[0.398, 0.024, 0.012]} color="#1b1e23" metal={0.6} rough={0.42} position={[0, y, 0.31]} shadow={false} />
      ))}
      <Box size={[0.398, 0.018, 0.012]} color="#1b1e23" metal={0.6} rough={0.42} position={[0, 0.072, 0.31]} shadow={false} />
      {/* vertical PDU strip at back-right with IEC outlets & red power LED */}
      <Box size={[0.044, 0.98, 0.034]} color="#1b1e23" metal={0.55} rough={0.4} position={[0.165, 0.6, -0.295]} />
      {Array.from({ length: 8 }, (_, k) => (
        <Box key={k} size={[0.026, 0.04, 0.006]} color="#0a0c10" rough={0.65} metal={0.25} position={[0.165, 0.19 + k * 0.105, -0.277]} shadow={false} />
      ))}
      <mesh position={[0.165, 1.045, -0.276]}>
        <boxGeometry args={[0.014, 0.018, 0.005]} />
        <meshStandardMaterial color="#ff2e2e" emissive="#ff2e2e" emissiveIntensity={3.5} toneMapped={false} />
      </mesh>
      {/* rear bundle zip-ties & all patch/power cables */}
      {[0.25, 0.5, 0.75, 0.98].map((y) => (
        <Box key={y} size={[0.04, 0.008, 0.026]} color="#2b2f37" rough={0.5} position={[-0.153, y, -0.292]} shadow={false} />
      ))}
      {cables.map((c, k) => (
        <mesh key={k} geometry={c.geo}>
          <meshStandardMaterial color={c.color} roughness={0.55} metalness={0.15} />
        </mesh>
      ))}
    </group>
  )
}

/* Baie serveur saisie (extérieur conçu avec Gemini) : profilés d'angle,
   panneaux latéraux à ouïes et poignées, toit à grilles de ventilation et
   passe-câbles, socle à pieds de réglage, porte en tôle perforée (on devine
   l'intérieur) avec poignée à clé, petit panneau de LED et scellé sur la fente. */
function Server({
  open,
  reduced,
  lang,
  sub,
  onSub,
}: {
  open: boolean
  reduced: boolean
  lang: "fr" | "en"
  sub: number | null
  onSub: (i: number | null) => void
}) {
  const leds = useRef<THREE.MeshStandardMaterial[]>([])
  const door = useRef<THREE.Group>(null)
  const work = useRef<THREE.PointLight>(null)
  const louvres = useRef<THREE.InstancedMesh>(null)
  const amount = useRef(0)
  const grid = useMemo(() => {
    const r = rng(42)
    const out: { p: V3; c: string }[] = []
    for (let row = 0; row < 3; row++)
      for (let col = 0; col < 8; col++)
        out.push({ p: [0.072 + col * 0.0208, 1.143 + row * 0.011, 0.0168], c: r() > 0.8 ? "#ff3b3b" : r() > 0.4 ? "#3bff8a" : "#3bb5ff" })
    return out
  }, [])
  const { lang: tagLang } = useI18n()
  const texs = useMemo(() => {
    const tag = labelTexture([tagLang === "en" ? "EXHIBIT 05" : "SCELLÉ 05", "SRV-SOC-01"], "#f3f0e6", "#b01c1c")
    const pc = document.createElement("canvas"); pc.width = 64; pc.height = 128
    const pctx = pc.getContext("2d")!
    pctx.fillStyle = "#ffffff"; pctx.fillRect(0, 0, 64, 128)
    pctx.fillStyle = "#000000"
    for (const [cx, cy] of [[32, 32], [0, 96], [64, 96]]) { pctx.beginPath(); pctx.arc(cx, cy, 23, 0, Math.PI * 2); pctx.fill() }
    const perfAlpha = new THREE.CanvasTexture(pc)
    perfAlpha.wrapS = perfAlpha.wrapT = THREE.RepeatWrapping
    perfAlpha.repeat.set(32, 44); perfAlpha.colorSpace = THREE.NoColorSpace; perfAlpha.anisotropy = 4
    const sc = document.createElement("canvas"); sc.width = 256; sc.height = 64
    const sctx = sc.getContext("2d")!
    sctx.fillStyle = "#f4f1ea"; sctx.fillRect(0, 0, 256, 64)
    sctx.fillStyle = "#c41e1e"; sctx.fillRect(0, 0, 256, 8); sctx.fillRect(0, 56, 256, 8)
    for (let x = -16; x < 272; x += 22) {
      if (x > 46 && x < 194) continue
      sctx.beginPath(); sctx.moveTo(x, 8); sctx.lineTo(x + 11, 8); sctx.lineTo(x + 2, 56); sctx.lineTo(x - 9, 56); sctx.closePath(); sctx.fill()
    }
    sctx.fillRect(54, 13, 148, 38)
    sctx.fillStyle = "#ffffff"; sctx.font = "800 16px ui-monospace, monospace"; sctx.textAlign = "center"; sctx.textBaseline = "middle"
    sctx.fillText("SCELLÉ · EVIDENCE", 128, 33)
    const seal = new THREE.CanvasTexture(sc); seal.colorSpace = THREE.SRGBColorSpace; seal.anisotropy = 4
    return { tag, perfAlpha, seal }
  }, [tagLang])
  const mats = useMemo(() => ({
    shell: new THREE.MeshStandardMaterial({ color: "#14161a", metalness: 0.45, roughness: 0.46 }),
    panel: new THREE.MeshStandardMaterial({ color: "#191c21", metalness: 0.55, roughness: 0.4 }),
    frame: new THREE.MeshStandardMaterial({ color: "#23262d", metalness: 0.62, roughness: 0.36 }),
    accent: new THREE.MeshStandardMaterial({ color: "#2c3038", metalness: 0.7, roughness: 0.32 }),
    steel: new THREE.MeshStandardMaterial({ color: "#8a9099", metalness: 0.85, roughness: 0.25 }),
    rubber: new THREE.MeshStandardMaterial({ color: "#14161a", metalness: 0.08, roughness: 0.88 }),
    voidM: new THREE.MeshStandardMaterial({ color: "#090b0f", metalness: 0.2, roughness: 0.84 }),
    sealRed: new THREE.MeshStandardMaterial({ color: "#c41e1e", metalness: 0.05, roughness: 0.6 }),
    mesh: new THREE.MeshStandardMaterial({ color: "#191c21", metalness: 0.65, roughness: 0.36, alphaMap: texs.perfAlpha, alphaTest: 0.42, side: THREE.DoubleSide }),
    tag: new THREE.MeshStandardMaterial({ map: texs.tag, roughness: 0.72, metalness: 0.05, side: THREE.DoubleSide }),
    seal: new THREE.MeshStandardMaterial({ map: texs.seal, roughness: 0.62, metalness: 0.04, side: THREE.DoubleSide }),
  }), [texs])
  const ledMats = useMemo(() => grid.map((l) => new THREE.MeshStandardMaterial({ color: l.c, emissive: l.c, emissiveIntensity: 3, toneMapped: false })), [grid])
  const geos = useMemo(() => ({
    box: new THREE.BoxGeometry(1, 1, 1),
    plane: new THREE.PlaneGeometry(1, 1),
    cyl12: new THREE.CylinderGeometry(1, 1, 1, 12),
    cyl24: new THREE.CylinderGeometry(1, 1, 1, 24),
    cyl6: new THREE.CylinderGeometry(1, 1, 1, 6),
    torus: new THREE.TorusGeometry(1, 0.035, 6, 28),
  }), [])
  const louvreData = useMemo(() => {
    const out: { p: V3; s: V3; r: V3 }[] = []
    for (const sx of [-1, 1] as const)
      for (const y0 of [0.18, 0.84])
        for (const zc of [-0.115, 0.115])
          for (let k = 0; k < 9; k++) out.push({ p: [sx * 0.2232, y0 + k * 0.021, zc], s: [0.0038, 0.011, 0.205], r: [0, 0, sx * 0.48] })
    for (const y0 of [0.18, 0.84])
      for (let k = 0; k < 9; k++) out.push({ p: [0, y0 + k * 0.021, -0.3475], s: [0.31, 0.011, 0.0038], r: [0.48, 0, 0] })
    return out
  }, [])
  useEffect(() => {
    leds.current = ledMats
    const im = louvres.current
    if (im) {
      const dummy = new THREE.Object3D()
      louvreData.forEach((v, i) => { dummy.position.set(...v.p); dummy.rotation.set(...v.r); dummy.scale.set(...v.s); dummy.updateMatrix(); im.setMatrixAt(i, dummy.matrix) })
      im.instanceMatrix.needsUpdate = true
    }
    return () => {
      Object.values(mats).forEach((m) => m.dispose())
      ledMats.forEach((m) => m.dispose())
      Object.values(geos).forEach((g) => g.dispose())
      Object.values(texs).forEach((t) => t.dispose())
    }
  }, [mats, ledMats, geos, texs, louvreData])
  const groups = useMemo(() => SKILL_GROUPS.map((g) => ({ id: g.id, title: g.title[lang], items: g.items[lang] })), [lang])
  useFrame(({ clock }, dt) => {
    const t = clock.elapsedTime
    amount.current = reduced ? (open ? 1 : 0) : THREE.MathUtils.damp(amount.current, open ? 1 : 0, open ? 1.8 : 4, dt)
    const a = amount.current
    if (door.current) door.current.rotation.y = -easeOutCubic(clamp01(a * 2.2)) * 1.95
    if (work.current) work.current.intensity = a * 1.6
    // coupure : les voyants meurent en cascade (de haut en bas, quelques ms d'écart)
    const sc = sinceCut()
    leds.current.forEach((m, i) => {
      if (!m) return
      const dead = powerOff() && sc > i * 18
      m.emissiveIntensity = dead ? 0 : Math.sin(t * (3 + (i % 5)) + i * 1.7) > 0.2 ? 5 : 0.2
    })
  })
  const B = (p: V3, s: V3, m: THREE.Material, cast = false, rot?: V3) => <mesh geometry={geos.box} material={m} position={p} scale={s} rotation={rot} castShadow={cast} receiveShadow />
  const C = (p: V3, s: V3, m: THREE.Material, g: THREE.BufferGeometry = geos.cyl12, rot?: V3) => <mesh geometry={g} material={m} position={p} scale={s} rotation={rot} receiveShadow />
  return (
    <group position={[2.35, 0, -2.3]} rotation={[0, -0.25, 0]}>
      {/* plinth & 4 levelling feet */}
      {B([0, 0.038, 0], [0.422, 0.032, 0.668], mats.shell, true)}
      {B([0, 0.057, 0], [0.442, 0.006, 0.692], mats.panel, true)}
      {B([0, 0.038, 0.335], [0.37, 0.012, 0.003], mats.frame)}
      {[-0.105, 0.105].map((x) => <group key={x}>{B([x, 0.038, 0.337], [0.11, 0.006, 0.002], mats.voidM)}</group>)}
      {([-1, 1] as const).flatMap((sx) => ([-1, 1] as const).map((sz) => (
        <group key={`${sx}${sz}`} position={[sx * 0.184, 0, sz * 0.304]}>
          {C([0, 0.0035, 0], [0.018, 0.007, 0.018], mats.rubber)}
          {C([0, 0.0145, 0], [0.0055, 0.015, 0.0055], mats.steel)}
          {C([0, 0.017, 0], [0.0105, 0.005, 0.0105], mats.steel, geos.cyl6)}
        </group>
      )))}
      {/* corner frame profiles with beveled outer edges (inner clear width 0.414 >= 0.41) */}
      {([-1, 1] as const).flatMap((sx) => ([-1, 1] as const).map((sz) => (
        <group key={`c${sx}${sz}`}>
          {B([sx * 0.215, 0.61, sz * 0.338], [0.016, 1.1, 0.018], mats.frame, true)}
          {B([sx * 0.221, 0.61, sz * 0.345], [0.0055, 1.1, 0.0055], mats.accent, false, [0, Math.PI / 4, 0])}
        </group>
      )))}
      {/* top panel, beveled cornice, 2 fan grilles & 2 rear brush cable entries */}
      {B([0, 1.178, 0], [0.442, 0.036, 0.692], mats.shell, true)}
      {B([0, 1.197, 0], [0.422, 0.004, 0.672], mats.panel)}
      {([-1, 1] as const).map((s) => (
        <group key={`tb${s}`}>
          {B([s * 0.221, 1.195, 0], [0.006, 0.006, 0.69], mats.accent, false, [0, 0, Math.PI / 4])}
          {B([0, 1.195, s * 0.346], [0.44, 0.006, 0.006], mats.accent, false, [Math.PI / 4, 0, 0])}
        </group>
      ))}
      {[0.13, -0.07].map((fz) => (
        <group key={fz} position={[0, 1.199, fz]}>
          {B([0, 0, 0], [0.176, 0.003, 0.176], mats.frame)}
          {C([0, 0.0012, 0], [0.076, 0.002, 0.076], mats.voidM, geos.cyl24)}
          {C([0, 0.002, 0], [0.02, 0.003, 0.02], mats.panel)}
          {[0.034, 0.053, 0.072].map((r) => (
            <mesh key={r} geometry={geos.torus} material={mats.accent} position={[0, 0.0028, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[r, r, 0.055]} />
          ))}
          {B([0, 0.0028, 0], [0.154, 0.002, 0.0028], mats.accent, false, [0, Math.PI / 4, 0])}
          {B([0, 0.0028, 0], [0.154, 0.002, 0.0028], mats.accent, false, [0, -Math.PI / 4, 0])}
          {([-1, 1] as const).flatMap((sx) => ([-1, 1] as const).map((sz) => (
            <group key={`s${sx}${sz}`}>{C([sx * 0.075, 0.002, sz * 0.075], [0.004, 0.0025, 0.004], mats.steel, geos.cyl6)}</group>
          )))}
        </group>
      ))}
      {[-0.105, 0.105].map((bx) => (
        <group key={bx} position={[bx, 1.199, -0.258]}>
          {B([0, 0, 0], [0.162, 0.004, 0.058], mats.accent)}
          {B([0, 0.0008, 0], [0.146, 0.004, 0.042], mats.voidM)}
          {B([0, 0.0014, -0.0105], [0.144, 0.0046, 0.017], mats.rubber)}
          {B([0, 0.0014, 0.0105], [0.144, 0.0046, 0.017], mats.rubber)}
          {C([-0.075, 0.0024, 0], [0.0035, 0.002, 0.0035], mats.steel, geos.cyl6)}
          {C([0.075, 0.0024, 0], [0.0035, 0.002, 0.0035], mats.steel, geos.cyl6)}
        </group>
      ))}
      {/* side panels with recessed vent louvre bays, lift handles & cam locks */}
      {([-1, 1] as const).map((sx) => (
        <group key={`sp${sx}`}>
          {B([sx * 0.216, 0.61, 0], [0.01, 1.076, 0.656], mats.panel, true)}
          {B([sx * 0.222, 1.142, 0], [0.003, 0.014, 0.646], mats.frame)}
          {B([sx * 0.222, 0.078, 0], [0.003, 0.014, 0.646], mats.frame)}
          {B([sx * 0.222, 0.61, 0.316], [0.003, 1.052, 0.014], mats.frame)}
          {B([sx * 0.222, 0.61, -0.316], [0.003, 1.052, 0.014], mats.frame)}
          {[0.264, 0.924].map((yb) => (
            <group key={yb}>
              {B([sx * 0.2216, yb, 0], [0.002, 0.195, 0.455], mats.voidM)}
              {B([sx * 0.2224, yb, 0], [0.003, 0.198, 0.016], mats.panel)}
            </group>
          ))}
          {B([sx * 0.2225, 0.6, 0], [0.003, 0.056, 0.148], mats.accent)}
          {B([sx * 0.2236, 0.6, 0], [0.0018, 0.042, 0.132], mats.voidM)}
          {B([sx * 0.2244, 0.613, 0], [0.0045, 0.008, 0.122], mats.steel)}
          {C([sx * 0.2232, 1.116, 0.24], [0.0065, 0.003, 0.0065], mats.steel, geos.cyl12, [0, 0, Math.PI / 2])}
          {C([sx * 0.2232, 1.116, -0.24], [0.0065, 0.003, 0.0065], mats.steel, geos.cyl12, [0, 0, Math.PI / 2])}
        </group>
      ))}
      {/* rear panel with vent recesses, latch & knockouts + shared louvres */}
      {B([0, 0.61, -0.34], [0.422, 1.096, 0.012], mats.shell, true)}
      {B([0, 0.264, -0.3462], [0.33, 0.195, 0.002], mats.voidM)}
      {B([0, 0.924, -0.3462], [0.33, 0.195, 0.002], mats.voidM)}
      {B([0.16, 0.6, -0.348], [0.022, 0.085, 0.005], mats.accent)}
      {C([0.16, 0.625, -0.351], [0.006, 0.003, 0.006], mats.steel, geos.cyl12, [Math.PI / 2, 0, 0])}
      {[-0.1, 0.1].map((kx) => <group key={kx}>{B([kx, 0.1, -0.347], [0.095, 0.042, 0.003], mats.frame)}</group>)}
      <instancedMesh ref={louvres} args={[geos.box, mats.frame, louvreData.length]} frustumCulled={false} />
      {[0.19, 0.62, 1.05].map((hy) => <group key={hy}>{B([-0.2245, hy, 0.341], [0.003, 0.028, 0.018], mats.frame)}</group>)}
      <mesh geometry={geos.plane} material={mats.seal} position={[0.2255, 0.8, 0.308]} rotation={[0, Math.PI / 2, 0]} scale={[0.074, 0.026, 1]} />
      {groups.map((g, i) => (
        <RackUnit key={g.id} index={i} title={g.title} items={g.items} open={amount} selected={sub === i} onPick={() => onSub(sub === i ? null : i)} reduced={reduced} />
      ))}
      <RackInterior />
      <mesh ref={anchorRef("competences")} position={[0, 0.6, 0.508]} visible={false} raycast={() => null}>
        <planeGeometry args={[0.41, 1.05]} />
        <meshBasicMaterial />
      </mesh>
      <pointLight visible={false} userData={WORK_LIGHT} ref={work} position={[0.05, 0.65, 1.7]} color="#e8eeff" intensity={0} distance={3.2} decay={1.2} />
      {/* front perforated mesh door (hinged left at x=-0.225, inner face z=0.346 >= 0.34) */}
      <group ref={door} position={[-0.225, 0, 0.35]}>
        {B([0.022, 0.627, 0.004], [0.044, 1.138, 0.016], mats.panel, true)}
        {B([0.428, 0.627, 0.004], [0.044, 1.138, 0.016], mats.panel, true)}
        {B([0.225, 1.154, 0.004], [0.362, 0.084, 0.016], mats.panel, true)}
        {B([0.225, 0.084, 0.004], [0.362, 0.052, 0.016], mats.panel, true)}
        {B([0.045, 0.611, 0.0125], [0.004, 1.01, 0.002], mats.steel)}
        {B([0.405, 0.611, 0.0125], [0.004, 1.01, 0.002], mats.steel)}
        {B([0.225, 0.44, 0.003], [0.362, 0.008, 0.005], mats.frame)}
        {B([0.225, 0.78, 0.003], [0.362, 0.008, 0.005], mats.frame)}
        <mesh geometry={geos.plane} material={mats.mesh} position={[0.225, 0.611, 0.007]} scale={[0.362, 1.002, 1]} castShadow receiveShadow />
        {[0.19, 0.62, 1.05].map((hy) => (
          <group key={hy}>
            {C([0.001, hy, 0.008], [0.0052, 0.036, 0.0052], mats.accent)}
            {C([0.001, hy, 0.008], [0.0026, 0.042, 0.0026], mats.steel)}
            {B([0.011, hy, 0.0125], [0.018, 0.028, 0.0025], mats.frame)}
          </group>
        ))}
        {/* swing handle with key lock */}
        {B([0.428, 0.6, 0.0145], [0.026, 0.142, 0.006], mats.frame)}
        {B([0.428, 0.585, 0.0178], [0.016, 0.098, 0.002], mats.voidM)}
        {B([0.428, 0.592, 0.021], [0.013, 0.088, 0.008], mats.accent, true)}
        {B([0.428, 0.562, 0.0255], [0.011, 0.024, 0.002], mats.steel)}
        {C([0.428, 0.652, 0.0185], [0.0075, 0.004, 0.0075], mats.steel, geos.cyl12, [Math.PI / 2, 0, 0])}
        {B([0.428, 0.652, 0.0208], [0.0018, 0.0075, 0.001], mats.voidM)}
        {/* compact status LED panel */}
        {B([0.145, 1.154, 0.013], [0.188, 0.048, 0.004], mats.accent)}
        {B([0.145, 1.154, 0.0152], [0.176, 0.038, 0.0015], mats.voidM)}
        {grid.map((l, i) => <mesh key={i} geometry={geos.box} material={ledMats[i]} position={l.p} scale={[0.011, 0.0055, 0.0024]} />)}
        {/* evidence label + door half of red-and-white seal tape across door gap */}
        <mesh geometry={geos.plane} material={mats.tag} position={[0.348, 1.154, 0.0145]} rotation={[0, 0, -0.04]} scale={[0.115, 0.054, 1]} />
        <mesh geometry={geos.plane} material={mats.seal} position={[0.412, 0.8, 0.0138]} scale={[0.076, 0.026, 1]} />
        {B([0.451, 0.8, 0.0045], [0.0014, 0.026, 0.0185], mats.sealRed)}
      </group>
    </group>
  )
}

const BADGE_LINKS = ["/Mateo_Busalli_CV.pdf", PROFILE.linkedin, PROFILE.github]

function openLink(i: number) {
  if (i === 0) {
    const a = document.createElement("a")
    a.href = BADGE_LINKS[0]
    a.download = "Mateo_Busalli_CV.pdf"
    a.click()
  } else window.open(BADGE_LINKS[i], "_blank", "noopener")
}

/** Rend un sous-arbre transparent au curseur (le raycast l'ignore) */
const noRaycast = (g: THREE.Group | null) => {
  g?.traverse((o) => {
    o.raycast = () => {}
  })
}

function Badge({ flipped, reduced, lang }: { flipped: boolean; reduced: boolean; lang: "fr" | "en" }) {
  const front = useMemo(() => badgeTexture(), [])
  const back = useMemo(
    () =>
      badgeBackInfoTexture({
        title: `${lang === "fr" ? "VERSO" : "BACK"} · ${PROFILE.name.toUpperCase()}`,
        fields: [
          [lang === "fr" ? "Fonction" : "Role", PROFILE.role[lang]],
          [lang === "fr" ? "Domaines" : "Fields", "DFIR · OSINT · SecOps"],
          [lang === "fr" ? "Lieu" : "Location", PROFILE.location[lang]],
        ],
        bio: PROFILE.bio[lang],
        availability: PROFILE.availability[lang],
        buttons: ["CV PDF", "LinkedIn", "GitHub"],
      }),
    [lang]
  )
  useEffect(() => () => back.tex.dispose(), [back])
  const [hot, setHot] = useState<number | null>(null)
  const work = useRef<THREE.PointLight>(null)
  const flipper = useRef<THREE.Group>(null)
  const raw = useRef(0)
  const since = useRef(0)
  // verso : après le demi-tour autour de l'axe long (z), il doit coïncider
  // avec la surface de cadrage fixe (face en haut, comme le recto au repos)
  const backQuat = useMemo(
    () =>
      new THREE.Quaternion()
        .setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.PI)
        .multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2)),
    []
  )
  // le cordon : fixe sur la table, son bout suit la pince de la carte
  const strap = useRef<THREE.Mesh>(null)
  const lanyardTex = useLanyardTexture()
  const clipLocal = useMemo(() => new THREE.Vector3(0, 0, -0.137), [])
  const clipPos = useMemo(() => new THREE.Vector3(), [])
  const lastClip = useMemo(() => new THREE.Vector3(9, 9, 9), [])
  const table = useMemo(
    () => [
      new THREE.Vector3(-0.07, 0.006, -0.3),
      new THREE.Vector3(0.05, 0.006, -0.45),
      new THREE.Vector3(0.22, 0.006, -0.38),
      new THREE.Vector3(0.2, 0.006, -0.22),
      new THREE.Vector3(0.06, 0.006, -0.17),
    ],
    []
  )
  const [turned, setTurned] = useState(true)
  useEffect(() => {
    if (!flipped) setTurned(true)
  }, [flipped])
  useFrame((_, dt) => {
    const g = flipper.current
    if (!g) return
    // on attend que la caméra soit presque arrivée avant de retourner la carte
    since.current = flipped ? since.current + dt : 0
    const target = flipped && turned && since.current > 0.4 ? 1 : 0
    raw.current = reduced ? target : THREE.MathUtils.clamp(raw.current + Math.sign(target - raw.current) * dt * (target ? 1.25 : 2.5), 0, 1)
    const p = easeInOutCubic(raw.current)
    g.rotation.z = p * Math.PI
    g.position.y = 0.004 + Math.sin(p * Math.PI) * 0.13
    // petit roulis pendant le vol, pour que ça ait l'air manipulé
    g.rotation.x = Math.sin(p * Math.PI) * 0.18
    // lampe de lecture au-dessus du badge une fois retourné
    if (work.current) work.current.intensity = THREE.MathUtils.damp(work.current.intensity, raw.current > 0.98 ? 0.35 : 0, 4, dt)
    // cordon : on ne reconstruit le tube que si la pince a bougé
    g.updateMatrix()
    clipPos.copy(clipLocal).applyMatrix4(g.matrix)
    if (strap.current && clipPos.distanceToSquared(lastClip) > 1e-8) {
      lastClip.copy(clipPos)
      // le cordon naît au centre de l'anneau, puis repart vers la table
      const end = clipPos.clone()
      const out = end.clone().add(new THREE.Vector3(0, 0, -0.03))
      const mid = out.clone().lerp(table[0], 0.45)
      mid.y = Math.max(0.006, end.y * 0.45)
      // construit depuis le bout posé au sol : orientation du ruban et texture y sont
      // ancrées, seule la portion près de la pince suit la carte
      const geo = lanyardGeometry([table[4], table[3], table[2], table[1], table[0], mid, out, end])
      strap.current.geometry.dispose()
      strap.current.geometry = geo
    }
  })
  // boutons cliquables posés sur le verso (coordonnées texture → plan 0,16 x 0,24)
  const ready = () => flipped && raw.current > 0.98
  return (
    <group position={[1.35, 0.005, 0.75]} rotation={[0, 0.5, 0]}>
      {/* surface de cadrage fixe = verso posé, une fois retourné */}
      <mesh ref={anchorRef("profil")} position={[0, 0.006, 0]} rotation={[-Math.PI / 2, 0, 0]} visible={false} raycast={() => null}>
        <planeGeometry args={[0.16, 0.24]} />
        <meshBasicMaterial />
      </mesh>
      <group
        ref={flipper}
        onClick={(e: ThreeEvent<MouseEvent>) => {
          // en focus, un clic sur la carte la retourne (sinon : sélection normale)
          if (!flipped) return
          e.stopPropagation()
          if (e.delta > 6) return
          setTurned((v) => !v)
        }}
        onPointerOver={() => {
          if (flipped) document.body.style.cursor = "pointer"
        }}
        onPointerOut={() => {
          document.body.style.cursor = ""
        }}
      >
        {/* porte-badge rigide, attache et anneau où passe le cordon (modèle Gemini) :
            ignoré par le curseur, sinon ses feuilles transparentes recouvrent les
            boutons du verso et volent leurs clics */}
        <group ref={noRaycast}>
          <BadgeHolder />
        </group>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.0008, 0]} castShadow receiveShadow>
          <planeGeometry args={[0.16, 0.24]} />
          <meshStandardMaterial map={front} roughness={0.4} />
        </mesh>
        <mesh quaternion={backQuat} position={[0, -0.0008, 0]} receiveShadow>
          <planeGeometry args={[0.16, 0.24]} />
          <meshStandardMaterial map={back.tex} roughness={0.7} />
          {back.buttons.map((b, i) => (
            <mesh
              key={i}
              position={[((b.x + b.w / 2) / back.W - 0.5) * 0.16, (0.5 - (b.y + b.h / 2) / back.H) * 0.24, 0.0004]}
              onPointerOver={(e: ThreeEvent<PointerEvent>) => {
                if (!ready()) return
                e.stopPropagation()
                setHot(i)
                document.body.style.cursor = "pointer"
              }}
              onPointerOut={() => {
                setHot(null)
                document.body.style.cursor = ""
              }}
              onClick={(e: ThreeEvent<MouseEvent>) => {
                if (!ready() || e.delta > 6) return
                e.stopPropagation()
                openLink(i)
              }}
            >
              <planeGeometry args={[(b.w / back.W) * 0.16, (b.h / back.H) * 0.24]} />
              <meshBasicMaterial color="#5b8cff" transparent opacity={hot === i ? 0.22 : 0} depthWrite={false} />
            </mesh>
          ))}
        </mesh>
      </group>
      <mesh ref={strap} castShadow receiveShadow>
        <bufferGeometry />
        <meshStandardMaterial map={lanyardTex} roughness={0.8} side={THREE.DoubleSide} />
      </mesh>
      <pointLight visible={false} userData={WORK_LIGHT} ref={work} position={[0, 0.5, 0.15]} color="#fff6e6" intensity={0} distance={1.4} decay={1.2} />
    </group>
  )
}

/* Rectangle à coins arrondis, UV normalisées 0..1 (pour l'écran) */
function roundedRectGeometry(w: number, h: number, r: number) {
  const sh = new THREE.Shape()
  const x = -w / 2
  const y = -h / 2
  sh.moveTo(x + r, y)
  sh.lineTo(x + w - r, y)
  sh.absarc(x + w - r, y + r, r, -Math.PI / 2, 0, false)
  sh.lineTo(x + w, y + h - r)
  sh.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2, false)
  sh.lineTo(x + r, y + h)
  sh.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI, false)
  sh.lineTo(x, y + r)
  sh.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5, false)
  const g = new THREE.ShapeGeometry(sh, 12)
  const pos = g.attributes.position
  const uv = new Float32Array(pos.count * 2)
  for (let i = 0; i < pos.count; i++) {
    uv[i * 2] = pos.getX(i) / w + 0.5
    uv[i * 2 + 1] = pos.getY(i) / h + 0.5
  }
  g.setAttribute("uv", new THREE.BufferAttribute(uv, 2))
  return g
}

function Phone({ reduced, still }: { reduced: boolean; still: boolean }) {
  const ref = useRef<THREE.Group>(null)
  const scr = useRef<THREE.MeshStandardMaterial>(null)
  const tex = useMemo(() => phoneTexture(), [])
  const screenGeo = useMemo(() => roundedRectGeometry(0.145, 0.295, PHONE_SCREEN_RADIUS), [])
  const glassGeo = useMemo(() => roundedRectGeometry(0.158, 0.322, 0.022), [])
  // corps extrudé avec le même arrondi que la vitre : aucun coin ne dépasse
  const bodyGeo = useMemo(() => {
    const shape = new THREE.Shape()
    const w = 0.162 / 2
    const h = 0.326 / 2
    const r = 0.024
    shape.moveTo(-w + r, -h)
    shape.lineTo(w - r, -h)
    shape.absarc(w - r, -h + r, r, -Math.PI / 2, 0, false)
    shape.lineTo(w, h - r)
    shape.absarc(w - r, h - r, r, 0, Math.PI / 2, false)
    shape.lineTo(-w + r, h)
    shape.absarc(-w + r, h - r, r, Math.PI / 2, Math.PI, false)
    shape.lineTo(-w, -h + r)
    shape.absarc(-w + r, -h + r, r, Math.PI, Math.PI * 1.5, false)
    return new THREE.ExtrudeGeometry(shape, { depth: 0.012, bevelEnabled: true, bevelThickness: 0.0015, bevelSize: 0.0015, bevelSegments: 3, curveSegments: 12 })
  }, [])
  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    const cycle = t % 4.5
    const buzzing = !reduced && !still && cycle < 0.6
    if (ref.current) {
      ref.current.position.x = -0.9 + (buzzing ? Math.sin(t * 90) * 0.006 : 0)
      ref.current.rotation.y = 0.9 + (buzzing ? Math.sin(t * 70) * 0.04 : 0)
    }
    // zoomé : sous le seuil du bloom, sinon un halo blanc déborde de l'écran
    if (scr.current) scr.current.emissiveIntensity = still ? 0.5 : cycle < 2.5 ? 1.4 : 0.25
  })
  return (
    <group ref={ref} position={[-0.9, 0.0085, 0.85]} rotation={[0, 0.9, 0]}>
      {/* cadre en titane aux bords arrondis + dos en verre */}
      <mesh geometry={bodyGeo} position={[0, -0.0075, 0]} rotation={[-Math.PI / 2, 0, 0]} castShadow>
        <meshStandardMaterial color="#4a4e54" metalness={0.6} roughness={0.4} />
      </mesh>
      {/* face avant : verre noir (bordures) */}
      <mesh geometry={glassGeo} position={[0, 0.0077, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <meshStandardMaterial color="#050608" metalness={0.2} roughness={0.08} />
      </mesh>
      {/* boutons latéraux */}
      <Box size={[0.004, 0.006, 0.05]} color="#5f646b" metal={0.9} rough={0.3} position={[0.084, 0, -0.05]} />
      <Box size={[0.004, 0.006, 0.032]} color="#5f646b" metal={0.9} rough={0.3} position={[-0.084, 0, -0.07]} />
      <Box size={[0.004, 0.006, 0.032]} color="#5f646b" metal={0.9} rough={0.3} position={[-0.084, 0, -0.03]} />
      {/* écran à coins arrondis */}
      <mesh ref={anchorRef("contact")} geometry={screenGeo} position={[0, 0.0079, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <meshStandardMaterial
          ref={scr}
          map={tex}
          emissiveMap={tex}
          emissive="#ffffff"
          emissiveIntensity={1.4}
          toneMapped={false}
        />
      </mesh>
      {/* îlot caméra */}
      <mesh position={[0, 0.0081, -0.132]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[0.03, 0.0085]} />
        <meshBasicMaterial color="#000" />
      </mesh>
    </group>
  )
}

/* Armoire : le tiroir du haut est ouvert, chaque dossier suspendu
   est une expérience (+ la formation). En focus, on choisit un dossier :
   il se soulève, vole jusqu'à la caméra puis s'ouvre en DOM. */
const FOLDER_COLORS = ["#d6b878", "#c9a862", "#dcc088", "#cfb072"]
const PARCOURS_TILT = 0.5

/* Dossier visé : un onglet l'emporte toujours sur le corps d'un dossier
   placé devant (on atteint ainsi ceux du fond), sinon le corps le plus proche */
function folderUnder(e: ThreeEvent<PointerEvent | MouseEvent>) {
  let body: number | null = null
  for (const h of e.intersections) {
    const u = h.object.userData as { folderTab?: number; folderBody?: number }
    if (u.folderTab !== undefined) return u.folderTab
    if (body === null && u.folderBody !== undefined) body = u.folderBody
  }
  return body
}

/* Pose de lecture : devant l'armoire, face à la caméra (repère de l'armoire) */
const READ_POS = new THREE.Vector3(1.38, 1.3, 0.2)
const READ_NORMAL = new THREE.Vector3(1, 0.42, 0.42).normalize()

/* Armoire à dossiers suspendus (modèle conçu avec Gemini) : caisson à
   bords roulés, socle en retrait, deux tiroirs fermés à poignée, porte-
   étiquette et serrure ; tiroir du haut à glissières télescopiques.
   Toutes ces pièces ignorent le curseur : la sélection passe par des zones
   invisibles (dans Cabinet), le survol et le clic des dossiers par leurs
   propres zones de prise. */
function CabinetBody() {
  const m = useMemo(
    () => ({
      body: new THREE.MeshStandardMaterial({ color: "#59606b", metalness: 0.55, roughness: 0.44 }),
      inner: new THREE.MeshStandardMaterial({ color: "#4b525c", metalness: 0.52, roughness: 0.5 }),
      trim: new THREE.MeshStandardMaterial({ color: "#66707c", metalness: 0.62, roughness: 0.38 }),
      dark: new THREE.MeshStandardMaterial({ color: "#3a4048", metalness: 0.45, roughness: 0.62 }),
      chrome: new THREE.MeshStandardMaterial({ color: "#c9ccd2", metalness: 0.9, roughness: 0.2 }),
      paper: new THREE.MeshStandardMaterial({ color: "#ece8df", metalness: 0.0, roughness: 0.88 }),
    }),
    []
  )
  useEffect(() => () => Object.values(m).forEach((mat) => mat.dispose()), [m])
  const noRay = () => null
  const box = (k: string, pos: V3, size: V3, mat: THREE.MeshStandardMaterial) => (
    <mesh key={k} position={pos} material={mat} castShadow receiveShadow raycast={noRay}>
      <boxGeometry args={size} />
    </mesh>
  )
  const cyl = (k: string, pos: V3, r: number, h: number, mat: THREE.MeshStandardMaterial, rot?: V3) => (
    <mesh key={k} position={pos} rotation={rot} material={mat} castShadow receiveShadow raycast={noRay}>
      <cylinderGeometry args={[r, r, h, 12]} />
    </mesh>
  )
  const dh = 0.368
  const dw = 0.52
  const fx = 0.304
  return (
    <group>
      {/* recessed kick plinth & bottom plate */}
      {box("plinth", [-0.02, 0.04, 0], [0.56, 0.08, 0.52], m.dark)}
      {box("base", [0, 0.09, 0], [0.62, 0.02, 0.56], m.inner)}
      {/* outer carcass: back, side panels, rolled front vertical edges */}
      {box("back", [-0.303, 0.7, 0], [0.014, 1.2, 0.532], m.inner)}
      {([-1, 1] as const).map((s) => (
        <group key={`s${s}`}>
          {box("wall", [-0.004, 0.7, s * 0.273], [0.612, 1.2, 0.014], m.body)}
          {cyl("stile", [0.302, 0.7, s * 0.273], 0.0075, 1.2, m.trim)}
          {/* subtle stamped ribs on outer side panels */}
          {box("rib-v1", [-0.24, 0.7, s * 0.2815], [0.014, 1.06, 0.003], m.inner)}
          {box("rib-v2", [0.23, 0.7, s * 0.2815], [0.014, 1.06, 0.003], m.inner)}
          {box("rib-h1", [-0.005, 0.528, s * 0.2815], [0.456, 0.016, 0.003], m.inner)}
          {box("rib-h2", [-0.005, 0.93, s * 0.2815], [0.456, 0.016, 0.003], m.inner)}
          {/* fixed cabinet slide channel inside top open bay */}
          {box("track", [-0.004, 1.1, s * 0.263], [0.57, 0.034, 0.004], m.chrome)}
        </group>
      ))}
      {/* lower recess core, horizontal divider rails & top cavity floor/back */}
      {box("core", [-0.008, 0.515, 0], [0.574, 0.83, 0.53], m.dark)}
      {box("rail-bot", [0.292, 0.118, 0], [0.024, 0.036, 0.53], m.body)}
      {box("rail-mid", [0.292, 0.528, 0], [0.024, 0.02, 0.53], m.body)}
      {box("rail-top", [0.292, 0.93, 0], [0.024, 0.02, 0.53], m.body)}
      {box("cavity-floor", [-0.008, 0.935, 0], [0.574, 0.01, 0.53], m.dark)}
      {box("cavity-back", [-0.294, 1.12, 0], [0.004, 0.356, 0.528], m.dark)}
      {/* overhanging top panel with beveled crown & rolled front edge */}
      {box("top-main", [0.005, 1.308, 0], [0.63, 0.016, 0.572], m.trim)}
      {box("top-crown", [0.003, 1.318, 0], [0.614, 0.004, 0.556], m.body)}
      {cyl("top-roll", [0.319, 1.308, 0], 0.008, 0.57, m.trim, [Math.PI / 2, 0, 0])}
      {/* lock cylinder on top front corner */}
      {cyl("lock-bezel", [0.327, 1.308, 0.244], 0.01, 0.008, m.chrome, [0, 0, Math.PI / 2])}
      {cyl("lock-plug", [0.3315, 1.308, 0.244], 0.007, 0.003, m.trim, [0, 0, Math.PI / 2])}
      {box("lock-slot", [0.3332, 1.308, 0.244], [0.002, 0.008, 0.002], m.dark)}
      {/* two closed lower drawers */}
      {[0.326, 0.728].map((fy) => (
        <group key={`d${fy}`}>
          {box("face", [fx, fy, 0], [0.018, dh, dw], m.body)}
          {box("ft", [fx + 0.012, fy + dh / 2 - 0.009, 0], [0.006, 0.018, dw], m.trim)}
          {box("fb", [fx + 0.012, fy - dh / 2 + 0.009, 0], [0.006, 0.018, dw], m.trim)}
          {box("fl", [fx + 0.012, fy, -dw / 2 + 0.009], [0.006, dh - 0.036, 0.018], m.trim)}
          {box("fr", [fx + 0.012, fy, dw / 2 - 0.009], [0.006, dh - 0.036, 0.018], m.trim)}
          {/* label holder with paper card & top slot */}
          {box("lbl-paper", [fx + 0.01, fy + 0.09, 0], [0.002, 0.044, 0.11], m.paper)}
          {box("lbl-slot", [fx + 0.0115, fy + 0.109, 0], [0.002, 0.004, 0.104], m.dark)}
          {box("lbl-b", [fx + 0.012, fy + 0.0645, 0], [0.006, 0.007, 0.124], m.chrome)}
          {box("lbl-t", [fx + 0.012, fy + 0.115, 0], [0.006, 0.006, 0.124], m.chrome)}
          {box("lbl-l", [fx + 0.012, fy + 0.09, -0.0585], [0.006, 0.044, 0.007], m.chrome)}
          {box("lbl-r", [fx + 0.012, fy + 0.09, 0.0585], [0.006, 0.044, 0.007], m.chrome)}
          {/* bar pull handle with escutcheon & thumb latch */}
          {box("h-plate", [fx + 0.011, fy + 0.006, 0], [0.004, 0.03, 0.166], m.dark)}
          {box("h-p1", [fx + 0.023, fy + 0.006, -0.068], [0.02, 0.014, 0.014], m.chrome)}
          {box("h-p2", [fx + 0.023, fy + 0.006, 0.068], [0.02, 0.014, 0.014], m.chrome)}
          {box("h-bar", [fx + 0.0385, fy + 0.006, 0], [0.011, 0.017, 0.156], m.chrome)}
          {box("h-latch", [fx + 0.029, fy + 0.006, 0.046], [0.008, 0.011, 0.02], m.dark)}
        </group>
      ))}
    </group>
  )
}

function DrawerShell() {
  const m = useMemo(
    () => ({
      body: new THREE.MeshStandardMaterial({ color: "#59606b", metalness: 0.55, roughness: 0.44 }),
      inner: new THREE.MeshStandardMaterial({ color: "#4b525c", metalness: 0.52, roughness: 0.5 }),
      trim: new THREE.MeshStandardMaterial({ color: "#66707c", metalness: 0.62, roughness: 0.38 }),
      dark: new THREE.MeshStandardMaterial({ color: "#3a4048", metalness: 0.48, roughness: 0.6 }),
      chrome: new THREE.MeshStandardMaterial({ color: "#c9ccd2", metalness: 0.9, roughness: 0.2 }),
      paper: new THREE.MeshStandardMaterial({ color: "#ece8df", metalness: 0.0, roughness: 0.88 }),
    }),
    []
  )
  useEffect(() => () => Object.values(m).forEach((mat) => mat.dispose()), [m])
  const noRay = () => null
  const box = (k: string, pos: V3, size: V3, mat: THREE.MeshStandardMaterial) => (
    <mesh key={k} position={pos} material={mat} castShadow receiveShadow raycast={noRay}>
      <boxGeometry args={size} />
    </mesh>
  )
  const dh = 0.356
  const dw = 0.52
  const fx = 0.001
  return (
    <group>
      {/* drawer bottom pan & underside stiffening ribs */}
      {box("bottom", [-0.328, -0.146, 0], [0.64, 0.012, 0.478], m.dark)}
      {box("b-rib1", [-0.328, -0.1545, -0.14], [0.58, 0.005, 0.024], m.inner)}
      {box("b-rib2", [-0.328, -0.1545, 0.14], [0.58, 0.005, 0.024], m.inner)}
      {/* back wall & top folded lip */}
      {box("back", [-0.654, -0.001, 0], [0.012, 0.302, 0.498], m.inner)}
      {box("back-lip", [-0.654, 0.154, 0], [0.014, 0.008, 0.498], m.trim)}
      {/* side walls, hanging-folder rails & exterior telescopic slide rails */}
      {([-1, 1] as const).map((s) => (
        <group key={`w${s}`}>
          {box("side", [-0.328, -0.001, s * 0.244], [0.64, 0.302, 0.01], m.inner)}
          {box("side-lip", [-0.328, 0.144, s * 0.251], [0.64, 0.012, 0.004], m.trim)}
          {box("rail", [-0.329, 0.155, s * 0.2385], [0.638, 0.01, 0.011], m.chrome)}
          {box("rc-f", [-0.01, 0.155, s * 0.2465], [0.012, 0.012, 0.005], m.dark)}
          {box("rc-b", [-0.646, 0.155, s * 0.2465], [0.012, 0.012, 0.005], m.dark)}
          {/* telescopic ball-bearing slides on outer walls */}
          {box("sl-out", [-0.33, -0.02, s * 0.252], [0.636, 0.036, 0.006], m.dark)}
          {box("sl-in", [-0.362, -0.02, s * 0.2575], [0.58, 0.018, 0.005], m.chrome)}
          {box("sl-stop", [-0.06, -0.02, s * 0.2575], [0.022, 0.02, 0.005], m.dark)}
        </group>
      ))}
      {/* recessed front panel */}
      {box("face", [fx, 0, 0], [0.018, dh, dw], m.body)}
      {box("ft", [fx + 0.012, dh / 2 - 0.009, 0], [0.006, 0.018, dw], m.trim)}
      {box("fb", [fx + 0.012, -dh / 2 + 0.009, 0], [0.006, 0.018, dw], m.trim)}
      {box("fl", [fx + 0.012, 0, -dw / 2 + 0.009], [0.006, dh - 0.036, 0.018], m.trim)}
      {box("fr", [fx + 0.012, 0, dw / 2 - 0.009], [0.006, dh - 0.036, 0.018], m.trim)}
      {/* label holder with paper card & top slot */}
      {box("lbl-paper", [fx + 0.01, 0.086, 0], [0.002, 0.044, 0.11], m.paper)}
      {box("lbl-slot", [fx + 0.0115, 0.105, 0], [0.002, 0.004, 0.104], m.dark)}
      {box("lbl-b", [fx + 0.012, 0.0605, 0], [0.006, 0.007, 0.124], m.chrome)}
      {box("lbl-t", [fx + 0.012, 0.111, 0], [0.006, 0.006, 0.124], m.chrome)}
      {box("lbl-l", [fx + 0.012, 0.086, -0.0585], [0.006, 0.044, 0.007], m.chrome)}
      {box("lbl-r", [fx + 0.012, 0.086, 0.0585], [0.006, 0.044, 0.007], m.chrome)}
      {/* bar pull handle with escutcheon & thumb latch */}
      {box("h-plate", [fx + 0.011, 0.004, 0], [0.004, 0.03, 0.166], m.dark)}
      {box("h-p1", [fx + 0.023, 0.004, -0.068], [0.02, 0.014, 0.014], m.chrome)}
      {box("h-p2", [fx + 0.023, 0.004, 0.068], [0.02, 0.014, 0.014], m.chrome)}
      {box("h-bar", [fx + 0.0385, 0.004, 0], [0.011, 0.017, 0.156], m.chrome)}
      {box("h-latch", [fx + 0.029, 0.004, 0.046], [0.008, 0.011, 0.02], m.dark)}
    </group>
  )
}

function Cabinet({
  focused,
  sub,
  lang,
  onSub,
  onArrive,
}: {
  focused: boolean
  sub: number | null
  lang: "fr" | "en"
  onSub: (i: number | null) => void
  onArrive?: (id: EvidenceId) => void
}) {
  const replica = useContext(ReplicaCtx)
  const drawer = useRef<THREE.Group>(null)
  const lamp = useRef<THREE.PointLight>(null)
  // tiroir du haut : entrouvert au repos, il s'ouvre en grand au survol (vue d'ensemble) et en gros plan
  const hovered = useRef(false)
  const openT = useRef(0)
  const openV = useRef(0)
  const { reduced } = useContext(Ctx)
  const [hover, setHover] = useState<number | null>(null)
  const folders = useMemo(() => cabinetFolders(lang), [lang])
  const anchorQuat = useMemo(() => {
    const a = PARCOURS_TILT
    const m = new THREE.Matrix4().makeBasis(
      new THREE.Vector3(0, 0, -1),
      new THREE.Vector3(-Math.sin(a), Math.cos(a), 0),
      new THREE.Vector3(Math.cos(a), Math.sin(a), 0)
    )
    return new THREE.Quaternion().setFromRotationMatrix(m)
  }, [])
  // repère de la double page : z = normale, x = droite de l'écran, y = haut
  const readQuat = useMemo(() => {
    const z = READ_NORMAL.clone()
    const x = new THREE.Vector3(0, 1, 0).cross(z).normalize()
    const y = z.clone().cross(x)
    return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z))
  }, [])
  useFrame((_, dt) => {
    // au repos il reste entrouvert (dossiers visibles), jamais tout à fait fermé
    const goal = focused || (hovered.current && fx.idle && !fx.peek) ? 1 : 0.32
    if (reduced) openT.current = goal
    else {
      // ressort : sortie avec un léger dépassement ; fermeture qui bute sans rebond
      const h = Math.min(dt, 1 / 30)
      openV.current += ((goal - openT.current) * 70 - openV.current * 12) * h
      openT.current += openV.current * h
      if (openT.current < 0) {
        openT.current = 0
        openV.current = 0
      }
    }
    if (drawer.current) drawer.current.position.x = 0.32 + openT.current * 0.6
    if (lamp.current) lamp.current.intensity = THREE.MathUtils.damp(lamp.current.intensity, focused && sub !== null ? 0.9 : 0, 3, dt)
  })
  useEffect(() => {
    if (!focused) setHover(null)
  }, [focused])
  useEffect(() => {
    document.body.style.cursor = focused && sub === null && hover !== null ? "pointer" : ""
  }, [focused, hover, sub])
  return (
    <group position={[-2.62, 0, -1.3]} onPointerEnter={() => (hovered.current = true)} onPointerLeave={() => (hovered.current = false)}>
      <CabinetBody />
      {/* zone de sélection invisible (vue d'ensemble : survol + clic de l'armoire) */}
      <mesh position={[0, 0.66, 0]}>
        <boxGeometry args={[0.62, 1.32, 0.56]} />
        <meshBasicMaterial visible={false} />
      </mesh>
      {/* double page du dossier ouvert : cadrage caméra + surface du DOM */}
      <mesh ref={replica ? undefined : anchorRef("folder-read")} position={READ_POS} quaternion={readQuat} raycast={() => null}>
        <planeGeometry args={[0.1, 0.1]} />
        <meshBasicMaterial visible={false} />
      </mesh>
      {!replica && <pointLight visible={false} userData={WORK_LIGHT} ref={lamp} position={READ_POS.clone().addScaledVector(READ_NORMAL, 0.6)} color="#fff3e0" intensity={0} distance={1.6} decay={1.4} />}
      {/* tiroir du haut ouvert */}
      <group
        ref={drawer}
        position={[0.32, 1.12, 0]}
        onPointerMove={(e: ThreeEvent<PointerEvent>) => {
          if (!focused || sub !== null) return
          const i = folderUnder(e)
          if (i === null) return setHover(null)
          e.stopPropagation()
          setHover(i)
        }}
        onPointerOut={() => setHover(null)}
        onClick={(e: ThreeEvent<MouseEvent>) => {
          if (!focused || sub !== null) return
          const i = folderUnder(e)
          if (i === null) return
          e.stopPropagation()
          if (e.delta > 6) return
          onSub(i)
        }}
      >
        <DrawerShell />
        {/* zones invisibles du tiroir (fond, flancs, façade) : sélection depuis la
            pièce ; les dossiers restent détectés (folderUnder parcourt tous les impacts) */}
        {(
          [
            [[0.66, 0.012, 0.5], [-0.33, -0.144, 0]],
            [[0.66, 0.3, 0.012], [-0.33, 0, -0.244]],
            [[0.66, 0.3, 0.012], [-0.33, 0, 0.244]],
            [[0.02, 0.36, 0.52], [0, 0, 0]],
          ] as [V3, V3][]
        ).map(([size, pos], k) => (
          <mesh key={k} position={pos}>
            <boxGeometry args={size} />
            <meshBasicMaterial visible={false} />
          </mesh>
        ))}
        {folders.map((f, i) => (
          <CabinetFolderMesh
            key={i}
            i={i}
            f={f}
            lang={lang}
            pickable={focused && sub === null}
            active={focused && sub === i}
            hovered={hover === i}
            onArrive={() => onArrive?.("parcours")}
          />
        ))}
        {/* cadrage caméra : vue plongeante sur les onglets */}
        <mesh ref={replica ? undefined : anchorRef("parcours")} position={[-0.3, 0.12, 0]} quaternion={anchorQuat} raycast={() => null}>
          <planeGeometry args={[0.1, 0.1]} />
          <meshBasicMaterial visible={false} />
        </mesh>
      </group>
    </group>
  )
}

/* Dossier suspendu. fly : 0 au tiroir → 1 en pose de lecture ;
   open : 0 fermé → 1 ouvert en livre. Les deux sont réversibles, donc
   ranger un dossier rejoue tout à l'envers. Pose de lecture : le pli du
   fond devient la reliure verticale au centre, le dos devient la page
   de droite, la face avant s'ouvre à gauche. */
function CabinetFolderMesh({
  i,
  f,
  lang,
  pickable,
  active,
  hovered,
  onArrive,
  doc: docIn,
  readKey = "folder-read",
  restAt,
  liftDir,
  hoverLift = 0.04,
}: {
  i: number
  f: CabinetFolder
  lang: "fr" | "en"
  pickable: boolean
  active: boolean
  hovered: boolean
  onArrive: () => void
  /** Contenu imprimé (sinon : dossier d'expérience n° i) */
  doc?: FolderDoc
  /** Ancre de la pose de lecture */
  readKey?: string
  /** Pose de repos dans le repère du parent (sinon : rangé dans le tiroir) */
  restAt?: { pos: V3; rot: V3 }
  /** Direction de sortie (sinon : vers le haut, hors du tiroir) */
  liftDir?: V3
  hoverLift?: number
}) {
  const ref = useRef<THREE.Group>(null)
  const front = useRef<THREE.Group>(null)
  const back = useRef<THREE.Group>(null)
  const mat = useRef<THREE.MeshStandardMaterial>(null)
  const { reduced } = useContext(Ctx)
  const fly = useRef(0)
  const open = useRef(0)
  const lift = useRef(0)
  const arrived = useRef(false)
  const rest = useMemo(
    () =>
      restAt
        ? { pos: new THREE.Vector3(...restAt.pos), quat: new THREE.Quaternion().setFromEuler(new THREE.Euler(...restAt.rot)) }
        : {
            pos: new THREE.Vector3(-0.1 - i * 0.11, 0.02, 0),
            quat: new THREE.Quaternion().setFromEuler(new THREE.Euler(0, Math.PI / 2, 0)),
          },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [i]
  )
  const out = useMemo(() => new THREE.Vector3(...(liftDir ?? [0, 0.42, 0])), [liftDir])
  const tabX = [-0.13, 0, 0.13, -0.065, 0.065][i % 5]
  const kraftHex = docIn ? "#d6b878" : f.exp ? FOLDER_COLORS[i % FOLDER_COLORS.length] : "#8fa7b8"
  const accent = docIn ? "#b8322a" : f.exp ? ["#b8322a", "#2c5d9e", "#3f7a4a", "#c08a1e"][i % 4] : "#1b1b1b"
  const tab = useMemo(() => tabInsertTexture(f.code, f.name, accent), [f.code, f.name, accent])
  const kraft = useMemo(() => kraftTexture(kraftHex, i), [kraftHex, i])
  const under = useMemo(() => sheetTexture(i), [i])
  // fiche + feuille imprimées : elles sont dans le dossier, fermé ou ouvert
  const doc = useMemo(() => docIn ?? folderDoc(lang, i), [docIn, lang, i])
  // pleine définition seulement pour un dossier qu'on a ouvert (sinon ~18 Mpx de
  // textures à créer et envoyer au GPU au chargement, pour des pages vues de loin)
  const [hiRes, setHiRes] = useState(false)
  useEffect(() => {
    // dès le survol : la version nette est prête avant que le dossier ne sorte
    if (active || hovered) setHiRes(true)
  }, [active, hovered])
  const pages = useMemo(() => folderPagesTextures(doc, i, hiRes ? 1 : 0.28), [doc, i, hiRes])
  useEffect(() => () => pages.dispose(), [pages])
  const [hot, setHot] = useState<number | null>(null)
  // orientations : contenu à l'endroit une fois le dossier ouvert en livre
  const qCard = useMemo(
    () => new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(0, -1, 0), new THREE.Vector3(-1, 0, 0), new THREE.Vector3(0, 0, -1))),
    []
  )
  const qSheet = useMemo(() => new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.PI / 2), [])
  const PW = 0.25
  const PH = (0.25 * PAGE_H) / PAGE_W
  const { lang: stickerLang } = useI18n()
  const sticker = useMemo(() => folderStickerTexture(f.code, f.title, f.date, stickerLang), [f.code, f.title, f.date, stickerLang])
  const tmp = useMemo(
    () => ({
      raised: new THREE.Vector3(),
      book: new THREE.Vector3(),
      bookQ: new THREE.Quaternion(),
      pq: new THREE.Quaternion(),
      ax: new THREE.Vector3(),
      n: new THREE.Vector3(),
      spin: new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), -Math.PI / 2),
    }),
    []
  )
  useFrame((_, dt) => {
    const g = ref.current
    if (!g || !g.parent) return
    if (mat.current) mat.current.emissiveIntensity = THREE.MathUtils.damp(mat.current.emissiveIntensity, hovered && pickable ? 0.18 : 0, 10, dt)
    // progression : on sort puis on ouvre ; on referme puis on range
    const k = reduced ? 100 : 1
    if (active) {
      if (fly.current < 1) fly.current = Math.min(1, fly.current + (dt * k) / 1.15)
      else open.current = Math.min(1, open.current + (dt * k) / 0.6)
    } else {
      if (open.current > 0) open.current = Math.max(0, open.current - (dt * k) / 0.4)
      else fly.current = Math.max(0, fly.current - (dt * k) / 0.9)
    }
    if (active && open.current >= 1 && !arrived.current) {
      arrived.current = true
      onArrive()
    }
    if (!active) arrived.current = false

    // pose de lecture exprimée dans le repère du tiroir
    const anchor = anchors.get(readKey)
    if (anchor) {
      anchor.updateWorldMatrix(true, false)
      anchor.getWorldQuaternion(tmp.bookQ)
      tmp.ax.set(1, 0, 0).applyQuaternion(tmp.bookQ)
      tmp.n.set(0, 0, 1).applyQuaternion(tmp.bookQ)
      anchor.getWorldPosition(tmp.book)
      // le dos (page de droite) est centré sur la moitié droite de la surface
      tmp.book.addScaledVector(tmp.ax, 0.14).addScaledVector(tmp.n, 0.004)
      g.parent.worldToLocal(tmp.book)
      g.parent.getWorldQuaternion(tmp.pq)
      tmp.bookQ.premultiply(tmp.pq.invert()).multiply(tmp.spin)
    }
    lift.current = THREE.MathUtils.damp(lift.current, hovered && pickable && fly.current === 0 ? 1 : 0, 8, dt)
    const a = easeOutCubic(clamp01(fly.current / 0.35))
    const b = easeInOutCubic(clamp01((fly.current - 0.35) / 0.65))
    tmp.raised.copy(rest.pos).addScaledVector(out, a + (lift.current * hoverLift) / out.length())
    // dans le tiroir, les dossiers sont un peu raccourcis et abaissés : ils tiennent
    // entre le fond du tiroir et le plateau de l'armoire, sans bouger quand il coulisse
    if (!restAt) {
      tmp.raised.y -= 0.03 * (1 - a)
      g.scale.y = THREE.MathUtils.lerp(0.88, 1, a)
    }
    g.position.lerpVectors(tmp.raised, tmp.book, b)
    g.quaternion.slerpQuaternions(rest.quat, tmp.bookQ, b)

    const o = easeInOutCubic(open.current)
    if (front.current) front.current.rotation.x = THREE.MathUtils.lerp(0.06, Math.PI, o)
    if (back.current) back.current.rotation.x = THREE.MathUtils.lerp(-0.04, 0, b)
  })
  return (
    <group ref={ref} position={rest.pos} quaternion={rest.quat}>
      {/* zones de prise : l'onglet (prioritaire, jamais masqué car décalé).
          Dossier ouvert : désactivées, sinon elles passent devant la feuille
          et volent le clic des liens imprimés */}
      <mesh position={[tabX, 0.168, 0]} userData={{ folderTab: i }} raycast={active ? NO_RAY : MESH_RAY}>
        <boxGeometry args={[0.12, 0.06, 0.02]} />
        <meshBasicMaterial visible={false} />
      </mesh>
      {/* corps du dossier (priorité plus faible que les onglets) */}
      <mesh position={[0, 0, 0]} userData={{ folderBody: i }} raycast={active ? NO_RAY : MESH_RAY}>
        <boxGeometry args={[0.4, 0.28, 0.02]} />
        <meshBasicMaterial visible={false} />
      </mesh>
      {/* dos : charnière au pli du fond ; porte-onglet sur le bord haut */}
      <group ref={back} position={[0, -0.14, -0.003]}>
        <mesh position={[0, 0.14, 0]} castShadow receiveShadow raycast={() => null}>
          <boxGeometry args={[0.4, 0.28, 0.002]} />
          <meshStandardMaterial ref={mat} map={kraft} roughness={0.95} emissive="#ffffff" emissiveIntensity={0} />
        </mesh>
        {/* feuille imprimée (+ une feuille dessous) côté intérieur */}
        <mesh position={[0.004, 0.142, 0.0013]} rotation={[0, 0, Math.PI / 2 + 0.015]} receiveShadow raycast={() => null}>
          <planeGeometry args={[PW, PH]} />
          <meshStandardMaterial map={under} roughness={1} />
        </mesh>
        <mesh position={[0, 0.14, 0.0019]} quaternion={qSheet} receiveShadow raycast={() => null}>
          <planeGeometry args={[PW, PH]} />
          <meshStandardMaterial map={pages.sheet} color="#e4e2dc" roughness={1} />
          {doc.sheet.buttons?.map((b, k) => {
            const r = pages.buttons[k]
            if (!r) return null
            return (
              <mesh
                key={k}
                position={[((r.x + r.w / 2) / PAGE_W - 0.5) * PW, (0.5 - (r.y + r.h / 2) / PAGE_H) * PH, 0.0004]}
                onPointerOver={(e: ThreeEvent<PointerEvent>) => {
                  if (!(active && open.current >= 1)) return
                  e.stopPropagation()
                  setHot(k)
                  document.body.style.cursor = "pointer"
                }}
                onPointerOut={() => {
                  setHot(null)
                  document.body.style.cursor = ""
                }}
                onClick={(e: ThreeEvent<MouseEvent>) => {
                  if (!(active && open.current >= 1) || e.delta > 6) return
                  e.stopPropagation()
                  if (b.download) {
                    const a = document.createElement("a")
                    a.href = b.href
                    a.download = b.href.split("/").pop() ?? ""
                    a.click()
                  } else {
                    // navigation confiée au routeur (la page écoute cet événement)
                    window.dispatchEvent(new CustomEvent("mb:navigate", { detail: b.href }))
                  }
                }}
              >
                <planeGeometry args={[(r.w / PAGE_W) * PW, (r.h / PAGE_H) * PH]} />
                <meshBasicMaterial color="#c8352a" transparent opacity={hot === k ? 0.18 : 0} depthWrite={false} />
              </mesh>
            )
          })}
        </mesh>
        <group position={[tabX, 0.282, 0]} rotation={[-0.18, 0, 0]}>
          <mesh position={[0, 0.026, 0.0036]} raycast={() => null}>
            <planeGeometry args={[0.105, 0.032]} />
            <meshStandardMaterial map={tab} roughness={0.7} />
          </mesh>
          <mesh position={[0, 0.024, 0.0013]} raycast={() => null}>
            <boxGeometry args={[0.118, 0.05, 0.004]} />
            <meshPhysicalMaterial color="#e8f0f4" transparent opacity={0.16} roughness={0.15} metalness={0} depthWrite={false} />
          </mesh>
        </group>
      </group>
      {/* face avant : pivote autour du pli pour s'ouvrir en livre */}
      <group ref={front} position={[0, -0.14, 0.003]}>
        <mesh position={[0, 0.14, 0]} castShadow receiveShadow raycast={() => null}>
          <boxGeometry args={[0.4, 0.28, 0.002]} />
          <meshStandardMaterial map={kraft} roughness={0.95} />
        </mesh>
        <mesh position={[0.07, 0.15, 0.0012]} raycast={() => null}>
          <planeGeometry args={[0.18, 0.09]} />
          <meshStandardMaterial map={sticker} roughness={0.85} />
        </mesh>
        {/* fiche imprimée, côté intérieur */}
        <mesh position={[0, 0.14, -0.0016]} quaternion={qCard} receiveShadow raycast={() => null}>
          <planeGeometry args={[PW, PH]} />
          <meshStandardMaterial map={pages.card} color="#e4e2dc" roughness={1} />
        </mesh>
      </group>
    </group>
  )
}

/* ─── Décor ────────────────────────────────────────────────── */

/* Bureau et lampe d'architecte (modèles et éclairage conçus avec Gemini) :
   plateau en noyer biseauté, piètement acier, voile de fond, caisson à
   tiroirs ; lampe à bras équilibrés par ressorts. Éclairage « film noir » :
   spot chaud à cône serré et ombres nettes, faible remplissage, faisceau
   visible additif. Le nombre de lumières reste constant. */
const UP = new THREE.Vector3(0, 1, 0)

function strut(from: V3, to: V3) {
  const a = new THREE.Vector3(...from)
  const b = new THREE.Vector3(...to)
  const dir = b.clone().sub(a)
  return {
    pos: a.clone().add(b).multiplyScalar(0.5),
    quat: new THREE.Quaternion().setFromUnitVectors(UP, dir.clone().normalize()),
    len: dir.length(),
  }
}

function roundedRect(w: number, d: number, r: number) {
  const s = new THREE.Shape(), hw = w / 2, hd = d / 2
  s.moveTo(-hw + r, -hd)
  s.lineTo(hw - r, -hd); s.quadraticCurveTo(hw, -hd, hw, -hd + r)
  s.lineTo(hw, hd - r); s.quadraticCurveTo(hw, hd, hw - r, hd)
  s.lineTo(-hw + r, hd); s.quadraticCurveTo(-hw, hd, -hw, hd - r)
  s.lineTo(-hw, -hd + r); s.quadraticCurveTo(-hw, -hd, -hw + r, -hd)
  return s
}

function walnutTex() {
  const cv = document.createElement("canvas")
  cv.width = 256; cv.height = 128
  const c = cv.getContext("2d")!
  c.fillStyle = "#432c1d"; c.fillRect(0, 0, 256, 128)
  for (let i = 0; i < 64; i++) {
    const y = (i / 64) * 128
    c.strokeStyle = i % 3 === 0 ? "rgba(24,14,8,0.42)" : i % 3 === 1 ? "rgba(96,64,42,0.22)" : "rgba(32,19,11,0.28)"
    c.lineWidth = 1 + (i % 4) * 0.7
    c.beginPath()
    for (let x = 0; x <= 256; x += 16) {
      const dy = Math.sin(x * 0.025 + i * 0.7) * 2.4 + Math.cos(x * 0.06 - i * 1.1) * 1.1
      if (x === 0) c.moveTo(x, y + dy); else c.lineTo(x, y + dy)
    }
    c.stroke()
  }
  const t = new THREE.CanvasTexture(cv)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.repeat.set(0.55, 1.15)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 4
  return t
}

function Desk({ onPeek }: { onPeek: (id: string | null) => void }) {
  const { geos, mats, tex } = useMemo(() => {
    const tex = walnutTex()
    const top = new THREE.ExtrudeGeometry(roundedRect(2.488, 0.938, 0.014), {
      depth: 0.03, bevelEnabled: true, bevelSize: 0.006, bevelThickness: 0.006, bevelSegments: 2, curveSegments: 6,
    })
    top.center(); top.rotateX(Math.PI / 2)
    const matPad = new THREE.ExtrudeGeometry(roundedRect(0.818, 0.478, 0.014), {
      depth: 0.0008, bevelEnabled: true, bevelSize: 0.0005, bevelThickness: 0.0005, bevelSegments: 1, curveSegments: 6,
    })
    matPad.center(); matPad.rotateX(Math.PI / 2)
    const geos = { top, matPad, box: new THREE.BoxGeometry(1, 1, 1), cyl: new THREE.CylinderGeometry(1, 1, 1, 20) }
    const mats = {
      wood: new THREE.MeshStandardMaterial({ map: tex, roughness: 0.48, metalness: 0.04 }),
      woodDark: new THREE.MeshStandardMaterial({ map: tex, color: "#9c8778", roughness: 0.56, metalness: 0.03 }),
      steel: new THREE.MeshStandardMaterial({ color: "#1c1f24", roughness: 0.36, metalness: 0.68 }),
      brass: new THREE.MeshStandardMaterial({ color: "#b89a5c", roughness: 0.32, metalness: 0.78 }),
      rubber: new THREE.MeshStandardMaterial({ color: "#121316", roughness: 0.88, metalness: 0.05 }),
      voidM: new THREE.MeshStandardMaterial({ color: "#0b0c0f", roughness: 0.9, metalness: 0.1 }),
      mat: new THREE.MeshStandardMaterial({ color: "#171a20", roughness: 0.84, metalness: 0.04 }),
    }
    return { geos, mats, tex }
  }, [])

  useEffect(() => () => {
    Object.values(geos).forEach((g) => g.dispose())
    Object.values(mats).forEach((m) => m.dispose())
    tex.dispose()
  }, [geos, mats, tex])

  const B = (p: V3, s: V3, m: THREE.Material, cast = true) => (
    <mesh geometry={geos.box} material={m} position={p} scale={s} castShadow={cast} receiveShadow />
  )
  const C = (p: V3, r: number, h: number, m: THREE.Material, rot?: V3) => (
    <mesh geometry={geos.cyl} material={m} position={p} scale={[r, h, r]} rotation={rot} castShadow receiveShadow />
  )
  const drawers: [number, number][] = [[0.638, 0.148], [0.478, 0.156], [0.232, 0.32]]

  return (
    <group>
      <group position={[0.6, 0, -2.45]}>
        {/* Solid beveled walnut top (surface y = 0.790 exact) + steel apron */}
        <mesh geometry={geos.top} material={mats.wood} position={[0, 0.769, 0]} castShadow receiveShadow />
        {([-0.415, 0.415] as const).map((z) => <group key={z}>{B([0, 0.734, z], [2.36, 0.028, 0.032], mats.steel)}</group>)}
        {([-1.164, 1.164] as const).map((x) => <group key={x}>{B([x, 0.734, 0], [0.032, 0.028, 0.8], mats.steel)}</group>)}

        {/* Left steel portal frame leg with leveling feet */}
        {([-0.395, 0.395] as const).map((z) => (
          <group key={z}>
            {B([-1.16, 0.37, z], [0.042, 0.7, 0.042], mats.steel)}
            {C([-1.16, 0.01, z], 0.024, 0.02, mats.rubber)}
            {C([-1.16, 0.018, z], 0.015, 0.008, mats.brass)}
          </group>
        ))}
        {B([-1.16, 0.702, 0], [0.042, 0.036, 0.832], mats.steel)}
        {B([-1.16, 0.034, 0], [0.042, 0.028, 0.832], mats.steel)}

        {/* Back modesty panel + mounting brackets */}
        {B([-0.23, 0.465, -0.395], [1.82, 0.48, 0.022], mats.woodDark)}
        {([-1.132, 0.672] as const).map((x) => <group key={x}>{B([x, 0.465, -0.395], [0.014, 0.44, 0.026], mats.steel, false)}</group>)}

        {/* Right 3-drawer lockable pedestal with brass pulls & feet */}
        {/* caisson : plein en bas, creux à hauteur du tiroir du haut (on voit dedans quand il sort) */}
        {B([0.935, 0.3025, -0.02], [0.51, 0.505, 0.79], mats.woodDark)}
        {B([0.935, 0.73, -0.02], [0.51, 0.02, 0.79], mats.woodDark)}
        {([0.69, 1.18] as const).map((x) => <group key={x}>{B([x, 0.6375, -0.02], [0.02, 0.165, 0.79], mats.woodDark)}</group>)}
        {B([0.935, 0.6375, -0.405], [0.47, 0.165, 0.02], mats.voidM, false)}
        {B([0.935, 0.557, -0.02], [0.47, 0.004, 0.79], mats.voidM, false)}
        {B([0.935, 0.719, -0.02], [0.47, 0.002, 0.79], mats.voidM, false)}
        {B([0.935, 0.3125, 0.378], [0.476, 0.489, 0.012], mats.voidM, false)}
        {/* tiroir du haut : à cadenas, il s'ouvre (enquête 26-MB) */}
        <DeskDrawer onPeek={onPeek} wood={mats.wood} brass={mats.brass} inner={mats.woodDark} />
        {drawers.map(([y, h], i) => i === 0 ? null : (
          <group key={i}>
            {B([0.935, y, 0.392], [0.472, h, 0.018], mats.wood)}
            {B([0.935, y + (i === 2 ? 0.06 : 0), 0.415], [0.155, 0.01, 0.01], mats.brass)}
            {([-0.062, 0.062] as const).map((dx) => (
              <group key={dx}>{B([0.935 + dx, y + (i === 2 ? 0.06 : 0), 0.407], [0.01, 0.01, 0.016], mats.brass, false)}</group>
            ))}
          </group>
        ))}
        {([0.725, 1.145] as const).flatMap((x) => ([-0.36, 0.34] as const).map((z) => (
          <group key={`${x}${z}`}>
            {B([x, 0.028, z], [0.028, 0.044, 0.028], mats.steel)}
            {C([x, 0.004, z], 0.018, 0.008, mats.rubber)}
          </group>
        )))}

        {/* Desk mat under laptop area + cable grommet behind laptop */}
        <mesh geometry={geos.matPad} material={mats.mat} position={[-0.44, 0.7909, 0.11]} receiveShadow />
        <group position={[-0.22, 0.79, -0.32]}>
          {C([0, 0.0015, 0], 0.036, 0.003, mats.steel)}
          {C([0, 0.0017, 0], 0.027, 0.0034, mats.voidM)}
          {C([0, 0.0019, -0.006], 0.023, 0.0038, mats.rubber)}
        </group>
      </group>
      {/* tasse */}
      <Mug position={[-0.42, 0.79, -2.72]} />
    </group>
  )
}

function Lamp({ reduced }: { reduced: boolean }) {
  const replica = useContext(ReplicaCtx)
  const spot = useRef<THREE.SpotLight>(null)
  const fill = useRef<THREE.PointLight>(null)
  const spotTarget = useMemo(() => new THREE.Object3D(), [])

  const { geos, mats, coneMat, rods, springs, vents } = useMemo(() => {
    const lathe = (pts: [number, number][]) => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), 28)
    const base = lathe([[0.091, 0.005], [0.09, 0.016], [0.076, 0.028], [0.042, 0.034], [0.018, 0.036], [0.002, 0.036]])
    const shadeOut = lathe([
      [0.112, -0.172], [0.119, -0.176], [0.122, -0.169], [0.115, -0.162],
      [0.048, -0.036], [0.041, -0.022], [0.039, 0.018], [0.03, 0.03], [0.002, 0.032],
    ])
    const shadeIn = lathe([[0.038, -0.022], [0.045, -0.036], [0.112, -0.168]])
    const sPts = Array.from({ length: 73 }, (_, i) => {
      const u = i / 72, a = u * Math.PI * 20, r = u < 0.08 || u > 0.92 ? 0.001 : 0.0062
      return new THREE.Vector3(Math.cos(a) * r, (u - 0.5) * 0.19, Math.sin(a) * r)
    })
    const geos = {
      base, shadeOut, shadeIn,
      spring: new THREE.TubeGeometry(new THREE.CatmullRomCurve3(sPts), 72, 0.0014, 5, false),
      cyl: new THREE.CylinderGeometry(1, 1, 1, 14),
      box: new THREE.BoxGeometry(1, 1, 1),
      bulb: new THREE.SphereGeometry(0.028, 16, 12),
      cone: new THREE.CylinderGeometry(0.106, 0.44, 0.56, 28, 1, true),
    }
    const mats = {
      arm: new THREE.MeshStandardMaterial({ color: "#1c1e22", metalness: 0.68, roughness: 0.34 }),
      chrome: new THREE.MeshStandardMaterial({ color: "#b6bcc4", metalness: 0.88, roughness: 0.22 }),
      brass: new THREE.MeshStandardMaterial({ color: "#c2a15a", metalness: 0.8, roughness: 0.28 }),
      rubber: new THREE.MeshStandardMaterial({ color: "#111215", metalness: 0.05, roughness: 0.9 }),
      swRed: new THREE.MeshStandardMaterial({ color: "#9e2a24", metalness: 0.15, roughness: 0.45 }),
      shade: new THREE.MeshStandardMaterial({ color: "#1d3b2a", metalness: 0.46, roughness: 0.34 }),
      inner: new THREE.MeshStandardMaterial({ color: "#ede2c8", emissive: "#ffad4d", emissiveIntensity: 0.55, roughness: 0.35, metalness: 0.1 }),
      vent: new THREE.MeshStandardMaterial({ color: "#160d06", emissive: "#ff9b3d", emissiveIntensity: 1.6, toneMapped: false }),
      bulb: new THREE.MeshStandardMaterial({ color: "#ffe4b5", emissive: "#ffb04a", emissiveIntensity: 4.5, toneMapped: false }),
    }
    const coneMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
      uniforms: { uPower: { value: 1 }, uColor: { value: new THREE.Color("#ffbe6b") } },
      vertexShader: `varying vec2 vUv; varying vec3 vN; varying vec3 vV; void main() { vUv = uv; vN = normalize(normalMatrix * normal); vec4 mv = modelViewMatrix * vec4(position, 1.0); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `uniform float uPower; uniform vec3 uColor; varying vec2 vUv; varying vec3 vN; varying vec3 vV; void main() { float v = smoothstep(0.0, 0.85, vUv.y) * smoothstep(1.0, 0.9, vUv.y); float f = pow(abs(dot(normalize(vN), normalize(vV))), 1.75); gl_FragColor = vec4(uColor * (v * f * 0.085 * uPower), 1.0); }`,
    })
    const rods = [
      { ...strut([0, 0.068, -0.015], [-0.12, 0.435, -0.015]), r: 0.0052 },
      { ...strut([0, 0.068, 0.015], [-0.12, 0.435, 0.015]), r: 0.0052 },
      { ...strut([0.024, 0.078, 0], [-0.096, 0.445, 0]), r: 0.0044 },
      { ...strut([-0.12, 0.435, -0.013], [0.25, 0.615, -0.013]), r: 0.005 },
      { ...strut([-0.12, 0.435, 0.013], [0.25, 0.615, 0.013]), r: 0.005 },
      { ...strut([-0.11, 0.456, 0], [0.24, 0.634, 0]), r: 0.0042 },
    ]
    const springs = [
      strut([0.026, 0.095, -0.021], [-0.042, 0.275, -0.021]),
      strut([0.026, 0.095, 0.021], [-0.042, 0.275, 0.021]),
      strut([-0.105, 0.468, -0.019], [0.07, 0.545, -0.019]),
      strut([-0.105, 0.468, 0.019], [0.07, 0.545, 0.019]),
    ]
    const vents = Array.from({ length: 8 }, (_, i) => (i / 8) * Math.PI * 2)
    return { geos, mats, coneMat, rods, springs, vents }
  }, [])

  useEffect(() => {
    if (spot.current) spot.current.target = spotTarget
    return () => {
      Object.values(geos).forEach((g) => g.dispose())
      Object.values(mats).forEach((m) => m.dispose())
      coneMat.dispose()
    }
  }, [geos, mats, coneMat, spotTarget])

  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    // grésillement occasionnel
    const flick = !reduced && t % 7 > 6.4 && Math.random() < 0.5 ? 0.15 : 1
    const power = 1 - fx.b
    const k = flick * power
    if (spot.current) spot.current.intensity = 8.5 * k
    if (fill.current) fill.current.intensity = 0.65 * k
    // coupure : l'ampoule claque (éclair bref) avant le noir
    const sc = sinceCut()
    const pop = sc >= 0 && sc < 120 ? 1 - sc / 120 : 0
    mats.bulb.emissiveIntensity = 4.5 * k + pop * 40
    mats.inner.emissiveIntensity = 0.55 * k
    mats.vent.emissiveIntensity = 1.6 * k
    coneMat.uniforms.uPower.value = k
  })

  const joints: V3[] = [[0, 0.068, 0], [-0.12, 0.435, 0], [0.25, 0.615, 0]]

  return (
    <group position={[1.75, 0.79, -2.7]}>
      {/* Weighted base, rubber foot & brass swivel stem */}
      <mesh geometry={geos.cyl} material={mats.rubber} position={[0, 0.0025, 0]} scale={[0.092, 0.005, 0.092]} receiveShadow />
      <mesh geometry={geos.base} material={mats.arm} castShadow receiveShadow />
      <mesh geometry={geos.cyl} material={mats.brass} position={[0, 0.052, 0]} scale={[0.013, 0.034, 0.013]} castShadow />

      {/* Swiveled articulated arms aimed toward desk papers & laptop */}
      <group rotation={[0, -2.805, 0]}>
        {/* Base rocker switch */}
        <mesh geometry={geos.box} material={mats.rubber} position={[0.056, 0.031, 0]} scale={[0.018, 0.007, 0.024]} />
        <mesh geometry={geos.box} material={mats.swRed} position={[0.056, 0.035, 0]} rotation={[0, 0, 0.25]} scale={[0.011, 0.008, 0.015]} />

        {rods.map((s, i) => (
          <mesh key={i} geometry={geos.cyl} material={mats.arm} position={s.pos} quaternion={s.quat} scale={[s.r, s.len, s.r]} castShadow />
        ))}
        {springs.map((s, i) => (
          <mesh key={i} geometry={geos.spring} material={mats.chrome} position={s.pos} quaternion={s.quat} scale={[1, s.len / 0.19, 1]} castShadow />
        ))}
        {joints.map((p, i) => (
          <group key={i} position={p}>
            <mesh geometry={geos.box} material={mats.arm} scale={[0.026, 0.026, 0.038]} castShadow />
            <mesh geometry={geos.cyl} material={mats.chrome} rotation={[Math.PI / 2, 0, 0]} scale={[0.008, 0.048, 0.008]} castShadow />
            <mesh geometry={geos.cyl} material={mats.brass} position={[0, 0, -0.025]} rotation={[Math.PI / 2, 0, 0]} scale={[0.013, 0.01, 0.013]} />
            <mesh geometry={geos.box} material={mats.brass} position={[0, 0, -0.031]} scale={[0.03, 0.007, 0.005]} />
          </group>
        ))}

        {/* Articulated conical shade with rolled rim, vents, bulb & noir lighting */}
        <group position={[0.25, 0.615, 0]} rotation={[0, 0, 0.66]}>
          <mesh geometry={geos.shadeOut} material={mats.shade} castShadow receiveShadow />
          <mesh geometry={geos.shadeIn} material={mats.inner} />
          {vents.map((a, i) => (
            <mesh key={i} geometry={geos.box} material={mats.vent} position={[Math.sin(a) * 0.0405, 0.002, Math.cos(a) * 0.0405]} rotation={[0, a, 0]} scale={[0.004, 0.016, 0.002]} />
          ))}
          <mesh geometry={geos.cyl} material={mats.brass} position={[0, -0.042, 0]} scale={[0.015, 0.026, 0.015]} />
          <mesh geometry={geos.bulb} material={mats.bulb} position={[0, -0.082, 0]} />
          <mesh geometry={geos.cone} material={coneMat} position={[0, -0.448, 0]} raycast={() => null} />
          <primitive object={spotTarget} position={[0, -1, 0]} />
          {!replica && (
          <>
          <spotLight
            ref={spot}
            target={spotTarget}
            position={[0, -0.072, 0]}
            color="#ffb154"
            intensity={8.5}
            distance={5.6}
            decay={1.65}
            angle={0.66}
            penumbra={0.6}
            castShadow
            userData={{ shadowEvery: 4 }}
            shadow-mapSize={[SHADOW_MD, SHADOW_MD]}
            shadow-camera-near={0.14}
            shadow-camera-far={5.5}
            shadow-bias={-0.0004}
            shadow-normalBias={0.015}
          />
          <pointLight ref={fill} position={[0, -0.18, 0]} color="#ffbe6d" intensity={0.65} distance={2.2} decay={2} />
          </>
          )}
        </group>
      </group>
    </group>
  )
}

/* ─── Grand bureau de l'intro : on est dans la pièce du diorama, en vrai (x30) ───
   Le diorama est une maquette au 1/30 posée sur le bureau qu'elle représente.
   De la pièce on ne monte que ce qu'on voit : le bureau (plateau, tiroir à
   cadenas, portable, lampe, bloqueur d'écriture), le sol, le mur du fond et son
   tableau d'enquête (copies inertes : ni clic, ni ancre, ni lumière). Le dossier est
   posé à FOLDER_SPOT ; sur le bureau du diorama, le même dossier en miniature
   (MiniFolder). */
const noRay = () => {}
const noPeek = () => {}
function BigDesk() {
  const g = useRef<THREE.Group>(null)
  const { reduced } = useContext(Ctx)
  const { lang } = useI18n()
  const far = useMemo(() => !isCompact(), [])
  const cork = useMemo(() => corkboardTexture(true), [])
  useEffect(() => () => cork.dispose(), [cork])
  const n = useRef(0)
  const wallLight = useRef<THREE.SpotLight>(null)
  const ghost = useRef<THREE.Group>(null)
  const ghostFor = useRef(-1)
  useFrame(({ scene }) => {
    if (!g.current) return
    g.current.visible = !lookingOut()
    if (wallLight.current) wallLight.current.intensity = lookingOut() ? 0 : 150 * (1 - fx.b)
    // plongée dans le mini-dossier : jusqu'à la fin du zoom, le reste de la pièce
    // d'où l'on vient (chaise, serveur, coffre, pièces au sol…) reste là, en grand ;
    // il n'est retiré qu'une fois la caméra arrivée
    const gh = ghost.current
    if (gh) {
      if (dive.t0 >= 0 && ghostFor.current !== dive.t0) {
        gh.clear()
        const from = scene.getObjectByName("mini-folder")
        const c = from ? cloneDiorama(from, true) : null
        if (c) gh.add(c)
        ghostFor.current = dive.t0
      }
      if (dive.t0 < 0 && gh.children.length) {
        gh.clear()
        ghostFor.current = -1
      }
      gh.visible = dive.big
    }
    // copies inertes : aucun clic ni survol (y compris les pièces montées après coup)
    if (n.current++ % 45 === 0)
      g.current.traverse((o) => {
        if ((o as THREE.Mesh).isMesh) o.raycast = noRay
      })
  })
  const wallAim = useMemo(() => new THREE.Object3D(), [])
  const P = (x: number, y: number, z: number): V3 => [
    DESK_ORIGIN.x + (x - FOLDER_SPOT[0]) * DESK_SCALE,
    DESK_ORIGIN.y + (y - FOLDER_SPOT[1]) * DESK_SCALE,
    (z - FOLDER_SPOT[2]) * DESK_SCALE,
  ]
  return (
    <ReplicaCtx.Provider value={true}>
      {/* lueur de la lampe sur le mur du fond et le tableau (hors du groupe masqué :
          le nombre de lumières ne doit jamais changer) */}
      <primitive object={wallAim} position={P(-3, 1.6, -2.2)} />
      <spotLight ref={wallLight} target={wallAim} position={P(2.2, 1.2, -0.5)} color="#ffc98a" intensity={0} distance={500} decay={0.9} angle={0.62} penumbra={0.85} />
      <group
        ref={g}
        position={[DESK_ORIGIN.x - FOLDER_SPOT[0] * DESK_SCALE, DESK_ORIGIN.y - FOLDER_SPOT[1] * DESK_SCALE, -FOLDER_SPOT[2] * DESK_SCALE]}
        scale={DESK_SCALE}
      >
        <group ref={ghost} visible={false} />
        <Desk onPeek={noPeek} />
        <Lamp reduced={reduced} />
        <Laptop />
        <DriveKit onPeek={noPeek} />
        <Duck position={[1.02, 0.79, -2.8]} rotation={[0, -2.2, 0]} />
        {/* la pièce autour : le sol, le mur du fond et son tableau d'enquête */}
        <Floor />
        <group position={[0, 0, -3]}>
          <BackWall />
          <group position={[-1.1, 1.95, 0.01]}>
            <Box size={[1.9, 1.2, 0.04]} color="#3b2512" position={[0, 0, 0]} />
            <mesh position={[0, 0, 0.021]} receiveShadow>
              <planeGeometry args={[1.82, 1.12]} />
              <meshStandardMaterial map={cork} roughness={0.95} />
            </mesh>
            <InvestigationBoard focused={false} lang={lang} sub={null} onSub={noPeek} />
          </group>
          <Clock />
        </group>
        {/* au loin, quand on tourne autour du diorama : le mur de gauche (sans sa fenêtre, qu'on ne voit pas), l'armoire, la plante */}
        <group position={[-3, 0, 0]}>
          <LeftWall />
        </group>
        {/* téléphone : on s'en passe (185 objets à dessiner pour une silhouette au loin) */}
        {!far ? null : (
          <>
            <Cabinet focused={false} sub={null} lang={lang} onSub={noPeek} />
            <Plant position={[-2.6, 0, -2.6]} rotation={[0, 0.6, 0]} scale={1.2} reduced={reduced} />
          </>
        )}
      </group>
    </ReplicaCtx.Provider>
  )
}

/* Le dossier de l'intro, en miniature, sur le bureau du diorama (là où le vrai
   est posé sur le grand bureau) : au survol il s'ouvre, et un mini-diorama se
   déplie avec sa couverture, comme dans l'intro. Copie du dossier de l'intro
   (mêmes géométries et matières) ; la mini-pièce est faite de quelques blocs. */
const MINI = 1 / DESK_SCALE

/** pièce sommaire (quelques blocs) : le diorama du dossier miniature, dans une copie
    du diorama (troisième niveau, quelques pixels à l'écran) */
let blockKit: { geo: THREE.BoxGeometry; mats: Record<string, THREE.MeshStandardMaterial> } | null = null
function blockRoom() {
  if (!blockKit) {
    const m = (color: string, extra: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.7, ...extra })
    blockKit = {
      geo: new THREE.BoxGeometry(1, 1, 1),
      mats: {
        plinth: m("#171a21", { roughness: 0.45, metalness: 0.25 }),
        floor: m("#5c3f29"),
        wall: m("#252c47"),
        wood: m("#3b2a1c"),
        dark: m("#15171c"),
        steel: m("#39414f"),
        tape: m("#f3c13a"),
        win: m("#0e1220", { emissive: "#7f9dff", emissiveIntensity: 1.6 }),
        lamp: m("#2a1c0c", { emissive: "#ffb154", emissiveIntensity: 2.4 }),
      },
    }
  }
  const g = new THREE.Group()
  const k = blockKit
  const B = (size: V3, pos: V3, mat: keyof typeof k.mats) => {
    const mesh = new THREE.Mesh(k.geo, k.mats[mat])
    mesh.scale.set(...size)
    mesh.position.set(...pos)
    mesh.raycast = noRay
    g.add(mesh)
  }
  B([6.9, 0.5, 6.9], [0, -0.26, 0], "plinth")
  B([6, 0.05, 6], [0, 0, 0], "floor")
  B([6, 3.2, 0.14], [0, 1.6, -3], "wall")
  B([0.14, 3.2, 6], [-3, 1.6, 0], "wall")
  B([0.04, 1.0, 1.3], [-2.9, 1.75, 0.7], "win")
  B([2.45, 0.8, 0.92], [0.6, 0.4, -2.45], "wood")
  B([0.16, 0.16, 0.16], [1.7, 0.95, -2.65], "lamp")
  B([0.62, 1.85, 0.62], [2.45, 0.92, -2.15], "dark")
  B([0.6, 1.35, 0.55], [-1.25, 0.67, -2.65], "steel")
  B([0.5, 0.6, 0.5], [-2.65, 0.3, 1.45], "dark")
  B([6, 0.05, 0.05], [0, 0.75, 3], "tape")
  B([0.05, 0.05, 6], [3, 0.75, 0], "tape")
  return g
}

/** copie figée du diorama (mêmes géométries et matières ; ni lumières, ni extérieur,
    ni animations, ni ombres portées), à partir d'un de ses objets */
function cloneDiorama(from: THREE.Object3D, noMiniFolder: boolean) {
  let b: THREE.Object3D | null = from
  while (b && b.name !== "diorama-base") b = b.parent
  if (!b) return null
  const c = b.clone(true)
  const drop: THREE.Object3D[] = []
  c.traverse((o) => {
    if ((o as THREE.Light).isLight || o.name === "no-mini" || (noMiniFolder && o.name === "mini-folder")) drop.push(o)
    o.raycast = noRay
    o.castShadow = false
    // la copie est faite pendant un survol : sans ça elle garde le contour jaune
    // (calque de sélection) de ce qui était survolé à ce moment-là
    o.layers.set(0)
  })
  drop.forEach((o) => o.parent?.remove(o))
  // dans la copie, le dossier miniature du bureau est déjà ouvert, avec une pièce
  // sommaire dépliée dessus : c'est lui qu'on survole en arrivant après une plongée
  // (il devient alors le vrai mini-dossier, forcément ouvert sous le curseur)
  if (!noMiniFolder) {
    const mf = c.getObjectByName("mini-folder")
    const cover = mf?.getObjectByName("cover")
    const pop = mf?.getObjectByName("mini-pop")
    if (cover) cover.rotation.z = Math.PI
    if (pop) {
      pop.visible = true
      pop.rotation.z = 0
      pop.scale.set(1, 1, 1)
      pop.children[0]?.add(blockRoom())
    }
  }
  // pièces garées sous le sol ou derrière les murs (hors champ dans le vrai diorama) :
  // dans une copie elles tournaient avec la couverture, comme un objet qui s'envole
  c.updateMatrixWorld(true)
  const inv = new THREE.Matrix4().copy(c.matrixWorld).invert()
  const at = new THREE.Vector3()
  c.traverse((o) => {
    if (((o as THREE.Mesh).isMesh || (o as THREE.Points).isPoints) && (at.setFromMatrixPosition(o.matrixWorld).applyMatrix4(inv).y < -1.5 || Math.abs(at.x) > 3.6 || Math.abs(at.z) > 3.6 || at.y > 3.8)) o.visible = false
  })
  return c
}
function MiniFolder() {
  const { lang } = useI18n()
  const root = useRef<THREE.Group>(null)
  const holder = useRef<THREE.Group>(null)
  const pop = useRef<THREE.Group>(null)
  const cover = useRef<THREE.Object3D | null>(null)
  const built = useRef("")
  const hot = useRef(false)
  const probe = useMemo(() => ({ ray: new THREE.Ray(), inv: new THREE.Matrix4(), box: new THREE.Box3(), hit: new THREE.Vector3() }), [])
  const open = useRef(0)
  const room = useRef<THREE.Group>(null)
  const roomLang = useRef("")
  const [lit, setLit] = useState(false)
  const wasLit = useRef(false)
  // clic sur le mini-dossier : on plonge dedans (voir dive, Rig)
  const { gl, clock } = useThree()
  useEffect(() => {
    const el = gl.domElement
    let x0 = 0
    let y0 = 0
    const down = (e: PointerEvent) => {
      x0 = e.clientX
      y0 = e.clientY
    }
    const click = (e: MouseEvent) => {
      if (!hot.current || dive.t0 >= 0 || !pickable() || !root.current) return
      if (Math.hypot(e.clientX - x0, e.clientY - y0) > 6) return
      dive.m.copy(root.current.matrixWorld).multiply(new THREE.Matrix4().makeTranslation(-SPINE_X, -FOLDER_Y, 0))
      // depuis le gros plan sur le bloqueur d'écriture aussi : on plonge depuis ce
      // cadrage et l'on arrive sur le même, dans le diorama suivant
      dive.t0 = clock.elapsedTime
    }
    el.addEventListener("pointerdown", down)
    el.addEventListener("click", click)
    return () => {
      el.removeEventListener("pointerdown", down)
      el.removeEventListener("click", click)
    }
  }, [gl, clock])
  useFrame(({ raycaster, pointer, camera, clock }, dt) => {
    const h = holder.current
    if (!h) return
    // survol : le rayon du curseur croise le dossier (fermé : sa page ; ouvert : les
    // deux). Calculé ici plutôt que par les événements : les pièces voisines du
    // bureau arrêtent leur propagation.
    if (root.current) {
      raycaster.setFromCamera(pointer, camera)
      probe.ray.copy(raycaster.ray).applyMatrix4(probe.inv.copy(root.current.matrixWorld).invert())
      probe.box.min.set(open.current > 0.3 ? -8.4 : -0.6, 0, -5.5)
      probe.box.max.set(8.4, open.current > 0.3 ? 4 : 1.4, 5.5)
      const over = !!probe.ray.intersectBox(probe.box, probe.hit) && pickable()
      hot.current = over || dive.t0 >= 0
      const glow = over && dive.t0 < 0 && built.current !== ""
      if (glow !== lit) setLit(glow)
      document.body.style.cursor = glow ? "pointer" : wasLit.current ? "" : document.body.style.cursor
      wasLit.current = glow
    }
    if (built.current !== lang && folderProto.obj) {
      h.clear()
      const c = folderProto.obj.clone(true)
      c.traverse((o) => (o.raycast = noRay))
      h.add(c)
      cover.current = c.getObjectByName("cover") ?? null
      built.current = lang
    }
    const goal = hot.current && pickable() ? 1 : 0
    // mini-diorama : copie figée du vrai (mêmes géométries et matières ; ni lumières,
    // ni extérieur, ni animations), faite à la première ouverture
    if (goal && room.current && roomLang.current !== lang && root.current) {
      const c = cloneDiorama(root.current, false)
      if (c) {
        room.current.clear()
        room.current.add(c)
        roomLang.current = lang
      }
    }
    open.current = THREE.MathUtils.damp(open.current, goal, 4.5, dt)
    if (Math.abs(goal - open.current) > 0.01) shadowBoost.until = clock.elapsedTime + 0.4
    const ang = Math.PI * easeInOutCubic(clamp01(open.current))
    if (cover.current) cover.current.rotation.z = ang
    if (pop.current) {
      const seen = Math.atan2(SCALE[1] * Math.sin(ang), SCALE[0] * Math.cos(ang))
      pop.current.visible = open.current > 0.03
      pop.current.rotation.z = seen - Math.PI
      pop.current.scale.y = popUnfold(seen)
    }
  })
  return (
    <group ref={root} name="mini-folder" position={[FOLDER_SPOT[0], FOLDER_SPOT[1] + 0.0006, FOLDER_SPOT[2]]} scale={MINI}>
      <group position={[-SPINE_X, -FOLDER_Y, 0]}>
        {/* le clic sur le dossier n'est pas un clic « dans le vide » (qui refermerait le
            gros plan en cours) : zone invisible qui le retient */}
        <mesh position={[SPINE_X, FOLDER_Y + 1.2, 0]} onClick={(e) => pickable() && e.stopPropagation()}>
          <boxGeometry args={[16.6, 2.6, 10.8]} />
          <meshBasicMaterial visible={false} />
        </mesh>
        {/* contour jaune au survol, comme les autres pièces */}
        <Select enabled={lit}>
          <group ref={holder} />
        </Select>
        <group ref={pop} name="mini-pop" position={[SPINE_X, PHOTO_Y, 0]} visible={false}>
          <group position={[-SPINE_X, -PHOTO_Y, 0]}>
            <group ref={room} name="no-mini" />
          </group>
        </group>
      </group>
    </group>
  )
}

/* Vignettage : plus marqué pendant l'intro (surtout le travelling vers le bureau) */
function IntroVignette({ mobile }: { mobile: boolean }) {
  const fxRef = useRef<{ darkness: number; offset: number }>(null)
  const { reduced } = useContext(Ctx)
  useFrame(({ clock }) => {
    const e = fxRef.current
    if (!e) return
    const base = mobile ? 0.45 : 0.75
    const tau = reduced ? 1e9 : clock.elapsedTime - popupState.fall
    // travelling : très fermé ; chute, ouverture, briefing : marqué ; puis normal
    const k = !Number.isFinite(tau) || tau < SHOT_A ? 1 : tau < INTRO_END ? 0.55 + 0.45 * (1 - ease((tau - SHOT_A) / 1.2)) : 0.55 * (1 - ease((tau - INTRO_END) / 1.5))
    e.darkness = base + (1.15 - base) * k
    e.offset = 0.25 - 0.13 * k
  })
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return <Vignette ref={fxRef as any} offset={0.25} darkness={mobile ? 0.45 : 0.75} />
}

/* Chaise de bureau renversée (modèle conçu avec Gemini) : assise rembourrée,
   dossier résille galbé avec cadre et soutien lombaire, têtière, accoudoirs,
   mécanisme et levier, vérin télescopique, piètement 5 branches à roulettes
   doubles. Couchée sur le flanc : deux roulettes et un accoudoir touchent le sol. */
function Chair() {
  const geo = useMemo(() => {
    const rr = (w: number, d: number, r: number, taper = 0) => {
      const s = new THREE.Shape(), fw = w / 2, bw = fw - taper, hd = d / 2
      s.moveTo(-bw + r, -hd)
      s.lineTo(bw - r, -hd); s.quadraticCurveTo(bw, -hd, bw, -hd + r)
      s.lineTo(fw, hd - r); s.quadraticCurveTo(fw, hd, fw - r, hd)
      s.lineTo(-fw + r, hd); s.quadraticCurveTo(-fw, hd, -fw, hd - r)
      s.lineTo(-bw, -hd + r); s.quadraticCurveTo(-bw, -hd, -bw + r, -hd)
      return s
    }
    const extrude = (s: THREE.Shape, depth: number, b: number, bs = 3, cs = 8, flat = true) => {
      const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelSize: b, bevelThickness: b, bevelSegments: bs, curveSegments: cs })
      g.center()
      if (flat) g.rotateX(Math.PI / 2)
      return g
    }
    const tube = (pts: V3[], r: number, seg: number, sx = 1, sz = 1) => {
      const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), seg, r, 8, false)
      if (sx !== 1 || sz !== 1) g.scale(sx, 1, sz)
      return g
    }

    const seat = extrude(rr(0.45, 0.43, 0.065, 0.02), 0.034, 0.017, 4, 8)
    const sPos = seat.attributes.position
    for (let i = 0; i < sPos.count; i++) {
      const x = sPos.getX(i), y = sPos.getY(i), z = sPos.getZ(i)
      const wf = Math.max(0, (z - 0.12) / 0.112)
      sPos.setY(i, y - wf * wf * 0.012 + (y > 0.01 ? x * x * 0.12 - 0.004 : 0))
    }
    seat.computeVertexNormals()
    const seatPan = extrude(rr(0.42, 0.4, 0.055, 0.02), 0.012, 0.006, 2, 6)

    const backPt = (nx: number, u: number) => {
      const y = 0.08 + u * 0.54
      const hw = 0.212 + 0.022 * Math.cos((u - 0.82) * 3.8)
      const zS = -0.245 - u * 0.075 + Math.sin(u * Math.PI) * 0.055 * (1 - 0.65 * u)
      return new THREE.Vector3(nx * hw, y, zS + 0.038 * nx * nx)
    }
    const clampRR = (px: number, py: number, cr: number): [number, number] => {
      const rx = Math.max(0, Math.abs(px) - (1 - cr)), ry = Math.max(0, Math.abs(py) - (1 - cr))
      const d = Math.hypot(rx, ry)
      return d <= cr ? [px, py] : [Math.sign(px) * (1 - cr + (rx / d) * cr), Math.sign(py) * (1 - cr + (ry / d) * cr)]
    }

    const backMesh = new THREE.PlaneGeometry(2, 2, 14, 18)
    const bPos = backMesh.attributes.position
    for (let i = 0; i < bPos.count; i++) {
      const [px, py] = clampRR(bPos.getX(i), bPos.getY(i), 0.28)
      const p = backPt(px, (py + 1) * 0.5)
      bPos.setXYZ(i, p.x, p.y, p.z)
    }
    backMesh.computeVertexNormals()

    const framePts = Array.from({ length: 48 }, (_, i) => {
      const a = (i / 48) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), m = Math.max(Math.abs(c), Math.abs(s))
      const [px, py] = clampRR(c / m, s / m, 0.28)
      return backPt(px, (py + 1) * 0.5)
    })
    const backFrame = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(framePts, true), 64, 0.015, 10, true)
    const lumbarPts = Array.from({ length: 13 }, (_, i) => backPt(-0.96 + (i / 12) * 1.92, 0.28).add(new THREE.Vector3(0, 0, -0.018)))
    const lumbar = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(lumbarPts), 24, 0.013, 8, false)

    // colonne : suit la courbe du dossier, toujours 3,5 cm derrière la résille
    const behind = (u: number): V3 => {
      const b = backPt(0, u)
      return [0, b.y, b.z - 0.035]
    }
    const spine = tube([[0, -0.074, -0.06], [0, -0.074, -0.22], [0, 0.0, -0.29], behind(0.15), behind(0.4), behind(0.65), behind(0.9), behind(1)], 0.016, 40, 1.65, 1)
    const top = behind(1)
    const neck = tube([top, [0, top[1] + 0.06, top[2]], [0, 0.725, -0.31]], 0.011, 14, 1.8, 1)
    const armPost = tube([[0.07, -0.072, 0], [0.225, -0.072, 0], [0.275, -0.025, 0], [0.275, 0.135, 0]], 0.012, 22, 1, 1.35)
    const armPad = extrude(rr(0.064, 0.224, 0.026), 0.012, 0.007, 3, 6)

    const headPad = extrude(rr(0.22, 0.088, 0.036), 0.024, 0.01, 3, 8, false)
    const hPos = headPad.attributes.position
    for (let i = 0; i < hPos.count; i++) hPos.setZ(i, hPos.getZ(i) + 1.1 * hPos.getX(i) ** 2)
    headPad.computeVertexNormals()

    const legShape = new THREE.Shape()
    legShape.moveTo(0.028, -0.392)
    legShape.lineTo(0.15, -0.398); legShape.lineTo(0.295, -0.408)
    legShape.lineTo(0.295, -0.386); legShape.lineTo(0.15, -0.365); legShape.lineTo(0.028, -0.352)
    legShape.closePath()
    const leg = new THREE.ExtrudeGeometry(legShape, { depth: 0.024, bevelEnabled: true, bevelSize: 0.004, bevelThickness: 0.004, bevelSegments: 2 })
    leg.translate(0, 0, -0.012)
    const lPos = leg.attributes.position
    for (let i = 0; i < lPos.count; i++) {
      const t = Math.max(0, Math.min(1, (lPos.getX(i) - 0.028) / 0.267))
      lPos.setZ(i, lPos.getZ(i) * (1.25 - 0.55 * t))
    }
    leg.computeVertexNormals()

    return { seat, seatPan, backMesh, backFrame, lumbar, spine, neck, armPost, armPad, headPad, leg }
  }, [])

  useEffect(() => () => Object.values(geo).forEach((g) => g.dispose()), [geo])

  return (
    <group position={[0.45, 0.303, -1.15]} rotation={[0, 0.7, 1.509]}>
      {/* Padded seat cushion & under-seat plastic pan */}
      <mesh geometry={geo.seat} castShadow receiveShadow><meshStandardMaterial color="#1c1d22" roughness={0.88} metalness={0.02} /></mesh>
      <mesh geometry={geo.seatPan} position={[0, -0.032, 0]} castShadow receiveShadow><meshStandardMaterial color="#121316" roughness={0.5} metalness={0.12} /></mesh>

      {/* Contoured mesh backrest, perimeter frame, lumbar bar & aluminum spine */}
      <mesh geometry={geo.backMesh} castShadow receiveShadow><meshStandardMaterial color="#23252b" roughness={0.78} metalness={0.08} side={THREE.DoubleSide} /></mesh>
      <mesh geometry={geo.backFrame} castShadow receiveShadow><meshStandardMaterial color="#121316" roughness={0.45} metalness={0.18} /></mesh>
      <mesh geometry={geo.lumbar} castShadow receiveShadow><meshStandardMaterial color="#121316" roughness={0.48} metalness={0.15} /></mesh>
      <Box size={[0.15, 0.07, 0.016]} color="#121316" rough={0.55} position={[0, 0.231, -0.252]} />
      <mesh geometry={geo.spine} castShadow receiveShadow><meshStandardMaterial color="#8a9099" roughness={0.28} metalness={0.78} /></mesh>

      {/* Contoured headrest */}
      <mesh geometry={geo.neck} castShadow receiveShadow><meshStandardMaterial color="#121316" roughness={0.45} metalness={0.2} /></mesh>
      <group position={[0, 0.728, -0.276]} rotation={[0.2, 0, 0]}>
        <mesh geometry={geo.headPad} castShadow receiveShadow><meshStandardMaterial color="#1c1d22" roughness={0.88} metalness={0.02} /></mesh>
        <mesh geometry={geo.headPad} position={[0, 0, -0.01]} scale={[0.96, 0.94, 0.6]} castShadow receiveShadow><meshStandardMaterial color="#121316" roughness={0.48} metalness={0.15} /></mesh>
      </group>

      {/* Armrests with curved mounts, vertical telescoping posts & pads */}
      {([-1, 1] as const).map((s) => (
        <group key={s}>
          <mesh geometry={geo.armPost} position={[0, 0, -0.01]} rotation={[0, s < 0 ? Math.PI : 0, 0]} castShadow receiveShadow>
            <meshStandardMaterial color="#121316" roughness={0.45} metalness={0.2} />
          </mesh>
          <Box size={[0.018, 0.08, 0.024]} color="#8a9099" metal={0.82} rough={0.24} position={[s * 0.275, 0.168, -0.01]} />
          <mesh geometry={geo.armPad} position={[s * 0.278, 0.218, 0.025]} castShadow receiveShadow>
            <meshStandardMaterial color="#121316" roughness={0.62} metalness={0.08} />
          </mesh>
        </group>
      ))}

      {/* Seat mechanism box, tension knob & tilt lever */}
      <Box size={[0.17, 0.062, 0.22]} color="#121316" rough={0.45} metal={0.25} position={[0, -0.072, -0.01]} />
      <Cyl r={[0.02, 0.024]} h={0.045} color="#121316" rough={0.5} position={[0, -0.114, 0.055]} rotation={[0.35, 0, 0]} seg={16} />
      <Cyl r={0.005} h={0.135} color="#8a9099" metal={0.85} rough={0.22} position={[0.145, -0.074, 0.02]} rotation={[0, 0, Math.PI / 2]} seg={10} />
      <Box size={[0.045, 0.01, 0.026]} color="#121316" rough={0.5} position={[0.218, -0.074, 0.02]} />

      {/* Gas-lift cylinder & 3-stage telescoping dust cover */}
      <Cyl r={[0.036, 0.033]} h={0.072} color="#121316" rough={0.42} metal={0.15} position={[0, -0.135, 0]} seg={20} />
      <Cyl r={[0.031, 0.028]} h={0.076} color="#121316" rough={0.42} metal={0.15} position={[0, -0.198, 0]} seg={20} />
      <Cyl r={[0.026, 0.024]} h={0.072} color="#121316" rough={0.42} metal={0.15} position={[0, -0.258, 0]} seg={20} />
      <Cyl r={0.016} h={0.12} color="#8a9099" metal={0.88} rough={0.18} position={[0, -0.325, 0]} seg={18} />

      {/* 5-star tapered aluminum base & twin-wheel casters */}
      <Cyl r={[0.042, 0.046]} h={0.054} color="#8a9099" metal={0.78} rough={0.28} position={[0, -0.372, 0]} seg={20} />
      {[0, 1, 2, 3, 4].map((i) => {
        const a = (i * Math.PI * 2) / 5
        const tip: V3 = [Math.cos(a) * 0.292, -0.408, Math.sin(a) * 0.292]
        return (
          <group key={i}>
            <mesh geometry={geo.leg} rotation={[0, -a, 0]} castShadow receiveShadow><meshStandardMaterial color="#8a9099" roughness={0.28} metalness={0.78} /></mesh>
            <group position={tip} rotation={[0, -a, 0]}>
              <Cyl r={0.016} h={0.024} color="#8a9099" metal={0.78} rough={0.28} position={[0, 0.008, 0]} seg={14} />
              <Cyl r={0.006} h={0.02} color="#8a9099" metal={0.85} rough={0.22} position={[0, -0.007, 0]} seg={10} />
              <Box size={[0.036, 0.018, 0.04]} color="#121316" rough={0.5} position={[0.008, -0.015, 0]} />
              <Box size={[0.02, 0.022, 0.012]} color="#121316" rough={0.5} position={[0.012, -0.027, 0]} />
              <Cyl r={0.004} h={0.044} color="#8a9099" metal={0.85} rough={0.22} position={[0.012, -0.03, 0]} rotation={[Math.PI / 2, 0, 0]} seg={8} />
              {([-1, 1] as const).map((w) => (
                <Cyl key={w} r={0.024} h={0.011} color="#121316" rough={0.65} position={[0.012, -0.03, w * 0.014]} rotation={[Math.PI / 2, 0, 0]} seg={16} />
              ))}
            </group>
          </group>
        )
      })}
    </group>
  )
}

function Clock() {
  // 03:14, l'heure de l'incident ; au clic les aiguilles s'emballent puis y reviennent
  const hourBase = ((3 + 14 / 60) / 12) * Math.PI * 2
  const minBase = (14 / 60) * Math.PI * 2
  const hourH = useRef<THREE.Group>(null)
  const minH = useRef<THREE.Group>(null)
  const spin = useRef(-1)
  const want = useRef(false)
  useFrame(({ clock }) => {
    if (want.current) {
      spin.current = clock.elapsedTime
      want.current = false
    }
    const p = spin.current < 0 ? 0 : Math.min(1, (clock.elapsedTime - spin.current) / 1.8)
    if (p >= 1) spin.current = -1
    const e = easeInOutCubic(p)
    if (minH.current) minH.current.rotation.z = -(minBase + e * Math.PI * 2 * 6)
    if (hourH.current) hourH.current.rotation.z = -(hourBase + e * Math.PI * 2)
  })
  return (
    <group
      position={[2.1, 2.45, 0.02]}
      {...clickable(() => {
        want.current = true
        findEgg("clock")
      })}
    >
      <ClockBody />
      <group ref={hourH} position={[0, 0, 0.018]}>
        <HourHand />
      </group>
      <group ref={minH} position={[0, 0, 0.022]}>
        <MinuteHand />
      </group>
    </group>
  )
}

/* Fenêtre : gyrophares de police française (bleu seul, triple éclat
   alterné gauche / droite) + store vénitien en partie décroché. */
const flash3 = (u: number) => {
  // trois éclats en cloche sur 0,21 s : montée et descente douces
  let v = 0
  for (let k = 0; k < 3; k++) {
    const d = (u - (0.035 + k * 0.07)) / 0.019
    v += Math.exp(-d * d)
  }
  return Math.min(1, v)
}

/* Pluie sur la vitre (shader) : un semis de gouttes accrochées et des gouttes
   qui glissent par à-coups en laissant une traînée de gouttelettes. Chaque
   goutte est une petite lentille : bord sombre, reflet net en haut, et en bas
   la lumière de la rue qu'elle renverse (chaude des réverbères, bleue aux
   éclats). Un voile de buée et de traces très léger donne de la matière au verre. */
const RAIN_FRAG = /* glsl */ `
  uniform float uTime;
  uniform float uFlashL;
  uniform float uFlashR;
  uniform float uDim;
  varying vec2 vUv;
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
  }
  // une goutte : renvoie (couverture, ombre du bord, reflet, lumière renversée)
  vec4 lens(vec2 d, float r) {
    float q = length(d) / r;
    if (q > 1.0) return vec4(0.0);
    float cover = smoothstep(1.0, 0.86, q);
    float rim = smoothstep(0.55, 0.98, q) * cover;
    float spec = smoothstep(0.16, 0.0, length(d / r - vec2(-0.28, 0.36)));
    float caustic = smoothstep(0.42, 0.0, length(d / r - vec2(0.05, -0.5))) * cover;
    return vec4(cover, rim, spec, caustic);
  }
  // gouttes accrochées : une par cellule (pas toutes), taille et place aléatoires
  vec4 staticDrops(vec2 uv, float scale, float fill) {
    vec2 g = uv * vec2(scale, scale * 1.22);
    vec2 id = floor(g);
    vec2 f = fract(g) - 0.5;
    if (hash(id) > fill) return vec4(0.0);
    vec2 o = (vec2(hash(id + 3.1), hash(id + 7.7)) - 0.5) * 0.5;
    float r = 0.12 + 0.2 * hash(id + 1.3);
    // gouttes un peu ovales, alourdies vers le bas
    vec2 d = f - o;
    d.y *= 1.0 + 0.25 * step(0.0, -d.y);
    return lens(d, r);
  }
  // gouttes qui coulent : colonne par cellule, descente saccadée, traînée de perles
  vec4 runningDrops(vec2 uv, float cols, float t) {
    float col = floor(uv.x * cols);
    float h = hash(vec2(col, 4.2));
    if (h < 0.45) return vec4(0.0);
    float speed = 0.04 + 0.08 * hash(vec2(col, 9.1));
    float tt = t * speed + hash(vec2(col, 1.7)) * 10.0;
    float y = 1.1 - fract(tt + 0.06 * sin(tt * 14.0)) * 1.3;
    float wob = 0.18 * sin(uv.y * 23.0 + h * 6.0);
    vec2 d = vec2((fract(uv.x * cols) - 0.5 - wob * 0.3) / cols, uv.y - y);
    vec4 head = lens(d * vec2(1.0, 0.8), 0.011);
    // traînée : petites perles derrière la goutte, qui s'effacent
    float above = uv.y - y;
    vec4 trail = vec4(0.0);
    if (above > 0.0 && above < 0.25) {
      float k = floor(above * 70.0);
      vec2 dd = vec2(d.x, fract(above * 70.0) / 70.0 - 0.5 / 70.0);
      float keep = step(0.45, hash(vec2(col, k)));
      trail = lens(dd, 0.0035 * (1.0 - above * 3.0)) * keep;
      // sillon mouillé : le verre y est un peu plus clair
      trail.x = max(trail.x, smoothstep(0.004, 0.0, abs(d.x)) * 0.12 * (1.0 - above * 4.0));
    }
    return max(head, trail);
  }
  void main() {
    vec4 a = staticDrops(vUv, 46.0, 0.22);
    a = max(a, staticDrops(vUv + 0.37, 95.0, 0.3) * 0.8);
    a = max(a, staticDrops(vUv + 0.71, 170.0, 0.35) * 0.6);
    a = max(a, runningDrops(vUv, 26.0, uTime));
    a = max(a, runningDrops(vUv + vec2(0.017, 0.3), 15.0, uTime * 0.8));
    float flash = mix(uFlashL, uFlashR, step(0.5, vUv.x));
    // lumière de la rue renversée par la goutte : chaude (réverbères), bleue aux éclats
    vec3 street = mix(vec3(1.0, 0.72, 0.42) * 0.55, vec3(0.3, 0.5, 1.0) * 1.4, flash);
    // pas de reflet chaud dans la goutte : vu de près, il faisait des points de lumière partout
    vec3 col = vec3(0.75, 0.8, 0.9) * a.z * 0.3 + street * a.w * 0.04;
    float alpha = a.y * 0.2 + a.z * 0.2;
    // voile très léger (buée, traces de pluie séchée), plus marqué en bas de la vitre
    float grime = noise(vUv * vec2(9.0, 26.0)) * noise(vUv * 3.0 + 4.0);
    float haze = (0.03 + 0.05 * smoothstep(0.35, 0.0, vUv.y)) * (0.6 + grime);
    col += vec3(0.55, 0.62, 0.72) * haze * (0.4 + flash);
    alpha = clamp(alpha + haze, 0.0, 1.0);
    // le bord de la goutte assombrit (alpha sans couleur) ; le reste éclaire
    gl_FragColor = vec4(col * uDim / max(alpha, 0.001), alpha * mix(0.75, 1.0, uDim));
  }
`
function RainOnGlass({
  glassL,
  glassR,
  reduced,
}: {
  glassL: React.RefObject<THREE.MeshStandardMaterial | null>
  glassR: React.RefObject<THREE.MeshStandardMaterial | null>
  reduced: boolean
}) {
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: { uTime: { value: 0 }, uFlashL: { value: 0 }, uFlashR: { value: 0 }, uDim: { value: 1 } },
        vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
        fragmentShader: RAIN_FRAG,
        transparent: true,
        depthWrite: false,
        toneMapped: false,
      }),
    []
  )
  useEffect(() => () => mat.dispose(), [mat])
  useFrame(({ clock }) => {
    if (!reduced) mat.uniforms.uTime.value = clock.elapsedTime
    // le nez contre la vitre : les gouttes passeraient pour de gros flocons
    mat.uniforms.uDim.value = THREE.MathUtils.damp(mat.uniforms.uDim.value, lookingOut() ? 0.85 : 1, 4, 1 / 60)
    mat.uniforms.uFlashL.value = Math.min(1, (glassL.current?.emissiveIntensity ?? 0) / 1.2)
    mat.uniforms.uFlashR.value = Math.min(1, (glassR.current?.emissiveIntensity ?? 0) / 1.2)
  })
  return (
    <mesh position={[0, 0, 0.004]} material={mat} raycast={() => null} renderOrder={2}>
      <planeGeometry args={[1.38, 1.13]} />
    </mesh>
  )
}

function Window({ reduced, onPeek }: { reduced: boolean; onPeek: (id: string | null) => void }) {
  const replica = useContext(ReplicaCtx)
  /* Voiture de police garée dans la rue, devant la fenêtre. Les deux
     feux de la rampe (gauche / droite) ne sont jamais allumés ensemble :
     une seule lampe à ombres saute d'une position à l'autre. Sa lumière
     traverse la fenêtre (le mur ne porte pas d'ombre) et dessine au sol
     une tache bleue rayée par le store et la rubalise, qui se déplace à
     chaque changement de côté. La vitre s'éclaire en entier, un peu plus
     du côté de la source ; une lueur diffuse teinte la pièce et les reflets. */
  const beam = useRef<THREE.SpotLight>(null)
  const tgt = useRef<THREE.Object3D>(null)
  const wash = useRef<THREE.PointLight>(null)
  const halo = useRef<THREE.PointLight>(null)
  const bounce = useRef<THREE.PointLight>(null)
  const glassL = useRef<THREE.MeshStandardMaterial>(null)
  const glassR = useRef<THREE.MeshStandardMaterial>(null)
  // une texture par bande, décalées : les mentions ne se superposent pas au croisement
  const tapes = useMemo(
    () =>
      [0, 0.37].map((off) => {
        // répétition portée par les UV du ruban (u en multiples de la longueur du motif)
        const t = tapeTexture()
        t.offset.x = off
        return t
      }),
    []
  )
  useEffect(() => () => tapes.forEach((t) => t.dispose()), [tapes])
  useEffect(() => {
    if (beam.current && tgt.current) beam.current.target = tgt.current
  }, [])
  // expérience complète : vitre teintée transparente, on voit la rue derrière ;
  // mode léger : vitre sombre comme avant (rien derrière)
  const q = useQuality()
  useEffect(() => {
    for (const m of [glassL.current, glassR.current]) {
      if (!m) continue
      // pas de point brillant des lampes de la pièce sur la vitre
      noSpecular(m)
      m.transparent = q === "full"
      m.opacity = q === "full" ? 0.28 : 1
      m.depthWrite = q !== "full"
      m.needsUpdate = true
    }
  }, [q])
  useFrame(({ clock }) => {
    // rue précalculée : le temps de la vidéo, pour suivre les gyrophares de l'image
    const t = streetClock.get?.() ?? clock.elapsedTime
    // même rythme que le fourgon garé en bas (StreetScene) : ses stroboscopes en
    // triples éclats, et le faisceau de son gyrophare quand il balaie notre fenêtre
    const u = (t + VEHICLE_PHASES[0]) % 0.42
    const l = reduced ? 0.35 : flash3(u)
    const r = reduced ? 0 : flash3(u - 0.21)
    const sweep = reduced ? 0 : Math.pow(Math.max(0, Math.cos((t + VEHICLE_PHASES[0]) * BEACON_SPEED - VAN_TO_WINDOW)), 12)
    // le nez à la vitre : plus de lumière factice (on voit les vrais feux dans la rue)
    const near = lookingOut() ? 0 : 1
    const on = Math.max(l, r, sweep * 0.8) * (1 + fx.b * 1.3) * near
    const side = u < 0.21 ? -1 : 1
    if (beam.current) {
      // feu gauche ou droit de la rampe (dans la rue, à 2,5 m du mur)
      // la voiture est dans la rue : les deux feux de la rampe sont proches vus d'ici
      beam.current.position.x = side * 0.32
      beam.current.intensity = 90 * on
    }
    if (wash.current) wash.current.intensity = 1.4 * on
    // halo sur le mur autour de la fenêtre, décalé du côté opposé au feu
    if (halo.current) {
      halo.current.position.x = -side * 0.2
      halo.current.intensity = 7 * on
    }
    // lumière renvoyée par la tache au sol : armoire, mur du fond, côtés
    if (bounce.current) {
      bounce.current.position.x = -side * 0.35
      bounce.current.intensity = 6 * on
    }
    // regard par la fenêtre : la vitre ne se teinte presque plus (on voit la rue)
    const tint = lookingOut() ? 0 : 1
    // le nez à la vitre : un verre propre, à peine teinté (la rue se voit nette)
    for (const m of [glassL.current, glassR.current]) if (m && m.transparent) m.opacity = lookingOut() ? 0.1 : 0.28
    if (glassL.current) glassL.current.emissiveIntensity = (0.06 + 1.5 * (l + 0.5 * r)) * tint
    if (glassR.current) glassR.current.emissiveIntensity = (0.06 + 1.5 * (r + 0.5 * l)) * tint
  })
  return (
    // clic : on s'approche du bord de la vitre et on regarde la rue (Street.tsx) ;
    // mouvements réduits : simple message
    <group position={[0.02, 1.65, 0.6]} rotation={[0, Math.PI / 2, 0]} {...clickable(() => (reduced ? findEgg("window") : onPeek("street")))}>
      {/* contour jaune au survol, comme le coffre ou le trench : la fenêtre se clique */}
      <Outlined enabled={() => fx.idle && !fx.peek}>
        {/* cadre, vitres (qui s'allument), appui et store en partie cassé : modèle Gemini */}
        <WindowModel glassL={glassL} glassR={glassR} />
        {/* rubalise en X, collée au cadre : la fenêtre est le point d'entrée (modèle Gemini) */}
        <WindowTapeX textures={[tapes[0], tapes[1]]} />
      </Outlined>
      {/* pluie sur la vitre : gouttes accrochées et gouttes qui coulent */}
      <RainOnGlass glassL={glassL} glassR={glassR} reduced={reduced} />
      {!replica && (
        <>
      {/* feu de la rampe, dehors et plus haut que la fenêtre : la lumière plonge au sol */}
      <spotLight
        ref={beam}
        position={[-0.85, 2.3, -2.5]}
        color="#3060ff"
        angle={0.42}
        penumbra={0.35}
        distance={14}
        decay={1.1}
        castShadow
        userData={{ shadowEvery: 3 }}
        shadow-mapSize={[SHADOW_MD, SHADOW_MD]}
        shadow-bias={-0.0004}
        shadow-camera-near={1}
        shadow-camera-far={12}
      />
        </>
      )}
      <object3D ref={tgt} position={[0, -0.15, 0]} />
      {/* cache invisible autour de l'ouverture : la lumière ne passe que par la fenêtre.
          Ignoré par le curseur, sinon tout le mur déclenche la radio */}
      {(
        [
          // dans le plan du cadre (sinon la lumière rasante passe entre les deux),
          // ouverture = intérieur du cadre
          // juste derrière la face du mur (5 mm) : presque dans le plan des croisillons,
          // dont les ombres vont donc jusqu'au bord de la tache, et la face visible du
          // mur reste plus près des lampes de la pièce qu'eux (aucune ombre parasite)
          [[4.4, 1.6, 0.02], [0, 0.565 + 0.8, -0.025]],
          [[4.4, 1.6, 0.02], [0, -0.565 - 0.8, -0.025]],
          [[1.5, 1.2, 0.02], [-0.69 - 0.75, 0, -0.025]],
          [[1.5, 1.2, 0.02], [0.69 + 0.75, 0, -0.025]],
        ] as [V3, V3][]
      ).map(([size, pos], k) => (
        <mesh key={k} position={pos} castShadow raycast={() => null}>
          <boxGeometry args={size} />
          <meshBasicMaterial colorWrite={false} depthWrite={false} />
        </mesh>
      ))}
      {/* lueur diffuse dans la pièce (reflets, teinte générale) */}
      {!replica && (
        <>
          <pointLight ref={wash} position={[0, -0.2, 0.9]} color="#2f5bff" distance={5} decay={1.6} />
          <pointLight ref={halo} position={[0, 0.1, 0.45]} color="#3a66ff" distance={3} decay={1.8} />
          {/* rebond diffus : assez haut pour ne pas faire de point brillant sur le parquet */}
          <pointLight ref={bounce} position={[0, -0.2, 1.9]} color="#2f5bff" distance={5.5} decay={1.3} />
        </>
      )}
    </group>
  )
}

/* Parquet en vraies lames : chaque rangée de la texture est coupée à son
   joint. À l'intro les lames tombent vite, une à une, avant les murs. */
/* Parquet (modèle Gemini) : lames séparées qui tombent une à une à l'intro,
   du fond de la pièce vers l'avant, un peu dans le désordre */
function Floor() {
  const { reduced, t0 } = useContext(Ctx)
  const floor = useMemo(() => {
    const built = buildFloorBoards()
    const rnd = (n: number) => {
      const v = Math.sin(n * 91.7 + 13.1) * 43758.5
      return v - Math.floor(v)
    }
    const boards = built.boards
      .map((b, k) => ({ ...b, order: b.x + b.z + rnd(k) * 0.9, tilt: (rnd(k + 40) - 0.5) * 0.4 }))
      .sort((a, b) => a.order - b.order)
    return { ...built, boards }
  }, [])
  useEffect(() => () => floor.dispose(), [floor])
  const refs = useRef<(THREE.Mesh | null)[]>([])
  useFrame(({ clock }) => {
    const n = floor.boards.length
    floor.boards.forEach((b, k) => {
      const m = refs.current[k]
      if (!m) return
      // même durée totale qu'avant, quel que soit le nombre de lames
      // les lames sortent de la page, du centre vers les bords
      const order = Math.min(1, Math.hypot(b.x, b.z) / 4.2) * 0.75 + (k / n) * 0.25
      const p = reduced ? 1 : clamp01((clock.elapsedTime - t0.current - 0.2 - order * 0.6) / 0.35)
      m.visible = p > 0
      const rise = (1 - p) ** 3
      m.position.y = -rise * 0.35
      m.rotation.z = 0
    })
  })
  return (
    <group>
      {floor.boards.map((b, k) => (
        <mesh
          key={k}
          ref={(el) => {
            refs.current[k] = el
          }}
          geometry={b.geometry}
          material={floor.material}
          position={[b.x, 0, b.z]}
          receiveShadow
          visible={false}
        />
      ))}
    </group>
  )
}

/* coins de la bande de police : constantes, sinon les textures sont recréées à chaque rendu */
const TAPE_A: [number, number] = [-2.9, 3.25]
const TAPE_B: [number, number] = [3.25, 3.25]
const TAPE_C: [number, number] = [3.25, -2.9]

const NO_RAY = () => null
const MESH_RAY = THREE.Mesh.prototype.raycast

/* Poteau de balisage : socle lesté, mât jaune à bandes noires, bande
   de rubalise nouée en tête */
function Stanchion({ h, ...props }: { h: number } & ThreeElements["group"]) {
  return (
    <group {...props}>
      <TapePost h={h} />
    </group>
  )
}

/* punaise du tableau (hors du composant : sinon remontée à chaque rendu) */
function Pin({ at, color }: { at: THREE.Vector3; color: string }) {
  return (
    <mesh position={at} castShadow>
      <sphereGeometry args={[0.011, 14, 10]} />
      <meshStandardMaterial color={color} roughness={0.35} />
    </mesh>
  )
}

/* Rubalise tendue entre deux poteaux. À l'intro elle se déroule depuis le
   premier poteau (un rouleau file vers le second), puis se détend et ondule. */
function Tape({ from, to, h, delay }: { from: [number, number]; to: [number, number]; h: number; delay: number }) {
  const len = Math.hypot(to[0] - from[0], to[1] - from[1])
  const tex = useMemo(() => tapeTexture(), [])
  const geo = useMemo(() => {
    // origine au premier poteau : on déroule en étirant x de 0 à 1
    const g = new THREE.PlaneGeometry(len, 0.08, 60, 1)
    g.translate(len / 2, 0, 0)
    return g
  }, [len])
  const base = useMemo(() => Float32Array.from(geo.attributes.position.array), [geo])
  useEffect(
    () => () => {
      tex.dispose()
      geo.dispose()
    },
    [tex, geo]
  )
  const { reduced, t0 } = useContext(Ctx)
  const DUR = 0.6
  const progress = useProgress(delay, DUR)
  const band = useRef<THREE.Mesh>(null)
  const roll = useRef<THREE.Group>(null)
  const done = useRef(false)
  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    const raw = progress(t)
    // lancé : départ sec, freinage en arrivant au poteau
    const p = (1 - Math.pow(2, -8 * raw)) / (1 - Math.pow(2, -8))
    if (band.current) {
      band.current.visible = raw > 0
      band.current.scale.x = Math.max(p, 1e-4)
    }
    // motif à taille constante : on dévoile la bande, on ne l'étire pas
    tex.repeat.x = (len * p) / (0.08 * TAPE_ASPECT)
    if (roll.current) {
      roll.current.visible = raw > 0 && raw < 1
      roll.current.position.x = len * p
      roll.current.position.y = Math.abs(Math.sin(t * 38)) * 0.025 * (1 - p) // petits rebonds
      roll.current.rotation.y = -p * len * 30
      roll.current.rotation.z = Math.sin(t * 45) * 0.2 * (1 - p)
      roll.current.scale.setScalar(1 - 0.5 * p)
    }
    if (reduced && done.current) return
    done.current = true
    // accrochée au poteau : elle claque, rebondit comme un ressort puis prend son mou
    const since = t - t0.current - delay - DUR
    const slack = reduced ? 1 : since < 0 ? 0.12 : 1 - Math.exp(-5 * since) * Math.cos(15 * since) * 0.88
    // ondulation qui court le long de la bande pendant le déroulé, amortie ensuite
    const flutter = reduced ? 0 : since < 0 ? 1 : Math.exp(-3.5 * since)
    const wave = reduced ? 0 : 1
    // police scientifique : la bande est soulevée à la main là où ils passent
    const dir = { x: (to[0] - from[0]) / len, z: (to[1] - from[1]) / len }
    const lifts = fx.tapeLift.map((l) => {
      const dx = l.x - from[0]
      const dz = l.z - from[1]
      const along = dx * dir.x + dz * dir.z
      const off = Math.abs(dx * dir.z - dz * dir.x)
      // hauteur de la main au-dessus de la bande : c'est elle qui la tient
      const rise = Math.max(0, l.y - h)
      return { along, rise, on: l.on > 0.01 && off < 0.6 && along > 0 && along < len ? l.on : 0 }
    })
    const pos = geo.attributes.position
    for (let i = 0; i < pos.count; i++) {
      const u = base[i * 3] / len
      let lift = 0
      for (const l of lifts) if (l.on) lift += l.rise * l.on * Math.exp(-Math.pow((base[i * 3] - l.along) / 0.4, 2))
      const sag = Math.sin(u * Math.PI) * slack * (1 - Math.min(1, lift / 0.3))
      const ripple = Math.sin(u * 26 - t * 32) * 0.035 * flutter * Math.sin(u * Math.PI)
      pos.setY(i, base[i * 3 + 1] - sag * 0.08 + Math.sin(t * 2.2 + u * 9) * 0.012 * sag * wave + ripple * 0.4 + lift)
      pos.setZ(i, Math.sin(t * 1.7 + u * 6) * 0.03 * sag * wave + ripple)
    }
    pos.needsUpdate = true
  })
  const angle = -Math.atan2(to[1] - from[1], to[0] - from[0])
  return (
    <group position={[from[0], h, from[1]]} rotation={[0, angle, 0]}>
      <mesh ref={band} geometry={geo} castShadow visible={false}>
        <meshStandardMaterial map={tex} side={THREE.DoubleSide} roughness={0.55} />
      </mesh>
      {/* rouleau qui se vide en avançant */}
      <group ref={roll} visible={false}>
        <Cyl r={0.04} h={0.08} color="#f2c400" rough={0.55} />
        <Cyl r={0.016} h={0.083} color="#8a8f98" rough={0.6} />
      </group>
    </group>
  )
}

/* Valise de prélèvement de l'enquêteur, posée ouverte au sol.
   Coque alu, mousse découpée à la forme de chaque outil (1 px = 1 mm),
   couvercle à mousse alvéolée avec un carnet sous élastique. */
const CASE_POCKETS: Pocket[] = [
  { x: 30, z: 30, w: 275, h: 60 }, // lampe UV
  { x: 30, z: 112, w: 230, h: 44 }, // pinceau à empreintes
  { x: 30, z: 176, w: 230, h: 52 }, // écouvillons
  { x: 274, z: 116, w: 60, h: 60, round: true }, // poudre noire
  { x: 274, z: 186, w: 60, h: 60, round: true }, // poudre blanche
  { x: 352, z: 28, w: 200, h: 124 }, // gants
  { x: 352, z: 172, w: 205, h: 200 }, // sachets de scellés
  { x: 30, z: 330, w: 292, h: 40 }, // réglet (bras long)
  { x: 30, z: 250, w: 40, h: 120 }, // réglet (bras court)
]
const CP = (mx: number, y: number, mz: number): V3 => [mx / 1000 - 0.29, y, mz / 1000 - 0.2]

function ForensicCase({ onPeek }: { onPeek: (id: string | null) => void }) {
  const foam = useMemo(() => caseFoamTexture(CASE_POCKETS), [])
  const crate = useMemo(() => eggCrateTexture(), [])
  const bagA = useMemo(() => evidenceBagTexture("26-MB-07"), [])
  const bagB = useMemo(() => evidenceBagTexture("26-MB-08"), [])
  const scale = useMemo(() => photoScaleTexture(), [])
  const lens = useRef<THREE.MeshStandardMaterial>(null)
  const uvLamp = useRef<THREE.Group>(null)
  const lampHot = useRef(false)
  const uvHalo = useRef<THREE.PointLight>(null)
  const glow = useRef<THREE.PointLight>(null)
  // couvercle : fermé dans la pièce, il s'ouvre quand on se penche sur la valise,
  // un clic dessus l'ouvre ou le ferme, et il se referme quand on se relève
  const lid = useRef<THREE.Group>(null)
  const lidOpen = useRef(false)
  const lidT = useRef(0)
  const lidV = useRef(0)
  const wasIn = useRef(false)
  const hovered = useRef(false)
  const { reduced } = useContext(Ctx)
  const OPEN = -(Math.PI / 2 + 0.33)
  // la lampe UV quitte sa découpe quand on l'a prise (la torche devient UV) ;
  // en gros plan elle s'éclaire pour qu'on la repère, et plus encore au survol
  useFrame((_, dt) => {
    const inCase = fx.peek === "case"
    if (inCase !== wasIn.current) {
      wasIn.current = inCase
      lidOpen.current = inCase
    }
    // ressort amorti : il bascule, dépasse un peu, se pose ; fermé, il claque sans rebond
    // dans la pièce, le survol l'entrouvre (aperçu) ; en gros plan, c'est le clic qui décide
    const goal = inCase ? (lidOpen.current ? 1 : 0) : hovered.current && fx.idle && !fx.peek ? 1 : 0
    if (reduced) lidT.current = goal
    else {
      const h = Math.min(dt, 1 / 30)
      lidV.current += ((goal - lidT.current) * 90 - lidV.current * 13) * h
      lidT.current += lidV.current * h
      if (lidT.current < 0) {
        lidT.current = 0
        lidV.current = 0
      }
    }
    if (lid.current) lid.current.rotation.x = OPEN * lidT.current
    if (uvLamp.current) uvLamp.current.visible = !fx.uv
    if (lens.current) lens.current.emissiveIntensity = THREE.MathUtils.damp(lens.current.emissiveIntensity, inCase && !fx.uv ? (lampHot.current ? 1.8 : 1.3) : 1, 8, dt)
    if (glow.current) glow.current.intensity = THREE.MathUtils.damp(glow.current.intensity, inCase ? 0.9 : 0, 4, dt)
    const call = inCase && !fx.uv && lidT.current > 0.6 ? (lampHot.current ? 1 : 0.55) : 0
    if (uvHalo.current) uvHalo.current.intensity = THREE.MathUtils.damp(uvHalo.current.intensity, call * 0.6, 8, dt)
  })
  const inCase = () => fx.peek === "case"
  const H = 0.13 // hauteur du fond
  const T = 0.012 // épaisseur de coque
  const FY = 0.115 // dessus de la mousse
  return (
    <group
      position={[2.35, 0, 1.75]}
      rotation={[0, -0.6, 0]}
      onPointerEnter={() => (hovered.current = true)}
      onPointerLeave={() => (hovered.current = false)}
      {...clickable(
        () => {
          // vue d'ensemble : on se penche sur la mallette ; en gros plan, lampe déjà prise : on la repose
          if (!fx.peek) onPeek("case")
          else if (fx.uv) fx.uv = false
        },
        () => fx.idle && (!fx.peek || (inCase() && fx.uv))
      )}
    >
      {/* contours séparés (imbriqués, celui de la mallette écraserait celui de la lampe) */}
      <Outlined enabled={() => inCase() && !fx.uv && lidOpen.current}>
      <group
        ref={uvLamp}
        onPointerOver={() => {
          if (!inCase() || fx.uv || lidT.current < 0.85) return
          lampHot.current = true
          document.body.style.cursor = "pointer"
        }}
        onPointerOut={() => {
          lampHot.current = false
          document.body.style.cursor = ""
        }}
        onClick={(e: ThreeEvent<MouseEvent>) => {
          if (!inCase() || fx.uv || e.delta > 6 || lidT.current < 0.85) return
          e.stopPropagation()
          // on prend la lampe : la torche passe en UV et on se redresse pour explorer
          fx.uv = true
          lampHot.current = false
          document.body.style.cursor = ""
          findEgg("uv")
          window.setTimeout(() => {
            if (fx.peek === "case") onPeek(null)
          }, 700)
        }}
      >
      {/* lampe UV couchée dans sa découpe (axe le long de x, 1 unité = 1 mm) :
          culot caoutchouc, tube moleté avec clip, interrupteur, cône, tête
          à ailettes, couronne alu et verre violet avec sa LED */}
      <group position={CP(0, FY + 0.013, 60)}>
        {(
          [
            // [début, fin, rayon (ou [côté tête, côté culot]), couleur, métal, rugosité]
            [36, 40, 0.0105, "#0e0f12", 0, 0.9], // bouton du culot
            [40, 56, 0.0168, "#16171b", 0, 0.85], // culot caoutchouc
            [56, 200, 0.0155, "#1d1f24", 0.55, 0.45], // tube
            [200, 236, [0.0225, 0.0155], "#1d1f24", 0.55, 0.45], // cône
            [236, 288, 0.0225, "#1d1f24", 0.55, 0.45], // tête
            [288, 297, 0.0238, "#9aa0a9", 0.9, 0.25], // couronne
          ] as [number, number, number | [number, number], string, number, number][]
        ).map(([a, b, r, c, m, ro]) => (
          <Cyl key={a} r={r} h={(b - a) / 1000} color={c} metal={m} rough={ro} seg={28} position={[(a + b) / 2000, 0, 0]} rotation={[0, 0, -Math.PI / 2]} />
        ))}
        {/* moletage de la prise */}
        {[72, 80, 88, 96, 104, 112, 120, 128].map((x) => (
          <Cyl key={x} r={0.0162} h={0.0025} color="#2c2f36" metal={0.6} rough={0.5} seg={28} position={[x / 1000, 0, 0]} rotation={[0, 0, -Math.PI / 2]} />
        ))}
        {/* ailettes de refroidissement de la tête */}
        {[244, 252, 260, 268].map((x) => (
          <Cyl key={x} r={0.0236} h={0.003} color="#2c2f36" metal={0.6} rough={0.5} seg={28} position={[x / 1000, 0, 0]} rotation={[0, 0, -Math.PI / 2]} />
        ))}
        {/* clip de poche et interrupteur latéral */}
        <Box size={[0.07, 0.0016, 0.007]} color="#8d939c" metal={0.85} rough={0.3} position={[0.1, 0.0172, 0]} />
        <Box size={[0.008, 0.004, 0.007]} color="#8d939c" metal={0.85} rough={0.3} position={[0.137, 0.0158, 0]} />
        <mesh position={[0.185, 0.0152, 0]} castShadow>
          <boxGeometry args={[0.012, 0.004, 0.009]} />
          <meshStandardMaterial color="#0e0f12" roughness={0.9} />
        </mesh>
        {/* verre en retrait dans la couronne, LED au centre */}
        <mesh position={[0.2972, 0, 0]} rotation={[0, Math.PI / 2, 0]}>
          <circleGeometry args={[0.0205, 32]} />
          <meshStandardMaterial ref={lens} color="#1a1238" emissive="#5b35d9" emissiveIntensity={1} roughness={0.15} metalness={0.2} toneMapped={false} />
        </mesh>
        <mesh position={[0.2975, 0, 0]} rotation={[0, Math.PI / 2, 0]}>
          <ringGeometry args={[0.0205, 0.0238, 32]} />
          <meshStandardMaterial color="#c3c8cf" metalness={0.9} roughness={0.2} />
        </mesh>
        <mesh position={[0.2976, 0, 0]} rotation={[0, Math.PI / 2, 0]}>
          <circleGeometry args={[0.0045, 16]} />
          <meshBasicMaterial color="#e6dcff" toneMapped={false} />
        </mesh>
      </group>
      </group>
      </Outlined>
      {/* halo violet de la lampe : hors du groupe de la lampe (qu'on masque quand
          on la prend) pour que le nombre de lumières visibles ne change jamais */}
      <pointLight visible={false} userData={WORK_LIGHT} ref={uvHalo} position={[0.02, 0.168, -0.14]} color="#8b5cff" intensity={0} distance={0.5} decay={1.5} />
      <Outlined enabled={() => fx.idle && (!fx.peek || (fx.peek === "case" && fx.uv))}>
      {/* cadrage du gros plan : vue plongeante sur la mousse, couvercle en haut */}
      <mesh ref={anchorRef("case")} position={[0, 0.14, 0.03]} rotation={[-(Math.PI / 2 - 0.62), 0, 0]} raycast={() => null}>
        <planeGeometry args={[0.1, 0.1]} />
        <meshBasicMaterial visible={false} />
      </mesh>
      <pointLight visible={false} userData={WORK_LIGHT} ref={glow} position={[0, 0.7, 0.35]} color="#fff3e0" intensity={0} distance={1.4} decay={1.5} />
      {/* ── coque de la valise (modèle Gemini) ── */}
      <CaseBase />

      {/* ── mousse découpée ── */}
      <mesh position={[0, (FY + T) / 2, 0]} receiveShadow>
        <boxGeometry args={[0.596, FY - T, 0.416]} />
        <meshStandardMaterial color="#202227" roughness={1} />
      </mesh>
      <mesh position={[0, FY + 0.0005, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[0.58, 0.4]} />
        <meshStandardMaterial map={foam} roughness={1} />
      </mesh>

      {/* lampe UV : corps, bagues de prise, tête, lentille violette.
          Un clic l'allume : la lampe torche passe en UV (easter egg) */}

      {/* pinceau à empreintes : manche, virole, plumeau */}
      <Cyl r={0.006} h={0.14} color="#121316" rough={0.5} position={CP(180, FY + 0.002, 134)} rotation={[0, 0, -Math.PI / 2]} />
      <Cyl r={0.009} h={0.02} color="#b9bec6" metal={0.9} rough={0.25} position={CP(102, FY + 0.003, 134)} rotation={[0, 0, -Math.PI / 2]} />
      <mesh position={CP(68, FY + 0.006, 134)} scale={[0.042, 0.017, 0.02]} castShadow>
        <sphereGeometry args={[1, 16, 12]} />
        <meshStandardMaterial color="#2c2622" roughness={1} />
      </mesh>

      {/* écouvillons */}
      {[190, 202, 214].map((z, k) => (
        <group key={z} rotation={[0, (k - 1) * 0.02, 0]}>
          <Cyl r={0.0022} h={0.15} color="#f2efe6" rough={0.8} seg={8} position={CP(160, FY + 0.003, z)} rotation={[0, 0, -Math.PI / 2]} />
          <mesh position={CP(80, FY + 0.003, z)} scale={[0.011, 0.0055, 0.0055]}>
            <sphereGeometry args={[1, 10, 8]} />
            <meshStandardMaterial color="#fbfaf4" roughness={1} />
          </mesh>
        </group>
      ))}

      {/* pots de poudre (noire / blanche) */}
      {(
        [
          [146, "#141416", "#d9d9d6"],
          [216, "#efefec", "#141416"],
        ] as const
      ).map(([z, body, cap]) => (
        <group key={z} position={CP(304, 0, z)}>
          <Cyl r={0.025} h={0.04} color={body} rough={0.5} position={[0, FY + 0.005, 0]} />
          <Cyl r={0.026} h={0.012} color={cap} rough={0.4} position={[0, FY + 0.031, 0]} />
        </group>
      ))}

      {/* gants nitrile pliés */}
      <Box size={[0.17, 0.012, 0.085]} color="#3d7fd9" rough={0.55} position={CP(450, FY + 0.003, 70)} rotation={[0, 0.04, 0]} />
      <Box size={[0.165, 0.012, 0.08]} color="#4a8ae0" rough={0.55} position={CP(455, FY + 0.012, 112)} rotation={[0, -0.06, 0]} />

      {/* sachets de scellés */}
      <mesh position={CP(452, FY + 0.002, 272)} rotation={[-Math.PI / 2, 0, 0.04]} receiveShadow>
        <planeGeometry args={[0.17, 0.2125]} />
        <meshStandardMaterial map={bagA} color="#aeb3ba" roughness={0.2} metalness={0.1} />
      </mesh>
      <mesh position={CP(462, FY + 0.004, 282)} rotation={[-Math.PI / 2, 0, -0.08]} receiveShadow castShadow>
        <planeGeometry args={[0.17, 0.2125]} />
        <meshStandardMaterial map={bagB} color="#aeb3ba" roughness={0.2} metalness={0.1} />
      </mesh>

      {/* réglet photo en L */}
      <mesh position={CP(176, FY + 0.002, 350)} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[0.28, 0.035]} />
        <meshStandardMaterial map={scale} color="#cfcfcb" roughness={0.6} />
      </mesh>
      <mesh position={CP(50, FY + 0.0025, 292)} rotation={[-Math.PI / 2, 0, -Math.PI / 2]}>
        <planeGeometry args={[0.1, 0.035]} />
        <meshStandardMaterial map={scale} color="#cfcfcb" roughness={0.6} />
      </mesh>

      {/* ── couvercle (ouvert : ~110°) : cliquable en gros plan ── */}
      <group
        ref={lid}
        position={[0, H, -0.22]}
        onPointerOver={() => {
          if (inCase()) document.body.style.cursor = "pointer"
        }}
        onPointerOut={() => {
          if (inCase()) document.body.style.cursor = ""
        }}
        onClick={(e: ThreeEvent<MouseEvent>) => {
          if (!inCase() || e.delta > 6) return
          e.stopPropagation()
          lidOpen.current = !lidOpen.current
        }}
      >
        <CaseLid />
        <mesh position={[0, 0.012, 0.22]} rotation={[Math.PI / 2, 0, 0]} receiveShadow>
          <planeGeometry args={[0.596, 0.416]} />
          <meshStandardMaterial map={crate} roughness={1} />
        </mesh>
        {/* carnet tenu par un élastique */}
        <Box size={[0.15, 0.012, 0.21]} color="#141518" rough={0.7} position={[0.12, 0.004, 0.22]} />
        <Box size={[0.006, 0.0125, 0.21]} color="#b8322a" rough={0.7} position={[0.18, 0.0035, 0.22]} />
        <Box size={[0.5, 0.003, 0.018]} color="#0b0b0c" rough={0.9} position={[0, -0.0035, 0.25]} />
      </group>
      </Outlined>
    </group>
  )
}

/* Tableau d'enquête (pièce 3) : l'analyse du disque dur, punaisée au mur.
   Fiches, capture du message, schéma du vecteur, post-it des constats,
   reliés par du fil rouge. La fiche « Rapport complet » ouvre le rapport. */
/* Fiche du tableau : jaune au survol ; au clic elle se décroche, vient
   devant le tableau en grand et se retourne sur son verso (le détail). */
function BoardCard({
  card: c,
  back,
  z,
  open,
  live,
  onPick,
  onClose,
}: {
  card: PinCard
  back?: THREE.Texture
  z: number
  open: boolean
  live: () => boolean
  onPick: () => void
  onClose: () => void
}) {
  const g = useRef<THREE.Group>(null)
  const p = useRef(0)
  // inclinaison au survol de la fiche agrandie (suit le curseur)
  const tilt = useRef({ x: 0, y: 0, tx: 0, ty: 0 })
  const { reduced } = useContext(Ctx)
  // agrandie pour tenir ~0,85 m de large devant le tableau
  const S = Math.min(0.85 / c.w, 0.82 / c.h)
  useFrame((_, dt) => {
    const o = g.current
    if (!o) return
    p.current = reduced ? (open ? 1 : 0) : THREE.MathUtils.damp(p.current, open ? 1 : 0, 5.5, dt)
    const k = p.current
    const e = k * k * (3 - 2 * k)
    o.position.set(THREE.MathUtils.lerp(c.x, 0, e), THREE.MathUtils.lerp(c.y, 0.02, e), z + e * 0.42 + Math.sin(k * Math.PI) * 0.12)
    const tl = tilt.current
    if (!open) tl.tx = tl.ty = 0
    tl.x = THREE.MathUtils.damp(tl.x, tl.tx, 8, dt)
    tl.y = THREE.MathUtils.damp(tl.y, tl.ty, 8, dt)
    // le côté sous le curseur s'enfonce légèrement, comme poussé du doigt
    o.rotation.set(tl.y * 0.22 * e, Math.PI * THREE.MathUtils.smoothstep(k, 0.25, 0.95) + tl.x * 0.3 * e, THREE.MathUtils.lerp(c.r, 0, e))
    o.scale.setScalar(THREE.MathUtils.lerp(1, S, e))
  })
  return (
    <Outlined enabled={live}>
      <group
        ref={g}
        position={[c.x, c.y, z]}
        rotation={[0, 0, c.r]}
        onPointerOver={() => {
          if (live() || open) document.body.style.cursor = "pointer"
        }}
        onPointerMove={(e: ThreeEvent<PointerEvent>) => {
          if (!open || !e.uv) return
          e.stopPropagation()
          tilt.current.tx = e.uv.x - 0.5
          tilt.current.ty = e.uv.y - 0.5
        }}
        onPointerOut={() => {
          tilt.current.tx = tilt.current.ty = 0
          document.body.style.cursor = ""
        }}
        onClick={(e: ThreeEvent<MouseEvent>) => {
          if (e.delta > 6) return
          if (open) {
            // fiche lue : un clic dessus la repunaise
            e.stopPropagation()
            document.body.style.cursor = ""
            return onClose()
          }
          if (!live()) return
          e.stopPropagation()
          document.body.style.cursor = ""
          onPick()
        }}
      >
        <mesh castShadow receiveShadow>
          <planeGeometry args={[c.w, c.h]} />
          <meshStandardMaterial map={c.tex} roughness={c.key === "forum" ? 0.45 : 0.9} />
        </mesh>
        {back && (
          <mesh rotation={[0, Math.PI, 0]} position={[0, 0, -0.0008]}>
            <planeGeometry args={[c.w, c.h]} />
            <meshStandardMaterial map={back} roughness={0.9} />
          </mesh>
        )}
      </group>
    </Outlined>
  )
}

interface PinCard {
  key: string
  tex: THREE.Texture
  w: number
  h: number
  x: number
  y: number
  r: number
  pin: string
}

function yarnGeometry(a: THREE.Vector3, b: THREE.Vector3) {
  const mid = a.clone().lerp(b, 0.5)
  mid.y -= 0.035 + a.distanceTo(b) * 0.04
  mid.z += 0.008
  return new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(a, mid, b), 24, 0.0028, 5)
}

function InvestigationBoard({
  focused,
  lang,
  sub,
  onSub,
  onArrive,
}: {
  focused: boolean
  lang: "fr" | "en"
  sub: number | null
  onSub: (i: number | null) => void
  onArrive?: (id: EvidenceId) => void
}) {
  const L = (fr: string, en: string) => (lang === "fr" ? fr : en)
  const replica = useContext(ReplicaCtx)
  const lamp = useRef<THREE.PointLight>(null)
  const [hot, setHot] = useState(false)
  const folder = useMemo(() => INVESTIGATION_FOLDER(lang), [lang])
  const folderDocument = useMemo(() => investigationDoc(lang), [lang])
  const cards = useMemo<PinCard[]>(() => {
    const post = [
      L("Vecteur d'attaque reconstitué", "Attack vector reconstructed"),
      L("Indicateurs et chronologie", "Indicators and timeline"),
      L("Hypothèses et niveau de confiance", "Hypotheses and confidence"),
      L("Plan de remédiation", "Remediation plan"),
    ]
    const hues = ["#f7e36b", "#f9d65c", "#f7e36b", "#f6c8d8"]
    return [
      {
        key: "header",
        tex: boardHeaderTexture(L("Dossier INV-2601 · OSINT / CTI", "Case INV-2601 · OSINT / CTI"), L("Fuite revendiquée visant Epitech", "Claimed leak targeting Epitech"), L("Statut : clos · 2026", "Status: closed · 2026")),
        w: 0.44, h: 0.26, x: -0.6, y: 0.33, r: 0.03, pin: "#c8352a",
      },
      {
        key: "forum",
        tex: boardForumTexture(L("revendication, 22/01", "claim, 22/01")),
        w: 0.42, h: 0.32, x: -0.06, y: 0.27, r: -0.035, pin: "#c8352a",
      },
      {
        key: "vector",
        tex: boardVectorTexture(L("Vecteur", "Vector"), "Azure AD B2B", "Graph API", L("accès invité → API", "guest access → API")),
        w: 0.38, h: 0.24, x: 0.56, y: 0.33, r: 0.025, pin: "#c8352a",
      },
      ...post.map((t, i) => ({
        key: `post${i}`,
        tex: boardPostItTexture(i + 1, t, hues[i]),
        w: 0.15, h: 0.15, x: 0.24 + i * 0.18, y: -0.14, r: [-0.06, 0.04, -0.02, 0.07][i], pin: "#2c5d9e",
      })),
      {
        key: "summary",
        tex: boardNoteTexture(
          L("Synthèse", "Summary"),
          L(
            "Fuite revendiquée le 22/01 par « telaviv ». Vecteur identifié : accès invité Azure AD B2B puis Microsoft Graph API. Acteur profilé, plan de réponse rédigé.",
            "Leak claimed on 22/01 by \"telaviv\". Identified vector: Azure AD B2B guest access, then Microsoft Graph API. Actor profiled, response plan written."
          )
        ),
        w: 0.4, h: 0.2, x: -0.08, y: -0.04, r: 0.012, pin: "#c08a1e",
      },
      {
        key: "legal",
        tex: boardNoteTexture(L("Cadre", "Framework"), L("Droit français et OSINT éthique. Aucun accès non autorisé. Recherche académique et défensive.", "French law and ethical OSINT. No unauthorized access. Academic and defensive research.")),
        w: 0.38, h: 0.18, x: -0.62, y: -0.2, r: -0.02, pin: "#3f7a4a",
      },
    ]
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lang])
  useEffect(() => () => cards.forEach((c) => c.tex.dispose()), [cards])
  // verso de chaque fiche : le détail qu'on lit en la décrochant
  const backs = useMemo(() => {
    const d: Record<string, { kicker: string; title: string; rows: BoardBackRow[]; bg?: string }> = {
      header: {
        kicker: "INV-2601",
        title: L("Fiche du dossier", "Case sheet"),
        rows: [
          ["Type", "OSINT / CTI"],
          [L("Ouverture", "Opened"), L("22 janvier 2026", "January 22, 2026")],
          [L("Statut", "Status"), L("Clos, analyse terminée", "Closed, analysis complete")],
          [L("Livrables", "Deliverables"), L("Rapport, indicateurs, plan de réponse", "Report, indicators, response plan")],
        ],
      },
      forum: {
        kicker: L("Pièce · capture", "Exhibit · capture"),
        title: L("La revendication", "The claim"),
        rows: [
          [L("Plateforme", "Platform"), "Breachforums"],
          [L("Acteur", "Actor"), L("« telaviv », compte créé en déc. 2025", "\"telaviv\", account created Dec 2025")],
          [L("Archive", "Archive"), L("5,4 Mo, export JSON", "5.4 MB, JSON export")],
          [L("Exposition", "Exposure"), L("1 422 vues · 28 réponses", "1,422 views · 28 replies")],
          [L("Récurrence", "Recurrence"), L("31 incidents similaires du même acteur", "31 similar incidents by the same actor")],
        ],
      },
      vector: {
        kicker: L("Analyse technique", "Technical analysis"),
        title: L("Vecteur d'attaque", "Attack vector"),
        rows: [
          [L("Entrée", "Entry"), L("Accès invité Azure AD B2B", "Azure AD B2B guest access")],
          [L("Pivot", "Pivot"), L("Token Graph API (Directory.Read.All, User.Read.All)", "Graph API token (Directory.Read.All, User.Read.All)")],
          [L("Extraction", "Extraction"), L("Export JSON automatisé, script REST", "Automated JSON export, REST script")],
          [L("Indice", "Clue"), L("Motif #EXT# des comptes invités", "#EXT# pattern of guest accounts")],
        ],
      },
      post0: {
        kicker: L("Post-it 1", "Sticky 1"),
        title: L("Vecteur reconstitué", "Vector reconstructed"),
        bg: "#f7e36b",
        rows: [
          L("Application OAuth malveillante avec consentement trop large", "Malicious OAuth app with overly broad consent"),
          L("Token Graph API volé, droits de lecture de l'annuaire", "Stolen Graph API token, directory read rights"),
          L("Appels Graph enchaînés pour vider l'annuaire", "Chained Graph calls to dump the directory"),
        ],
      },
      post1: {
        kicker: L("Post-it 2", "Sticky 2"),
        title: L("Indicateurs et chronologie", "Indicators and timeline"),
        bg: "#f9d65c",
        rows: [
          L("22/01 : revendication publique de la fuite", "Jan 22: public claim of the leak"),
          L("JSON homogène, aucune erreur de parsing : extraction automatisée", "Uniform JSON, no parsing errors: automated extraction"),
          L("Données : nom, prénom, téléphone, e-mail", "Data: first name, last name, phone, email"),
        ],
      },
      post2: {
        kicker: L("Post-it 3", "Sticky 3"),
        title: L("Hypothèses", "Hypotheses"),
        bg: "#f7e36b",
        rows: [
          [L("App OAuth", "OAuth app"), L("confiance élevée", "high confidence")],
          [L("Token Graph", "Graph token"), L("confiance élevée", "high confidence")],
          [L("Pipeline export", "Export pipeline"), L("confiance moyenne", "medium confidence")],
          [L("Niveau", "Skill"), L("moyen : extraction propre, pas du scraping brut", "medium: clean extraction, not raw scraping")],
        ],
      },
      post3: {
        kicker: L("Post-it 4", "Sticky 4"),
        title: L("Plan de remédiation", "Remediation plan"),
        bg: "#f6c8d8",
        rows: [
          [L("0 à 24 h", "0 to 24 h"), L("Confinement : révoquer tokens et consentements", "Containment: revoke tokens and consents")],
          [L("1 à 7 j", "1 to 7 d"), L("Surveillance et protection des utilisateurs", "Monitoring and user protection")],
          [L("1 à 4 sem.", "1 to 4 wk"), L("Audit de sécurité, gouvernance des invités", "Security audit, guest governance")],
        ],
      },
      summary: {
        kicker: L("Synthèse", "Summary"),
        title: L("Ce qu'il faut retenir", "Key takeaways"),
        rows: [
          L("Fuite revendiquée le 22/01 par « telaviv » sur Breachforums", "Leak claimed on Jan 22 by \"telaviv\" on Breachforums"),
          L("Vecteur le plus probable : invité Azure AD B2B puis Graph API", "Most likely vector: Azure AD B2B guest, then Graph API"),
          L("Rapport complet dans le dossier punaisé en bas", "Full report in the folder pinned below"),
        ],
      },
      legal: {
        kicker: L("Cadre", "Framework"),
        title: L("Méthode et éthique", "Method and ethics"),
        rows: [
          L("Sources ouvertes uniquement, aucun accès non autorisé", "Open sources only, no unauthorized access"),
          L("Aucune donnée personnelle reproduite, échantillon anonymisé", "No personal data reproduced, anonymized sample"),
          L("Droit français, finalité académique et défensive", "French law, academic and defensive purpose"),
        ],
      },
    }
    const out: Record<string, THREE.Texture> = {}
    for (const c of cards) {
      const b = d[c.key]
      if (b) out[c.key] = boardBackTexture(c.w, c.h, b.bg ?? "#fbfaf5", b.kicker, b.title, b.rows)
    }
    return out
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cards])
  useEffect(() => () => Object.values(backs).forEach((t) => t.dispose()), [backs])
  // fiche décrochée (état partagé avec la page : Échap / Retour la repunaisent)
  const [openCard, setOpenCard] = useState<string | null>(null)
  const pickCard = (k: string | null) => {
    fx.boardCard = k
    setOpenCard(k)
  }
  useEffect(() => {
    if (!focused || sub !== null) pickCard(null)
  }, [focused, sub])
  useFrame(() => {
    if (openCard !== fx.boardCard) setOpenCard(fx.boardCard)
  })
  const cardsLive = () => focused && sub === null && !fx.boardCard
  // punaises (haut de chaque fiche) et fils rouges entre elles
  const pinAt = (k: string) => {
    if (k === "report") return new THREE.Vector3(0.08, -0.215, 0.05)
    const c = cards.find((x) => x.key === k)!
    return new THREE.Vector3(c.x - Math.sin(c.r) * (c.h / 2 - 0.022), c.y + Math.cos(c.r) * (c.h / 2 - 0.022), 0.034)
  }
  const yarns = useMemo(() => {
    const links: [string, string][] = [
      ["header", "forum"],
      ["forum", "vector"],
      ["vector", "post0"],
      ["vector", "post1"],
      ["vector", "post2"],
      ["vector", "post3"],
      ["forum", "summary"],
      ["summary", "report"],
      ["header", "legal"],
    ]
    return links.map(([a, b]) => yarnGeometry(pinAt(a), pinAt(b)))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cards])
  useEffect(() => () => yarns.forEach((g) => g.dispose()), [yarns])
  useFrame((_, dt) => {
    // dossier sorti : il passe tout près de la lampe, on la baisse pour ne pas brûler les pages
    if (lamp.current) lamp.current.intensity = THREE.MathUtils.damp(lamp.current.intensity, focused ? (sub !== null ? 0.4 : 1.3) : 0, 3, dt)
  })
  return (
    <group>
      {/* cadrage caméra */}
      <mesh ref={replica ? undefined : anchorRef("enquete")} position={[0, 0, 0.03]} raycast={() => null}>
        <planeGeometry args={[0.1, 0.1]} />
        <meshBasicMaterial visible={false} />
      </mesh>
      {cards.map((c, i) => (
        <group key={c.key}>
          <BoardCard card={c} back={backs[c.key]} z={0.024 + i * 0.0006} open={openCard === c.key} live={cardsLive} onPick={() => pickCard(c.key)} onClose={() => pickCard(null)} />
          <Pin at={pinAt(c.key)} color={c.pin} />
        </group>
      ))}
      {/* fiche décrochée : un clic n'importe où sur le tableau la repunaise
          (plan placé derrière la fiche agrandie, devant les autres) */}
      {openCard && (
        <mesh
          position={[0, 0, 0.3]}
          onClick={(e: ThreeEvent<MouseEvent>) => {
            if (e.delta > 6) return
            e.stopPropagation()
            pickCard(null)
          }}
        >
          <planeGeometry args={[6, 4]} />
          <meshBasicMaterial visible={false} />
        </mesh>
      )}
      {/* le dossier complet, punaisé : on le sort pour tout lire */}
      <group
        onPointerMove={(e: ThreeEvent<PointerEvent>) => {
          if (!focused || sub !== null) return
          const i = folderUnder(e)
          if (i === null) return setHot(false)
          e.stopPropagation()
          setHot(true)
          document.body.style.cursor = "pointer"
        }}
        onPointerOut={() => {
          setHot(false)
          document.body.style.cursor = ""
        }}
        onClick={(e: ThreeEvent<MouseEvent>) => {
          if (!focused || sub !== null || folderUnder(e) === null) return
          e.stopPropagation()
          if (e.delta > 6) return
          document.body.style.cursor = ""
          onSub(0)
        }}
      >
        <CabinetFolderMesh
          i={7}
          f={folder}
          lang={lang}
          doc={folderDocument}
          readKey="board-read"
          restAt={{ pos: [-0.06, -0.36, 0.045], rot: [0, 0, 0.02] }}
          liftDir={[0, 0, 0.3]}
          hoverLift={0.025}
          pickable={focused && sub === null}
          active={focused && sub === 0}
          hovered={hot}
          onArrive={() => onArrive?.("enquete")}
        />
      </group>
      {/* pose de lecture du dossier, devant le tableau */}
      <mesh ref={replica ? undefined : anchorRef("board-read")} position={[0, -0.02, 0.55]} raycast={() => null}>
        <planeGeometry args={[0.1, 0.1]} />
        <meshBasicMaterial visible={false} />
      </mesh>
      <Pin at={pinAt("report")} color="#c8352a" />
      {yarns.map((g, i) => (
        <mesh key={i} geometry={g} castShadow raycast={() => null}>
          <meshStandardMaterial color="#b3242b" roughness={0.7} />
        </mesh>
      ))}
      {!replica && <pointLight visible={false} userData={WORK_LIGHT} ref={lamp} position={[0, 0.25, 0.9]} color="#fff2df" intensity={0} distance={2.6} decay={1.4} />}
    </group>
  )
}

/* ─── Chevalets ───────────────────────────────────────────── */

function Marker({
  id,
  n,
  at,
  index,
  active,
  onHover,
  onSelect,
}: {
  id: EvidenceId
  n: number
  at: V3
  index: number
  active: boolean
  onHover: (id: EvidenceId | null) => void
  onSelect: (id: EvidenceId) => void
}) {
  const tex = useMemo(() => markerTexture(n), [n])
  // matériaux par face de boîte : +x, -x, +y, -y, +z (numéro), -z (intérieur)
  const mats = useMemo(() => {
    const side = new THREE.MeshStandardMaterial({ color: "#e0b10f", roughness: 0.5 })
    const inner = new THREE.MeshStandardMaterial({ color: "#8a6c06", roughness: 0.7 })
    const face = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.45, emissive: new THREE.Color("#f5c518"), emissiveIntensity: 0.05 })
    return { list: [side, side, side, side, face, inner], face }
  }, [tex])
  const shadowTex = useMemo(() => {
    const c = document.createElement("canvas")
    c.width = c.height = 64
    const g = c.getContext("2d")!
    const grad = g.createRadialGradient(32, 32, 4, 32, 32, 32)
    grad.addColorStop(0, "rgba(0,0,0,0.75)")
    grad.addColorStop(1, "rgba(0,0,0,0)")
    g.fillStyle = grad
    g.fillRect(0, 0, 64, 64)
    return new THREE.CanvasTexture(c)
  }, [])
  const group = useRef<THREE.Group>(null)
  const shadow = useRef<THREE.Mesh>(null)
  const ring = useRef<THREE.Mesh>(null)
  const ringMat = useRef<THREE.MeshBasicMaterial>(null)
  const spin = useRef(0)
  const lift = useRef(0)
  const progress = useProgress(2.7 + index * 0.16, 0.6)
  useFrame(({ clock }, dt) => {
    const t = clock.elapsedTime
    const g = group.current
    if (!g) return
    const p = progress(t)
    const s = easeOutBack(p)
    g.scale.setScalar(Math.max(0.0001, s))
    lift.current = THREE.MathUtils.damp(lift.current, active ? 0.1 : 0, 8, dt)
    spin.current = active
      ? spin.current + dt * 4
      : THREE.MathUtils.damp(spin.current, Math.round(spin.current / (Math.PI * 2)) * Math.PI * 2, 4, dt)
    g.position.y = at[1] + lift.current + (1 - s) * 0.6
    g.rotation.y = 0.75 + spin.current
    mats.face.emissiveIntensity = active ? 0.35 : 0.05
    if (shadow.current) {
      // l'ombre s'élargit et s'estompe quand le chevalet se soulève
      shadow.current.scale.setScalar(Math.max(0.0001, s) * (1 + lift.current * 3))
      ;(shadow.current.material as THREE.MeshBasicMaterial).opacity = 1 - lift.current * 4
    }
    if (ring.current && ringMat.current) {
      const k = (t * 0.6 + index * 0.23) % 1
      ring.current.scale.setScalar(1.1 + k * 1.6)
      ringMat.current.opacity = (1 - k) * (active ? 0.7 : 0.22) * (p > 0.9 ? 1 : 0)
    }
  })
  const leg = 0.2
  const tilt = 0.38
  return (
    <group
      onPointerOver={(e: ThreeEvent<PointerEvent>) => {
        e.stopPropagation()
        onHover(id)
      }}
      onPointerOut={() => onHover(null)}
      onClick={(e: ThreeEvent<MouseEvent>) => {
        e.stopPropagation()
        if (e.delta > 6) return
        onSelect(id)
      }}
    >
      <mesh ref={shadow} position={[at[0], at[1] + 0.003, at[2]]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[0.36, 0.3]} />
        <meshBasicMaterial map={shadowTex} transparent depthWrite={false} />
      </mesh>
      <mesh ref={ring} position={[at[0], at[1] + 0.004, at[2]]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.16, 0.172, 48]} />
        <meshBasicMaterial ref={ringMat} color="#ffd43b" transparent depthWrite={false} toneMapped={false} />
      </mesh>
      <group ref={group} position={at}>
        {/* tente en A : deux plaques épaisses qui se rejoignent au sommet */}
        {[0, Math.PI].map((ry) => (
          <group key={ry} rotation={[0, ry, 0]}>
            <mesh
              material={mats.list}
              position={[0, (leg / 2) * Math.cos(tilt), (leg / 2) * Math.sin(tilt)]}
              rotation={[-tilt, 0, 0]}
              castShadow
              receiveShadow
            >
              <boxGeometry args={[0.17, leg, 0.008]} />
            </mesh>
          </group>
        ))}
        <mesh position={[0, leg * Math.cos(tilt) - 0.002, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.007, 0.007, 0.17, 8]} />
          <meshStandardMaterial color="#c99d0c" roughness={0.5} />
        </mesh>
        {/* zone de clic plus généreuse */}
        <mesh visible={false} position={[0, 0.1, 0]}>
          <boxGeometry args={[0.32, 0.3, 0.32]} />
        </mesh>
      </group>
    </group>
  )
}

function UVScan({ focused: f }: { focused: EvidenceId | null }) {
  const focused = isFramed(f) ? null : f
  const ref = useRef<THREE.Mesh>(null)
  const mat = useRef<THREE.MeshBasicMaterial>(null)
  const light = useRef<THREE.PointLight>(null)
  const start = useRef(0)
  const { clock } = useThree()
  useEffect(() => {
    start.current = clock.elapsedTime
  }, [focused, clock])
  useFrame(({ clock: c }) => {
    if (!ref.current || !mat.current || !light.current) return
    if (!focused) {
      mat.current.opacity = THREE.MathUtils.lerp(mat.current.opacity, 0, 0.1)
      light.current.intensity = THREE.MathUtils.lerp(light.current.intensity, 0, 0.1)
      return
    }
    const ev = evidenceById(focused)
    const t = c.elapsedTime - start.current
    const k = (t * 0.8) % 1
    ref.current.position.set(ev.at[0], Math.max(0.01, ev.at[1] - 0.25) + k * 0.6, ev.at[2])
    mat.current.opacity = Math.sin(k * Math.PI) * 0.8
    light.current.position.set(ev.at[0], ev.at[1] + 0.5, ev.at[2] + 0.3)
    light.current.intensity = 2.5
  })
  return (
    <>
      <mesh ref={ref}>
        <cylinderGeometry args={[0.5, 0.5, 0.03, 48, 1, true]} />
        <meshBasicMaterial ref={mat} color="#a855f7" transparent opacity={0} side={THREE.DoubleSide} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
      </mesh>
      <pointLight visible={false} userData={WORK_LIGHT} ref={light} color="#a855f7" distance={2.5} decay={1.5} intensity={0} />
    </>
  )
}

/* ─── Lumières + lampe torche qui suit la souris ──────────── */

const diveTo = new THREE.Vector3()
const diveInv = new THREE.Matrix4()
/** torche tenue près de l'œil (voir Lights) ; sans atténuation, d'où le gain */
const torchPos = new THREE.Vector3()
const torchUp = new THREE.Vector3()
const torchDir = new THREE.Vector3()
const TORCH_GAIN = 0.05

type ShadowLight = THREE.DirectionalLight | THREE.SpotLight | THREE.PointLight

/* Détails invisibles : la scène compte ~2 000 objets, dessinés un par un, dont un bon
   quart ne fait pas 4 pixels à l'écran en vue d'ensemble (vis, touches, punaises…).
   Ceux-là ne sont plus dessinés tant qu'ils restent sous ce seuil ; ils reviennent
   dès que la caméra s'approche (gros plans, plongée dans le mini-dossier). On les
   retire du calque de rendu plutôt que de toucher à « visible », que la scène pilote.
   Jamais retirés : ce qui brille (voyants, écrans : le halo les fait exister même
   minuscules), les matières non éclairées, les maillages instanciés. */
const CULL_PX = TOUCH ? 2.6 : 2
/** calque de sélection du contour jaune (postprocessing, valeur par défaut) */
const SELECT_LAYER = 10
function SmallCull() {
  const { reduced } = useContext(Ctx)
  const list = useRef<THREE.Mesh[]>([])
  const culled = useRef(new Set<THREE.Mesh>())
  const n = useRef(0)
  const cursor = useRef(0)
  const c = useMemo(() => new THREE.Vector3(), [])
  useEffect(
    () => () => {
      culled.current.forEach((m) => m.layers.enable(0))
      culled.current.clear()
    },
    []
  )
  useFrame(({ scene, camera, gl, clock }) => {
    // pas avant la fin de l'intro : le préchauffage et le dépliage dessinent tout
    if (!reduced && clock.elapsedTime < popupState.start + POPUP.camera[1]) return
    if (n.current++ % 60 === 0) {
      const found: THREE.Mesh[] = []
      scene.traverse((o) => {
        const m = o as THREE.Mesh
        if (!m.isMesh || (m as THREE.InstancedMesh).isInstancedMesh || (m as THREE.SkinnedMesh).isSkinnedMesh) return
        if (!culled.current.has(m) && !m.layers.isEnabled(0)) return
        const mat = (Array.isArray(m.material) ? m.material[0] : m.material) as THREE.MeshStandardMaterial | undefined
        if (!mat || !mat.isMeshStandardMaterial || mat.toneMapped === false) return
        if (mat.emissiveIntensity > 0.05 && mat.emissive.getHex() !== 0) return
        found.push(m)
      })
      list.current = found
      // maillages retirés de la scène entre-temps
      culled.current.forEach((m) => {
        if (!m.parent) culled.current.delete(m)
      })
    }
    const all = list.current
    if (!all.length) return
    const cam = camera as THREE.PerspectiveCamera
    const k = gl.domElement.height / 2 / Math.tan((cam.fov * Math.PI) / 360)
    // un huitième de la liste par image (tout, pendant une plongée : la caméra file)
    const count = dive.t0 >= 0 ? all.length : Math.ceil(all.length / 8)
    for (let i = 0; i < count; i++) {
      const m = all[cursor.current++ % all.length]
      const g = m.geometry
      if (!g.boundingSphere) g.computeBoundingSphere()
      const bs = g.boundingSphere
      if (!bs) continue
      const e = m.matrixWorld.elements
      const sx = e[0] * e[0] + e[1] * e[1] + e[2] * e[2]
      const sy = e[4] * e[4] + e[5] * e[5] + e[6] * e[6]
      const sz = e[8] * e[8] + e[9] * e[9] + e[10] * e[10]
      const r = bs.radius * Math.sqrt(Math.max(sx, sy, sz))
      const d = c.copy(bs.center).applyMatrix4(m.matrixWorld).distanceTo(cam.position)
      const px = (r * k) / Math.max(d, 0.001)
      const on = m.layers.isEnabled(0)
      // pièce survolée (calque du contour jaune) : le contour gère lui-même ce calque
      if (m.layers.isEnabled(SELECT_LAYER)) {
        if (!on) m.layers.enable(0)
        culled.current.delete(m)
      } else if (on && px < CULL_PX) {
        m.layers.disable(0)
        culled.current.add(m)
      } else if (!on && culled.current.has(m) && px > CULL_PX * 1.3) {
        m.layers.enable(0)
        culled.current.delete(m)
      }
    }
  })
  return null
}

function Lights({ focused, peek }: { focused: EvidenceId | null; peek: string | null }) {
  const spot = useRef<THREE.SpotLight>(null)
  const amb = useRef<THREE.AmbientLight>(null)
  const hemi = useRef<THREE.HemisphereLight>(null)
  const key = useRef<THREE.DirectionalLight>(null)
  const white = useMemo(() => new THREE.Color("#fff4dc"), [])
  const violet = useMemo(() => new THREE.Color("#7b4dff"), [])
  const target = useMemo(() => new THREE.Object3D(), [])
  const aim = useMemo(() => new THREE.Object3D(), [])
  const torchReach = useRef(20)
  const ray = useMemo(() => new THREE.Raycaster(), [])
  // sol, mur du fond, mur de gauche : la torche éclaire ce que vise vraiment la souris
  const planes = useMemo(
    () => [
      { p: new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), ok: (v: THREE.Vector3) => Math.abs(v.x) <= 3 && Math.abs(v.z) <= 3 },
      // plateau du bureau (le code du tiroir y est écrit à l'encre invisible)
      { p: new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.79), ok: (v: THREE.Vector3) => v.x >= -0.64 && v.x <= 1.84 && v.z >= -2.92 && v.z <= -1.98 },
      { p: new THREE.Plane(new THREE.Vector3(0, 0, 1), 3), ok: (v: THREE.Vector3) => Math.abs(v.x) <= 3 && v.y >= 0 && v.y <= 3.2 },
      { p: new THREE.Plane(new THREE.Vector3(1, 0, 0), 3), ok: (v: THREE.Vector3) => Math.abs(v.z) <= 3 && v.y >= 0 && v.y <= 3.2 },
      // hors du diorama : le bureau sur lequel il est posé (dossier, sous-main, objets)
      {
        p: new THREE.Plane(new THREE.Vector3(0, 1, 0), -DESK_ORIGIN.y),
        ok: (v: THREE.Vector3) =>
          (Math.abs(v.x) > 3 || Math.abs(v.z) > 3) &&
          v.x >= DESK_ORIGIN.x + (-0.644 - FOLDER_SPOT[0]) * DESK_SCALE &&
          v.x <= DESK_ORIGIN.x + (1.844 - FOLDER_SPOT[0]) * DESK_SCALE &&
          v.z >= (-2.92 - FOLDER_SPOT[2]) * DESK_SCALE &&
          v.z <= (-1.98 - FOLDER_SPOT[2]) * DESK_SCALE,
      },
    ],
    []
  )
  const hit = useMemo(() => new THREE.Vector3(), [])
  const cand = useMemo(() => new THREE.Vector3(), [])
  const { scene, gl } = useThree()
  // ombres recalculées une seule fois par image (et une image sur deux sur mobile) :
  // en automatique, chaque rendu de la scène (passe principale, profondeur et masque
  // du contour jaune) les recalculait toutes
  const shadowTick = useRef(0)
  const shadowLights = useRef<ShadowLight[]>([])
  useEffect(() => {
    gl.shadowMap.autoUpdate = false
    gl.shadowMap.needsUpdate = true
    return () => {
      gl.shadowMap.autoUpdate = true
    }
  }, [gl])
  useEffect(() => {
    scene.add(target)
    scene.add(aim)
    return () => {
      scene.remove(target)
      scene.remove(aim)
    }
  }, [scene, target, aim])
  // téléphone : pas de curseur pour guider la torche, elle éclaire le centre
  // de la pièce en dérivant lentement (sinon elle visait n'importe où : pièce noire)
  const compact = useCompact()
  const outK = useRef(0)
  const introFog = useRef(1)
  const { reduced } = useContext(Ctx)
  // une pièce s'ouvre, se referme ou change : ses ombres suivent à plein rythme
  const stateKey = `${focused}|${peek}`
  const lastKey = useRef(stateKey)
  useFrame(({ camera, pointer, clock }, dt) => {
    // téléphone : visée directe au sol, au centre de la pièce, en dérive lente ;
    // lampe UV en main : la torche suit le doigt (il faut pouvoir balayer le tableau)
    const drift = compact && !fx.uv
    // brouillard calé sur la distance de la caméra : sur téléphone elle recule
    // (~35 m au lieu de ~22) et la pièce se noyait dans le noir
    // regard par la fenêtre : ambiance de nuit, sombre et cinématographique (la rue
    // n'est éclairée que par ses réverbères et les feux de police), brume au loin
    // au recul, la pièce se rallume dès le départ du mouvement (sinon un passage sombre)
    const leaving = trip.phase === "exit"
    outK.current = THREE.MathUtils.damp(outK.current, lookingOut() && !leaving ? 1 : 0, leaving ? 5 : 3, dt)
    const out = outK.current
    if (scene.fog instanceof THREE.Fog) {
      const camD = camera.position.length()
      // intro : on est dans la pièce en vraie grandeur, le mur du fond doit se voir
      introFog.current = THREE.MathUtils.damp(introFog.current, clock.elapsedTime < popupState.start ? 1 : 0, 2.5, dt)
      const wide = reduced ? 1 : Math.max(0.8, introFog.current)
      scene.fog.near = THREE.MathUtils.lerp(Math.max(4, camD - 2) + 70 * (wide - 0.8) * 5, 5, out)
      scene.fog.far = THREE.MathUtils.lerp(camD + 20 + 700 * wide, 36, out)
    }
    // ombres : chaque lumière recalcule les siennes à son rythme (userData.shadowEvery,
    // en images ; deux fois plus lent sur téléphone). La pièce est figée : hors de
    // l'intro, d'une plongée ou d'une pièce qui s'anime (shadowBoost), une image sur
    // 3 à 6 suffit, et les lumières ne tombent pas toutes sur la même image.
    const tick = shadowTick.current++
    if (tick % 90 === 0) {
      const found: ShadowLight[] = []
      scene.traverse((o) => {
        const l = o as ShadowLight
        if (l.isLight && l.castShadow && l.shadow) {
          l.shadow.autoUpdate = false
          found.push(l)
        }
      })
      shadowLights.current = found
    }
    if (lastKey.current !== stateKey) {
      lastKey.current = stateKey
      shadowBoost.until = clock.elapsedTime + 2.5
    }
    const moving = reduced ? false : clock.elapsedTime < popupState.start + POPUP.camera[1] + 0.5 || dive.t0 >= 0 || clock.elapsedTime < shadowBoost.until
    let any = false
    shadowLights.current.forEach((l, i) => {
      if (l.intensity <= 0) return
      const every = moving ? (TOUCH ? 2 : 1) : ((l.userData.shadowEvery as number | undefined) ?? 2) * (TOUCH ? 2 : 1)
      if ((tick + i) % every === 0) {
        l.shadow.needsUpdate = true
        any = true
      }
    })
    if (any) gl.shadowMap.needsUpdate = true
    ray.setFromCamera(pointer, camera)
    let best = Infinity
    if (drift) {
      const t = clock.elapsedTime
      hit.set(Math.sin(t * 0.23) * 0.9, 0, 0.35 + Math.sin(t * 0.17) * 0.7)
      best = 1
    } else for (const { p, ok } of planes) {
      if (!ray.ray.intersectPlane(p, cand) || !ok(cand)) continue
      const d = cand.distanceToSquared(ray.ray.origin)
      if (d < best) {
        best = d
        hit.copy(cand)
      }
    }
    if (best < Infinity) {
      // suivi serré : la tache reste sous le curseur
      const k = 18
      target.position.x = THREE.MathUtils.damp(target.position.x, hit.x, k, dt)
      target.position.y = THREE.MathUtils.damp(target.position.y, hit.y, k, dt)
      target.position.z = THREE.MathUtils.damp(target.position.z, hit.z, k, dt)
    }
    fx.spot.x = target.position.x
    fx.spot.y = target.position.y
    fx.spot.z = target.position.z
    // coupure de courant (code Konami) : ambiance éteinte, il reste la torche et les gyrophares
    // paliers francs : grésillement, coupure nette, retour hésitant (pas de fondu)
    fx.b = darkness()
    const dim = (1 - fx.b * 0.93) * (fx.uv ? 0.6 : 1) * (1 - 0.88 * out)
    if (amb.current) amb.current.intensity = 0.55 * dim
    if (hemi.current) hemi.current.intensity = 0.6 * dim
    if (key.current) key.current.intensity = 1.1 * dim * (1 - out)
    if (spot.current) {
      // vraie lampe torche : tenue près de l'œil (un peu à droite et en dessous),
      // dirigée le long du rayon du curseur. Le halo garde ainsi la même taille à
      // l'écran quelle que soit la profondeur visée, et suit le curseur sans à-coups.
      camera.updateMatrixWorld()
      torchPos.setFromMatrixColumn(camera.matrixWorld, 0).multiplyScalar(0.18)
      torchUp.setFromMatrixColumn(camera.matrixWorld, 1).multiplyScalar(-0.14)
      spot.current.position.copy(camera.position).add(torchPos).add(torchUp)
      if (drift) torchDir.copy(target.position).sub(camera.position).normalize()
      else torchDir.copy(ray.ray.direction)
      // portée lissée (vers la surface visée) : visée précise depuis la main décalée
      if (best < Infinity) torchReach.current = THREE.MathUtils.damp(torchReach.current, Math.sqrt(best), 6, dt)
      aim.position.copy(camera.position).addScaledVector(torchDir, torchReach.current)
      spot.current.target = aim
      // on range la lampe torche quand on lit une surface (sinon elle brûle le texte)
      // exception : lampe UV en main devant le tableau, on peut le balayer (code du tiroir)
      const uvBoard = fx.uv && focused === "enquete"
      // pas de torche pendant l'intro (dossier, briefing) : elle s'allume en arrivant
      // dans le diorama, avec un léger clignotement (pile qui hésite)
      const lit = clock.elapsedTime - (popupState.start + POPUP.camera[1] - 0.4)
      const want = (lit < 0 ? 0 : uvBoard ? 22 : isFramed(focused) || peek ? 0 : fx.uv ? 45 : 60) * TORCH_GAIN
      if (lit >= 0 && lit < 0.95) {
        const FLICK = [0.9, 0.15, 0.7, 1, 0.3, 0.95, 0.55, 1]
        spot.current.intensity = want * FLICK[Math.min(FLICK.length - 1, Math.floor(lit / 0.12))]
      } else spot.current.intensity = THREE.MathUtils.damp(spot.current.intensity, want, lit < 0 ? 12 : 5, dt)
      spot.current.color.lerp(fx.uv ? violet : white, 1 - Math.exp(-8 * dt))
    }
  })
  return (
    <>
      <ambientLight ref={amb} intensity={0.55} color="#8a9bc4" />
      <hemisphereLight ref={hemi} args={["#b8c6ff", "#2a1a10", 0.6]} />
      <directionalLight
        ref={key}
        position={[5, 9, 6]}
        intensity={1.1}
        color="#dfe6ff"
        castShadow
        userData={{ shadowEvery: 3 }}
        shadow-mapSize={[SHADOW_LG, SHADOW_LG]}
        shadow-camera-left={-5}
        shadow-camera-right={5}
        shadow-camera-top={5}
        shadow-camera-bottom={-5}
        shadow-bias={-0.0005}
      />
      <spotLight
        ref={spot}
        angle={0.1}
        penumbra={0.8}
        intensity={0}
        distance={0}
        decay={0}
        color="#fff4dc"
      />
      <WorkLights />
    </>
  )
}

/* Lumières d'appoint (lecture d'une pièce en gros plan) : une dizaine dans la scène,
   éteintes presque tout le temps, alors que chaque lumière montée se paie à chaque
   pixel. Elles restent en place comme simples réglages (invisibles : le moteur ne
   les compte pas) ; deux vraies lumières prennent à chaque image la place et les
   réglages des deux plus fortes. */
function WorkLights() {
  const a = useRef<THREE.PointLight>(null)
  const b = useRef<THREE.PointLight>(null)
  const list = useRef<THREE.PointLight[]>([])
  const n = useRef(0)
  useFrame(({ scene }) => {
    if (n.current++ % 90 === 0) {
      const found: THREE.PointLight[] = []
      scene.traverse((o) => {
        if (o.userData.work && (o as THREE.PointLight).isPointLight) found.push(o as THREE.PointLight)
      })
      list.current = found
    }
    let first: THREE.PointLight | null = null
    let second: THREE.PointLight | null = null
    for (const l of list.current) {
      if (l.intensity <= 0.002) continue
      if (!first || l.intensity > first.intensity) {
        second = first
        first = l
      } else if (!second || l.intensity > second.intensity) second = l
    }
    const relay = (dst: THREE.PointLight | null, src: THREE.PointLight | null) => {
      if (!dst) return
      if (!src) {
        dst.intensity = 0
        return
      }
      dst.intensity = src.intensity
      dst.color.copy(src.color)
      dst.distance = src.distance
      dst.decay = src.decay
      src.getWorldPosition(dst.position)
    }
    relay(a.current, first)
    relay(b.current, second)
  })
  return (
    <>
      <pointLight ref={a} intensity={0} distance={2} decay={1.4} />
      <pointLight ref={b} intensity={0} distance={2} decay={1.4} />
    </>
  )
}

/* ─── Caméra : vol d'entrée, rotation au glisser, zoom sur pièce ── */

/* Fiche du tableau ouverte sur téléphone : cadrage serré sur la fiche (elle vient
   au centre du tableau, ~0,85 m de large), sinon son texte reste minuscule */
const BOARD_CARD_PHONE = { w: 0.96, h: 0.62, margin: 1.08, design: 0, dom: false }

function Rig({ focused, sub, peek }: { focused: EvidenceId | null; sub: number | null; peek: string | null }) {
  const { camera, gl, size } = useThree()
  const compactRig = useCompact()
  const { reduced, t0 } = useContext(Ctx)
  const yaw = useRef(0)
  const pitch = useRef(0)
  const yawT = useRef(0)
  const pitchT = useRef(0)
  /** zoom de la vue d'ensemble (molette, pincement) : 1 = cadrage normal */
  const zoom = useRef(1)
  const zoomT = useRef(1)
  const overview = useRef(true)
  overview.current = !focused && !peek
  const look = useRef(new THREE.Vector3(0, 0.9, 0))
  /** caméra posée d'un coup à la première image de la scène */
  const placed = useRef(false)
  const shakeOff = useMemo(() => new THREE.Vector3(), [])
  const want = useMemo(() => new THREE.Vector3(), [])
  const wantLook = useMemo(() => new THREE.Vector3(), [])
  const wantUp = useMemo(() => new THREE.Vector3(0, 1, 0), [])
  const center = useMemo(() => new THREE.Vector3(), [])
  const normal = useMemo(() => new THREE.Vector3(), [])
  const quat = useMemo(() => new THREE.Quaternion(), [])
  const tmpX = useMemo(() => new THREE.Vector3(), [])

  /* Écran en portrait : une surface cadrée trop large pour l'écran est
     cadrée sur sa hauteur (zoom limité), et on la parcourt en glissant
     le doigt horizontalement (panoramique le long de la surface). */
  const pan = useRef(0)
  const panT = useRef(0)
  const panRange = useRef(0)
  const worldPerPx = useRef(0)
  const panKey = useRef<string | null>(null)
  useEffect(() => {
    const el = gl.domElement
    let down: { x: number; y: number; yaw: number; pitch: number } | null = null
    let panDown: { x: number; pan: number } | null = null
    const onDown = (e: PointerEvent) => {
      down = { x: e.clientX, y: e.clientY, yaw: yawT.current, pitch: pitchT.current }
    }
    // le panoramique marche aussi par-dessus les surfaces DOM (écran du portable)
    const onWinDown = (e: PointerEvent) => {
      if (panRange.current <= 0) return
      const t = e.target as HTMLElement | null
      if (t?.closest("button, a, input, textarea, .cs-dock, .cs-chip")) return
      panDown = { x: e.clientX, pan: panT.current }
    }
    const onMove = (e: PointerEvent) => {
      if (panDown) {
        const r = panRange.current
        panT.current = THREE.MathUtils.clamp(panDown.pan - (e.clientX - panDown.x) * worldPerPx.current, -r, r)
        return
      }
      if (!down) return
      yawT.current = THREE.MathUtils.clamp(down.yaw - (e.clientX - down.x) * 0.006, -0.85, 0.85)
      pitchT.current = THREE.MathUtils.clamp(down.pitch + (e.clientY - down.y) * 0.003, -0.25, 0.3)
    }
    const onUp = (e?: PointerEvent) => {
      down = null
      panDown = null
      if (e) touches.delete(e.pointerId)
      pinch = 0
    }
    // zoom à la molette (vue d'ensemble seulement : en gros plan le cadrage est fixe)
    const ZMIN = 0.42
    const ZMAX = 1.2
    const onWheel = (e: WheelEvent) => {
      if (!overview.current) return
      e.preventDefault()
      const dy = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY
      zoomT.current = THREE.MathUtils.clamp(zoomT.current * Math.exp(dy * 0.0012), ZMIN, ZMAX)
    }
    // pincement à deux doigts (mobile)
    const touches = new Map<number, { x: number; y: number }>()
    let pinch = 0
    let pinchZoom = 1
    const onTouchDown = (e: PointerEvent) => {
      if (e.pointerType !== "touch") return
      touches.set(e.pointerId, { x: e.clientX, y: e.clientY })
      if (touches.size === 2 && overview.current) {
        const [a, b] = [...touches.values()]
        pinch = Math.hypot(a.x - b.x, a.y - b.y)
        pinchZoom = zoomT.current
        down = null // deux doigts : on zoome, on ne pivote plus
      }
    }
    const onTouchMove = (e: PointerEvent) => {
      if (!touches.has(e.pointerId)) return
      touches.set(e.pointerId, { x: e.clientX, y: e.clientY })
      if (touches.size === 2 && pinch > 0) {
        const [a, b] = [...touches.values()]
        const d = Math.hypot(a.x - b.x, a.y - b.y)
        zoomT.current = THREE.MathUtils.clamp(pinchZoom * (pinch / Math.max(d, 1)), ZMIN, ZMAX)
      }
    }
    el.addEventListener("pointerdown", onDown)
    el.addEventListener("pointerdown", onTouchDown)
    el.addEventListener("pointermove", onTouchMove)
    el.addEventListener("wheel", onWheel, { passive: false })
    window.addEventListener("pointerdown", onWinDown)
    window.addEventListener("pointermove", onMove)
    window.addEventListener("pointerup", onUp)
    // geste tactile interrompu (geste système, défilement) : on lâche aussi
    window.addEventListener("pointercancel", onUp)
    return () => {
      el.removeEventListener("pointerdown", onDown)
      el.removeEventListener("pointerdown", onTouchDown)
      el.removeEventListener("pointermove", onTouchMove)
      el.removeEventListener("wheel", onWheel)
      window.removeEventListener("pointerdown", onWinDown)
      window.removeEventListener("pointermove", onMove)
      window.removeEventListener("pointerup", onUp)
      window.removeEventListener("pointercancel", onUp)
    }
  }, [gl])

  useFrame(({ clock, pointer }, dt) => {
    // regard par la fenêtre : la caméra est menée par WindowTrip
    if (cameraOnTrip()) return
    const t = clock.elapsedTime
    const intro = reduced ? 1 : easeInOutCubic(clamp01((t - popupState.start - POPUP.camera[0]) / (POPUP.camera[1] - POPUP.camera[0])))
    const aspect = size.width / size.height
    yaw.current = THREE.MathUtils.damp(yaw.current, yawT.current, 4, dt)
    pitch.current = THREE.MathUtils.damp(pitch.current, pitchT.current, 4, dt)
    zoom.current = THREE.MathUtils.damp(zoom.current, zoomT.current, 8, dt)
    const subKey =
      focused === "competences" && sub !== null
        ? `unit-${sub}`
        : focused === "parcours" && sub !== null
          ? "folder-read"
          : focused === "enquete" && sub !== null
            ? "board-read"
            : null
    const peekKey = !focused && peek && PEEKS[peek] ? peek : null
    const anchor = peekKey ? anchors.get(peekKey) : subKey ? anchors.get(subKey) : isFramed(focused) ? anchors.get(focused) : undefined

    if (!(anchor && (focused || peekKey))) {
      panRange.current = 0
      pan.current = 0
      panKey.current = null
    }
    if (anchor && (focused || peekKey)) {
      // face à la surface, cadrée bord à bord : c'est nous qui bougeons
      const spec = peekKey
        ? PEEKS[peekKey]
        : subKey === "folder-read" || subKey === "board-read"
          ? FOLDER_READ
          : subKey
            ? RACK_UNIT
            : focused === "enquete" && fx.boardCard && compactRig
              ? BOARD_CARD_PHONE // téléphone : la fiche ouverte remplit l'écran
              : PORTALS[focused!]!
      anchor.updateWorldMatrix(true, false)
      anchor.getWorldPosition(center)
      anchor.getWorldQuaternion(quat)
      normal.set(0, 0, 1).applyQuaternion(quat)
      wantUp.set(0, 1, 0).applyQuaternion(quat)
      const tanH = Math.tan(THREE.MathUtils.degToRad((camera as THREE.PerspectiveCamera).fov) / 2)
      // écran bas (mobile en paysage) : plus de marge pour la fiche et la barre du bas
      const margin = spec.margin * (size.height < 520 ? 1.22 : 1)
      const fitH = (spec.h / 2 / tanH) * margin
      const fitW = (spec.w / 2 / (tanH * aspect)) * margin
      let d = Math.max(fitH, fitW)
      let range = 0
      const keyNow = peekKey ?? subKey ?? focused
      // le tableau tient en entier : on touche une fiche pour la lire en grand
      const readingNow = keyNow === "folder-read" || keyNow === "board-read"
      if (aspect < 1 && readingNow && fitW > fitH * 1.5) {
        // texte à lire, trop large pour un écran en portrait : zoom modéré (×1,5 au
        // plus) et on parcourt au doigt ; les objets, eux, tiennent en entier (fitW)
        d = Math.max(fitH, fitW / 1.5)
        range = Math.max(0, (spec.w * margin) / 2 - d * tanH * aspect)
      }
      const key = peekKey ?? subKey ?? focused
      if (key !== panKey.current) {
        // nouvelle surface : texte à lire → bord gauche ; objet (tiroir, mallette) → centré
        panKey.current = key
        const reading = key === "projets" || key === "enquete" || key === "folder-read" || key === "board-read"
        panT.current = reading ? -Infinity : 0
        pan.current = reading ? -range : 0
      }
      panRange.current = range
      worldPerPx.current = (2 * d * tanH * aspect) / size.width
      panT.current = THREE.MathUtils.clamp(panT.current, -range, range)
      pan.current = THREE.MathUtils.damp(pan.current, panT.current, 10, dt)
      // décalage le long de la surface (son axe x)
      center.addScaledVector(tmpX.set(1, 0, 0).applyQuaternion(quat), pan.current)
      wantLook.copy(center)
      want.copy(center).addScaledVector(normal, d)
    } else if (focused) {
      const ev = evidenceById(focused)
      const az = Math.PI / 4 + yaw.current * 0.4 + (reduced ? 0 : Math.sin(t * 0.25) * 0.12)
      const el = 0.62
      const d = ev.dist * (aspect < 1 ? 1.35 : 1)
      wantUp.set(0, 1, 0)
      wantLook.set(...ev.at)
      want.set(
        ev.at[0] + Math.cos(el) * Math.sin(az) * d,
        ev.at[1] + Math.sin(el) * d,
        ev.at[2] + Math.cos(el) * Math.cos(az) * d
      )
    } else {
      const parallax = reduced ? 0 : 0.06
      const az = Math.PI / 4 + yaw.current + pointer.x * parallax + (1 - intro) * 0.25
      // écran en portrait : vue plus plongeante, assez de recul pour voir toute la
      // largeur de la pièce, et visée plus haute pour la descendre sous le titre
      const portrait = aspect < 1
      const el0 = (portrait ? 0.78 : 0.6) + pitch.current - pointer.y * parallax * 0.5
      // intro : plus près et plus plongeant sur le dossier, puis recul jusqu'à la vue d'ensemble
      // arrivée : un peu plus haut et plus loin (on voit le dossier tomber), puis on se pose
      const el = el0 + (1 - intro) * 0.18
      const fit = portrait ? Math.pow(1.35 / aspect, 0.72) : Math.max(1, Math.pow(1.35 / aspect, 0.85))
      const r = 15.5 * fit * zoom.current * (1 + (1 - intro) * 0.35)
      wantUp.set(0, 1, 0)
      const lookY = portrait ? 3.1 : 0.45
      const lx = 0
      const ly = lookY
      wantLook.set(lx, ly, -0.1)
      want.set(
        lx + Math.cos(el) * Math.sin(az) * r,
        ly + Math.sin(el) * r,
        -0.1 + Math.cos(el) * Math.cos(az) * r
      )
    }
    // fin de la chute du dossier (suite exacte de la vidéo) : la caméra est attachée
    // au dossier qui tombe, puis rejoint la vue de départ
    const tau = t - popupState.fall
    const cam = camera as THREE.PerspectiveCamera
    // intro (3D) : contre-plongée sur le bureau, plongée sur le dossier qui tombe,
    // glissement pendant qu'il s'ouvre ; loin du diorama, plan lointain plus loin
    // la pièce en vraie grandeur autour du diorama va jusqu'à ~200 unités
    const far = 400
    if (cam.far !== far) {
      cam.far = far
      cam.updateProjectionMatrix()
    }
    if (!reduced && Number.isFinite(tau) && introCam(tau, aspect, openPos, openLook)) {
      placed.current = true
      // vers le briefing : on rejoint son premier plan
      const bt0 = tau - BRIEF0
      if (BRIEF_S > 0 && bt0 > -0.7) {
        briefingCam(0, aspect, fallPos, fallLook)
        const w = ease((bt0 + 0.7) / 0.7)
        openPos.lerp(fallPos, w)
        openLook.lerp(fallLook, w)
      }
      camera.position.copy(openPos)
      look.current.copy(openLook)
      camera.up.set(0, 1, 0)
      camera.lookAt(look.current)
      if (cam.fov !== 30) {
        cam.fov = 30
        cam.updateProjectionMatrix()
      }
      shakeOff.set(0, 0, 0)
      return
    }
    if (cam.fov !== 30) {
      cam.fov = 30
      cam.updateProjectionMatrix()
    }
    // briefing sur la fiche (page de droite) : plans et crash zooms en 3D, puis
    // retour sur la vue de départ (la caméra recule ensuite sur la pièce)
    const bt = tau - BRIEF0
    if (!reduced && sheetRect.ready && Number.isFinite(bt) && bt >= 0 && bt < BRIEF_S + 0.9) {
      placed.current = true
      // sans briefing (BRIEF_S = 0) : on part du plan d'ouverture du dossier
      const roll = BRIEF_S > 0 ? briefingCam(Math.min(bt, BRIEF_S - 0.001), aspect, fallPos, fallLook) : (openView(BRIEF0, aspect, fallPos, fallLook), 0)
      // sortie en douceur vers la vue de départ (la caméra recule ensuite sur la pièce)
      const wOut = 1 - ease((bt - BRIEF_S) / 0.9)
      camera.position.copy(want).lerp(fallPos, wOut)
      look.current.copy(wantLook).lerp(fallLook, wOut)
      const w = wOut
      camera.up.copy(wantUp)
      camera.lookAt(look.current)
      camera.rotateZ(roll * w)
      shakeOff.set(0, 0, 0)
      return
    }
    const k = reduced ? 60 : intro < 1 ? 60 : focused || peekKey ? 3 : 3.2
    // première image de la scène : la caméra est déjà en place (l'intro arrive
    // sur la photo du diorama prise de ce point de vue exact)
    const first = !placed.current && Number.isFinite(t0.current)
    if (first) placed.current = true
    const a = first ? 1 : 1 - Math.exp(-k * dt)
    camera.position.sub(shakeOff) // on retire la secousse de l'image précédente
    camera.position.sub(dive.off) // et la plongée dans le mini-dossier
    camera.position.lerp(want, a)
    look.current.lerp(wantLook, a)
    camera.up.lerp(wantUp, a).normalize()
    camera.lookAt(look.current)
    // secousse (atterrissage des murs) : décalage bref, surtout vertical, vite amorti
    if (fx.shake > 0.002 && !reduced) {
      const s = fx.shake * 0.09
      shakeOff.set((Math.random() - 0.5) * s, (Math.random() - 0.5) * s * 1.6, (Math.random() - 0.5) * s)
      camera.position.add(shakeOff)
      fx.shake *= Math.exp(-dt * 9)
    } else {
      shakeOff.set(0, 0, 0)
      fx.shake = 0
    }
    // plongée dans le mini-dossier : la caméra vient se placer devant le mini-diorama
    // exactement comme elle l'est devant le diorama (même direction, 30 fois plus
    // près). Sans fondu : la pièce en vraie grandeur est la copie x30 de celle du
    // diorama, donc à tout moment la caméra a une position équivalente dans le
    // grand monde (même image, 30 fois plus loin). Une fois assez près pour ne plus
    // voir que le bureau, on passe sur cette position équivalente : le mini-diorama
    // devient le vrai, et la plongée se termine sur la vue de départ.
    if (dive.t0 >= 0 && (overview.current || peek === "kit")) {
      const u = (clock.elapsedTime - dive.t0) / 1.9
      if (u >= 1) {
        dive.t0 = -1
        dive.big = false
        dive.off.set(0, 0, 0)
      } else {
        const e = easeInOutCubic(u)
        diveTo.copy(camera.position).applyMatrix4(dive.m).sub(camera.position).multiplyScalar(e).add(camera.position)
        dive.big = e > 0.88
        if (dive.big) diveTo.applyMatrix4(diveInv.copy(dive.m).invert())
        dive.off.copy(diveTo).sub(camera.position)
        camera.position.copy(diveTo)
      }
    } else {
      dive.t0 = -1
      dive.big = false
      dive.off.set(0, 0, 0)
    }
  })
  return null
}

/* Poussière en suspension : points ronds en mélange additif, sans écriture
   de profondeur (sinon chaque particule laisse un carré sombre). */
function Dust({ count }: { count: number }) {
  const { reduced } = useContext(Ctx)
  const geo = useMemo(() => {
    const r = rng(1234)
    const pos = new Float32Array(count * 3)
    const seed = new Float32Array(count)
    for (let i = 0; i < count; i++) {
      pos[i * 3] = (r() - 0.5) * 6
      pos[i * 3 + 1] = 0.1 + r() * 3
      pos[i * 3 + 2] = (r() - 0.5) * 6
      seed[i] = r() * 100
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3))
    g.setAttribute("seed", new THREE.BufferAttribute(seed, 1))
    return g
  }, [count])
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        toneMapped: false,
        uniforms: {
          uTime: { value: 0 },
          uPixel: { value: Math.min(window.devicePixelRatio, 2) },
          uColor: { value: new THREE.Color("#ffe7c2") },
        },
        vertexShader: /* glsl */ `
          uniform float uTime;
          uniform float uPixel;
          attribute float seed;
          varying float vFade;
          void main() {
            vec3 p = position;
            p.x += sin(uTime * 0.21 + seed) * 0.12;
            p.y += sin(uTime * 0.17 + seed * 1.7) * 0.15;
            p.z += cos(uTime * 0.19 + seed * 0.6) * 0.12;
            vec4 mv = modelViewMatrix * vec4(p, 1.0);
            gl_Position = projectionMatrix * mv;
            gl_PointSize = clamp(55.0 / -mv.z, 3.0, 26.0) * uPixel;
            vFade = 0.55 + 0.45 * sin(uTime * 0.8 + seed * 3.0);
          }`,
        fragmentShader: /* glsl */ `
          uniform vec3 uColor;
          varying float vFade;
          void main() {
            float d = length(gl_PointCoord - 0.5) * 2.0;
            float a = smoothstep(1.0, 0.0, d);
            a *= a;
            gl_FragColor = vec4(uColor * a * 0.75 * vFade, 1.0);
          }`,
      }),
    []
  )
  useEffect(() => () => {
    geo.dispose()
    mat.dispose()
  }, [geo, mat])
  useFrame(({ clock }) => {
    if (!reduced) mat.uniforms.uTime.value = clock.elapsedTime
    // regard par la fenêtre : les poussières passeraient en grosses taches devant l'œil
    mat.visible = !lookingOut()
  })
  return <points geometry={geo} material={mat} position={[0, 0, 0]} raycast={() => null} />
}

/* Projette chaque élément DOM enregistré sur sa surface 3D */
function PortalTracker() {
  const v = useMemo(() => new THREE.Vector3(), [])
  const pts = useMemo(() => new Array<number>(8).fill(0), [])
  useFrame(({ camera, size }) => {
    if (portalEls.size === 0) return
    camera.updateMatrixWorld()
    portalEls.forEach((el, id) => {
      const mesh = anchors.get(id)
      if (!mesh) return
      mesh.updateWorldMatrix(true, false)
      // dimensions de la surface : celles du portail (la géométrie peut être arrondie)
      const spec = SURFACES[id]
      if (!spec) return
      const hw = spec.w / 2
      const hh = spec.h / 2
      const corners = [[-hw, hh], [hw, hh], [-hw, -hh], [hw, -hh]]
      corners.forEach(([x, y], i) => {
        v.set(x, y, 0).applyMatrix4(mesh.matrixWorld).project(camera)
        pts[i * 2] = ((v.x + 1) / 2) * size.width
        pts[i * 2 + 1] = ((1 - v.y) / 2) * size.height
      })
      el.style.transform = quadMatrix(Number(el.dataset.w), Number(el.dataset.h), pts)
    })
  }, 1)
  return null
}

/* ─── Diorama ─────────────────────────────────────────────── */

function Diorama(props: CrimeSceneProps) {
  const { hovered, focused, onHover, onSelect, reduced } = props
  fx.idle = !focused
  fx.peek = props.peek
  const base = useRef<THREE.Group>(null)
  const cork = useMemo(() => corkboardTexture(true), [])
  const plaque = useMemo(() => plaqueEngravingTexture(props.lang), [props.lang])
  const baseGlow = useMemo(() => baseGlowTexture(), [])
  const progress = useProgress(0, 1.2)

  // halo bleu sous le socle : il dépasse sous la fenêtre quand on regarde dehors
  const glowPlane = useRef<THREE.Mesh>(null)
  const plinth = useRef<THREE.Group>(null)
  const pop = useRef<THREE.Group>(null)
  const folded = useRef<{ on: number; list: [THREE.Object3D, boolean][] }>({ on: 0, list: [] })
  // lumières du diorama atténuées tant qu'il est replié (elles éclaireraient le
  // dossier fermé et le bureau) : appliqué au moment du rendu, puis rétabli, pour
  // ne pas gêner les animations qui règlent leur intensité à chaque image
  const sceneRef = useThree((s) => s.scene)
  useEffect(() => {
    // relevé à chaque image de repli : certaines lumières (la rue) se montent plus tard
    let lights: THREE.Light[] = []
    let saved: number[] = []
    let dimmed = false
    const prevBefore = sceneRef.onBeforeRender
    const prevAfter = sceneRef.onAfterRender
    sceneRef.onBeforeRender = (...a) => {
      prevBefore.apply(sceneRef, a)
      const f = fold.k >= 1 ? 1 : Math.min(1, Math.max(0, (fold.k - 0.08) / 0.6))
      dimmed = f < 1
      if (!dimmed) return
      lights = []
      base.current?.traverse((o) => {
        if ((o as THREE.Light).isLight) lights.push(o as THREE.Light)
      })
      saved = lights.map((l) => l.intensity)
      lights.forEach((l) => (l.intensity *= f * f))
    }
    sceneRef.onAfterRender = (...a) => {
      prevAfter.apply(sceneRef, a)
      if (!dimmed) return
      lights.forEach((l, i) => (l.intensity = saved[i]))
      dimmed = false
    }
    return () => {
      sceneRef.onBeforeRender = prevBefore
      sceneRef.onAfterRender = prevAfter
    }
  }, [sceneRef])
  useFrame(({ clock }) => {
    void progress
    // le socle ne monte plus : il est sous la page du dossier (coupé) et apparaît
    // quand le dossier s'enfonce (voir IntroFolder / introClip)
    // le diorama sort de la photo posée dans le dossier (coupé au niveau du papier)
    // livre animé : le diorama est collé à la page de gauche du dossier ; il
    // tourne avec la couverture autour du dos et se déplie avec elle
    const tau = reduced ? 1e9 : clock.elapsedTime - popupState.fall
    const ang = Number.isFinite(tau) ? coverAngle(tau) : Math.PI
    if (pop.current) {
      // la couverture tourne dans le repère du dossier, étiré (x30 en largeur,
      // moins en épaisseur) : son angle à l'écran n'est pas celui du modèle
      const seen = Math.atan2(SCALE[1] * Math.sin(ang), SCALE[0] * Math.cos(ang))
      pop.current.rotation.z = seen - Math.PI
      pop.current.scale.y = popUnfold(seen)
      // fermé : réduit à rien (les maillages montés après coup ne dépassent pas du dossier)
      const shut = ang / Math.PI < 0.04 ? 1e-4 : 1
      pop.current.scale.x = pop.current.scale.z = shut
    }
    fold.k = ang / Math.PI
    // replié sous la couverture : ses maillages sont masqués (rien ne dépasse du
    // dossier fermé) ; pendant qu'il se déplie, ceux qui sont garés sous le sol
    // (on garde leurs lumières compilées) aussi, sinon ils flottent à côté.
    // Les lumières restent (sinon les shaders recompilent).
    const state = fold.k < 0.04 ? 2 : fold.k < 1 ? 1 : 0
    if (state !== folded.current.on && base.current) {
      folded.current.list.forEach(([o, v]) => (o.visible = v))
      folded.current.list = []
      folded.current.on = state
      if (state) {
        const b = base.current
        b.updateWorldMatrix(true, true)
        const inv = new THREE.Matrix4().copy(b.matrixWorld).invert()
        const p = new THREE.Vector3()
        b.traverse((o) => {
          if (!((o as THREE.Mesh).isMesh || (o as THREE.Points).isPoints || (o as THREE.Line).isLine)) return
          if (state === 1 && p.setFromMatrixPosition(o.matrixWorld).applyMatrix4(inv).y > -3) return
          folded.current.list.push([o, o.visible])
          o.visible = false
        })
      }
    }
    introClip.constant = 1e4
    // halo bleu sous le socle : plus de sens sur le papier du dossier
    if (glowPlane.current) glowPlane.current.visible = false
    if (plinth.current) {
      plinth.current.visible = !lookingOut()
    }
  })

  const hit = (id: EvidenceId, node: React.ReactNode) => (
    <Hit id={id} hovered={hovered} focused={focused} onHover={onHover} onSelect={onSelect}>
      {node}
    </Hit>
  )

  return (
    <>
    {/* bureau et dossier (hors du diorama) : le diorama est collé à la page de gauche */}
    <IntroFolder />
    <BigDesk />
    {/* charnière du dossier : le diorama tourne avec la couverture (voir coverAngle) */}
    <group ref={pop} position={[SPINE_X, PHOTO_Y, 0]}>
    <group position={[-SPINE_X, -PHOTO_Y, 0]}>
    <group ref={base} name="diorama-base">
      {/* socle */}
      {/* corps laqué, liserés métal en haut et en bas, retrait sombre qui le
          fait flotter, halo bleu diffus au sol au lieu d'un trait */}
      {/* masqué quand on regarde par la fenêtre : il dépasse sous la vitre */}
      <group ref={plinth}>
      <Box size={[6.9, 0.5, 6.9]} color="#171a21" rough={0.45} metal={0.25} position={[0, -0.26, 0]} />
      <Box size={[6.95, 0.028, 6.95]} color="#6b717c" rough={0.3} metal={0.75} position={[0, -0.03, 0]} />
      <Box size={[6.95, 0.028, 6.95]} color="#6b717c" rough={0.3} metal={0.75} position={[0, -0.49, 0]} />
      <Box size={[6.55, 0.09, 6.55]} color="#07080b" rough={0.8} position={[0, -0.55, 0]} shadow={false} />
      <mesh ref={glowPlane} rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.594, 0]} raycast={() => null}>
        <planeGeometry args={[9.4, 9.4]} />
        <meshBasicMaterial map={baseGlow} transparent opacity={0.32} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
      </mesh>
      {/* plaque de laiton vissée sur la façade */}
      <group position={[0, -0.26, 3.45]}>
        <NamePlate engraving={plaque} />
      </group>
      </group>
      <Floor />

      {/* murs */}
      <Hinge delay={1.0} span="x" position={[0, 0, -3]}>
        {/* mur du fond : plâtre, plinthe, corniche (modèle Gemini) */}
        <BackWall />
        {/* pièce 3 : le tableau d'enquête */}
        {hit(
          "enquete",
          <group position={[-1.1, 1.95, 0.01]}>
            <Box size={[1.9, 1.2, 0.04]} color="#3b2512" position={[0, 0, 0]} />
            <mesh position={[0, 0, 0.021]} receiveShadow>
              <planeGeometry args={[1.82, 1.12]} />
              <meshStandardMaterial map={cork} roughness={0.95} />
            </mesh>
            {/* PIN de la clé USB chiffrée à l'encre invisible, en petit dans le coin (lampe UV) */}
            <UvDecal kind="text" text={USB_PIN} size={[0.3, 0.047]} position={[-0.71, 0.5, 0.023]} rotation={[0, 0, 0.03]} />
            <InvestigationBoard
              focused={focused === "enquete"}
              lang={props.lang}
              sub={focused === "enquete" ? props.sub : null}
              onSub={props.onSub}
              onArrive={props.onArrive}
            />
          </group>
        )}
        <Clock />
      </Hinge>
      <Hinge delay={1.2} span="z" position={[-3, 0, 0]}>
        {/* pas d'ombre portée : la lumière de la rue « passe » par la fenêtre */}
        <LeftWall />
        <Window reduced={reduced} onPeek={props.onPeek} />
      </Hinge>

      {/* mobilier et pièces */}
      <Drop delay={1.4} height={4}>
        <Desk onPeek={props.onPeek} />
        {/* les petits objets du grand bureau, à leur taille dans la maquette */}
        <group position={FOLDER_SPOT}>
          <DeskProps />
        </group>
        <MiniFolder />
        <Lamp reduced={reduced} />
        <Duck position={[1.02, 0.79, -2.8]} rotation={[0, -2.2, 0]} />
      </Drop>
      {/* coin gauche : portemanteau du détective et coffre-fort */}
      <Drop delay={2.0} height={3}>
        <CoatRack position={[-2.5, 0, 2.3]} rotation={[0, -Math.PI / 4, 0]} onPeek={props.onPeek} lang={props.lang} />
      </Drop>
      <Drop delay={1.7} height={4}>
        <Safe position={[-2.7, 0, 1.45]} onPeek={props.onPeek} lang={props.lang} />
      </Drop>
      <UvTraces />
      <Drop delay={1.75} height={3} spin={1.2}>
        {hit("projets", <Laptop />)}
      </Drop>
      <Drop delay={1.9} height={3}>
        <DriveKit onPeek={props.onPeek} />
      </Drop>
      <Drop delay={1.6} height={4}>
        {hit(
          "competences",
          <Server open={focused === "competences"} reduced={reduced} lang={props.lang} sub={focused === "competences" ? props.sub : null} onSub={props.onSub} />
        )}
      </Drop>
      <Drop delay={1.5} height={4}>
        {hit(
          "parcours",
          <Cabinet
            focused={focused === "parcours"}
            sub={focused === "parcours" ? props.sub : null}
            lang={props.lang}
            onSub={props.onSub}
            onArrive={props.onArrive}
          />
        )}
      </Drop>
      {/* plante dans le coin du fond, entre l'armoire et le bureau */}
      <Drop delay={1.7} height={3}>
        <Plant position={[-2.6, 0, -2.6]} rotation={[0, 0.6, 0]} scale={1.2} reduced={reduced} />
      </Drop>
      <Drop delay={1.85} height={2.5} spin={-2}>
        <Chair />
      </Drop>
      <Drop delay={2.1} height={2.5} spin={3}>
        {hit("profil", <Badge flipped={focused === "profil"} reduced={reduced} lang={props.lang} />)}
      </Drop>
      <Drop delay={2.2} height={2.5} spin={-3}>
        {hit("contact", <Phone reduced={reduced} still={focused === "contact"} />)}
      </Drop>
      <Drop delay={2.3} height={2.5}>
        <ForensicCase onPeek={props.onPeek} />
      </Drop>
      <Drop delay={2.45} height={2}>
        {[TAPE_A, TAPE_B, TAPE_C].map(([x, z]) => (
          <Stanchion key={x + "," + z} position={[x, 0, z]} h={0.75} />
        ))}
        {/* registre des pièces : porte-bloc accroché au poteau de devant */}
        <Registry onPeek={props.onPeek} onSelect={props.onSelect} onHover={props.onHover} />
      </Drop>
      {/* les poteaux posés, la rubalise se déroule de l'un à l'autre */}
      <Tape from={TAPE_A} to={TAPE_B} h={0.75} delay={2.95} />
      {/* double des clés pris dans le tiroir : il passe au premier plan, confettis */}
      <KeysTrophy />
      {/* téléphone : grandes zones de toucher autour des pièces */}
      <TouchTargets focused={focused} onHover={props.onHover} onSelect={props.onSelect} />
      {/* feuilles volantes : elles tombent en virevoltant une fois les meubles posés */}
      <Papers />
      {/* coupure de courant : la police scientifique passe inspecter */}
      <ForensicTeam />
      <Tape from={TAPE_B} to={TAPE_C} h={0.75} delay={3.5} />

      {EVIDENCE.map((ev, i) => (
        <Marker
          key={ev.id}
          id={ev.id}
          n={ev.n}
          at={ev.marker}
          index={i}
          active={hovered === ev.id || focused === ev.id}
          onHover={onHover}
          onSelect={onSelect}
        />
      ))}
      <UVScan focused={focused} />
      {/* la rue derrière la fenêtre (expérience complète) et le regard par la fenêtre */}
      {/* rien de ce groupe dans la miniature du mini-dossier (extérieur, poussière) */}
      <group name="no-mini">
      <StreetScene />
      <WindowTrip peek={props.peek} />
      {/* moins de particules sur téléphone : à cette taille d'écran elles grésillent */}
      <Dust count={isCompact() ? 30 : 70} />
      </group>
    </group>
    </group>
    </group>
    </>
  )
}

/* Préchauffage pendant l'écran de chargement, pour une intro fluide :
   1. polices chargées (les papiers des dossiers sont redessinés avec) ;
   2. tout est rendu visible le temps de compiler les shaders et les
      ombres (sinon chaque objet qui « tombe » fige une image en apparaissant) ;
   3. toutes les textures sont envoyées au GPU. Puis onReady. */
function Ready({ onReady, playing, t0 }: { onReady?: () => void; playing: boolean; t0: { current: number } }) {
  const { gl, scene, camera, clock } = useThree()
  const { reduced } = useContext(Ctx)
  // dev : accès au rendu depuis la console (mesures de perf)
  if (import.meta.env.DEV) (window as unknown as { __three?: unknown }).__three = { gl, scene, camera, clock }
  useEffect(() => {
    let cancelled = false
    performance.mark('cs:start')
    loadProgress(0.12)
    const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))
    ;(async () => {
      try {
        if (document.fonts) {
          await Promise.race([
            Promise.all(
              [
                "600 40px 'IBM Plex Sans Condensed'",
                "400 40px 'IBM Plex Sans Condensed'",
                "500 40px 'IBM Plex Mono'",
                "400 40px 'IBM Plex Serif'",
                "600 40px 'IBM Plex Serif'",
              ].map((f) => document.fonts.load(f))
            ),
            wait(2500),
          ])
        }
        performance.mark('cs:fonts')
        loadProgress(0.18)
        await wait(60) // laisse les textures se redessiner avec les bonnes polices
        // tous les groupes échelonnés doivent être montés avant de compiler
        const t0w = performance.now()
        const toMount = Math.max(1, stagger.pending)
        while ((stagger.pending > 0 || stagger.busy) && performance.now() - t0w < 8000) {
          loadProgress(0.18 + 0.22 * (1 - stagger.pending / toMount))
          await wait(30)
        }
        if (cancelled) return
        performance.mark('cs:mounted')
        loadProgress(0.4)
        // intro : la pièce sort de la page du dossier ; tout ce qui est sous le papier
        // est coupé. Plan posé une fois pour toutes (en changer le nombre recompilerait)
        applyIntroClip(scene, gl)
        // petites pièces (vis, touches, voyants…) : leur ombre est invisible à cette
        // échelle mais chaque lumière à ombres les redessine à chaque image
        scene.updateMatrixWorld(true)
        const ws = new THREE.Vector3()
        scene.traverse((o) => {
          const m = o as THREE.Mesh
          if (!m.isMesh || !m.castShadow || (m as THREE.InstancedMesh).isInstancedMesh) return
          const g = m.geometry
          if (!g.boundingSphere) g.computeBoundingSphere()
          m.getWorldScale(ws)
          if ((g.boundingSphere?.radius ?? 1) * Math.max(ws.x, ws.y, ws.z) < 0.035) m.castShadow = false
        })
        // lumières réellement éteintes au rendu (dans un groupe caché) : elles le
        // restent pendant la compilation, sinon le nombre de lumières diffère de
        // celui du rendu réel et chaque shader est recompilé au premier rendu
        // (en bloquant : ~55 programmes, 4 s)
        const darkLights: THREE.Object3D[] = []
        scene.traverse((o) => {
          if (!(o as THREE.Light).isLight || !o.visible) return
          for (let p = o.parent; p; p = p.parent)
            if (!p.visible) {
              darkLights.push(o)
              break
            }
        })
        const hidden: THREE.Object3D[] = []
        scene.traverse((o) => {
          if (!o.visible) {
            hidden.push(o)
            if (!(o as THREE.Light).isLight) o.visible = true
          }
        })
        darkLights.forEach((o) => (o.visible = false))
        // compilé comme au rendu réel : la scène passe toujours par la cible du
        // post-traitement (espace couleur linéaire). Compilée vers l'écran, chaque
        // shader serait à refaire pendant l'intro (gels de 100 à 300 ms)
        const rt = new THREE.WebGLRenderTarget(8, 8)
        // compilation lancée objet par objet (avec les lumières de la scène), par
        // paquets entrecoupés de pauses : la partie synchrone ne bloque plus d'un bloc
        const toCompile: THREE.Object3D[] = []
        scene.traverse((o) => {
          if ((o as THREE.Mesh).isMesh || (o as THREE.Points).isPoints) toCompile.push(o)
        })
        const pending: Promise<unknown>[] = []
        for (let i = 0; i < toCompile.length; i += 60) {
          loadProgress(0.4 + 0.16 * (i / toCompile.length))
          if (cancelled) return
          gl.setRenderTarget(rt)
          for (const o of toCompile.slice(i, i + 60)) pending.push(gl.compileAsync(o, camera, scene))
          gl.setRenderTarget(null)
          await new Promise((r) => setTimeout(r, 0))
        }
        // pendant que les shaders compilent (en parallèle, côté GPU), les textures
        // partent vers le GPU
        const yieldTex = () => new Promise<void>((r) => setTimeout(r, 0))
        const seen = new Set<THREE.Texture>()
        const texs: THREE.Texture[] = []
        scene.traverse((o) => {
          const m = (o as THREE.Mesh).material
          for (const mat of Array.isArray(m) ? m : m ? [m] : []) {
            for (const v of Object.values(mat)) {
              if (v instanceof THREE.Texture && !seen.has(v)) {
                seen.add(v)
                texs.push(v)
              }
            }
          }
        })
        for (let i = 0; i < texs.length; i += 6) {
          if (cancelled) return
          texs.slice(i, i + 6).forEach((tx) => gl.initTexture(tx))
          await yieldTex()
        }
        await Promise.all(pending)
        performance.mark('cs:compiled')
        loadProgress(0.62)
        if (cancelled) return
        // premier rendu (envoi des géométries, textures et passes d'ombre au GPU) :
        // découpé en petites tranches entrecoupées de pauses, pour ne pas bloquer
        // la page d'un coup (écran de chargement figé, mauvais score de blocage)
        hidden.forEach((o) => (o.visible = false))
        darkLights.forEach((o) => (o.visible = true))
        const yieldNow = () => new Promise<void>((r) => setTimeout(r, 0))
        const all: THREE.Object3D[] = []
        const drawables: THREE.Object3D[] = []
        scene.traverse((o) => {
          all.push(o)
          if ((o as THREE.Mesh).isMesh || (o as THREE.Points).isPoints) drawables.push(o)
        })
        const BATCH = 70
        for (let i = 0; i < drawables.length; i += BATCH) {
          loadProgress(0.62 + 0.36 * (i / drawables.length))
          if (cancelled) return
          const batch = new Set(drawables.slice(i, i + BATCH))
          const vis = all.map((o) => o.visible)
          const cull = all.map((o) => o.frustumCulled)
          for (const o of all) {
            // les lumières gardent leur état : une lumière masquée (lumière d'appoint)
            // rallumée ici changerait le nombre de lumières, donc tous les shaders
            if ((o as THREE.Light).isLight) continue
            const draw = (o as THREE.Mesh).isMesh || (o as THREE.Points).isPoints
            o.visible = !draw || batch.has(o)
            if (batch.has(o)) o.frustumCulled = false
          }
          gl.setRenderTarget(rt)
          gl.shadowMap.needsUpdate = true
          gl.render(scene, camera)
          gl.setRenderTarget(null)
          all.forEach((o, k) => {
            o.visible = vis[k]
            o.frustumCulled = cull[k]
          })
          await yieldNow()
        }
        rt.dispose()
        performance.mark('cs:rendered')
      } catch {
        /* au pire : intro un peu moins fluide */
      }
      performance.mark('cs:ready')
      loadProgress(1)
      if (!cancelled) onReady?.()
    })()
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  // départ de l'intro : quelques images après la fin du chargement (les premières
  // sont les plus lentes), décalé du temps que l'écran de chargement met à
  // s'effacer (≈ 0,9 s) : sinon le début du parquet tombe derrière lui
  const warmFrames = useRef(0)
  useFrame(({ clock }) => {
    if (!playing || t0.current !== Infinity) return
    // l'intro (montage, fiche qui tombe, zoom dans la photo) se joue par-dessus :
    // la pièce est déjà assemblée quand on y arrive
    if (++warmFrames.current >= 3) {
      const now = clock.elapsedTime
      t0.current = now - 60
      // la fin de la chute reprend la vidéo là où elle en est (déjà posé si elle est
      // finie ou passée) ; puis le diorama sort de la photo (mouvements réduits : déjà fait)
      const vt = introSync.videoTime?.() ?? (introSync.skipped ? INTRO_END + 1 : 0)
      popupState.fall = reduced ? -1e4 : now - vt
      popupState.start = reduced ? -100 : Math.max(now + 0.15, popupState.fall + INTRO_END)
    }
  })
  return null
}

export default function CrimeScene(props: CrimeSceneProps) {
  const t0 = useRef(props.reduced ? 0 : Infinity)
  const mobile = isCompact()
  // téléphones : écrans à 2-3x, on monte la définition (net) sans dépasser 2 ;
  // si ça rame, on redescend par paliers au lieu de tomber d'un coup à 1
  const dprMax = mobile ? Math.min(2, Math.max(1.5, window.devicePixelRatio || 1)) : 1.5
  const dprMin = mobile ? 1.3 : 1
  // définition plafonnée, et abaissée si la machine n'arrive pas à suivre
  const [dpr, setDpr] = useState(dprMax)
  useEffect(() => {
    document.body.style.cursor = props.hovered ? "pointer" : ""
    return () => {
      document.body.style.cursor = ""
    }
  }, [props.hovered])

  return (
    <Canvas
      shadows="percentage"
      dpr={dpr}
      // pas d'images pendant le chargement (le canvas est sous l'écran de chargement) :
      // la scène se monte par tranches sans rien compiler ni dessiner, le
      // préchauffage s'occupe de tout d'un coup, puis l'intro démarre
      frameloop={props.playing ? "always" : "never"}
      camera={{ fov: 30, near: 0.1, far: 80, position: [20, 18, 20] }}
      gl={{ antialias: true, powerPreference: "high-performance" }}
      // téléphones : écrans plus petits et souvent moins lumineux, la pièce y paraissait trop sombre
      onCreated={({ gl, raycaster }) => {
        gl.toneMappingExposure = mobile ? 1.4 : 1
        // les détails trop petits à l'écran sont retirés du calque de rendu (SmallCull) :
        // le pointeur, lui, continue de tout voir
        raycaster.layers.enableAll()
        // contrôle d'erreurs des shaders (getProgramInfoLog) : ~70 ms par programme,
        // en bloquant, soit 3 à 4 s de chargement ; on ne le garde qu'en développement
        gl.debug.checkShaderErrors = import.meta.env.DEV
      }}
      onPointerMissed={() => {
        props.onHover(null)
        if (props.focused) props.onBack?.()
        else if (fx.noteOut) return
        else if (props.peek) props.onPeek(null)
      }}
    >
      <Ctx.Provider value={{ reduced: props.reduced, t0 }}>
        <color attach="background" args={["#06070a"]} />
        <fog attach="fog" args={["#06070a", 20, 42]} />
        <PerformanceMonitor
          onDecline={() => setDpr((d) => Math.max(dprMin, +(d - 0.25).toFixed(2)))}
          onIncline={() => setDpr((d) => Math.min(dprMax, +(d + 0.25).toFixed(2)))}
        />
        <Rig focused={props.focused} sub={props.sub} peek={props.peek} />
        <Lights focused={props.focused} peek={props.peek} />
        <SmallCull />
        <Selection>
          <EffectComposer multisampling={mobile ? 0 : 2} autoClear={false}>
            <Outline blur visibleEdgeColor={0xffd43b} hiddenEdgeColor={0xffd43b} edgeStrength={6} width={1200} />
            <Bloom mipmapBlur luminanceThreshold={1} luminanceSmoothing={0.2} intensity={0.9} />
            {/* grain : sur un petit écran il se lit comme du bruit, on l'enlève */}
            <Noise opacity={mobile ? 0 : 0.045} />
            <IntroVignette mobile={mobile} />
          </EffectComposer>
          <Diorama {...props} />
        </Selection>
        <PortalTracker />
        <Ready onReady={props.onReady} playing={props.playing} t0={t0} />
      </Ctx.Provider>
    </Canvas>
  )
}
