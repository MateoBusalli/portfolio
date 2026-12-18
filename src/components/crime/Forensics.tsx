/* Équipe de police scientifique : deux techniciens en combinaison Tyvek entrent
   pendant la coupure de courant (code Konami), inspectent la scène et ressortent
   avant le retour de la lumière. Toujours montés (lumières constantes, sans ombre).
   Modèles et chorégraphie conçus avec Gemini ; pour franchir la rubalise, ils la
   soulèvent d'une main et passent dessous en se baissant (fx.tapeLift). */
import { createContext, useContext, useEffect, useMemo, useRef } from "react"
import { useFrame } from "@react-three/fiber"
import * as THREE from "three"
import { Ctx } from "./primitives"
import { BLACKOUT_MS, fx, powerOff, sinceCut } from "./eggs"

type Variant = "camera" | "light"
type JointName =
  | "root"
  | "hips"
  | "spine"
  | "chest"
  | "neck"
  | "head"
  | "shoulderL"
  | "elbowL"
  | "handL"
  | "shoulderR"
  | "elbowR"
  | "handR"
  | "hipL"
  | "kneeL"
  | "footL"
  | "hipR"
  | "kneeR"
  | "footR"

type Rig = Record<JointName, THREE.Group | null> & {
  spot: THREE.SpotLight | null
  flash: THREE.SpotLight | null
}

const makeRig = (): Rig => ({
  root: null, hips: null, spine: null, chest: null, neck: null, head: null,
  shoulderL: null, elbowL: null, handL: null, shoulderR: null, elbowR: null, handR: null,
  hipL: null, kneeL: null, footL: null, hipR: null, kneeR: null, footR: null,
  spot: null, flash: null,
})

/* ─── Maths, splines et easing déterministes ─── */
const clamp = (x: number, a = 0, b = 1) => Math.max(a, Math.min(b, x))
const lerp = (a: number, b: number, t: number) => a + (b - a) * t
const smooth = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a))
  return t * t * (3 - 2 * t)
}
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))
const lerpAngle = (a: number, b: number, t: number) => a + wrap(b - a) * t

type Pt2 = [number, number]
type PathData = { pts: Pt2[]; cum: number[]; total: number }

function buildPath(ctrl: Pt2[], steps = 48): PathData {
  const n = ctrl.length
  const get = (i: number) => ctrl[clamp(i, 0, n - 1)]
  const pts: Pt2[] = []
  for (let i = 0; i <= steps; i++) {
    const f = (i / steps) * (n - 1)
    const seg = Math.min(Math.floor(f), n - 2)
    const t = f - seg
    const [p0, p1, p2, p3] = [get(seg - 1), get(seg), get(seg + 1), get(seg + 2)]
    const t2 = t * t, t3 = t2 * t
    const x = 0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3)
    const z = 0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3)
    pts.push([x, z])
  }
  const cum = [0]
  for (let i = 1; i < pts.length; i++) {
    cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]))
  }
  return { pts, cum, total: cum[cum.length - 1] }
}

function samplePath(path: PathData, uRaw: number) {
  const u = clamp(uRaw)
  const e = 0.14
  const v = 1 / (1 - e)
  const s = u < e ? (0.5 * v * u * u) / e : u > 1 - e ? 1 - (0.5 * v * (1 - u) * (1 - u)) / e : v * (u - 0.5 * e)
  const amp = u < e ? u / e : u > 1 - e ? (1 - u) / e : 1
  const dist = s * path.total
  let idx = 0
  while (idx < path.cum.length - 2 && path.cum[idx + 1] < dist) idx++
  const span = Math.max(1e-5, path.cum[idx + 1] - path.cum[idx])
  const f = (dist - path.cum[idx]) / span
  const a = path.pts[idx], b = path.pts[idx + 1]
  // cap lissé : tangente prise sur ±20 cm, le corps anticipe les virages
  const ahead = pointAt(path, Math.min(path.total, dist + 0.2))
  const behind = pointAt(path, Math.max(0, dist - 0.2))
  const yaw = Math.atan2(ahead[0] - behind[0], ahead[1] - behind[1])
  return { x: lerp(a[0], b[0], f), z: lerp(a[1], b[1], f), yaw, dist, amp }
}

function pointAt(path: PathData, dist: number): Pt2 {
  let i = 0
  while (i < path.cum.length - 2 && path.cum[i + 1] < dist) i++
  const f = clamp((dist - path.cum[i]) / Math.max(1e-5, path.cum[i + 1] - path.cum[i]))
  const a = path.pts[i], b = path.pts[i + 1]
  return [lerp(a[0], b[0], f), lerp(a[1], b[1], f)]
}

// Trajets : évitent chaise (0.45,-1.15 r0.5), bureau (-0.65..1.85,-2.93..-1.97) et valise (2.35,1.75 r0.45)
// départ et arrivée au bord du socle (z 3,42), derrière la rubalise (z 3,25) :
// ils la soulèvent, marquent un temps, puis passent dessous
const PATH_A_IN = buildPath([[1.0, 3.42], [1.12, 2.9], [1.3, 2.25], [1.35, 1.72]])
const PATH_A_OUT = buildPath([[1.35, 1.72], [1.44, 2.3], [1.52, 2.9], [1.6, 3.42]])
const PATH_B_IN = buildPath([[-0.6, 3.42], [-0.7, 2.6], [-1.1, 0.85], [-1.28, -0.75], [-1.1, -1.9]])
const PATH_B_OUT = buildPath([[-1.1, -1.9], [-1.26, -0.8], [-1.12, 0.9], [-0.96, 2.65], [-0.9, 3.42]])
// 4 photos du badge, puis la dernière, de toute la pièce, depuis le bord
// rythme humain, pas métronomique : clic… clic-clic… (il recadre)… clic, puis la photo finale
const FLASH_TIMES = [4.95, 5.95, 6.2, 7.75, 12.4]

/* ─── Géométries low-poly facettées et matériaux partagés ─── */
function baggy(rt: number, rb: number, h: number, seg = 7, seed = 0, puff = 0.08) {
  const g = new THREE.CylinderGeometry(rt, rb, h, seg, 2)
  const p = g.attributes.position as THREE.BufferAttribute
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i)
    if (Math.abs(y) < h * 0.45) {
      const x = p.getX(i), z = p.getZ(i)
      const a = Math.atan2(z, x)
      const s = 1 + puff * (0.65 * Math.sin(a * 3 + seed) + 0.35 * Math.cos(a * 2 - seed)) + 0.055
      p.setXYZ(i, x * s, y, z * s)
    }
  }
  p.needsUpdate = true
  g.computeVertexNormals()
  return g
}

/* Écusson plaqué sur le torse : chaque point de la grille est projeté sur la
   vraie surface du torse (facettes comprises), puis décollé de 4 mm. Il épouse
   ainsi la forme du dos (ou de la poitrine) au lieu de flotter à plat. */
function conformPatch(torso: THREE.BufferGeometry, cx: number, cy: number, w: number, h: number, dir: 1 | -1) {
  // rayons tirés depuis l'intérieur : il faut toucher la face intérieure aussi
  const probe = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })
  const body = new THREE.Mesh(torso, probe)
  body.position.set(0, 0.13, 0) // même pose que le torse dans le groupe « chest »
  body.scale.set(1.08, 1, 0.74)
  body.updateMatrixWorld(true)
  const ray = new THREE.Raycaster()
  const cols = 12
  const rows = 6
  const pos: number[] = []
  const uv: number[] = []
  const idx: number[] = []
  for (let r = 0; r <= rows; r++)
    for (let c = 0; c <= cols; c++) {
      const u = c / cols
      const v = r / rows
      const x = cx + (u - 0.5) * w
      const y = cy + (v - 0.5) * h
      ray.set(new THREE.Vector3(x, y, 0), new THREE.Vector3(0, 0, dir))
      const hit = ray.intersectObject(body, false)[0]
      const z = hit ? hit.point.z + dir * 0.004 : dir * 0.16
      pos.push(x, y, z)
      // vu de dos, l'axe x est inversé : on retourne la texture pour la lire
      uv.push(dir < 0 ? 1 - u : u, v)
    }
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++) {
      const a = r * (cols + 1) + c
      const b = a + cols + 1
      if (dir > 0) idx.push(a, a + 1, b, a + 1, b + 1, b)
      else idx.push(a, b, a + 1, a + 1, b, b + 1)
    }
  probe.dispose()
  const g = new THREE.BufferGeometry()
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2))
  g.setIndex(idx)
  g.computeVertexNormals()
  return g
}

function patchTexture() {
  const cv = document.createElement("canvas")
  cv.width = 256
  cv.height = 112
  const c = cv.getContext("2d")!
  c.fillStyle = "#142646"
  c.fillRect(0, 0, 256, 112)
  c.strokeStyle = "#d8e2f0"
  c.lineWidth = 4
  c.strokeRect(6, 6, 244, 100)
  c.fillStyle = "#eef4fc"
  c.textAlign = "center"
  c.textBaseline = "middle"
  c.font = "700 34px 'Arial Narrow', sans-serif"
  c.fillText("POLICE", 128, 39)
  c.font = "600 22px 'Arial Narrow', sans-serif"
  c.fillText("SCIENTIFIQUE", 128, 76)
  const tex = new THREE.CanvasTexture(cv)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 4
  return tex
}

function createAssets() {
  const tex = patchTexture()
  const std = (color: string, roughness = 0.82, metalness = 0, flatShading = true) =>
    new THREE.MeshStandardMaterial({ color, roughness, metalness, flatShading })

  const geos = {
    pelvis: baggy(0.165, 0.145, 0.19, 8, 0.4, 0.05),
    waist: baggy(0.155, 0.152, 0.21, 8, 1.1, 0.06),
    torso: baggy(0.205, 0.162, 0.3, 8, 2.0, 0.05),
    beltTape: new THREE.CylinderGeometry(0.163, 0.163, 0.025, 8),
    zipFlap: new THREE.BoxGeometry(0.036, 0.44, 0.014),
    zipLine: new THREE.BoxGeometry(0.009, 0.43, 0.018),
    seamStrip: new THREE.BoxGeometry(0.014, 0.26, 0.014),
    neck: baggy(0.064, 0.08, 0.11, 7, 0.2, 0.04),
    hood: new THREE.IcosahedronGeometry(0.125, 1),
    hoodRim: new THREE.TorusGeometry(0.076, 0.015, 5, 8),
    face: new THREE.BoxGeometry(0.11, 0.135, 0.06),
    mask: new THREE.CylinderGeometry(0.034, 0.048, 0.072, 6),
    filter: new THREE.CylinderGeometry(0.028, 0.03, 0.032, 7),
    goggleFrame: new THREE.BoxGeometry(0.124, 0.054, 0.036),
    goggleLens: new THREE.BoxGeometry(0.112, 0.042, 0.012),
    upperArm: baggy(0.064, 0.055, 0.29, 7, 1.7, 0.09),
    foreArm: baggy(0.056, 0.044, 0.27, 7, 2.9, 0.09),
    cuff: new THREE.CylinderGeometry(0.046, 0.046, 0.024, 7),
    hand: new THREE.BoxGeometry(0.052, 0.088, 0.064),
    thumb: new THREE.BoxGeometry(0.024, 0.042, 0.026),
    thigh: baggy(0.092, 0.076, 0.43, 7, 0.8, 0.08),
    shin: baggy(0.076, 0.062, 0.4, 7, 3.4, 0.09),
    ankleTape: new THREE.CylinderGeometry(0.064, 0.064, 0.024, 7),
    shoe: new THREE.BoxGeometry(0.105, 0.072, 0.235),
    sole: new THREE.BoxGeometry(0.108, 0.014, 0.242),
    backPatch: null as unknown as THREE.BufferGeometry,
    chestPatch: null as unknown as THREE.BufferGeometry,
    torchBody: new THREE.CylinderGeometry(0.019, 0.02, 0.24, 8),
    torchHead: new THREE.CylinderGeometry(0.02, 0.032, 0.065, 8),
    torchLens: new THREE.CylinderGeometry(0.026, 0.026, 0.008, 8),
    camBody: new THREE.BoxGeometry(0.135, 0.058, 0.092),
    camPrism: new THREE.BoxGeometry(0.056, 0.052, 0.032),
    camLens: new THREE.CylinderGeometry(0.034, 0.036, 0.078, 8),
    camRing: new THREE.CylinderGeometry(0.037, 0.037, 0.012, 8),
    camGlass: new THREE.CylinderGeometry(0.028, 0.028, 0.006, 8),
    flashHead: new THREE.BoxGeometry(0.056, 0.042, 0.052),
    flashPanel: new THREE.PlaneGeometry(0.046, 0.028),
  }

  // écussons conformés au torse (dos et poitrine)
  geos.backPatch = conformPatch(geos.torso, 0, 0.15, 0.24, 0.105, -1)
  geos.chestPatch = conformPatch(geos.torso, 0.072, 0.16, 0.105, 0.046, 1)

  const mats = {
    tyvek: std("#e6e9ec", 0.82),
    seam: std("#6a89a8", 0.7),
    zip: std("#757e88", 0.55, 0.25),
    skin: std("#cfa68a", 0.85),
    mask: std("#2a3038", 0.72),
    filter: std("#48525e", 0.65, 0.1),
    goggleFrame: std("#1d2228", 0.6),
    goggleLens: new THREE.MeshStandardMaterial({ color: "#9bc6dc", roughness: 0.16, metalness: 0.25, transparent: true, opacity: 0.82 }),
    glove: std("#2e78b8", 0.48),
    shoe: std("#2a6ea8", 0.76),
    sole: std("#1e2329", 0.9),
    patch: new THREE.MeshStandardMaterial({ map: tex, roughness: 0.78, side: THREE.DoubleSide }),
    metalDark: std("#1a1d22", 0.4, 0.55),
    metalSilver: std("#8d96a0", 0.32, 0.75),
    lensGlass: new THREE.MeshStandardMaterial({ color: "#1c2d3d", roughness: 0.12, metalness: 0.45 }),
    torchLens: new THREE.MeshStandardMaterial({ color: "#fff5dc", emissive: "#ffe8b4", emissiveIntensity: 0, roughness: 0.2 }),
    flashPanel: new THREE.MeshStandardMaterial({ color: "#e6f2ff", emissive: "#dcf0ff", emissiveIntensity: 0, roughness: 0.25 }),
  }

  return { geos, mats, tex }
}

type Assets = ReturnType<typeof createAssets>
const AssetsCtx = createContext<Assets | null>(null)

/* ─── Humanoïde low-poly articulé (~1,75 m) en combinaison Tyvek ─── */
function Tech({ variant, rig }: { variant: Variant; rig: Rig }) {
  const { geos: g, mats: m } = useContext(AssetsCtx)!
  const spotTarget = useMemo(() => new THREE.Object3D(), [])
  const flashTarget = useMemo(() => new THREE.Object3D(), [])
  const bind = (k: JointName) => (el: THREE.Group | null) => {
    rig[k] = el
  }

  return (
    <group ref={bind("root")} position={[0, -60, 0]}>
      <group ref={bind("hips")} position={[0, 0.9, 0]}>
        <mesh geometry={g.pelvis} material={m.tyvek} scale={[1.05, 1, 0.78]} castShadow receiveShadow />

        <group ref={bind("spine")} position={[0, 0.1, 0]}>
          <mesh geometry={g.waist} material={m.tyvek} position={[0, 0.08, 0]} scale={[1.02, 1, 0.76]} castShadow receiveShadow />
          <mesh geometry={g.beltTape} material={m.seam} position={[0, 0.04, 0]} scale={[1.04, 1, 0.79]} castShadow receiveShadow />

          <group ref={bind("chest")} position={[0, 0.18, 0]}>
            <mesh geometry={g.torso} material={m.tyvek} position={[0, 0.13, 0]} scale={[1.08, 1, 0.74]} castShadow receiveShadow />
            <mesh geometry={g.zipFlap} material={m.tyvek} position={[0, 0.04, 0.15]} castShadow receiveShadow />
            <mesh geometry={g.zipLine} material={m.zip} position={[0, 0.04, 0.155]} castShadow />
            <mesh geometry={g.seamStrip} material={m.seam} position={[0.175, 0.13, 0]} rotation={[0, 0, -0.08]} castShadow />
            <mesh geometry={g.seamStrip} material={m.seam} position={[-0.175, 0.13, 0]} rotation={[0, 0, 0.08]} castShadow />
            <mesh geometry={g.backPatch} material={m.patch} />
            <mesh geometry={g.chestPatch} material={m.patch} />

            <group ref={bind("neck")} position={[0, 0.28, 0]}>
              <mesh geometry={g.neck} material={m.tyvek} position={[0, 0.04, 0]} castShadow receiveShadow />
              <group ref={bind("head")} position={[0, 0.08, 0]}>
                <mesh geometry={g.hood} material={m.tyvek} position={[0, 0.085, -0.008]} scale={[0.98, 1.12, 1.06]} castShadow receiveShadow />
                <mesh geometry={g.hoodRim} material={m.seam} position={[0, 0.075, 0.086]} scale={[0.92, 1.12, 0.65]} castShadow />
                <mesh geometry={g.face} material={m.skin} position={[0, 0.072, 0.082]} castShadow receiveShadow />
                <mesh geometry={g.goggleFrame} material={m.goggleFrame} position={[0, 0.102, 0.112]} castShadow />
                <mesh geometry={g.goggleLens} material={m.goggleLens} position={[0, 0.102, 0.128]} />
                <mesh geometry={g.mask} material={m.mask} position={[0, 0.036, 0.122]} rotation={[0.42, 0, 0]} castShadow />
                <mesh geometry={g.filter} material={m.filter} position={[0.052, 0.032, 0.108]} rotation={[0.25, 0, -1.05]} castShadow />
                <mesh geometry={g.filter} material={m.filter} position={[-0.052, 0.032, 0.108]} rotation={[0.25, 0, 1.05]} castShadow />
              </group>
            </group>

            {(["L", "R"] as const).map((side) => {
              const s = side === "L" ? 1 : -1
              return (
                <group key={side} ref={bind(side === "L" ? "shoulderL" : "shoulderR")} position={[s * 0.215, 0.23, 0]}>
                  <mesh geometry={g.upperArm} material={m.tyvek} position={[0, -0.14, 0]} castShadow receiveShadow />
                  <group ref={bind(side === "L" ? "elbowL" : "elbowR")} position={[0, -0.28, 0]}>
                    <mesh geometry={g.foreArm} material={m.tyvek} position={[0, -0.13, 0]} castShadow receiveShadow />
                    <mesh geometry={g.cuff} material={m.seam} position={[0, -0.245, 0]} castShadow />
                    <group ref={bind(side === "L" ? "handL" : "handR")} position={[0, -0.26, 0]}>
                      <mesh geometry={g.hand} material={m.glove} position={[0, -0.04, 0]} castShadow receiveShadow />
                      <mesh geometry={g.thumb} material={m.glove} position={[-s * 0.024, -0.028, 0.022]} castShadow />

                      {side === "R" && variant === "light" && (
                        <group position={[0, -0.04, 0]}>
                          <mesh geometry={g.torchBody} material={m.metalDark} position={[0, -0.05, 0]} castShadow />
                          <mesh geometry={g.torchHead} material={m.metalDark} position={[0, -0.185, 0]} castShadow />
                          <mesh geometry={g.torchLens} material={m.torchLens} position={[0, -0.22, 0]} />
                          <primitive object={spotTarget} position={[0, -3.5, 0]} />
                          <spotLight
                            ref={(el) => { rig.spot = el }}
                            position={[0, -0.225, 0]}
                            target={spotTarget}
                            color="#fff1d6"
                            intensity={0}
                            distance={6}
                            angle={0.35}
                            penumbra={0.5}
                            decay={1.4}
                            castShadow={false}
                          />
                        </group>
                      )}

                      {side === "R" && variant === "camera" && (
                        <group position={[0.055, -0.04, 0.01]}>
                          <mesh geometry={g.camBody} material={m.metalDark} castShadow />
                          <mesh geometry={g.camPrism} material={m.metalDark} position={[0, 0, 0.058]} castShadow />
                          <mesh geometry={g.camLens} material={m.metalDark} position={[0, -0.055, -0.002]} castShadow />
                          <mesh geometry={g.camRing} material={m.metalSilver} position={[0, -0.062, -0.002]} castShadow />
                          <mesh geometry={g.camGlass} material={m.lensGlass} position={[0, -0.095, -0.002]} />
                          <mesh geometry={g.flashHead} material={m.metalDark} position={[0, -0.008, 0.095]} castShadow />
                          <mesh geometry={g.flashPanel} material={m.flashPanel} position={[0, -0.03, 0.095]} rotation={[Math.PI / 2, 0, 0]} />
{/* flash cobra : un cône dans l'axe de l'objectif (vers -y de l'appareil),
                              il éclaire ce qu'on photographie, pas toute la pièce */}
                          <primitive object={flashTarget} position={[0, -3, 0.1]} />
                          <spotLight
                            ref={(el) => { rig.flash = el }}
                            position={[0, -0.03, 0.1]}
                            target={flashTarget}
                            color="#eef6ff"
                            intensity={0}
                            distance={10}
                            angle={0.62}
                            penumbra={0.45}
                            decay={1.1}
                            castShadow={false}
                          />
                        </group>
                      )}
                    </group>
                  </group>
                </group>
              )
            })}
          </group>
        </group>

        {(["L", "R"] as const).map((side) => {
          const s = side === "L" ? 1 : -1
          return (
            <group key={side} ref={bind(side === "L" ? "hipL" : "hipR")} position={[s * 0.105, -0.02, 0]}>
              <mesh geometry={g.thigh} material={m.tyvek} position={[0, -0.21, 0]} castShadow receiveShadow />
              <group ref={bind(side === "L" ? "kneeL" : "kneeR")} position={[0, -0.42, 0]}>
                <mesh geometry={g.shin} material={m.tyvek} position={[0, -0.195, 0]} castShadow receiveShadow />
                <mesh geometry={g.ankleTape} material={m.seam} position={[0, -0.375, 0]} castShadow />
                <group ref={bind(side === "L" ? "footL" : "footR")} position={[0, -0.39, 0]}>
                  <mesh geometry={g.shoe} material={m.shoe} position={[0, -0.03, 0.042]} castShadow receiveShadow />
                  <mesh geometry={g.sole} material={m.sole} position={[0, -0.063, 0.042]} castShadow />
                </group>
              </group>
            </group>
          )
        })}
      </group>
    </group>
  )
}

/* ─── Poses et chorégraphie ─── */
function resetPose(r: Rig) {
  const joints: JointName[] = [
    "hips", "spine", "chest", "neck", "head",
    "shoulderL", "elbowL", "handL", "shoulderR", "elbowR", "handR",
    "hipL", "kneeL", "footL", "hipR", "kneeR", "footR",
  ]
  for (const k of joints) r[k]?.rotation.set(0, 0, 0)
  if (r.hips) r.hips.position.set(0, 0.9, 0)
  if (r.shoulderL) r.shoulderL.rotation.z = 0.1
  if (r.shoulderR) {
    r.shoulderR.rotation.order = "YXZ"
    r.shoulderR.rotation.z = -0.1
  }
  if (r.neck) r.neck.rotation.order = "YXZ"
}

/* Rubalise (z = 3,25) : on la soulève de la main gauche et on passe dessous
   en se baissant. Renvoie l'intensité du passage (0..1) pour la bande. */
const TAPE_Z = 3.25
// cloche angulaire : pic quand la phase passe par c
const bump = (ph: number, c: number, w: number) => Math.exp(-Math.pow(wrap(ph - c) / w, 2))

/* Démarche : cycle complet de la jambe (attaque talon, appui, poussée, pas
   oscillant), bassin qui tourne, bascule et se déplace sur la jambe d'appui,
   buste en contre-rotation, tête stabilisée, bras en retard sur les jambes.
   La main droite porte l'appareil ou la lampe : bras plus fléchi, moins de balancier. */
function applyWalk(r: Rig, dist: number, amp: number, z: number, seed = 0) {
  const p = dist * 4.6 // 2 pas par cycle (~0,68 m le pas)
  const s = Math.sin(p)
  const c = Math.cos(p)
  // fenêtre large : on lève la main avant d'arriver, on la lâche une fois passé
  const tape = Math.exp(-Math.pow((z - TAPE_Z) / 0.42, 2)) * amp
  const duck = Math.exp(-Math.pow((z - TAPE_Z) / 0.26, 2)) * amp

  // bassin : plus haut en milieu d'appui, plus bas en double appui ; il glisse sur la jambe porteuse
  r.hips!.position.y = 0.9 + (0.019 * Math.cos(2 * p) - 0.012) * amp - duck * 0.2
  r.hips!.position.x = -0.022 * c * amp
  r.hips!.rotation.y = -0.1 * s * amp
  r.hips!.rotation.z = -0.045 * c * amp
  r.hips!.rotation.x = 0.03 * amp
  // colonne : légère inclinaison vers l'avant, compense la bascule du bassin
  r.spine!.rotation.x = (0.05 + 0.015 * Math.cos(2 * p + 0.6)) * amp + duck * 0.42
  r.spine!.rotation.z = 0.035 * c * amp
  r.spine!.rotation.y = 0.05 * s * amp
  r.chest!.rotation.x = duck * 0.2 - 0.01 * Math.cos(2 * p) * amp
  r.chest!.rotation.y = 0.09 * s * amp
  r.chest!.rotation.z = 0.012 * c * amp
  // tête : annule la rotation du buste, regard droit devant, petit hochement amorti
  r.neck!.rotation.y = -0.04 * s * amp + 0.05 * Math.sin(dist * 0.9 + seed) * amp
  r.neck!.rotation.x = 0.04 * amp - 0.025 * Math.cos(2 * p - 0.5) * amp - duck * 0.35
  r.head!.rotation.z = -0.02 * c * amp

  // jambes : phase propre à chacune (droite décalée d'un demi-cycle)
  const leg = (ph: number, hip: THREE.Group, knee: THREE.Group, foot: THREE.Group) => {
    const sp = Math.sin(ph)
    // flexion de hanche, avec un léger retard en fin d'oscillation
    hip.rotation.x = (-0.46 * sp - 0.06 + 0.05 * Math.sin(2 * ph)) * amp - duck * 0.45
    // genou : grande flexion en pas oscillant, petite flexion à la réception
    const swing = Math.pow(Math.max(0, Math.cos(ph - 0.25)), 1.6)
    const load = bump(ph, Math.PI / 2 + 0.45, 0.45)
    knee.rotation.x = (swing * 0.95 + load * 0.16 + 0.05) * amp + duck * 0.7
    // cheville : pointe relevée à l'attaque, poussée sur l'avant-pied au départ, pied à plat sinon
    const heel = bump(ph, Math.PI / 2 + 0.1, 0.35)
    const push = bump(ph, -Math.PI / 2 - 0.35, 0.4)
    const clear = bump(ph, 0.1, 0.5)
    foot.rotation.x = (-0.24 * heel + 0.42 * push - 0.12 * clear) * amp
  }
  leg(p, r.hipL!, r.kneeL!, r.footL!)
  leg(p + Math.PI, r.hipR!, r.kneeR!, r.footR!)

  // bras gauche : balancier en opposition avec la jambe gauche, coude qui suit avec retard ;
  // près de la rubalise, il part la soulever
  const al = Math.sin(p - 0.3)
  r.shoulderL!.rotation.x = lerp(0.36 * al * amp, -2.0, tape)
  r.shoulderL!.rotation.z = lerp(0.1 + 0.03 * amp, -0.15, tape)
  r.elbowL!.rotation.x = lerp(-0.18 - 0.38 * Math.max(0, -Math.sin(p - 0.7)) * amp, -0.35, tape)
  r.handL!.rotation.x = -0.1 * Math.sin(p - 1.0) * amp
  // bras droit : chargé, il balance peu et reste plié
  const ar = Math.sin(p + Math.PI - 0.3)
  r.shoulderR!.rotation.x = (0.16 * ar - 0.12) * amp
  r.shoulderR!.rotation.z = -0.1 - 0.04 * amp
  r.elbowR!.rotation.x = -0.22 - (0.42 + 0.12 * Math.max(0, Math.sin(p - 0.6))) * amp
  return tape
}

/* Respiration et micro-mouvements, ajoutés à toute pose : personne ne reste figé */
function breathe(r: Rig, t: number, seed: number) {
  const b = Math.sin(t * 2.1 + seed)
  r.chest!.rotation.x += 0.018 * b
  r.shoulderL!.rotation.z += 0.012 * b
  r.shoulderR!.rotation.z -= 0.012 * b
  r.neck!.rotation.y += 0.04 * Math.sin(t * 0.7 + seed * 2) + 0.02 * Math.sin(t * 1.9 + seed)
  r.head!.rotation.x += 0.015 * Math.sin(t * 1.3 + seed)
  r.spine!.rotation.z += 0.01 * Math.sin(t * 0.9 + seed)
}

/* Masquer un technicien sans le rendre invisible : sa lampe et son flash
   doivent rester dans la scène (sinon le nombre de lumières change et three.js
   recompile tous les matériaux, d'où des saccades). On le gare sous le sol. */
const PARK_Y = -60
function show(r: Rig, on: boolean) {
  r.root!.visible = true
  if (!on) r.root!.position.set(0, PARK_Y, 0)
}

/** Publie le point où la bande est tenue : la main gauche du technicien
    (position monde), lue par la rubalise de la scène */
const HAND = new THREE.Vector3()
function liftTape(slot: number, r: Rig | null, on: number) {
  const l = fx.tapeLift[slot]
  l.on = on
  if (!r?.handL || on <= 0) return
  r.root!.updateMatrixWorld(true)
  r.handL.getWorldPosition(HAND)
  l.x = HAND.x
  l.z = TAPE_Z
  l.y = HAND.y
}

function animateCameraTech(r: Rig, t: number, flashMat: THREE.MeshStandardMaterial) {
  const vis = smooth(0.55, 0.85, t) * (1 - smooth(13.15, 13.3, t))
  if (vis <= 0.001) {
    liftTape(0, null, 0)
    show(r, false)
    if (r.flash) r.flash.intensity = 0
    flashMat.emissiveIntensity = 0
    return
  }
  show(r, true)
  r.root!.scale.setScalar(1) // taille réelle : ils sortent du noir, ils ne « grandissent » pas
  resetPose(r)

  if (t < 3.4) {
    const w = samplePath(PATH_A_IN, (t - 1.45) / 1.95)
    r.root!.position.set(w.x, 0, w.z)
    r.root!.rotation.y = lerpAngle(w.yaw, Math.PI, smooth(2.95, 3.4, t))
    liftTape(0, r, applyWalk(r, w.dist, w.amp, w.z, 0))
  } else if (t < 9.8) {
    liftTape(0, null, 0)
    r.root!.position.set(1.35, 0, 1.72) // à bonne distance du badge (genou devant lui, pas dessus)
    const outYaw = samplePath(PATH_A_OUT, 0.02).yaw
    r.root!.rotation.y = lerpAngle(Math.PI, outYaw, smooth(9.4, 9.8, t))
    const kneel = smooth(3.4, 4.35, t) * (1 - smooth(8.85, 9.75, t))
    const aim = smooth(3.85, 4.5, t) * (1 - smooth(8.5, 9.25, t))
    const shift = Math.sin(Math.max(0, t - 4.35) * 1.4) * 0.08 * aim

    r.hips!.position.y = lerp(0.9, 0.49, kneel)
    r.spine!.rotation.x = 0.2 * kneel
    r.chest!.rotation.x = 0.18 * kneel
    r.chest!.rotation.y = shift
    r.neck!.rotation.x = 0.48 * kneel
    r.neck!.rotation.y = shift * 0.6
    r.head!.rotation.x = 0.22 * kneel

    r.hipL!.rotation.x = -1.55 * kneel
    r.kneeL!.rotation.x = 1.56 * kneel
    r.footL!.rotation.x = -0.02 * kneel
    r.hipR!.rotation.x = 0.15 * kneel
    r.kneeR!.rotation.x = 1.42 * kneel
    r.footR!.rotation.x = -0.95 * kneel

    r.shoulderR!.rotation.x = -0.82 * aim
    r.shoulderR!.rotation.z = lerp(-0.1, 0.34, aim)
    r.elbowR!.rotation.x = lerp(-0.22, -1.16, aim)
    r.elbowR!.rotation.z = 0.22 * aim
    r.handR!.rotation.x = 0.72 * aim
    r.shoulderL!.rotation.x = -0.84 * aim
    r.shoulderL!.rotation.z = lerp(0.1, -0.34, aim)
    r.elbowL!.rotation.x = lerp(-0.2, -1.16, aim)
    r.elbowL!.rotation.z = -0.22 * aim
  } else if (t < 11.75) {
    const w = samplePath(PATH_A_OUT, (t - 9.8) / 1.95)
    r.root!.position.set(w.x, 0, w.z)
    r.root!.rotation.y = w.yaw
    liftTape(0, r, applyWalk(r, w.dist, w.amp, w.z, 0))
  } else {
    // au bord du socle : il se retourne et photographie toute la pièce
    liftTape(0, null, 0)
    const end = samplePath(PATH_A_OUT, 1)
    r.root!.position.set(end.x, 0, end.z)
    r.root!.rotation.y = lerpAngle(end.yaw, Math.PI, smooth(11.75, 12.15, t))
    const aim = smooth(12.0, 12.3, t) * (1 - smooth(12.6, 12.95, t))
    r.neck!.rotation.x = 0.1 * aim
    r.shoulderR!.rotation.x = -1.25 * aim
    r.shoulderR!.rotation.z = lerp(-0.1, 0.3, aim)
    r.elbowR!.rotation.x = lerp(-0.22, -1.35, aim)
    r.handR!.rotation.x = 0.9 * aim
    r.shoulderL!.rotation.x = -1.2 * aim
    r.shoulderL!.rotation.z = lerp(0.1, -0.3, aim)
    r.elbowL!.rotation.x = lerp(-0.2, -1.35, aim)
  }

  breathe(r, t, 0)

  let pulse = 0
  for (const ft of FLASH_TIMES) {
    const dt = t - ft
    if (dt >= 0 && dt < 0.085) {
      const k = dt < 0.012 ? dt / 0.012 : Math.pow(1 - (dt - 0.012) / 0.073, 2.2)
      if (k > pulse) pulse = k
    }
  }
  if (r.flash) r.flash.intensity = pulse * 140 // cône étroit : il faut de la puissance pour blanchir le sujet
  flashMat.emissiveIntensity = pulse * 12
}

function animateLightTech(r: Rig, t: number, lensMat: THREE.MeshStandardMaterial) {
  const vis = smooth(0.6, 0.9, t) * (1 - smooth(13.15, 13.3, t))
  if (vis <= 0.001) {
    liftTape(1, null, 0)
    show(r, false)
    if (r.spot) r.spot.intensity = 0
    lensMat.emissiveIntensity = 0
    return
  }
  show(r, true)
  r.root!.scale.setScalar(1) // taille réelle : ils sortent du noir, ils ne « grandissent » pas
  resetPose(r)

  let aim = 0
  if (t < 5.05) {
    const w = samplePath(PATH_B_IN, (t - 1.5) / 3.55)
    r.root!.position.set(w.x, 0, w.z)
    r.root!.rotation.y = lerpAngle(w.yaw, Math.PI, smooth(4.6, 5.05, t))
    liftTape(1, r, applyWalk(r, w.dist, w.amp, w.z, 2.1))
  } else if (t < 8.45) {
    liftTape(1, null, 0)
    r.root!.position.set(-1.1, 0, -1.9)
    const outYaw = samplePath(PATH_B_OUT, 0.02).yaw
    r.root!.rotation.y = lerpAngle(Math.PI, outYaw, smooth(8.05, 8.45, t))
    aim = smooth(5.05, 5.55, t) * (1 - smooth(8.0, 8.45, t))
    const u = Math.max(0, t - 5.35)
    const sweep = Math.sin(u * 1.35) * 0.85 + Math.sin(u * 2.7 + 0.6) * 0.15
    const pitch = Math.sin(u * 0.95 + 0.4) * 0.16 + Math.cos(u * 2.1) * 0.06

    r.chest!.rotation.y = sweep * 0.22 * aim
    r.neck!.rotation.y = sweep * 0.4 * aim
    r.neck!.rotation.x = (-0.32 + pitch * 0.65) * aim
    r.shoulderR!.rotation.x = (-0.58 + pitch) * aim
    r.shoulderR!.rotation.y = sweep * 0.42 * aim
    r.shoulderR!.rotation.z = lerp(-0.1, 0.08, aim)
    r.elbowR!.rotation.x = lerp(-0.22, -1.68, aim)
    r.shoulderL!.rotation.x = -0.12 * aim
    r.elbowL!.rotation.x = -0.35 * aim
  } else if (t < 11.95) {
    const w = samplePath(PATH_B_OUT, (t - 8.45) / 3.5)
    r.root!.position.set(w.x, 0, w.z)
    r.root!.rotation.y = w.yaw
    liftTape(1, r, applyWalk(r, w.dist, w.amp, w.z, 2.1))
  } else {
    // au bord : il se retourne vers la pièce, lampe tendue, puis l'éteint
    liftTape(1, null, 0)
    const end = samplePath(PATH_B_OUT, 1)
    r.root!.position.set(end.x, 0, end.z)
    r.root!.rotation.y = lerpAngle(end.yaw, Math.PI, smooth(11.95, 12.35, t))
    // bras détendu, lampe braquée au sol devant lui, puis il l'éteint
    const hold = smooth(12.0, 12.3, t)
    r.shoulderR!.rotation.x = -0.32 * hold
    r.shoulderR!.rotation.z = lerp(-0.1, -0.06, hold)
    r.elbowR!.rotation.x = lerp(-0.22, -0.5, hold)
    r.handR!.rotation.x = 0.15 * hold
  }

  breathe(r, t, 2.1)

  // clic d'allumage au bord du socle (petit raté), clic d'extinction avant de partir
  const on = t < 0.95 ? 0 : t < 1.0 ? 1 : t < 1.05 ? 0 : t < 12.55 ? 1 : 0
  if (r.spot) r.spot.intensity = lerp(2.2, 4.2, aim) * on
  lensMat.emissiveIntensity = lerp(1.5, 2.8, aim) * on
}

/* Les silhouettes sortent du noir puis y retournent : on assombrit leurs
   matériaux (pas de fondu de transparence, pas de mise à l'échelle) */
function presence(t: number) {
  return smooth(0.75, 1.7, t) * (1 - smooth(12.6, 13.15, t))
}

export function ForensicTeam() {
  const { reduced } = useContext(Ctx)
  const assets = useMemo(createAssets, [])
  const rigA = useMemo(makeRig, [])
  const rigB = useMemo(makeRig, [])
  // couleurs d'origine des matériaux de tenue, pour les assombrir
  const bases = useMemo(
    () =>
      Object.entries(assets.mats)
        .filter(([k]) => k !== "torchLens" && k !== "flashPanel")
        .map(([, m]) => ({ m, c: m.color.clone() })),
    [assets]
  )
  const shade = (p: number) => bases.forEach(({ m, c }) => m.color.copy(c).multiplyScalar(p))
  // phares d'un fourgon qui se gare : un balayage blanc sur le sol, à l'arrivée
  const head = useRef<THREE.SpotLight>(null)
  const headTarget = useMemo(() => new THREE.Object3D(), [])

  useEffect(
    () => () => {
      Object.values(assets.geos).forEach((g) => g.dispose())
      Object.values(assets.mats).forEach((m) => m.dispose())
      assets.tex.dispose()
    },
    [assets]
  )

  useFrame(() => {
    if (!rigA.root || !rigB.root) return
    const ms = sinceCut()
    const active = powerOff() && ms >= 0 && ms < BLACKOUT_MS

    if (head.current) {
      const u = (ms / 1000 - 0.1) / 1.8
      const on = active && !reduced && u > 0 && u < 1 ? Math.pow(Math.sin(u * Math.PI), 1.2) : 0
      head.current.intensity = on * 60
      headTarget.position.set(lerp(3.2, -2.6, clamp(u)), 0, lerp(2.4, 1.2, clamp(u)))
    }

    if (!active) {
      liftTape(0, null, 0)
      liftTape(1, null, 0)
      show(rigA, false)
      show(rigB, false)
      if (rigA.flash) rigA.flash.intensity = 0
      if (rigB.spot) rigB.spot.intensity = 0
      assets.mats.flashPanel.emissiveIntensity = 0
      assets.mats.torchLens.emissiveIntensity = 0
      return
    }

    if (reduced) {
      shade(1)
      const visible = ms >= 300 && ms < BLACKOUT_MS - 300
      show(rigA, visible)
      show(rigB, visible)
      if (rigA.flash) rigA.flash.intensity = 0
      assets.mats.flashPanel.emissiveIntensity = 0
      if (rigB.spot) rigB.spot.intensity = visible ? 3.2 : 0
      assets.mats.torchLens.emissiveIntensity = visible ? 2.0 : 0
      if (!visible) return

      resetPose(rigA)
      rigA.root.position.set(1.35, 0, 1.72)
      rigA.root.rotation.y = Math.PI
      rigA.root.scale.setScalar(1)
      rigA.neck!.rotation.x = 0.45
      rigA.shoulderR!.rotation.x = -0.65
      rigA.shoulderR!.rotation.z = 0.25
      rigA.elbowR!.rotation.x = -1.0
      rigA.handR!.rotation.x = 0.55

      resetPose(rigB)
      rigB.root.position.set(-1.1, 0, -1.9)
      rigB.root.rotation.y = Math.PI
      rigB.root.scale.setScalar(1)
      rigB.neck!.rotation.x = -0.32
      rigB.shoulderR!.rotation.x = -0.58
      rigB.shoulderR!.rotation.z = 0.08
      rigB.elbowR!.rotation.x = -1.68
      return
    }

    const t = ms / 1000
    shade(presence(t))
    animateCameraTech(rigA, t, assets.mats.flashPanel)
    animateLightTech(rigB, t, assets.mats.torchLens)
  })

  return (
    <AssetsCtx.Provider value={assets}>
      <group>
        <Tech variant="camera" rig={rigA} />
        <Tech variant="light" rig={rigB} />
        {/* phares (toujours montés : le nombre de lumières ne change jamais) */}
        <primitive object={headTarget} />
        <spotLight
          ref={head}
          target={headTarget}
          position={[5.5, 0.9, 6.5]}
          color="#e8eeff"
          intensity={0}
          distance={16}
          angle={0.42}
          penumbra={0.65}
          decay={1.2}
          castShadow={false}
        />
      </group>
    </AssetsCtx.Provider>
  )
}
