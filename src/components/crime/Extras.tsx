/* Objets « bonus » de la scène (easter eggs) : portemanteau avec trench
   en tissu simulé et chapeau, coffre-fort à code, traces visibles en UV,
   canard en plastique. Tout passe par eggs.ts (findEgg, fx). */
import { useEffect, useMemo, useRef, useState } from "react"
import { useFrame, type ThreeEvent } from "@react-three/fiber"
import { Select } from "@react-three/postprocessing"
import { RoundedBox } from "@react-three/drei"
import * as THREE from "three"
import { Box, Cyl, type V3 } from "./primitives"
import { findEgg, fx } from "./eggs"
import { anchorRef } from "./portals"

const MONO = "'IBM Plex Mono', ui-monospace, monospace"
const SANS = "'IBM Plex Sans Condensed', 'Arial Narrow', sans-serif"

function canvasTex(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) {
  const cv = document.createElement("canvas")
  cv.width = w
  cv.height = h
  draw(cv.getContext("2d")!)
  const t = new THREE.CanvasTexture(cv)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 4
  return t
}

/** Props d'un objet cliquable quand aucune pièce n'est ouverte */
export function clickable(onHit: (e: ThreeEvent<MouseEvent>) => void, enabled = () => fx.idle && !fx.peek) {
  return {
    // pas de stopPropagation au survol : le contour jaune (Outlined) doit le recevoir
    onPointerOver: () => {
      if (!enabled()) return
      document.body.style.cursor = "pointer"
    },
    onPointerOut: () => {
      document.body.style.cursor = ""
    },
    onClick: (e: ThreeEvent<MouseEvent>) => {
      if (!enabled() || e.delta > 6) return
      e.stopPropagation()
      onHit(e)
    },
  }
}

/** Contour jaune au survol (comme les pièces du registre), quand enabled() */
export function Outlined({ enabled, children }: { enabled: () => boolean; children: React.ReactNode }) {
  const [hot, setHot] = useState(false)
  useFrame(() => {
    if (hot && !enabled()) setHot(false)
  })
  return (
    <Select enabled={hot}>
      <group onPointerOver={() => enabled() && setHot(true)} onPointerOut={() => setHot(false)}>
        {children}
      </group>
    </Select>
  )
}

/* ══════════════ Portemanteau, trench (tissu) et chapeau ══════════════ */

/* ══ Trench 3D (low-poly, comme le reste du diorama) ══════════════════
   Repère : origine au col (sur la patère), +x = devant (vers la pièce),
   z = côtés, y vers le bas en négatif. Toutes les pièces sont « cuites »
   dans ce repère ; un squelette de ressorts (dos + 2 manches) déforme
   leurs sommets : le bas et les manches se balancent. */
const HOOK = 0.15 // distance patère / mât
const NOTE_W = 0.05
const NOTE_H = 0.068
const COAT_LEN = 1.02

/** Billet : position et orientation dans le repère du manteau */
type NotePose = { pos: THREE.Vector3; quat: THREE.Quaternion }

// silhouette du corps : [hauteur, demi-largeur (côtés), profondeur devant, profondeur dos]
// dos plus plat que le devant : le manteau pend contre le mât sans le traverser
const BODY_RINGS: [number, number, number, number][] = [
  [0, 0.072, 0.052, 0.04],
  [-0.022, 0.115, 0.066, 0.046],
  [-0.058, 0.188, 0.088, 0.056],
  [-0.1, 0.2, 0.1, 0.062],
  [-0.2, 0.2, 0.108, 0.064],
  [-0.36, 0.19, 0.11, 0.064],
  [-0.53, 0.172, 0.1, 0.06],
  [-0.64, 0.19, 0.108, 0.064],
  [-0.84, 0.23, 0.118, 0.07],
  [-COAT_LEN, 0.262, 0.126, 0.074],
]
const ringAt = (y: number) => {
  for (let i = 0; i < BODY_RINGS.length - 1; i++) {
    const [y0, a0, f0, k0] = BODY_RINGS[i]
    const [y1, a1, f1, k1] = BODY_RINGS[i + 1]
    if (y <= y0 && y >= y1) {
      const t = (y0 - y) / (y0 - y1)
      return [a0 + (a1 - a0) * t, f0 + (f1 - f0) * t, k0 + (k1 - k0) * t]
    }
  }
  const l = BODY_RINGS[BODY_RINGS.length - 1]
  return [l[1], l[2], l[3]]
}
/** Point de la surface du corps à la hauteur y, angle th (0 = devant), décalé de off */
const surf = (y: number, th: number, off = 0) => {
  const [a, f, k] = ringAt(y)
  const b = Math.cos(th) >= 0 ? f : k
  const p = new THREE.Vector3(Math.cos(th) * b, y, Math.sin(th) * a)
  const n = new THREE.Vector3(Math.cos(th) / b, 0, Math.sin(th) / a).normalize()
  return { p: p.addScaledVector(n, off), n }
}
const BEIGE = "#b59c6c"
const BEIGE_D = "#957d52"
const BROWN = "#3a2a1a"

/** Tronc : anneaux elliptiques reliés, ouvert en haut et en bas */
function bodyGeometry(seg = 24) {
  const pos: number[] = []
  const idx: number[] = []
  BODY_RINGS.forEach(([y, a, f, k]) => {
    for (let i = 0; i <= seg; i++) {
      const th = (i / seg) * Math.PI * 2
      const b = Math.cos(th) >= 0 ? f : k
      pos.push(Math.cos(th) * b, y, Math.sin(th) * a)
    }
  })
  for (let r = 0; r < BODY_RINGS.length - 1; r++)
    for (let i = 0; i < seg; i++) {
      const p = r * (seg + 1) + i
      const q = p + seg + 1
      idx.push(p, q, p + 1, p + 1, q, q + 1)
    }
  const g = new THREE.BufferGeometry()
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3))
  g.setIndex(idx)
  g.computeVertexNormals()
  return g
}

/** Ruban plaqué sur le corps, de y0 à y1, centré sur l'angle th (qui peut
    varier linéairement jusqu'à th1) : suit la surface et la déformation */
function ribbonGeometry(y0: number, y1: number, th0: number, th1: number, w: number, off = 0.002) {
  const pos: number[] = []
  const idx: number[] = []
  const steps = Math.max(2, Math.round(Math.abs(y1 - y0) / 0.03))
  for (let i = 0; i <= steps; i++) {
    const t = i / steps
    const y = y0 + (y1 - y0) * t
    const th = th0 + (th1 - th0) * t
    const { p } = surf(y, th, off)
    const [a, f, k] = ringAt(y)
    const b = Math.cos(th) >= 0 ? f : k
    const tg = new THREE.Vector3(-Math.sin(th) * b, 0, Math.cos(th) * a).normalize()
    pos.push(p.x - tg.x * w / 2, p.y, p.z - tg.z * w / 2, p.x + tg.x * w / 2, p.y, p.z + tg.z * w / 2)
    if (i < steps) {
      const q = i * 2
      idx.push(q, q + 2, q + 1, q + 1, q + 2, q + 3)
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3))
  g.setIndex(idx)
  g.computeVertexNormals()
  return g
}

/** Pièce posée à plat sur le corps (rabat, épaulette...) : boîte orientée selon la surface */
function onBody(size: V3, y: number, th: number, off: number, tilt = 0) {
  const { p, n } = surf(y, th, off)
  const g = new THREE.BoxGeometry(size[0], size[1], size[2])
  const m = new THREE.Matrix4().makeBasis(new THREE.Vector3().crossVectors(UPV, n).normalize(), UPV, n)
  g.applyMatrix4(new THREE.Matrix4().makeRotationZ(tilt))
  g.applyMatrix4(m)
  g.translate(p.x, p.y, p.z)
  return g
}
const UPV = new THREE.Vector3(0, 1, 0)

/** Revers : triangle épais plaqué sur la poitrine */
function lapelGeometry(side: 1 | -1) {
  const sh = new THREE.Shape()
  sh.moveTo(0, 0)
  sh.lineTo(side * 0.075, -0.07)
  sh.lineTo(side * 0.012, -0.3)
  sh.lineTo(side * -0.008, -0.02)
  sh.closePath()
  const g = new THREE.ExtrudeGeometry(sh, { depth: 0.01, bevelEnabled: false })
  // forme dessinée dans le plan (z, y) : on la tourne pour qu'elle regarde +x
  g.applyMatrix4(new THREE.Matrix4().makeRotationY(Math.PI / 2))
  g.applyMatrix4(new THREE.Matrix4().makeScale(1, 1, -1))
  // posée sur la poitrine (devant le tronc), le bas légèrement plus en avant
  g.rotateY(side * -0.35)
  g.rotateZ(0.08)
  g.translate(0.108, -0.04, side * 0.03)
  return g
}

/** Manche : tronc de cône de l'épaule au poignet ; son haut est sous l'épaule */
const SLEEVE_TOP = -0.1
const SLEEVE_LEN = 0.58
const SLEEVE_Z = 0.198
function sleeveGeometry(side: 1 | -1) {
  const g = new THREE.CylinderGeometry(0.046, 0.053, SLEEVE_LEN, 10, 1, false)
  g.scale(1, 1, 0.9)
  g.translate(0, -SLEEVE_LEN / 2, 0)
  g.rotateZ(-0.05)
  g.translate(0.012, SLEEVE_TOP, side * SLEEVE_Z)
  return g
}
function cuffGeometry(side: 1 | -1) {
  const g = new THREE.CylinderGeometry(0.057, 0.057, 0.045, 10, 1, true)
  g.scale(1, 1, 0.9)
  g.translate(0, -SLEEVE_LEN + 0.06, 0)
  g.rotateZ(-0.05)
  g.translate(0.012, SLEEVE_TOP, side * SLEEVE_Z)
  return g
}
/** Épaule : sphère entière au sommet de la manche, qui prolonge la pente du cou */
function shoulderGeometry(side: 1 | -1) {
  const g = new THREE.SphereGeometry(0.05, 12, 8)
  g.scale(1, 0.95, 0.9)
  g.translate(0.008, SLEEVE_TOP + 0.004, side * (SLEEVE_Z - 0.004))
  return g
}

/** Col de trench : haut dans le dos, bas sur les côtés, ouvert en V devant
    (où partent les revers), légèrement évasé vers le haut */
function collarGeometry() {
  const seg = 28
  const gap = 0.55 // ouverture du V devant (radians de part et d'autre)
  const pos: number[] = []
  const idx: number[] = []
  for (let i = 0; i <= seg; i++) {
    const th = gap + (i / seg) * (Math.PI * 2 - gap * 2)
    const back = (1 - Math.cos(th)) / 2 // 0 devant, 1 dans le dos
    const h = 0.012 + 0.036 * back
    const a = 0.078
    const b = Math.cos(th) >= 0 ? 0.058 : 0.046
    const flare = 1.08
    pos.push(Math.cos(th) * b, -0.012, Math.sin(th) * a)
    pos.push(Math.cos(th) * b * flare, -0.012 + h, Math.sin(th) * a * flare)
    if (i < seg) {
      const q = i * 2
      idx.push(q, q + 2, q + 1, q + 1, q + 2, q + 3)
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3))
  g.setIndex(idx)
  g.computeVertexNormals()
  return g
}

function Coat3D({ onPeek, note }: { onPeek: (id: string | null) => void; note: NotePose }) {
  const mats = useRef<THREE.MeshStandardMaterial[]>([])
  const hot = useRef(false)
  const parts = useMemo(() => {
    const list: { geo: THREE.BufferGeometry; color: string }[] = []
    const add = (geo: THREE.BufferGeometry, color: string) => list.push({ geo, color })
    add(bodyGeometry(), BEIGE)
    add(collarGeometry(), BEIGE_D)
    add(lapelGeometry(1), "#c6ad7c")
    add(lapelGeometry(-1), "#c6ad7c")
    // fermeture croisée (rabat du devant) : ruban qui suit le bombé du devant
    add(ribbonGeometry(-0.3, -COAT_LEN + 0.01, 0.06, 0.06, 0.014, 0.003), BEIGE_D)
    // ceinture : bande autour de la taille + boucle + pan qui pend
    {
      const [a, f, k] = ringAt(-0.53)
      const belt = new THREE.CylinderGeometry(1, 1, 0.045, 24, 1, true)
      const bp = belt.attributes.position as THREE.BufferAttribute
      for (let i = 0; i < bp.count; i++) {
        const x = bp.getX(i)
        bp.setX(i, x * ((x >= 0 ? f : k) + 0.006))
        bp.setZ(i, bp.getZ(i) * (a + 0.006))
      }
      belt.translate(0, -0.53, 0)
      add(belt, BEIGE_D)
      add(onBody([0.05, 0.05, 0.008], -0.53, 0.18, 0.012), BROWN)
      add(ribbonGeometry(-0.55, -0.76, 0.3, 0.38, 0.032, 0.012), BEIGE_D)
    }
    // boutons sur deux rangs
    for (const y of [-0.37, -0.46, -0.64, -0.76])
      for (const th of [-0.28, 0.32]) {
        const g = new THREE.CylinderGeometry(0.011, 0.011, 0.006, 8)
        const { p, n } = surf(y, th, 0.004)
        g.applyMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(UPV, n)))
        g.translate(p.x, p.y, p.z)
        add(g, BROWN)
      }
    // rabats de poches (le droit, vu de face, cache le bas du billet)
    for (const th of [-0.5, 0.5]) add(onBody([0.09, 0.032, 0.01], -0.72, th, 0.006), BEIGE_D)
    // épaulettes, épaules, manches
    for (const side of [1, -1] as const) {
      const g = new THREE.BoxGeometry(0.03, 0.008, 0.11)
      g.translate(0.01, -0.045, side * 0.13)
      g.rotateX(side * 0.36)
      add(g, BEIGE_D)
      add(shoulderGeometry(side), BEIGE)
      add(sleeveGeometry(side), BEIGE)
      add(cuffGeometry(side), BEIGE_D)
    }
    return list
  }, [])
  useEffect(() => () => parts.forEach((p) => p.geo.dispose()), [parts])

  // pose du billet : derrière le rabat droit (vu de face), le haut dépasse
  useMemo(() => {
    const { p, n } = surf(-0.72, -0.5, 0.0035)
    note.quat.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3().crossVectors(UPV, n).normalize(), UPV, n))
    note.pos.copy(p).add(new THREE.Vector3(0, NOTE_H * 0.32, 0))
  }, [note])

  // survol : le tissu se réchauffe légèrement
  useFrame((_, dt) => {
    const e = hot.current && fx.idle && !fx.peek ? 0.14 : 0
    for (const m of mats.current) if (m) m.emissiveIntensity = THREE.MathUtils.damp(m.emissiveIntensity, e, 10, dt)
  })

  return (
    <group
      onPointerOver={() => {
        hot.current = true
        if (fx.idle && !fx.peek) document.body.style.cursor = "pointer"
      }}
      onPointerOut={() => {
        hot.current = false
        document.body.style.cursor = ""
      }}
      onClick={(e: ThreeEvent<MouseEvent>) => {
        if (!fx.idle || fx.peek || e.delta > 6) return
        e.stopPropagation()
        onPeek("coat")
      }}
    >
      {parts.map((part, i) => (
        <mesh key={i} geometry={part.geo} castShadow receiveShadow>
          <meshStandardMaterial
            ref={(m) => {
              if (m) mats.current[i] = m
            }}
            color={part.color}
            roughness={0.85}
            flatShading
            emissive="#ffd890"
            emissiveIntensity={0}
            side={THREE.DoubleSide}
          />
        </mesh>
      ))}
    </group>
  )
}

/* Billet glissé dans la poche droite. Le rabat est un morceau découpé de
   la même illustration, posé devant : il masque le bas du billet, qui a
   l'air rangé dans la poche. Le billet suit le tissu avec un léger retard
   (ressort). Clic : il sort et vient se placer devant nous, lisible ;
   nouveau clic (ou Échap) : il y retourne. */
function noteTexture(lang: "fr" | "en") {
  const cv = document.createElement("canvas")
  cv.width = 384
  cv.height = 522
  const c = cv.getContext("2d")!
  const tex = new THREE.CanvasTexture(cv)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 8
  const draw = () => {
    c.fillStyle = "#f2eee3"
    c.fillRect(0, 0, 384, 522)
    // pli au milieu, lignes du carnet
    c.fillStyle = "rgba(0,0,0,0.07)"
    c.fillRect(0, 260, 384, 3)
    c.strokeStyle = "rgba(60,90,160,0.22)"
    c.lineWidth = 2
    for (let y = 96; y < 522; y += 52) {
      c.beginPath()
      c.moveTo(22, y)
      c.lineTo(362, y)
      c.stroke()
    }
    c.fillStyle = "#22336e"
    c.font = `italic 400 50px 'IBM Plex Serif', Georgia, serif`
    // une seule question, écrite à la main sur les lignes du carnet
    const lines = lang === "fr" ? ["Il est", "quelle heure ?"] : ["What time", "is it?"]
    lines.forEach((l, i) => c.fillText(l, 30, 200 + i * 104))
    tex.needsUpdate = true
  }
  draw()
  document.fonts?.load("italic 400 50px 'IBM Plex Serif'").then(draw).catch(() => {})
  return tex
}

function CoatNote({ note, lang }: { note: NotePose; lang: "fr" | "en" }) {
  const tex = useMemo(() => noteTexture(lang), [lang])
  useEffect(() => () => tex.dispose(), [tex])
  const ref = useRef<THREE.Group>(null)
  const st = useMemo(
    () => ({
      p: new THREE.Vector3(0, -0.5, 0),
      v: new THREE.Vector3(),
      q: new THREE.Quaternion(),
      out: 0,
      read: new THREE.Vector3(),
      readQ: new THREE.Quaternion(),
      pq: new THREE.Quaternion(),
      fwd: new THREE.Vector3(),
      f: new THREE.Vector3(),
    }),
    []
  )
  useFrame(({ camera }, dt) => {
    const g = ref.current
    if (!g || !g.parent) return
    if (fx.noteOut && fx.peek !== "coat") fx.noteOut = false
    // ressort : le billet suit la poche avec un léger retard (il ballotte)
    // collé à sa poche : il bouge exactement avec le manteau
    st.p.copy(note.pos)
    st.q.copy(note.quat)
    // sortie de la poche : devant la caméra, face à nous
    st.out = THREE.MathUtils.clamp(st.out + (fx.noteOut ? dt : -dt) / 0.55, 0, 1)
    const e = st.out < 0.5 ? 4 * st.out ** 3 : 1 - Math.pow(-2 * st.out + 2, 3) / 2
    camera.getWorldDirection(st.fwd)
    st.read.copy(camera.position).addScaledVector(st.fwd, 0.42)
    g.parent.worldToLocal(st.read)
    g.parent.getWorldQuaternion(st.pq)
    st.readQ.copy(st.pq).invert().multiply(camera.quaternion)
    // d'abord il remonte hors de la poche, puis il vole vers nous
    const lift = Math.min(1, st.out / 0.3)
    st.f.set(0, NOTE_H * 0.75 * lift, 0).applyQuaternion(st.q)
    g.position.copy(st.p).add(st.f).lerp(st.read, e)
    g.quaternion.slerpQuaternions(st.q, st.readQ, e)
    g.scale.setScalar(1 + e * 1.6)
  })
  // clic ailleurs que sur le billet : on le range (on reste devant le manteau)
  const onNote = useRef(false)
  useEffect(() => {
    const on = () => {
      if (fx.noteOut && !onNote.current) fx.noteOut = false
      onNote.current = false
    }
    window.addEventListener("click", on)
    return () => window.removeEventListener("click", on)
  }, [])
  const can = () => fx.peek === "coat"
  return (
    <>
      <Outlined enabled={() => can() && !fx.noteOut}>
        <group
          ref={ref}
          {...clickable(() => {
            onNote.current = true
            fx.noteOut = !fx.noteOut
            if (fx.noteOut) findEgg("coat")
          }, can)}
        >
          <mesh castShadow>
            <planeGeometry args={[NOTE_W, NOTE_H]} />
            <meshStandardMaterial map={tex} roughness={0.9} side={THREE.DoubleSide} />
          </mesh>
        </group>
      </Outlined>
    </>
  )
}

function Hat() {
  const ref = useRef<THREE.Group>(null)
  const hop = useRef(-1)
  const want = useRef(false)
  useFrame(({ clock }) => {
    const g = ref.current
    if (!g) return
    if (want.current) {
      hop.current = clock.elapsedTime
      want.current = false
    }
    if (hop.current < 0) return
    const p = Math.min(1, (clock.elapsedTime - hop.current) / 0.9)
    g.position.y = 1.8 + Math.sin(p * Math.PI) * 0.28
    g.rotation.y = p * Math.PI * 2
    if (p >= 1) hop.current = -1
  })
  return (
    // posé de travers sur la boule, il penche vers la pièce comme s'il allait glisser
    <group ref={ref} position={[0.012, 1.79, 0]} rotation={[0, 0, -0.3]}>
      <group
        {...clickable(() => {
          want.current = true
          findEgg("hat")
        })}
      >
        <Cyl r={[0.068, 0.082]} h={0.1} color="#2d2622" rough={0.85} position={[0, 0.06, 0]} />
        <Cyl r={0.0835} h={0.022} color="#111" rough={0.6} position={[0, 0.022, 0]} />
        <Cyl r={0.16} h={0.008} color="#2d2622" rough={0.85} position={[0, 0.012, 0]} />
      </group>
    </group>
  )
}

/* Lumière douce sur le manteau pendant le gros plan (coin sombre) */
function CoatLight() {
  const l = useRef<THREE.PointLight>(null)
  useFrame((_, dt) => {
    if (l.current) l.current.intensity = THREE.MathUtils.damp(l.current.intensity, fx.peek === "coat" ? 1.4 : 0, 4, dt)
  })
  return <pointLight ref={l} position={[HOOK + 0.9, 1.45, 0.25]} color="#fff0dc" intensity={0} distance={2.2} decay={1.3} />
}

export function CoatRack({ position, rotation, onPeek, lang }: { position: V3; rotation: V3; onPeek: (id: string | null) => void; lang: "fr" | "en" }) {
  const note = useMemo<NotePose>(
    () => ({ pos: new THREE.Vector3(0, -0.5, 0), quat: new THREE.Quaternion() }),
    []
  )
  return (
    <group position={position} rotation={rotation}>
      <CoatLight />
      {/* gros plan : cadrage du devant du manteau */}
      <mesh ref={anchorRef("coat")} position={[HOOK + 0.15, 1.22, 0]} rotation={[0, Math.PI / 2, 0]} raycast={() => null}>
        <planeGeometry args={[0.1, 0.1]} />
        <meshBasicMaterial visible={false} />
      </mesh>
      <Outlined enabled={() => fx.idle && !fx.peek}>
      <Cyl r={[0.17, 0.2]} h={0.04} color="#2a1c14" rough={0.6} position={[0, 0.02, 0]} />
      <Cyl r={0.022} h={1.82} color="#3a271a" rough={0.5} position={[0, 0.93, 0]} />
      <mesh position={[0, 1.85, 0]} castShadow>
        <sphereGeometry args={[0.035, 16, 12]} />
        <meshStandardMaterial color="#3a271a" roughness={0.5} />
      </mesh>
      {/* patères */}
      {[0, Math.PI].map((a) => (
        <group key={a} position={[0, 1.66, 0]} rotation={[0, a, 0]}>
          <Box size={[0.13, 0.016, 0.016]} color="#3a271a" rough={0.5} position={[0.06, 0.03, 0]} rotation={[0, 0, 0.5]} />
        </group>
      ))}
      {/* patère côté pièce : le manteau y pend par le col */}
      <group position={[HOOK, 1.66, 0]}>
        <Coat3D onPeek={onPeek} note={note} />
      </group>
      <Hat />
      </Outlined>
      {/* monté après le manteau : il lit la pose de la poche de l'image en cours */}
      <group position={[HOOK, 1.66, 0]}>
        <CoatNote note={note} lang={lang} />
      </group>
    </group>
  )
}

/* ══════════════ Coffre-fort à code ══════════════ */

const CODE = "0314"
const KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "C", "0", "OK"]

function keyTexture(label: string) {
  return canvasTex(64, 64, (c) => {
    c.fillStyle = "#1b1d21"
    c.fillRect(0, 0, 64, 64)
    c.fillStyle = label === "OK" ? "#7ee2a0" : label === "C" ? "#ff7a6a" : "#e8e8e8"
    c.font = `600 ${label.length > 1 ? 24 : 34}px ${MONO}`
    c.textAlign = "center"
    c.textBaseline = "middle"
    c.fillText(label, 32, 34)
  })
}

function flagTexture() {
  return canvasTex(512, 340, (c) => {
    c.fillStyle = "#efe7d2"
    c.fillRect(0, 0, 512, 340)
    c.strokeStyle = "#b8322a"
    c.lineWidth = 8
    c.strokeRect(10, 10, 492, 320)
    c.fillStyle = "#b8322a"
    c.font = `700 64px ${MONO}`
    c.fillText("FLAG", 40, 100)
    c.fillStyle = "#1d1d1b"
    c.font = `500 34px ${MONO}`
    c.fillText("{03h14_tout_est_", 40, 170)
    c.fillText(" dans_les_details}", 40, 216)
  })
}

/* Face de la porte : vert bouteille, double filet doré, coins ornés */
function doorTexture() {
  return canvasTex(512, 640, (c) => {
    c.fillStyle = "#22302a"
    c.fillRect(0, 0, 512, 640)
    // léger dégradé de laque
    const g = c.createLinearGradient(0, 0, 512, 640)
    g.addColorStop(0, "rgba(255,255,255,0.05)")
    g.addColorStop(1, "rgba(0,0,0,0.12)")
    c.fillStyle = g
    c.fillRect(0, 0, 512, 640)
    c.strokeStyle = "#c9a64a"
    c.lineWidth = 5
    c.strokeRect(34, 34, 444, 572)
    c.lineWidth = 2
    c.strokeRect(48, 48, 416, 544)
    // fleurons dans les coins
    c.fillStyle = "#c9a64a"
    for (const [x, y] of [
      [48, 48],
      [464, 48],
      [48, 592],
      [464, 592],
    ]) {
      c.beginPath()
      c.arc(x, y, 9, 0, Math.PI * 2)
      c.fill()
    }
    c.font = `600 30px ${SANS}`
    c.textAlign = "center"
    c.fillText("MB · 26", 256, 112)
    c.font = `500 15px ${MONO}`
    c.fillText("COFFRE  ·  CLASSE IV", 256, 140)
  })
}

/* Coffre-fort (hors registre) : compact, arêtes arrondies, porte affleurante.
   Porte côté +x, charnières côté -z. Code : l'heure du crime. Une fois
   ouvert, la caméra plonge à l'intérieur. */
export function Safe({ position, onPeek }: { position: V3; onPeek: (id: string | null) => void }) {
  const door = useRef<THREE.Group>(null)
  const glow = useRef<THREE.PointLight>(null)
  const face = useRef<THREE.PointLight>(null)
  const lever = useRef<THREE.Group>(null)
  const [entry, setEntry] = useState("")
  const [state, setState] = useState<"idle" | "err" | "open">("idle")
  const openT = useRef(0)
  const labels = useMemo(() => KEYS.map(keyTexture), [])
  const flag = useMemo(() => flagTexture(), [])
  const front = useMemo(() => doorTexture(), [])
  const screen = useMemo(() => {
    const cv = document.createElement("canvas")
    cv.width = 256
    cv.height = 80
    const t = new THREE.CanvasTexture(cv)
    t.colorSpace = THREE.SRGBColorSpace
    return { cv, t }
  }, [])
  useEffect(() => {
    const c = screen.cv.getContext("2d")!
    c.fillStyle = "#06140c"
    c.fillRect(0, 0, 256, 80)
    c.font = `600 44px ${MONO}`
    c.textAlign = "center"
    c.textBaseline = "middle"
    c.fillStyle = state === "err" ? "#ff5a4a" : state === "open" ? "#7ee2a0" : "#9ff0b0"
    const txt = state === "err" ? "ERREUR" : state === "open" ? "OUVERT" : (entry + "____").slice(0, 4).split("").join(" ")
    c.fillText(txt, 128, 42)
    screen.t.needsUpdate = true
  }, [entry, state, screen])
  useEffect(() => {
    if (state !== "err") return
    const id = window.setTimeout(() => {
      setState("idle")
      setEntry("")
    }, 900)
    return () => window.clearTimeout(id)
  }, [state])
  const openAt = useRef(-1)
  useFrame(({ clock }, dt) => {
    if (face.current) face.current.intensity = THREE.MathUtils.damp(face.current.intensity, fx.peek === "safe" ? 1.1 : 0, 4, dt)
    // ouverture en deux temps : le levier bascule, petite pause, puis la porte pivote
    if (state === "open" && openAt.current < 0) openAt.current = clock.elapsedTime
    const e = openAt.current < 0 ? 0 : clock.elapsedTime - openAt.current
    const leverP = Math.min(1, e / 0.45)
    const doorP = Math.min(1, Math.max(0, (e - 0.6) / 1.1))
    openT.current = doorP
    // au repos le levier est à l'horizontale (vers la droite) ; il bascule vers le bas
    if (lever.current) lever.current.rotation.x = (Math.PI / 2) * (1 - leverP) ** 3
    if (door.current) door.current.rotation.y = (doorP < 0.5 ? 4 * doorP ** 3 : 1 - (-2 * doorP + 2) ** 3 / 2) * 1.9
    if (glow.current) glow.current.intensity = THREE.MathUtils.damp(glow.current.intensity, state === "open" ? 0.35 : 0, 3, dt)
  })
  const press = (k: string) => {
    if (state === "open") return
    if (k === "C") return setEntry("")
    if (k === "OK") {
      if (entry === CODE) {
        setState("open")
        findEgg("safe")
        // le levier bascule, la porte pivote, puis on plonge dans le coffre
        window.setTimeout(() => {
          if (fx.peek === "safe") onPeek("safe-in")
        }, 1900)
      } else setState("err")
      return
    }
    setEntry((v) => (v + k).slice(-4))
  }
  const peeking = () => fx.peek === "safe"
  const pressRef = useRef(press)
  pressRef.current = press
  useEffect(() => {
    const on = (e: Event) => pressRef.current((e as CustomEvent<string>).detail)
    window.addEventListener("mb:safe-key", on)
    return () => window.removeEventListener("mb:safe-key", on)
  }, [])
  const openRef = useRef(state)
  openRef.current = state

  const W = 0.5 // largeur (z)
  const H = 0.6 // hauteur
  const D = 0.46 // profondeur (x)
  const T = 0.045 // épaisseur des parois
  const F = 0.04 // hauteur des pieds
  const R = 0.018 // arrondi des arêtes
  const GREEN = "#26342e"
  const BRASS = { color: "#c9a64a", metalness: 0.85, roughness: 0.3 }
  const iy = F + T // plancher intérieur
  const ih = H - T * 2
  const dz = W - 0.012 // porte presque aussi large que la façade
  const inQuat = useMemo(() => {
    const a = 0.42
    return new THREE.Quaternion().setFromRotationMatrix(
      new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 0, -1), new THREE.Vector3(-Math.sin(a), Math.cos(a), 0), new THREE.Vector3(Math.cos(a), Math.sin(a), 0))
    )
  }, [])
  const slab = (size: V3, pos: V3) => (
    <RoundedBox args={size} radius={R} smoothness={3} position={pos} castShadow receiveShadow>
      <meshStandardMaterial color={GREEN} metalness={0.45} roughness={0.45} />
    </RoundedBox>
  )
  const toPeek = () => onPeek(openRef.current === "open" ? "safe-in" : "safe")
  return (
    <Outlined enabled={() => fx.idle && !fx.peek}>
      <group position={position}>
        <group {...clickable(toPeek)}>
          {/* caisson : cinq parois arrondies */}
          {slab([D, T, W], [0, F + T / 2, 0])}
          {slab([D, T, W], [0, F + H - T / 2, 0])}
          {slab([T, H, W], [-D / 2 + T / 2, F + H / 2, 0])}
          {slab([D, H, T], [0, F + H / 2, -W / 2 + T / 2])}
          {slab([D, H, T], [0, F + H / 2, W / 2 - T / 2])}
          {/* petits pieds en laiton */}
          {[-1, 1].flatMap((i) =>
            [-1, 1].map((j) => (
              <mesh key={`${i}${j}`} position={[i * (D / 2 - 0.05), F / 2, j * (W / 2 - 0.05)]} castShadow>
                <cylinderGeometry args={[0.022, 0.016, F, 12]} />
                <meshStandardMaterial {...BRASS} />
              </mesh>
            ))
          )}
          {/* intérieur : feutrine */}
          <Box size={[D - T - 0.006, 0.006, W - T * 2]} color="#5a1a20" rough={1} position={[T / 2, iy + 0.003, 0]} />
          <Box size={[0.006, ih, W - T * 2]} color="#4a161b" rough={1} position={[-D / 2 + T + 0.003, iy + ih / 2, 0]} />
          {/* charnières */}
          {[0.2, 0.8].map((f) => (
            <mesh key={f} position={[D / 2 + 0.008, F + H * f, -W / 2 + 0.006]} castShadow>
              <cylinderGeometry args={[0.013, 0.013, 0.07, 12]} />
              <meshStandardMaterial {...BRASS} />
            </mesh>
          ))}
        </group>
        {/* clé USB et fiche du flag, posées sur la feutrine */}
        {/* clé USB : corps, embout métallique et petit anneau, d'un seul tenant */}
        <group position={[0.05, iy + 0.013, -0.12]} rotation={[0, 0.4, 0]}>
          <Box size={[0.062, 0.013, 0.024]} color="#1c1c1f" rough={0.4} />
          <Box size={[0.022, 0.008, 0.016]} color="#c8ccd2" metal={0.9} rough={0.25} position={[0.041, 0, 0]} />
          <mesh position={[-0.036, 0, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.006, 0.0016, 6, 12]} />
            <meshStandardMaterial color="#c8ccd2" metalness={0.9} roughness={0.25} />
          </mesh>
        </group>
        <group position={[0.02, iy + 0.058, 0.04]} rotation={[0, Math.PI / 2, 0]} {...clickable(() => findEgg("safe"), () => state === "open")}>
          <mesh rotation={[-0.5, 0, 0]}>
            <planeGeometry args={[0.2, 0.133]} />
            <meshStandardMaterial map={flag} color="#d6cfbf" roughness={0.95} side={THREE.DoubleSide} />
          </mesh>
        </group>
        <pointLight ref={glow} position={[-0.02, iy + ih * 0.8, 0]} color="#ffd9a0" intensity={0} distance={0.7} decay={1.6} />
        <pointLight ref={face} position={[0.95, F + H * 0.75, 0.15]} color="#fff1dc" intensity={0} distance={1.8} decay={1.4} />
        {/* gros plans : la porte, puis l'intérieur */}
        <mesh ref={anchorRef("safe")} position={[D / 2 + 0.03, F + H / 2, 0]} rotation={[0, Math.PI / 2, 0]} raycast={() => null}>
          <planeGeometry args={[0.1, 0.1]} />
          <meshBasicMaterial visible={false} />
        </mesh>
        <mesh ref={anchorRef("safe-in")} position={[0.04, iy + 0.11, 0]} quaternion={inQuat} raycast={() => null}>
          <planeGeometry args={[0.1, 0.1]} />
          <meshBasicMaterial visible={false} />
        </mesh>

        {/* porte affleurante : charnières côté -z */}
        <group ref={door} position={[D / 2, F + H / 2, -W / 2 + 0.006]}>
          <group {...clickable(toPeek)}>
            <RoundedBox args={[0.035, H - 0.012, dz]} radius={0.012} smoothness={3} position={[0.0175, 0, dz / 2]} castShadow>
              <meshStandardMaterial color={GREEN} metalness={0.45} roughness={0.42} />
            </RoundedBox>
            {/* laque à filets dorés */}
            <mesh position={[0.0355, 0, dz / 2]} rotation={[0, Math.PI / 2, 0]}>
              <planeGeometry args={[dz - 0.02, H - 0.03]} />
              <meshStandardMaterial map={front} metalness={0.35} roughness={0.4} />
            </mesh>
            {/* poignée au centre : levier qui pend, il pivote d'un quart de tour avant l'ouverture */}
            <group position={[0.036, -0.02, dz * 0.42]}>
              <mesh rotation={[0, 0, Math.PI / 2]}>
                <cylinderGeometry args={[0.03, 0.03, 0.008, 20]} />
                <meshStandardMaterial {...BRASS} />
              </mesh>
              <group ref={lever} position={[0.016, 0, 0]} rotation={[Math.PI / 2, 0, 0]}>
                <mesh rotation={[0, 0, Math.PI / 2]}>
                  <cylinderGeometry args={[0.015, 0.015, 0.024, 14]} />
                  <meshStandardMaterial {...BRASS} />
                </mesh>
                <mesh position={[0, -0.055, 0]}>
                  <cylinderGeometry args={[0.009, 0.007, 0.1, 10]} />
                  <meshStandardMaterial {...BRASS} />
                </mesh>
                <mesh position={[0, -0.108, 0]}>
                  <sphereGeometry args={[0.014, 12, 10]} />
                  <meshStandardMaterial {...BRASS} />
                </mesh>
              </group>
            </group>
            {/* entrée de serrure, sous le clavier */}
            <mesh position={[0.037, -0.175, dz * 0.7]} rotation={[0, Math.PI / 2, 0]}>
              <circleGeometry args={[0.015, 16]} />
              <meshStandardMaterial {...BRASS} />
            </mesh>
            <Box size={[0.003, 0.015, 0.005]} color="#111" position={[0.0385, -0.177, dz * 0.7]} />
          </group>
          {/* petit clavier encastré */}
          <Box size={[0.008, 0.25, 0.14]} color="#121416" rough={0.5} position={[0.039, -0.005, dz * 0.7]} />
          <mesh position={[0.0436, 0.085, dz * 0.7]} rotation={[0, Math.PI / 2, 0]}>
            <planeGeometry args={[0.11, 0.034]} />
            <meshStandardMaterial map={screen.t} emissiveMap={screen.t} emissive="#ffffff" emissiveIntensity={0.9} toneMapped={false} />
          </mesh>
          {KEYS.map((k, i) => {
            const col = i % 3
            const row = Math.floor(i / 3)
            return (
              <mesh
                key={k}
                position={[0.0437, 0.035 - row * 0.037, dz * 0.7 + 0.036 - col * 0.036]}
                rotation={[0, Math.PI / 2, 0]}
                {...clickable(() => press(k), peeking)}
              >
                <planeGeometry args={[0.028, 0.028]} />
                <meshStandardMaterial map={labels[i]} roughness={0.5} />
              </mesh>
            )
          })}
          {/* traces de doigts sur les touches usées : visibles seulement en UV */}
          {["0", "1", "3", "4"].map((k) => {
            const i = KEYS.indexOf(k)
            return (
              <UvDecal
                key={k}
                kind="finger"
                size={[0.026, 0.026]}
                position={[0.045, 0.035 - Math.floor(i / 3) * 0.037, dz * 0.7 + 0.036 - (i % 3) * 0.036]}
                rotation={[0, Math.PI / 2, 0]}
              />
            )
          })}
        </group>
      </group>
    </Outlined>
  )
}

/* ══════════════ Traces visibles en UV ══════════════ */

const uvUniforms = {
  uSpot: { value: new THREE.Vector3() },
  uOn: { value: 0 },
}

const uvTextures: Record<string, THREE.Texture> = {}
function uvTexture(kind: "shoe" | "finger" | "hand" | "text", text = "") {
  const key = kind + text
  if (uvTextures[key]) return uvTextures[key]
  const t =
    kind === "shoe"
      ? canvasTex(96, 256, (c) => {
          c.fillStyle = "#fff"
          c.beginPath()
          c.ellipse(48, 78, 38, 70, 0, 0, Math.PI * 2)
          c.fill()
          c.beginPath()
          c.ellipse(48, 200, 30, 44, 0, 0, Math.PI * 2)
          c.fill()
          // crampons de la semelle
          c.globalCompositeOperation = "destination-out"
          for (let y = 20; y < 250; y += 14) c.fillRect(10, y, 76, 5)
        })
      : kind === "hand"
        ? canvasTex(160, 210, (c) => {
            c.fillStyle = "#fff"
            // paume
            c.beginPath()
            c.ellipse(80, 150, 46, 52, 0, 0, Math.PI * 2)
            c.fill()
            // doigts + pouce
            const f: [number, number, number, number][] = [
              [42, 70, 11, 34],
              [66, 52, 11, 40],
              [92, 54, 11, 39],
              [116, 72, 10, 32],
            ]
            for (const [x, y, rx, ry] of f) {
              c.beginPath()
              c.ellipse(x, y, rx, ry, (x - 80) * 0.004, 0, Math.PI * 2)
              c.fill()
            }
            c.beginPath()
            c.ellipse(132, 138, 12, 30, -0.7, 0, Math.PI * 2)
            c.fill()
            // texture de la peau (crêtes) : trace partielle, plus réaliste
            c.globalCompositeOperation = "destination-out"
            for (let i = 0; i < 260; i++) {
              c.fillStyle = `rgba(0,0,0,${0.3 + Math.random() * 0.5})`
              c.fillRect(Math.random() * 160, Math.random() * 210, 3 + Math.random() * 8, 2)
            }
          })
        : kind === "finger"
        ? canvasTex(64, 64, (c) => {
            c.strokeStyle = "#fff"
            c.lineWidth = 2
            for (let r = 4; r < 26; r += 4) {
              c.beginPath()
              c.ellipse(32, 34, r * 0.8, r, 0.2, 0, Math.PI * 2)
              c.stroke()
            }
          })
        : canvasTex(1024, 160, (c) => {
            c.fillStyle = "#fff"
            c.font = `600 84px ${SANS}`
            c.fillText(text, 20, 110)
          })
  uvTextures[key] = t
  return t
}

function uvMaterial(map: THREE.Texture, color = "#7dffcf") {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
    uniforms: { map: { value: map }, uColor: { value: new THREE.Color(color) }, uSpot: uvUniforms.uSpot, uOn: uvUniforms.uOn },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vWorld;
      void main() {
        vUv = uv;
        vec4 w = modelMatrix * vec4(position, 1.0);
        vWorld = w.xyz;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D map;
      uniform vec3 uColor;
      uniform vec3 uSpot;
      uniform float uOn;
      varying vec2 vUv;
      varying vec3 vWorld;
      void main() {
        float a = texture2D(map, vUv).a;
        float m = smoothstep(0.95, 0.25, distance(vWorld, uSpot));
        gl_FragColor = vec4(uColor * a * m * uOn * 1.4, 1.0);
      }`,
  })
}

function UvDecal({ kind, text, size, position, rotation }: { kind: "shoe" | "finger" | "hand" | "text"; text?: string; size: [number, number]; position: V3; rotation: V3 }) {
  const mat = useMemo(() => uvMaterial(uvTexture(kind, text), kind === "finger" ? "#a8ffe0" : "#7dffcf"), [kind, text])
  useEffect(() => () => mat.dispose(), [mat])
  return (
    <mesh position={position} rotation={rotation} material={mat} raycast={() => null} renderOrder={2}>
      <planeGeometry args={size} />
    </mesh>
  )
}

/** Pilote : allume les traces quand la lampe est en UV, suit le point visé */
export function UvTraces() {
  useFrame((_, dt) => {
    uvUniforms.uOn.value = THREE.MathUtils.damp(uvUniforms.uOn.value, fx.uv ? 1 : 0, 6, dt)
    uvUniforms.uSpot.value.set(fx.spot.x, fx.spot.y, fx.spot.z)
  })
  // traces de pas : de la fenêtre jusqu'au coffre puis vers le bureau
  const steps = useMemo(() => {
    const pts: [number, number][] = [
      [-2.75, 0.6],
      [-2.45, 1.0],
      [-2.2, 1.35],
      [-1.85, 1.0],
      [-1.55, 0.55],
      [-1.25, 0.05],
      [-0.95, -0.45],
      [-0.7, -0.95],
      [-0.45, -1.45],
    ]
    return pts.map(([x, z], i) => {
      const [nx, nz] = pts[Math.min(i + 1, pts.length - 1)]
      const [px, pz] = pts[Math.max(i - 1, 0)]
      const ang = Math.atan2(nx - px, nz - pz)
      const side = i % 2 ? 1 : -1
      return { x: x + Math.cos(ang) * 0.07 * side, z: z - Math.sin(ang) * 0.07 * side, ang }
    })
  }, [])
  return (
    <group>
      {steps.map((s, i) => (
        <UvDecal key={i} kind="shoe" size={[0.1, 0.27]} position={[s.x, 0.004, s.z]} rotation={[-Math.PI / 2, 0, s.ang]} />
      ))}
      {/* mains plaquées sous la fenêtre (mur de gauche) : quelqu'un est entré par là */}
      {/* une main gauche, une main droite (miroir), doigts vers le rebord */}
      {(
        [
          [0.98, 0.94, -0.12, 1],
          [0.3, 0.95, 0.14, -1],
        ] as const
      ).map(([z, y, r, flip], i) => (
        <UvDecal key={`h${i}`} kind="hand" size={[0.16 * flip, 0.21]} position={[-2.985, y, z]} rotation={[0, Math.PI / 2, r]} />
      ))}
    </group>
  )
}

/* ══════════════ Canard en plastique ══════════════ */

export function Duck({ position, rotation }: { position: V3; rotation: V3 }) {
  const ref = useRef<THREE.Group>(null)
  const hop = useRef(-1)
  const want = useRef(false)
  useFrame(({ clock }) => {
    const g = ref.current
    if (!g) return
    if (want.current) {
      hop.current = clock.elapsedTime
      want.current = false
    }
    if (hop.current < 0) return
    const p = Math.min(1, (clock.elapsedTime - hop.current) / 0.6)
    g.position.y = position[1] + Math.sin(p * Math.PI) * 0.12
    g.scale.setScalar(1 + Math.sin(p * Math.PI * 2) * 0.12)
    if (p >= 1) hop.current = -1
  })
  return (
    <group
      ref={ref}
      position={position}
      rotation={rotation}
      {...clickable(() => {
        want.current = true
        findEgg("duck")
      })}
    >
      <mesh position={[0, 0.035, 0]} scale={[1.25, 0.85, 1]} castShadow>
        <sphereGeometry args={[0.04, 18, 14]} />
        <meshStandardMaterial color="#f5c518" roughness={0.35} />
      </mesh>
      <mesh position={[0.03, 0.085, 0]} castShadow>
        <sphereGeometry args={[0.026, 16, 12]} />
        <meshStandardMaterial color="#f5c518" roughness={0.35} />
      </mesh>
      <mesh position={[0.058, 0.08, 0]} rotation={[0, 0, -Math.PI / 2]} scale={[1, 1, 0.6]}>
        <coneGeometry args={[0.012, 0.024, 10]} />
        <meshStandardMaterial color="#f08a1a" roughness={0.4} />
      </mesh>
      {[-1, 1].map((k) => (
        <mesh key={k} position={[0.043, 0.093, k * 0.014]}>
          <sphereGeometry args={[0.0045, 8, 6]} />
          <meshStandardMaterial color="#111" roughness={0.3} />
        </mesh>
      ))}
    </group>
  )
}

/* ══════════════ Tasse (avec un reste de vapeur au clic) ══════════════ */

export function Mug({ position }: { position: V3 }) {
  const puffs = useRef<THREE.Group>(null)
  const start = useRef(-1)
  const want = useRef(false)
  useFrame(({ clock }) => {
    const g = puffs.current
    if (!g) return
    if (want.current) {
      start.current = clock.elapsedTime
      want.current = false
    }
    const e = start.current < 0 ? 9 : clock.elapsedTime - start.current
    g.children.forEach((c, i) => {
      const p = (e - i * 0.18) / 1.6
      const on = p > 0 && p < 1
      c.visible = on
      if (!on) return
      c.position.set(Math.sin(p * 6 + i) * 0.015, 0.12 + p * 0.22, Math.cos(p * 5 + i) * 0.012)
      c.scale.setScalar(0.6 + p * 1.4)
      ;((c as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = 0.35 * Math.sin(p * Math.PI)
    })
  })
  return (
    <group
      position={position}
      {...clickable(() => {
        want.current = true
        findEgg("mug")
      })}
    >
      <Cyl r={0.045} h={0.11} color="#d8d4cc" position={[0, 0.055, 0]} />
      <mesh position={[0.052, 0.06, 0]} rotation={[0, 0, Math.PI / 2]}>
        <torusGeometry args={[0.025, 0.007, 8, 16, Math.PI]} />
        <meshStandardMaterial color="#d8d4cc" roughness={0.6} />
      </mesh>
      <mesh position={[0, 0.105, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.04, 20]} />
        <meshStandardMaterial color="#2a160b" roughness={0.2} />
      </mesh>
      <group ref={puffs}>
        {[0, 1, 2, 3, 4].map((i) => (
          <mesh key={i} visible={false} raycast={() => null}>
            <sphereGeometry args={[0.02, 10, 8]} />
            <meshBasicMaterial color="#ffffff" transparent opacity={0} depthWrite={false} />
          </mesh>
        ))}
      </group>
    </group>
  )
}
