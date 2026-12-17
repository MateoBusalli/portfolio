/* Scène de crime DFIR en diorama. Tout est procédural (géométries +
   textures canvas). Chargée en lazy depuis la page d'accueil.
   Pas de drei <Html> (son démontage casse au changement de route) :
   l'interface vit dans le DOM, à côté du canvas. */
import { useContext, useEffect, useMemo, useRef, useState } from "react"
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
import * as THREE from "three"
import { EVIDENCE, evidenceById, type EvidenceId } from "./evidence"
import { anchorRef, anchors, FOLDER_READ, isFramed, PEEKS, PHONE_SCREEN_RADIUS, portalEls, PORTALS, quadMatrix, RACK_UNIT, SURFACES } from "./portals"
import { PROFILE, SKILL_GROUPS } from "@/data/portfolio"
import { clickable, CoatRack, Duck, Mug, Outlined, Safe, UvTraces } from "./Extras"
import { Box, Ctx, Cyl, type V3 } from "./primitives"
import { findEgg, fx } from "./eggs"
import { cabinetFolders, folderDoc, INVESTIGATION_FOLDER, investigationDoc, type CabinetFolder, type FolderDoc } from "./cabinet"
import {
  badgeBackInfoTexture,
  badgeTexture,
  corkboardTexture,
  boardForumTexture,
  boardHeaderTexture,
  boardNoteTexture,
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
  plaqueTexture,
  rackUnitTextures,
  rng,
  screenTexture,
  tapeTexture,
  wallTexture,
  woodTexture,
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
  useFrame(({ clock }) => {
    const g = inner.current
    if (!g) return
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
    g.position.y = (1 - e) * height
    g.rotation.y = (1 - easeOutCubic(p)) * spin
  })
  return (
    <group {...props}>
      <group ref={inner}>
        {children}
      </group>
    </group>
  )
}

/* Mur qui se déplie comme un livre pop-up */
function Hinge({
  delay,
  axis,
  children,
  ...props
}: { delay: number; axis: "x" | "z"; children: React.ReactNode } & ThreeElements["group"]) {
  const ref = useRef<THREE.Group>(null)
  const progress = useProgress(delay, 1.1)
  useFrame(({ clock }) => {
    if (!ref.current) return
    const e = easeOutBack(progress(clock.elapsedTime))
    const a = (1 - e) * (Math.PI / 2)
    if (axis === "x") ref.current.rotation.x = -a
    else ref.current.rotation.z = a
  })
  return (
    <group ref={ref} {...props}>
      {children}
    </group>
  )
}

/* ─── Primitives ───────────────────────────────────────────── */




function Paper({ seed, ...props }: { seed: number } & ThreeElements["mesh"]) {
  const r = rng(seed)
  return (
    <mesh
      receiveShadow
      rotation={[-Math.PI / 2, 0, r() * Math.PI * 2]}
      {...props}
    >
      <planeGeometry args={[0.21, 0.29]} />
      <meshStandardMaterial
        color={r() > 0.3 ? "#ece8de" : "#f3e7a8"}
        roughness={0.95}
        side={THREE.DoubleSide}
      />
    </mesh>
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

function Laptop() {
  const screen = useMemo(() => screenTexture(), [])
  const last = useRef(0)
  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    if (t - last.current > 0.12) {
      last.current = t
      if (Math.random() < 0.35) screen.tick()
      screen.update(t)
    }
  })
  return (
    <group position={[0.15, 0.79, -2.35]} rotation={[0, -0.18, 0]}>
      <Box size={[0.62, 0.025, 0.42]} color="#2b2e34" metal={0.6} rough={0.35} position={[0, 0.0125, 0]} />
      <Box size={[0.54, 0.004, 0.2]} color="#121418" position={[0, 0.027, -0.04]} shadow={false} />
      <group position={[0, 0.025, -0.21]} rotation={[-0.32, 0, 0]}>
        <Box size={[0.62, 0.4, 0.018]} color="#2b2e34" metal={0.6} rough={0.35} position={[0, 0.2, 0]} />
        <mesh ref={anchorRef("projets")} position={[0, 0.205, 0.0101]}>
          <planeGeometry args={[0.57, 0.355]} />
          <meshStandardMaterial
            map={screen.tex}
            emissiveMap={screen.tex}
            emissive="#ffffff"
            emissiveIntensity={1.7}
            toneMapped={false}
          />
        </mesh>
      </group>
    </group>
  )
}

function DriveKit() {
  const led = useRef<THREE.MeshStandardMaterial>(null)
  useFrame(({ clock }) => {
    if (led.current)
      led.current.emissiveIntensity = Math.random() < 0.5 + Math.sin(clock.elapsedTime * 9) * 0.3 ? 6 : 0.3
  })
  const cable = useMemo(
    () =>
      new THREE.TubeGeometry(
        new THREE.CatmullRomCurve3([
          new THREE.Vector3(1.12, 0.82, -2.2),
          new THREE.Vector3(0.85, 0.8, -2.05),
          new THREE.Vector3(0.6, 0.8, -2.25),
          new THREE.Vector3(0.45, 0.81, -2.3),
        ]),
        24,
        0.008,
        6
      ),
    []
  )
  const sealTex = useMemo(() => labelTexture(["SCELLÉ 03", "HDD 2 To"], "#f3f0e6", "#b01c1c"), [])
  return (
    <group>
      <mesh geometry={cable} castShadow>
        <meshStandardMaterial color="#111" roughness={0.5} />
      </mesh>
      <group position={[1.25, 0.79, -2.2]} rotation={[0, 0.3, 0]}>
        <Box size={[0.16, 0.05, 0.12]} color="#5a6069" metal={0.5} rough={0.4} position={[-0.05, 0.025, 0]} />
        <mesh position={[0.0, 0.052, 0.04]}>
          <sphereGeometry args={[0.008, 8, 8]} />
          <meshStandardMaterial ref={led} color="#22ff66" emissive="#22ff66" emissiveIntensity={4} toneMapped={false} />
        </mesh>
        <Box size={[0.13, 0.03, 0.19]} color="#16181c" rough={0.5} position={[0.13, 0.015, 0.02]} />
        <mesh position={[0.13, 0.031, 0.02]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[0.1, 0.05]} />
          <meshStandardMaterial map={sealTex} roughness={0.9} />
        </mesh>
      </group>
    </group>
  )
}

function RackUnit({
  index,
  title,
  items,
  open,
  selected,
  onPick,
}: {
  index: number
  title: string
  items: string[]
  open: { current: number }
  selected: boolean
  onPick: () => void
}) {
  const group = useRef<THREE.Group>(null)
  const led = useRef<THREE.MeshStandardMaterial>(null)
  const face = useRef<THREE.MeshStandardMaterial>(null)
  const pull = useRef(0)
  const [hover, setHover] = useState(false)
  const tex = useMemo(() => rackUnitTextures(title, items, index), [title, items, index])
  useEffect(() => () => {
    tex.map.dispose()
    tex.emissive.dispose()
  }, [tex])
  useFrame(({ clock }, dt) => {
    const g = group.current
    if (!g) return
    const a = open.current
    // sortie échelonnée à l'ouverture de la porte, puis tiré davantage si sélectionné
    const base = easeOutBack(clamp01(a * 2.4 - 0.9 - index * 0.22)) * 0.155
    const extra = selected ? 0.16 : hover && a > 0.9 ? 0.035 : 0
    pull.current = THREE.MathUtils.damp(pull.current, extra, 7, dt)
    g.position.z = 0.2 + base + pull.current
    // la LED passe de l'orange au vert au démarrage du tiroir
    const booted = a * 2.4 - 1.2 - index * 0.22 > 0
    if (led.current) {
      led.current.color.set(booted ? "#3bff8a" : "#ffb000")
      led.current.emissive.set(booted ? "#3bff8a" : "#ffb000")
      led.current.emissiveIntensity = Math.sin(clock.elapsedTime * 7 + index * 2) > -0.3 ? 6 : 1.5
    }
    if (face.current) face.current.emissiveIntensity = booted ? (selected || hover ? 0.9 : 0.75) : 0.12
  })
  return (
    <group
      ref={group}
      position={[0, 0.96 - index * 0.255, 0.2]}
      onPointerOver={(e: ThreeEvent<PointerEvent>) => {
        if (open.current < 0.9) return
        e.stopPropagation()
        setHover(true)
        document.body.style.cursor = "pointer"
      }}
      onPointerOut={() => {
        setHover(false)
        document.body.style.cursor = ""
      }}
      onClick={(e: ThreeEvent<MouseEvent>) => {
        if (open.current < 0.9 || e.delta > 6) return
        e.stopPropagation()
        onPick()
      }}
    >
      <Box size={[0.4, 0.22, 0.3]} color="#23262d" metal={0.6} rough={0.35} />
      <mesh ref={anchorRef(`unit-${index}`)} position={[0, 0, 0.151]} receiveShadow>
        <planeGeometry args={[0.4, 0.22]} />
        <meshStandardMaterial
          ref={face}
          map={tex.map}
          emissiveMap={tex.emissive}
          emissive="#ffffff"
          emissiveIntensity={0.15}
          metalness={0.55}
          roughness={0.4}
        />
      </mesh>
      <mesh position={[-0.172, 0.081, 0.156]}>
        <sphereGeometry args={[0.007, 10, 10]} />
        <meshStandardMaterial ref={led} color="#ffb000" emissive="#ffb000" emissiveIntensity={4} toneMapped={false} />
      </mesh>
    </group>
  )
}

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
  const amount = useRef(0)
  const r = useMemo(() => rng(42), [])
  const grid = useMemo(() => {
    const out: { p: V3; c: string }[] = []
    for (let row = 0; row < 8; row++)
      for (let col = 0; col < 4; col++)
        out.push({
          p: [0.105 + col * 0.08, 0.25 + row * 0.1, 0.012],
          c: r() > 0.8 ? "#ff3b3b" : r() > 0.4 ? "#3bff8a" : "#3bb5ff",
        })
    return out
  }, [r])
  const tag = useMemo(() => labelTexture(["SCELLÉ 05", "SRV-SOC-01"], "#f3f0e6", "#b01c1c"), [])
  const groups = useMemo(() => SKILL_GROUPS.map((g) => ({ id: g.id, title: g.title[lang], items: g.items[lang] })), [lang])
  useFrame(({ clock }, dt) => {
    const t = clock.elapsedTime
    amount.current = reduced ? (open ? 1 : 0) : THREE.MathUtils.damp(amount.current, open ? 1 : 0, open ? 1.8 : 4, dt)
    const a = amount.current
    if (door.current) door.current.rotation.y = -easeOutCubic(clamp01(a * 2.2)) * 1.95
    // baladeuse de l'enquêteur : éclaire la façade quand on inspecte
    if (work.current) work.current.intensity = a * 1.6
    leds.current.forEach((m, i) => {
      if (m) m.emissiveIntensity = Math.sin(t * (3 + (i % 5)) + i * 1.7) > 0.2 ? 5 : 0.2
    })
  })
  return (
    <group position={[2.35, 0, -2.3]} rotation={[0, -0.25, 0]}>
      {/* caisson ouvert à l'avant */}
      <Box size={[0.45, 0.04, 0.7]} color="#14161a" metal={0.4} rough={0.45} position={[0, 1.18, 0]} />
      <Box size={[0.45, 0.06, 0.7]} color="#14161a" metal={0.4} rough={0.45} position={[0, 0.03, 0]} />
      <Box size={[0.02, 1.2, 0.7]} color="#14161a" metal={0.4} rough={0.45} position={[-0.215, 0.6, 0]} />
      <Box size={[0.02, 1.2, 0.7]} color="#14161a" metal={0.4} rough={0.45} position={[0.215, 0.6, 0]} />
      <Box size={[0.45, 1.2, 0.02]} color="#08090b" position={[0, 0.6, -0.34]} />
      {groups.map((g, i) => (
        <RackUnit
          key={g.id}
          index={i}
          title={g.title}
          items={g.items}
          open={amount}
          selected={sub === i}
          onPick={() => onSub(sub === i ? null : i)}
        />
      ))}
      {/* surface de cadrage de la baie entière */}
      <mesh ref={anchorRef("competences")} position={[0, 0.6, 0.508]} visible={false} raycast={() => null}>
        <planeGeometry args={[0.41, 1.05]} />
        <meshBasicMaterial />
      </mesh>
      <pointLight ref={work} position={[0.05, 0.65, 1.7]} color="#e8eeff" intensity={0} distance={3.2} decay={1.2} />
      {/* porte (charnière à gauche) avec ses LED */}
      <group ref={door} position={[-0.225, 0, 0.35]}>
        <Box size={[0.45, 1.2, 0.02]} color="#191c21" metal={0.5} rough={0.4} position={[0.225, 0.6, 0]} />
        {[0.15, 0.4, 0.65, 0.9].map((y) => (
          <Box key={y} size={[0.4, 0.008, 0.01]} color="#2c3038" position={[0.225, y, 0.012]} shadow={false} />
        ))}
        {grid.map((l, i) => (
          <mesh key={i} position={l.p}>
            <boxGeometry args={[0.025, 0.012, 0.004]} />
            <meshStandardMaterial
              ref={(m) => {
                if (m) leds.current[i] = m
              }}
              color={l.c}
              emissive={l.c}
              emissiveIntensity={3}
              toneMapped={false}
            />
          </mesh>
        ))}
        <mesh position={[0.375, 1.05, 0.015]} rotation={[0, 0, 0.12]}>
          <planeGeometry args={[0.16, 0.08]} />
          <meshStandardMaterial map={tag} side={THREE.DoubleSide} />
        </mesh>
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
      const geo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([end, out, mid, table[0], table[1], table[2], table[3], table[4]]), 56, 0.0055, 6)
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
        {/* fente + pince métallique reliée au cordon */}
        {[0.0013, -0.0013].map((y) => (
          <mesh key={y} position={[0, y, -0.106]} rotation={[y > 0 ? -Math.PI / 2 : Math.PI / 2, 0, 0]}>
            <planeGeometry args={[0.034, 0.007]} />
            <meshStandardMaterial color="#111" roughness={0.6} />
          </mesh>
        ))}
        <Box size={[0.016, 0.004, 0.028]} color="#c4c8ce" metal={0.5} rough={0.35} position={[0, 0, -0.116]} />
        {/* anneau couché : le cordon passe dedans */}
        <mesh position={[0, 0, -0.137]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.008, 0.0018, 8, 20]} />
          <meshStandardMaterial color="#c4c8ce" metalness={0.5} roughness={0.35} />
        </mesh>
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
      <mesh ref={strap} castShadow>
        <bufferGeometry />
        <meshStandardMaterial color="#1d3a8a" roughness={0.8} />
      </mesh>
      <pointLight ref={work} position={[0, 0.5, 0.15]} color="#fff6e6" intensity={0} distance={1.4} decay={1.2} />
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
  const drawer = useRef<THREE.Group>(null)
  const lamp = useRef<THREE.PointLight>(null)
  const progress = useProgress(2.2, 0.8)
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
  useFrame(({ clock }, dt) => {
    if (drawer.current)
      drawer.current.position.x = 0.32 + easeOutBack(progress(clock.elapsedTime)) * 0.6
    if (lamp.current) lamp.current.intensity = THREE.MathUtils.damp(lamp.current.intensity, focused && sub !== null ? 0.9 : 0, 3, dt)
  })
  useEffect(() => {
    if (!focused) setHover(null)
  }, [focused])
  useEffect(() => {
    document.body.style.cursor = focused && sub === null && hover !== null ? "pointer" : ""
  }, [focused, hover, sub])
  return (
    <group position={[-2.62, 0, -1.3]}>
      <Box size={[0.62, 1.32, 0.56]} color="#59606b" metal={0.55} rough={0.45} position={[0, 0.66, 0]} />
      {[0.3, 0.72].map((y) => (
        <group key={y}>
          <Box size={[0.01, 0.38, 0.5]} color="#66707c" metal={0.6} rough={0.4} position={[0.315, y, 0]} />
          <Box size={[0.03, 0.025, 0.14]} color="#c9ccd2" metal={0.9} rough={0.2} position={[0.335, y + 0.1, 0]} />
        </group>
      ))}
      {/* double page du dossier ouvert : cadrage caméra + surface du DOM */}
      <mesh ref={anchorRef("folder-read")} position={READ_POS} quaternion={readQuat} raycast={() => null}>
        <planeGeometry args={[0.1, 0.1]} />
        <meshBasicMaterial visible={false} />
      </mesh>
      <pointLight ref={lamp} position={READ_POS.clone().addScaledVector(READ_NORMAL, 0.6)} color="#fff3e0" intensity={0} distance={1.6} decay={1.4} />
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
        {/* caisson creux : fond, flancs, arrière, façade */}
        <Box size={[0.66, 0.012, 0.5]} color="#3a4048" metal={0.5} rough={0.6} position={[-0.33, -0.144, 0]} />
        {[-0.244, 0.244].map((z) => (
          <Box key={z} size={[0.66, 0.3, 0.012]} color="#4b525c" metal={0.5} rough={0.5} position={[-0.33, 0, z]} />
        ))}
        <Box size={[0.012, 0.3, 0.5]} color="#4b525c" metal={0.5} rough={0.5} position={[-0.654, 0, 0]} />
        <Box size={[0.02, 0.36, 0.52]} color="#66707c" metal={0.6} rough={0.4} position={[0.0, 0, 0]} />
        <Box size={[0.03, 0.025, 0.14]} color="#c9ccd2" metal={0.9} rough={0.2} position={[0.02, 0.1, 0]} />
        {[-0.238, 0.238].map((z) => (
          <Box key={z} size={[0.62, 0.01, 0.014]} color="#9aa0a8" metal={0.8} rough={0.3} position={[-0.33, 0.155, z]} />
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
        <mesh ref={anchorRef("parcours")} position={[-0.3, 0.12, 0]} quaternion={anchorQuat} raycast={() => null}>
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
  const pages = useMemo(() => folderPagesTextures(doc, i), [doc, i])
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
  const sticker = useMemo(() => folderStickerTexture(f.code, f.title, f.date), [f.code, f.title, f.date])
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
    g.position.lerpVectors(tmp.raised, tmp.book, b)
    g.quaternion.slerpQuaternions(rest.quat, tmp.bookQ, b)

    const o = easeInOutCubic(open.current)
    if (front.current) front.current.rotation.x = THREE.MathUtils.lerp(0.06, Math.PI, o)
    if (back.current) back.current.rotation.x = THREE.MathUtils.lerp(-0.04, 0, b)
  })
  return (
    <group ref={ref} position={rest.pos} quaternion={rest.quat}>
      {/* zones de prise : l'onglet (prioritaire, jamais masqué car décalé) */}
      <mesh position={[tabX, 0.168, 0]} userData={{ folderTab: i }}>
        <boxGeometry args={[0.12, 0.06, 0.02]} />
        <meshBasicMaterial visible={false} />
      </mesh>
      {/* corps du dossier (priorité plus faible que les onglets) */}
      <mesh position={[0, 0, 0]} userData={{ folderBody: i }}>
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
                    window.history.pushState({}, "", b.href)
                    window.dispatchEvent(new PopStateEvent("popstate"))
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

function Desk() {
  return (
    <group>
      <Box size={[2.5, 0.06, 0.95]} color="#3b2b20" rough={0.55} position={[0.6, 0.76, -2.45]} />
      {([[-0.6, -2.05], [1.8, -2.05], [-0.6, -2.85], [1.8, -2.85]] as const).map(([x, z]) => (
        <Box key={`${x}${z}`} size={[0.05, 0.73, 0.05]} color="#222" metal={0.7} rough={0.3} position={[x, 0.365, z]} />
      ))}
      {/* tasse */}
      <Mug position={[-0.42, 0.79, -2.72]} />
      <Paper seed={1} position={[-0.4, 0.792, -2.4]} />
      <Paper seed={2} position={[0.85, 0.793, -2.6]} />
      <Paper seed={9} position={[0.95, 0.794, -2.48]} />
    </group>
  )
}

/* Tige entre deux points */
function Rod({ from, to, r = 0.012, color = "#1b1b1b" }: { from: V3; to: V3; r?: number; color?: string }) {
  const { pos, quat, len } = useMemo(() => {
    const a = new THREE.Vector3(...from)
    const b = new THREE.Vector3(...to)
    const dir = b.clone().sub(a)
    return {
      pos: a.clone().add(b).multiplyScalar(0.5),
      quat: new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize()),
      len: dir.length(),
    }
  }, [from, to])
  return (
    <mesh position={pos} quaternion={quat} castShadow>
      <cylinderGeometry args={[r, r, len, 12]} />
      <meshStandardMaterial color={color} metalness={0.6} roughness={0.35} />
    </mesh>
  )
}

function Lamp({ reduced }: { reduced: boolean }) {
  const light = useRef<THREE.PointLight>(null)
  const bulb = useRef<THREE.MeshStandardMaterial>(null)
  // base → coude → tête ; l'abat-jour vise le plateau, vers l'avant du bureau
  const elbow: V3 = [0.02, 0.42, -0.04]
  const head: V3 = [-0.2, 0.5, 0.2]
  const shadeQuat = useMemo(
    () =>
      new THREE.Quaternion().setFromUnitVectors(
        new THREE.Vector3(0, -1, 0),
        new THREE.Vector3(-0.25, -1, 0.35).normalize()
      ),
    []
  )
  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    // grésillement occasionnel
    const flick = !reduced && t % 7 > 6.4 && Math.random() < 0.5 ? 0.15 : 1
    const power = 1 - fx.b
    if (light.current) light.current.intensity = 3.2 * flick * power
    if (bulb.current) bulb.current.emissiveIntensity = 4 * flick * power
  })
  return (
    <group position={[1.75, 0.79, -2.7]}>
      <Cyl r={0.09} h={0.03} color="#1b1b1b" metal={0.6} rough={0.3} position={[0, 0.015, 0]} />
      <Rod from={[0, 0.03, 0]} to={elbow} />
      <mesh position={elbow}>
        <sphereGeometry args={[0.02, 12, 12]} />
        <meshStandardMaterial color="#1b1b1b" metalness={0.6} roughness={0.35} />
      </mesh>
      <Rod from={elbow} to={head} />
      <group position={head} quaternion={shadeQuat}>
        {/* cône : sommet en haut, ouverture vers le bas (axe local -y) */}
        <mesh position={[0, -0.06, 0]} castShadow>
          <coneGeometry args={[0.1, 0.16, 28, 1, true]} />
          <meshStandardMaterial color="#1f3b2a" metalness={0.4} roughness={0.4} side={THREE.DoubleSide} />
        </mesh>
        <mesh position={[0, 0.03, 0]}>
          <sphereGeometry args={[0.025, 12, 12]} />
          <meshStandardMaterial color="#1f3b2a" metalness={0.4} roughness={0.4} />
        </mesh>
        <mesh position={[0, -0.09, 0]}>
          <sphereGeometry args={[0.03, 12, 12]} />
          <meshStandardMaterial ref={bulb} color="#ffd59a" emissive="#ffb35a" emissiveIntensity={4} toneMapped={false} />
        </mesh>
        <pointLight ref={light} position={[0, -0.22, 0]} color="#ffb867" intensity={3.2} distance={5} decay={1.6} castShadow shadow-mapSize={[512, 512]} shadow-bias={-0.002} />
      </group>
    </group>
  )
}

function Chair() {
  return (
    <group position={[0.45, 0.27, -1.15]} rotation={[0, 0.7, 1.42]}>
      <Box size={[0.5, 0.08, 0.5]} color="#1c1d22" rough={0.8} position={[0, 0, 0]} />
      <Box size={[0.5, 0.6, 0.07]} color="#1c1d22" rough={0.8} position={[0, 0.36, -0.24]} rotation={[-0.15, 0, 0]} />
      <Cyl r={0.025} h={0.4} color="#555" metal={0.8} rough={0.3} position={[0, -0.24, 0]} />
      {[0, 1, 2, 3, 4].map((i) => (
        <Box
          key={i}
          size={[0.3, 0.03, 0.04]}
          color="#333"
          metal={0.6}
          position={[Math.cos((i / 5) * Math.PI * 2) * 0.15, -0.44, Math.sin((i / 5) * Math.PI * 2) * 0.15]}
          rotation={[0, -(i / 5) * Math.PI * 2, 0]}
        />
      ))}
    </group>
  )
}

function Clock() {
  const tex = useMemo(() => {
    const canvas = document.createElement("canvas")
    canvas.width = canvas.height = 256
    const c = canvas.getContext("2d")!
    c.fillStyle = "#efece4"
    c.beginPath()
    c.arc(128, 128, 124, 0, Math.PI * 2)
    c.fill()
    c.strokeStyle = "#111"
    c.lineWidth = 8
    c.stroke()
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2
      c.fillStyle = "#111"
      c.fillRect(128 + Math.cos(a) * 100 - 4, 128 + Math.sin(a) * 100 - 4, 8, 8)
    }
    // 03:14, l'heure de l'incident
    const hand = (a: number, len: number, w: number) => {
      c.lineWidth = w
      c.beginPath()
      c.moveTo(128, 128)
      c.lineTo(128 + Math.sin(a) * len, 128 - Math.cos(a) * len)
      c.stroke()
    }
    // les aiguilles sont des objets 3D (elles tournent au clic)
    void hand
    const t = new THREE.CanvasTexture(canvas)
    t.colorSpace = THREE.SRGBColorSpace
    return t
  }, [])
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
      <mesh>
        <circleGeometry args={[0.22, 32]} />
        <meshStandardMaterial map={tex} roughness={0.5} />
      </mesh>
      <group ref={hourH} position={[0, 0, 0.006]}>
        <mesh position={[0, 0.026, 0]}>
          <planeGeometry args={[0.018, 0.07]} />
          <meshStandardMaterial color="#111" />
        </mesh>
      </group>
      <group ref={minH} position={[0, 0, 0.008]}>
        <mesh position={[0, 0.042, 0]}>
          <planeGeometry args={[0.011, 0.1]} />
          <meshStandardMaterial color="#111" />
        </mesh>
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

function Window({ reduced }: { reduced: boolean }) {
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
  const tape = useMemo(() => tapeTexture(), [])
  useEffect(() => {
    if (beam.current && tgt.current) beam.current.target = tgt.current
  }, [])
  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    const u = t % 0.42
    const l = reduced ? 0.35 : flash3(u)
    const r = reduced ? 0 : flash3(u - 0.21)
    const on = Math.max(l, r) * (1 + fx.b * 1.3)
    const side = u < 0.21 ? -1 : 1
    if (beam.current) {
      // feu gauche ou droit de la rampe (dans la rue, à 2,5 m du mur)
      beam.current.position.x = side * 0.85
      beam.current.intensity = 90 * on
    }
    if (wash.current) wash.current.intensity = 1.4 * on
    // halo sur le mur autour de la fenêtre, décalé du côté opposé au feu
    if (halo.current) {
      halo.current.position.x = -side * 0.55
      halo.current.intensity = 7 * on
    }
    // lumière renvoyée par la tache au sol : armoire, mur du fond, côtés
    if (bounce.current) {
      bounce.current.position.x = -side * 1.1
      bounce.current.intensity = 10 * on
    }
    if (glassL.current) glassL.current.emissiveIntensity = 0.06 + 1.5 * (l + 0.5 * r)
    if (glassR.current) glassR.current.emissiveIntensity = 0.06 + 1.5 * (r + 0.5 * l)
  })
  const W = 1.34
  const slats = 11
  return (
    <group position={[0.02, 1.65, 0.6]} rotation={[0, Math.PI / 2, 0]} {...clickable(() => findEgg("window"))}>
      {/* deux vantaux : chacun s'allume avec son côté de la rampe */}
      <mesh position={[-0.35, 0, 0]}>
        <planeGeometry args={[0.7, 1.15]} />
        <meshStandardMaterial ref={glassL} color="#05070c" emissive="#2f5bff" emissiveIntensity={0.1} toneMapped={false} />
      </mesh>
      <mesh position={[0.35, 0, 0]}>
        <planeGeometry args={[0.7, 1.15]} />
        <meshStandardMaterial ref={glassR} color="#05070c" emissive="#3d6bff" emissiveIntensity={0.1} toneMapped={false} />
      </mesh>
      {/* cadre + croisillons */}
      <Box size={[1.5, 0.06, 0.06]} color="#cfd3d8" position={[0, 0.6, 0.02]} />
      <Box size={[1.5, 0.08, 0.14]} color="#cfd3d8" position={[0, -0.6, 0.05]} />
      <Box size={[0.06, 1.25, 0.06]} color="#cfd3d8" position={[-0.72, 0, 0.02]} />
      <Box size={[0.06, 1.25, 0.06]} color="#cfd3d8" position={[0.72, 0, 0.02]} />
      <Box size={[0.04, 1.15, 0.04]} color="#cfd3d8" position={[0, 0, 0.012]} />
      {/* store vénitien dans l'embrasure : caisson, lames, cordons */}
      <Box size={[W + 0.02, 0.04, 0.04]} color="#b9bdc2" position={[0, 0.545, 0.03]} />
      {[-0.45, 0.45].map((x) => (
        <Box key={x} size={[0.004, 0.5, 0.004]} color="#e6e2d8" shadow={false} position={[x, 0.29, 0.03]} />
      ))}
      {Array.from({ length: slats }).map((_, i) => {
        const y = 0.5 - i * 0.045
        // les 4 dernières lames ont lâché à gauche : elles pendent depuis la droite
        const fallen = i >= slats - 4
        const a = fallen ? 0.1 + (i - (slats - 4)) * 0.09 : 0
        return (
          <group key={i} position={[W / 2, y, 0.03]} rotation={[0, 0, a]}>
            <Box size={[W, 0.008, 0.03]} color="#c4c8cd" rough={0.5} position={[-W / 2, 0, 0]} rotation={[fallen ? 0.2 : 0.55, 0, 0]} />
          </group>
        )
      })}
      {/* rubalise en X */}
      {[0.55, -0.55].map((r) => (
        <mesh key={r} position={[0, 0, 0.1]} rotation={[0, 0, r]} castShadow>
          <planeGeometry args={[1.9, 0.09]} />
          <meshStandardMaterial map={tape} side={THREE.DoubleSide} roughness={0.6} />
        </mesh>
      ))}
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
        shadow-mapSize={[1024, 1024]}
        shadow-bias={-0.0004}
        shadow-camera-near={1}
        shadow-camera-far={12}
      />
      <object3D ref={tgt} position={[0, -0.15, 0]} />
      {/* cache invisible autour de l'ouverture : la lumière ne passe que par la fenêtre */}
      {(
        [
          // dans le plan du cadre (sinon la lumière rasante passe entre les deux),
          // ouverture = intérieur du cadre
          [[4.4, 1.6, 0.02], [0, 0.565 + 0.8, 0.03]],
          [[4.4, 1.6, 0.02], [0, -0.565 - 0.8, 0.03]],
          [[1.5, 1.2, 0.02], [-0.69 - 0.75, 0, 0.03]],
          [[1.5, 1.2, 0.02], [0.69 + 0.75, 0, 0.03]],
        ] as [V3, V3][]
      ).map(([size, pos], k) => (
        <mesh key={k} position={pos} castShadow>
          <boxGeometry args={size} />
          <meshBasicMaterial colorWrite={false} depthWrite={false} />
        </mesh>
      ))}
      {/* lueur diffuse dans la pièce (reflets, teinte générale) */}
      <pointLight ref={wash} position={[0, -0.2, 0.9]} color="#2f5bff" distance={5} decay={1.6} />
      <pointLight ref={halo} position={[0, 0.1, 0.45]} color="#3a66ff" distance={3} decay={1.8} />
      <pointLight ref={bounce} position={[0, -1.25, 1.7]} color="#2f5bff" distance={4.5} decay={1.6} />
    </group>
  )
}

function Tape({ from, to, h }: { from: [number, number]; to: [number, number]; h: number }) {
  const tex = useMemo(() => {
    const t = tapeTexture()
    const len = Math.hypot(to[0] - from[0], to[1] - from[1])
    t.repeat.set(len / 1.6, 1)
    return t
  }, [from, to])
  const geo = useMemo(() => {
    const len = Math.hypot(to[0] - from[0], to[1] - from[1])
    return new THREE.PlaneGeometry(len, 0.08, 60, 1)
  }, [from, to])
  const base = useMemo(() => Float32Array.from(geo.attributes.position.array), [geo])
  const { reduced } = useContext(Ctx)
  useFrame(({ clock }) => {
    if (reduced) return
    const t = clock.elapsedTime
    const pos = geo.attributes.position
    const len = (geo.parameters as { width: number }).width
    for (let i = 0; i < pos.count; i++) {
      const x = base[i * 3]
      const u = x / len + 0.5
      const sag = Math.sin(u * Math.PI) // 0 aux poteaux
      pos.setY(i, base[i * 3 + 1] - sag * 0.08 + Math.sin(t * 2.2 + u * 9) * 0.012 * sag)
      pos.setZ(i, Math.sin(t * 1.7 + u * 6) * 0.03 * sag)
    }
    pos.needsUpdate = true
  })
  const mid: V3 = [(from[0] + to[0]) / 2, h, (from[1] + to[1]) / 2]
  const angle = -Math.atan2(to[1] - from[1], to[0] - from[0])
  return (
    <>
      {[from, to].map(([x, z], i) => (
        <group key={i} position={[x, 0, z]}>
          <Cyl r={0.025} h={h + 0.1} color="#e8b400" position={[0, (h + 0.1) / 2, 0]} />
          <Cyl r={[0.08, 0.1]} h={0.04} color="#222" position={[0, 0.02, 0]} />
        </group>
      ))}
      <mesh geometry={geo} position={mid} rotation={[0, angle, 0]} castShadow>
        <meshStandardMaterial map={tex} side={THREE.DoubleSide} roughness={0.55} />
      </mesh>
    </>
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
  const ring = useRef<THREE.MeshStandardMaterial>(null)
  const uvHalo = useRef<THREE.PointLight>(null)
  const glow = useRef<THREE.PointLight>(null)
  // la lampe UV quitte sa découpe quand on l'a prise (la torche devient UV) ;
  // en gros plan elle s'éclaire pour qu'on la repère, et plus encore au survol
  useFrame((_, dt) => {
    const inCase = fx.peek === "case"
    if (uvLamp.current) uvLamp.current.visible = !fx.uv
    if (lens.current) lens.current.emissiveIntensity = THREE.MathUtils.damp(lens.current.emissiveIntensity, inCase && !fx.uv ? (lampHot.current ? 7 : 3.5) : 1.6, 8, dt)
    if (glow.current) glow.current.intensity = THREE.MathUtils.damp(glow.current.intensity, inCase ? 0.9 : 0, 4, dt)
    const call = inCase && !fx.uv ? (lampHot.current ? 1 : 0.55) : 0
    if (ring.current) ring.current.emissiveIntensity = THREE.MathUtils.damp(ring.current.emissiveIntensity, 1.2 + call * 5, 8, dt)
    if (uvHalo.current) uvHalo.current.intensity = THREE.MathUtils.damp(uvHalo.current.intensity, call * 0.6, 8, dt)
  })
  const inCase = () => fx.peek === "case"
  const ALU = "#c3c8cf"
  const TRIM = "#2a2c31"
  const H = 0.13 // hauteur du fond
  const T = 0.012 // épaisseur de coque
  const FY = 0.115 // dessus de la mousse
  return (
    <group
      position={[2.35, 0, 1.75]}
      rotation={[0, -0.6, 0]}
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
      <Outlined enabled={() => inCase() && !fx.uv}>
      <group
        ref={uvLamp}
        onPointerOver={() => {
          if (!inCase() || fx.uv) return
          lampHot.current = true
          document.body.style.cursor = "pointer"
        }}
        onPointerOut={() => {
          lampHot.current = false
          document.body.style.cursor = ""
        }}
        onClick={(e: ThreeEvent<MouseEvent>) => {
          if (!inCase() || fx.uv || e.delta > 6) return
          e.stopPropagation()
          // on prend la lampe : la torche passe en UV et on se redresse pour explorer
          fx.uv = true
          lampHot.current = false
          document.body.style.cursor = ""
          findEgg("uv")
          window.setTimeout(() => onPeek(null), 700)
        }}
      >
      <Cyl r={0.019} h={0.2} color="#1b1c20" metal={0.5} rough={0.4} position={CP(150, FY + 0.004, 60)} rotation={[0, 0, -Math.PI / 2]} />
      {[80, 100, 120].map((x) => (
        <Cyl key={x} r={0.0205} h={0.004} color="#3a3d44" metal={0.6} rough={0.4} position={CP(x, FY + 0.004, 60)} rotation={[0, 0, -Math.PI / 2]} />
      ))}
      <Cyl r={[0.027, 0.02]} h={0.05} color="#1b1c20" metal={0.5} rough={0.4} position={CP(275, FY + 0.006, 60)} rotation={[0, 0, -Math.PI / 2]} />
      {/* bague violette lumineuse : on repère la lampe UV d'en haut */}
      <mesh position={CP(292, FY + 0.006, 60)} rotation={[0, 0, -Math.PI / 2]}>
        <cylinderGeometry args={[0.0285, 0.0285, 0.008, 24]} />
        <meshStandardMaterial ref={ring} color="#2a1a55" emissive="#8b5cff" emissiveIntensity={1.2} toneMapped={false} />
      </mesh>
      <pointLight ref={uvHalo} position={CP(300, FY + 0.05, 60)} color="#8b5cff" intensity={0} distance={0.5} decay={1.5} />
      <mesh position={CP(300.6, FY + 0.006, 60)} rotation={[0, Math.PI / 2, 0]}>
        <circleGeometry args={[0.023, 24]} />
        <meshStandardMaterial ref={lens} color="#2a1a55" emissive="#8b5cff" emissiveIntensity={1.6} toneMapped={false} />
      </mesh>
      </group>
      </Outlined>
      <Outlined enabled={() => fx.idle && (!fx.peek || (fx.peek === "case" && fx.uv))}>
      {/* cadrage du gros plan : vue plongeante sur la mousse, couvercle en haut */}
      <mesh ref={anchorRef("case")} position={[0, 0.14, 0.03]} rotation={[-(Math.PI / 2 - 0.62), 0, 0]} raycast={() => null}>
        <planeGeometry args={[0.1, 0.1]} />
        <meshBasicMaterial visible={false} />
      </mesh>
      <pointLight ref={glow} position={[0, 0.7, 0.35]} color="#fff3e0" intensity={0} distance={1.4} decay={1.5} />
      {/* ── fond : coque creuse ── */}
      <Box size={[0.62, T, 0.44]} color={ALU} metal={0.8} rough={0.35} position={[0, T / 2, 0]} />
      {[-1, 1].map((k) => (
        <Box key={`z${k}`} size={[0.62, H, T]} color={ALU} metal={0.8} rough={0.35} position={[0, H / 2, k * (0.22 - T / 2)]} />
      ))}
      {[-1, 1].map((k) => (
        <Box key={`x${k}`} size={[T, H, 0.44]} color={ALU} metal={0.8} rough={0.35} position={[k * (0.31 - T / 2), H / 2, 0]} />
      ))}
      {/* profilés sombres sur les arêtes + coins renforcés */}
      {[-1, 1].map((k) => (
        <Box key={`tz${k}`} size={[0.63, 0.01, 0.02]} color={TRIM} metal={0.6} rough={0.4} position={[0, H, k * 0.222]} />
      ))}
      {[-1, 1].map((k) => (
        <Box key={`tx${k}`} size={[0.02, 0.01, 0.45]} color={TRIM} metal={0.6} rough={0.4} position={[k * 0.312, H, 0]} />
      ))}
      {[-1, 1].flatMap((i) =>
        [-1, 1].map((j) => (
          <Box key={`c${i}${j}`} size={[0.03, H + 0.006, 0.03]} color={TRIM} metal={0.6} rough={0.4} position={[i * 0.305, H / 2, j * 0.215]} />
        ))
      )}
      {/* fermoirs + poignée sur la face avant */}
      {[-0.2, 0.2].map((x) => (
        <group key={x} position={[x, 0.1, 0.226]}>
          <Box size={[0.045, 0.04, 0.01]} color="#d9dde2" metal={0.9} rough={0.25} />
          <Box size={[0.02, 0.012, 0.012]} color="#8d9298" metal={0.9} rough={0.3} position={[0, -0.012, 0.006]} />
        </group>
      ))}
      <Box size={[0.012, 0.03, 0.03]} color={TRIM} position={[-0.07, 0.075, 0.235]} />
      <Box size={[0.012, 0.03, 0.03]} color={TRIM} position={[0.07, 0.075, 0.235]} />
      <Box size={[0.15, 0.022, 0.022]} color="#17181b" rough={0.6} position={[0, 0.075, 0.252]} />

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

      {/* ── couvercle ouvert (~110°) ── */}
      <group position={[0, H, -0.22]} rotation={[-(Math.PI / 2 + 0.33), 0, 0]}>
        {/* coque : plaque + rebords, l'intérieur regarde vers -y (vers nous une fois ouvert) */}
        <Box size={[0.62, T, 0.44]} color={ALU} metal={0.8} rough={0.35} position={[0, 0.05 - T / 2, 0.22]} />
        {[0, 0.44].map((z) => (
          <Box key={z} size={[0.62, 0.05, T]} color={ALU} metal={0.8} rough={0.35} position={[0, 0.025, z === 0 ? T / 2 : 0.44 - T / 2]} />
        ))}
        {[-1, 1].map((k) => (
          <Box key={k} size={[T, 0.05, 0.44]} color={ALU} metal={0.8} rough={0.35} position={[k * (0.31 - T / 2), 0.025, 0.22]} />
        ))}
        {[-1, 1].flatMap((i) =>
          [0.015, 0.425].map((z) => (
            <Box key={`${i}${z}`} size={[0.03, 0.056, 0.03]} color={TRIM} metal={0.6} rough={0.4} position={[i * 0.305, 0.025, z]} />
          ))
        )}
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
  const Pin = ({ at, color }: { at: THREE.Vector3; color: string }) => (
    <mesh position={at} castShadow>
      <sphereGeometry args={[0.011, 14, 10]} />
      <meshStandardMaterial color={color} roughness={0.35} />
    </mesh>
  )
  return (
    <group>
      {/* cadrage caméra */}
      <mesh ref={anchorRef("enquete")} position={[0, 0, 0.03]} raycast={() => null}>
        <planeGeometry args={[0.1, 0.1]} />
        <meshBasicMaterial visible={false} />
      </mesh>
      {cards.map((c, i) => (
        <group key={c.key}>
          <mesh position={[c.x, c.y, 0.024 + i * 0.0006]} rotation={[0, 0, c.r]} castShadow receiveShadow raycast={() => null}>
            <planeGeometry args={[c.w, c.h]} />
            <meshStandardMaterial map={c.tex} roughness={c.key === "forum" ? 0.45 : 0.9} />
          </mesh>
          <Pin at={pinAt(c.key)} color={c.pin} />
        </group>
      ))}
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
      <mesh ref={anchorRef("board-read")} position={[0, -0.02, 0.55]} raycast={() => null}>
        <planeGeometry args={[0.1, 0.1]} />
        <meshBasicMaterial visible={false} />
      </mesh>
      <Pin at={pinAt("report")} color="#c8352a" />
      {yarns.map((g, i) => (
        <mesh key={i} geometry={g} castShadow raycast={() => null}>
          <meshStandardMaterial color="#b3242b" roughness={0.7} />
        </mesh>
      ))}
      <pointLight ref={lamp} position={[0, 0.25, 0.9]} color="#fff2df" intensity={0} distance={2.6} decay={1.4} />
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
      <pointLight ref={light} color="#a855f7" distance={2.5} decay={1.5} intensity={0} />
    </>
  )
}

/* ─── Lumières + lampe torche qui suit la souris ──────────── */

function Lights({ focused, peek }: { focused: EvidenceId | null; peek: string | null }) {
  const spot = useRef<THREE.SpotLight>(null)
  const amb = useRef<THREE.AmbientLight>(null)
  const hemi = useRef<THREE.HemisphereLight>(null)
  const key = useRef<THREE.DirectionalLight>(null)
  const white = useMemo(() => new THREE.Color("#fff4dc"), [])
  const violet = useMemo(() => new THREE.Color("#7b4dff"), [])
  const target = useMemo(() => new THREE.Object3D(), [])
  const ray = useMemo(() => new THREE.Raycaster(), [])
  // sol, mur du fond, mur de gauche : la torche éclaire ce que vise vraiment la souris
  const planes = useMemo(
    () => [
      { p: new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), ok: (v: THREE.Vector3) => Math.abs(v.x) <= 3 && Math.abs(v.z) <= 3 },
      { p: new THREE.Plane(new THREE.Vector3(0, 0, 1), 3), ok: (v: THREE.Vector3) => Math.abs(v.x) <= 3 && v.y >= 0 && v.y <= 3.2 },
      { p: new THREE.Plane(new THREE.Vector3(1, 0, 0), 3), ok: (v: THREE.Vector3) => Math.abs(v.z) <= 3 && v.y >= 0 && v.y <= 3.2 },
    ],
    []
  )
  const hit = useMemo(() => new THREE.Vector3(), [])
  const cand = useMemo(() => new THREE.Vector3(), [])
  const { scene } = useThree()
  useEffect(() => {
    scene.add(target)
    return () => {
      scene.remove(target)
    }
  }, [scene, target])
  useFrame(({ camera, pointer }, dt) => {
    ray.setFromCamera(pointer, camera)
    let best = Infinity
    for (const { p, ok } of planes) {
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
    fx.b = THREE.MathUtils.damp(fx.b, performance.now() < fx.blackoutUntil ? 1 : 0, 3, dt)
    const dim = (1 - fx.b * 0.88) * (fx.uv ? 0.6 : 1)
    if (amb.current) amb.current.intensity = 0.55 * dim
    if (hemi.current) hemi.current.intensity = 0.6 * dim
    if (key.current) key.current.intensity = 1.1 * dim
    if (spot.current) {
      spot.current.position.set(camera.position.x * 0.45, 5.5, camera.position.z * 0.45)
      spot.current.target = target
      // on range la lampe torche quand on lit une surface (sinon elle brûle le texte)
      const want = isFramed(focused) || peek ? 0 : fx.uv ? 45 : 60
      spot.current.intensity = THREE.MathUtils.damp(spot.current.intensity, want, 5, dt)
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
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-5}
        shadow-camera-right={5}
        shadow-camera-top={5}
        shadow-camera-bottom={-5}
        shadow-bias={-0.0005}
      />
      <spotLight
        ref={spot}
        angle={0.2}
        penumbra={0.45}
        intensity={60}
        distance={18}
        decay={1.4}
        color="#fff4dc"
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-bias={-0.0008}
      />
    </>
  )
}

/* ─── Caméra : vol d'entrée, rotation au glisser, zoom sur pièce ── */

function Rig({ focused, sub, peek }: { focused: EvidenceId | null; sub: number | null; peek: string | null }) {
  const { camera, gl, size } = useThree()
  const { reduced, t0 } = useContext(Ctx)
  const yaw = useRef(0)
  const pitch = useRef(0)
  const yawT = useRef(0)
  const pitchT = useRef(0)
  const look = useRef(new THREE.Vector3(0, 0.9, 0))
  const want = useMemo(() => new THREE.Vector3(), [])
  const wantLook = useMemo(() => new THREE.Vector3(), [])
  const wantUp = useMemo(() => new THREE.Vector3(0, 1, 0), [])
  const center = useMemo(() => new THREE.Vector3(), [])
  const normal = useMemo(() => new THREE.Vector3(), [])
  const quat = useMemo(() => new THREE.Quaternion(), [])

  useEffect(() => {
    const el = gl.domElement
    let down: { x: number; y: number; yaw: number; pitch: number } | null = null
    const onDown = (e: PointerEvent) => {
      down = { x: e.clientX, y: e.clientY, yaw: yawT.current, pitch: pitchT.current }
    }
    const onMove = (e: PointerEvent) => {
      if (!down) return
      yawT.current = THREE.MathUtils.clamp(down.yaw - (e.clientX - down.x) * 0.006, -0.85, 0.85)
      pitchT.current = THREE.MathUtils.clamp(down.pitch + (e.clientY - down.y) * 0.003, -0.25, 0.3)
    }
    const onUp = () => {
      down = null
    }
    el.addEventListener("pointerdown", onDown)
    window.addEventListener("pointermove", onMove)
    window.addEventListener("pointerup", onUp)
    return () => {
      el.removeEventListener("pointerdown", onDown)
      window.removeEventListener("pointermove", onMove)
      window.removeEventListener("pointerup", onUp)
    }
  }, [gl])

  useFrame(({ clock, pointer }, dt) => {
    const t = clock.elapsedTime
    const intro = reduced ? 1 : easeInOutCubic(clamp01((t - t0.current - 0.2) / 3.2))
    const aspect = size.width / size.height
    yaw.current = THREE.MathUtils.damp(yaw.current, yawT.current, 4, dt)
    pitch.current = THREE.MathUtils.damp(pitch.current, pitchT.current, 4, dt)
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

    if (anchor && (focused || peekKey)) {
      // face à la surface, cadrée bord à bord : c'est nous qui bougeons
      const spec = peekKey
        ? PEEKS[peekKey]
        : subKey === "folder-read" || subKey === "board-read"
          ? FOLDER_READ
          : subKey
            ? RACK_UNIT
            : PORTALS[focused!]!
      anchor.updateWorldMatrix(true, false)
      anchor.getWorldPosition(center)
      anchor.getWorldQuaternion(quat)
      normal.set(0, 0, 1).applyQuaternion(quat)
      wantUp.set(0, 1, 0).applyQuaternion(quat)
      const tanH = Math.tan(THREE.MathUtils.degToRad((camera as THREE.PerspectiveCamera).fov) / 2)
      const d = Math.max(spec.h / 2 / tanH, spec.w / 2 / (tanH * aspect)) * spec.margin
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
      const az = Math.PI / 4 + yaw.current + pointer.x * parallax + (1 - intro) * 1.3
      const el = 0.6 + pitch.current - pointer.y * parallax * 0.5 + (1 - intro) * 0.5
      const r = 15.5 * Math.max(1, Math.pow(1.35 / aspect, 0.85)) * (1 + (1 - intro) * 0.9)
      wantUp.set(0, 1, 0)
      wantLook.set(0, 0.45, -0.1)
      want.set(
        Math.cos(el) * Math.sin(az) * r,
        0.45 + Math.sin(el) * r,
        -0.1 + Math.cos(el) * Math.cos(az) * r
      )
    }
    const k = reduced ? 60 : intro < 1 ? 60 : focused || peekKey ? 3 : 3.2
    const a = 1 - Math.exp(-k * dt)
    camera.position.lerp(want, a)
    look.current.lerp(wantLook, a)
    camera.up.lerp(wantUp, a).normalize()
    camera.lookAt(look.current)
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
  const wood = useMemo(() => woodTexture(), [])
  const wallBack = useMemo(() => {
    const t = wallTexture(215)
    t.repeat.set(3, 1.6)
    return t
  }, [])
  const wallLeft = useMemo(() => {
    const t = wallTexture(205)
    t.repeat.set(3, 1.6)
    return t
  }, [])
  const cork = useMemo(() => corkboardTexture(true), [])
  const plaque = useMemo(() => plaqueTexture(), [])
  const progress = useProgress(0, 1.2)

  useFrame(({ clock }) => {
    if (base.current) base.current.position.y = -(1 - easeOutCubic(progress(clock.elapsedTime))) * 6
  })

  const hit = (id: EvidenceId, node: React.ReactNode) => (
    <Hit id={id} hovered={hovered} focused={focused} onHover={onHover} onSelect={onSelect}>
      {node}
    </Hit>
  )

  return (
    <group ref={base}>
      {/* socle */}
      <Box size={[6.9, 0.55, 6.9]} color="#121419" rough={0.5} metal={0.2} position={[0, -0.285, 0]} />
      <Box size={[6.94, 0.02, 6.94]} color="#0b0c10" emissive="#5b7cff" emissiveIntensity={0.6} position={[0, -0.57, 0]} shadow={false} />
      <mesh position={[0, -0.29, 3.452]}>
        <planeGeometry args={[3.4, 0.42]} />
        <meshStandardMaterial map={plaque} metalness={0.7} roughness={0.35} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.001, 0]} receiveShadow>
        <planeGeometry args={[6, 6]} />
        <meshStandardMaterial map={wood} roughness={0.75} />
      </mesh>

      {/* murs */}
      <Hinge delay={0.7} axis="x" position={[0, 0, -3]}>
        <mesh position={[0, 1.6, -0.06]} receiveShadow castShadow>
          <boxGeometry args={[6, 3.2, 0.12]} />
          <meshStandardMaterial map={wallBack} roughness={0.9} />
        </mesh>
        <Box size={[6, 0.12, 0.03]} color="#0e0f12" position={[0, 0.06, 0.015]} />
        {/* pièce 3 : le tableau d'enquête */}
        {hit(
          "enquete",
          <group position={[-1.1, 1.95, 0.01]}>
            <Box size={[1.9, 1.2, 0.04]} color="#3b2512" position={[0, 0, 0]} />
            <mesh position={[0, 0, 0.021]} receiveShadow>
              <planeGeometry args={[1.82, 1.12]} />
              <meshStandardMaterial map={cork} roughness={0.95} />
            </mesh>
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
      <Hinge delay={0.95} axis="z" position={[-3, 0, 0]}>
        {/* pas d'ombre portée : la lumière de la rue « passe » par la fenêtre */}
        <mesh position={[-0.06, 1.6, 0]} receiveShadow>
          <boxGeometry args={[0.12, 3.2, 6]} />
          <meshStandardMaterial map={wallLeft} roughness={0.9} />
        </mesh>
        <Box size={[0.03, 0.12, 6]} color="#0e0f12" position={[0.015, 0.06, 0]} />
        <Window reduced={reduced} />
      </Hinge>

      {/* mobilier et pièces */}
      <Drop delay={1.4} height={4}>
        <Desk />
        <Lamp reduced={reduced} />
        <Duck position={[1.02, 0.79, -2.8]} rotation={[0, -2.2, 0]} />
      </Drop>
      {/* coin gauche : portemanteau du détective et coffre-fort */}
      <Drop delay={2.0} height={3}>
        <CoatRack position={[-2.5, 0, 2.3]} rotation={[0, -Math.PI / 4, 0]} onPeek={props.onPeek} lang={props.lang} />
      </Drop>
      <Drop delay={1.7} height={4}>
        <Safe position={[-2.7, 0, 1.45]} onPeek={props.onPeek} />
      </Drop>
      <UvTraces />
      <Drop delay={1.75} height={3} spin={1.2}>
        {hit("projets", <Laptop />)}
      </Drop>
      <Drop delay={1.9} height={3}>
        <DriveKit />
      </Drop>
      <Drop delay={1.6} height={4}>
        {hit(
          "competences",
          <Server open={focused === "competences"} reduced={reduced} lang={props.lang} sub={props.sub} onSub={props.onSub} />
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
          <Paper seed={21} position={[-2.0, 0.003, -0.85]} />
        <Paper seed={22} position={[-1.85, 0.004, -1.25]} />
        <Paper seed={23} position={[-2.15, 0.005, -0.55]} />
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
        <Paper seed={31} position={[0.3, 0.003, 0.2]} />
        <Paper seed={32} position={[-0.4, 0.004, -0.2]} />
      </Drop>
      <Drop delay={2.45} height={2}>
        <Tape from={[-2.9, 3.25]} to={[3.25, 3.25]} h={0.75} />
        <Tape from={[3.25, 3.25]} to={[3.25, -2.9]} h={0.75} />
      </Drop>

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
      <Dust count={70} />
    </group>
  )
}

/* Préchauffage pendant l'écran de chargement, pour une intro fluide :
   1. polices chargées (les papiers des dossiers sont redessinés avec) ;
   2. tout est rendu visible le temps de compiler les shaders et les
      ombres (sinon chaque objet qui « tombe » fige une image en apparaissant) ;
   3. toutes les textures sont envoyées au GPU. Puis onReady. */
function Ready({ onReady, playing, t0 }: { onReady?: () => void; playing: boolean; t0: { current: number } }) {
  const { gl, scene, camera } = useThree()
  useEffect(() => {
    let cancelled = false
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
        await wait(60) // laisse les textures se redessiner avec les bonnes polices
        if (cancelled) return
        const hidden: THREE.Object3D[] = []
        scene.traverse((o) => {
          if (!o.visible) {
            hidden.push(o)
            o.visible = true
          }
        })
        await gl.compileAsync(scene, camera)
        if (cancelled) return
        // les composants d'intro remasquent leurs objets à chaque image :
        // on les réaffiche juste le temps d'un rendu (compile les passes d'ombre)
        // les objets de l'intro sont encore hors champ (au-dessus de la pièce) :
        // sans ça, leur géométrie et leurs ombres seraient préparées en pleine intro
        hidden.forEach((o) => (o.visible = true))
        const culled: THREE.Object3D[] = []
        scene.traverse((o) => {
          if (o.frustumCulled) {
            culled.push(o)
            o.frustumCulled = false
          }
        })
        gl.render(scene, camera)
        culled.forEach((o) => (o.frustumCulled = true))
        hidden.forEach((o) => (o.visible = false))
        const seen = new Set<THREE.Texture>()
        scene.traverse((o) => {
          const m = (o as THREE.Mesh).material
          for (const mat of Array.isArray(m) ? m : m ? [m] : []) {
            for (const v of Object.values(mat)) {
              if (v instanceof THREE.Texture && !seen.has(v)) {
                seen.add(v)
                gl.initTexture(v)
              }
            }
          }
        })
      } catch {
        /* au pire : intro un peu moins fluide */
      }
      if (!cancelled) onReady?.()
    })()
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  useFrame(({ clock }) => {
    if (playing && t0.current === Infinity) t0.current = clock.elapsedTime
  })
  return null
}

export default function CrimeScene(props: CrimeSceneProps) {
  const t0 = useRef(props.reduced ? 0 : Infinity)
  const mobile = typeof window !== "undefined" && window.innerWidth < 768
  useEffect(() => {
    document.body.style.cursor = props.hovered ? "pointer" : ""
    return () => {
      document.body.style.cursor = ""
    }
  }, [props.hovered])

  return (
    <Canvas
      shadows
      dpr={[1, mobile ? 1.5 : 1.75]}
      camera={{ fov: 30, near: 0.1, far: 80, position: [20, 18, 20] }}
      gl={{ antialias: true, powerPreference: "high-performance" }}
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
        <Rig focused={props.focused} sub={props.sub} peek={props.peek} />
        <Lights focused={props.focused} peek={props.peek} />
        <Selection>
          <EffectComposer multisampling={4} autoClear={false}>
            <Outline blur visibleEdgeColor={0xffd43b} hiddenEdgeColor={0xffd43b} edgeStrength={6} width={1200} />
            <Bloom mipmapBlur luminanceThreshold={1} luminanceSmoothing={0.2} intensity={0.9} />
            <Noise opacity={0.045} />
            <Vignette offset={0.25} darkness={0.75} />
          </EffectComposer>
          <Diorama {...props} />
        </Selection>
        <PortalTracker />
        <Ready onReady={props.onReady} playing={props.playing} t0={t0} />
      </Ctx.Provider>
    </Canvas>
  )
}
