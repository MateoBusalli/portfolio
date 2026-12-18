/* Plante en pot (monstera) dans le coin du fond, près de l'armoire.
   Modèle procédural conçu avec Gemini : feuilles courbes pliées sur la
   nervure, encoches, tiges en arc, léger balancement (coupé si reduced). */
import { useEffect, useMemo, useRef } from "react"
import { useFrame, type ThreeElements } from "@react-three/fiber"
import * as THREE from "three"

function mulberry32(seed: number) {
  let s = seed | 0
  return () => {
    s = (s + 0x6d2b79f5) | 0
    let t = Math.imul(s ^ (s >>> 15), 1 | s)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function soilGeometry(radius: number, y: number, seg: number, rand: () => number) {
  const pos: number[] = [0, y + 0.016, 0]
  const idx: number[] = []
  for (const [r, lift, amp] of [
    [radius * 0.52, 0.008, 0.014],
    [radius, 0, 0.006],
  ]) {
    for (let i = 0; i < seg; i++) {
      const th = (i / seg) * Math.PI * 2
      pos.push(Math.cos(th) * r, y + lift + (rand() - 0.5) * amp, Math.sin(th) * r)
    }
  }
  for (let i = 0; i < seg; i++) {
    const n = (i + 1) % seg
    idx.push(0, 1 + n, 1 + i, 1 + i, 1 + seg + n, 1 + seg + i, 1 + i, 1 + n, 1 + seg + n)
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3))
  g.setIndex(idx)
  g.computeVertexNormals()
  return g
}

function stemGeometry(p1: THREE.Vector3, p2: THREE.Vector3, r0: number, r1: number, segs = 7, sides = 5) {
  const pos: number[] = []
  const idx: number[] = []
  const s1 = new THREE.Vector3(-p2.z, 0, p2.x)
  if (s1.lengthSq() < 1e-6) s1.set(1, 0, 0)
  else s1.normalize()
  const diff = p2.clone().sub(p1)
  const pt = new THREE.Vector3()
  const tan = new THREE.Vector3()
  const s2 = new THREE.Vector3()
  for (let i = 0; i <= segs; i++) {
    const t = i / segs
    const u = 1 - t
    pt.set(0, 0, 0).addScaledVector(p1, 2 * u * t).addScaledVector(p2, t * t)
    tan.copy(p1).multiplyScalar(2 * u).addScaledVector(diff, 2 * t).normalize()
    s2.crossVectors(tan, s1).normalize()
    const r = r0 + (r1 - r0) * t
    for (let j = 0; j < sides; j++) {
      const a = (j / sides) * Math.PI * 2
      const c = Math.cos(a) * r
      const s = Math.sin(a) * r
      pos.push(pt.x + s1.x * c + s2.x * s, pt.y + s1.y * c + s2.y * s, pt.z + s1.z * c + s2.z * s)
    }
    if (i < segs) {
      for (let j = 0; j < sides; j++) {
        const a = i * sides + j
        const b = i * sides + ((j + 1) % sides)
        idx.push(a, b, a + sides, b, b + sides, a + sides)
      }
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3))
  g.setIndex(idx)
  g.computeVertexNormals()
  return g
}

function leafGeometry(len: number, wid: number, arch: number, fold: number, clefts: [number[], number[]], rand: () => number) {
  const rows = 8
  const cols = [-1, -0.5, 0, 0.5, 1]
  const pos: number[] = []
  const idx: number[] = []
  for (let r = 0; r <= rows; r++) {
    const u = r / rows
    const env = u < 1 ? Math.pow(1 - u, 0.68) * (0.42 + 1.45 * Math.pow(u, 0.52)) : 0.004
    const spineY = Math.sin(u * Math.PI) * arch - u * u * arch * 1.15
    for (const s of cols) {
      const a = Math.abs(s)
      const hit = s < 0 ? clefts[0].includes(r) : s > 0 ? clefts[1].includes(r) : false
      const scale = hit ? (a > 0.75 ? 0.36 : 0.48) : 1
      const x = s * (wid * 0.5) * env * scale
      const z = u * len + (r === 0 ? -0.1 * len * Math.sin(a * Math.PI * 0.75) : 0)
      const foldY = fold * (a > 0.75 ? 0.85 : a * 1.3) * (1 - 0.55 * u)
      const jitter = a > 0 && r > 0 && r < rows ? (rand() - 0.5) * 0.008 : 0
      pos.push(x, spineY + foldY + jitter, z)
    }
    if (r < rows) {
      for (let c = 0; c < 4; c++) {
        const p = r * 5 + c
        const q = p + 5
        idx.push(p, q, p + 1, p + 1, q, q + 1)
      }
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3))
  g.setIndex(idx)
  g.computeVertexNormals()
  return g
}

const LEAF_COLORS = ["#1e3c25", "#25492c", "#1a3520", "#2c5331"]
const SAUCER_PTS = [[0, 0], [0.132, 0], [0.16, 0.032], [0.153, 0.035], [0.125, 0.014], [0, 0.014]].map(([x, y]) => new THREE.Vector2(x, y))
const POT_PTS = [[0, 0.014], [0.112, 0.014], [0.146, 0.285], [0.16, 0.292], [0.162, 0.335], [0.145, 0.34], [0.138, 0.332], [0.135, 0.275]].map(([x, y]) => new THREE.Vector2(x, y))

export function Plant({ reduced = false, ...props }: ThreeElements["group"] & { reduced?: boolean }) {
  const frondsRef = useRef<(THREE.Group | null)[]>([])
  const data = useMemo(() => {
    const rand = mulberry32(4217)
    const saucerGeo = new THREE.LatheGeometry(SAUCER_PTS, 14)
    const potGeo = new THREE.LatheGeometry(POT_PTS, 14)
    const soilGeo = soilGeometry(0.138, 0.298, 14, rand)
    const saucerMat = new THREE.MeshStandardMaterial({ color: "#583024", roughness: 0.9, metalness: 0.02, flatShading: true })
    const potMat = new THREE.MeshStandardMaterial({ color: "#6e3d2d", roughness: 0.88, metalness: 0.02, flatShading: true })
    const soilMat = new THREE.MeshStandardMaterial({ color: "#261d17", roughness: 0.96, metalness: 0, flatShading: true })
    const stemMat = new THREE.MeshStandardMaterial({ color: "#274729", roughness: 0.72, metalness: 0, flatShading: true })
    const leafMats = LEAF_COLORS.map((color) => new THREE.MeshStandardMaterial({ color, roughness: 0.62, metalness: 0.04, flatShading: true, side: THREE.DoubleSide }))
    const fronds = Array.from({ length: 13 }, (_, i) => {
      const k = i / 12
      const az = i * 2.399963 + (rand() - 0.5) * 0.22
      const baseR = 0.015 + (1 - k) * 0.032
      const reach = 0.3 - k * 0.17 + (rand() - 0.5) * 0.04
      const dy = 0.16 + k * 0.5 + (rand() - 0.5) * 0.04
      const p1 = new THREE.Vector3(Math.cos(az) * reach * 0.36, dy * 0.72, Math.sin(az) * reach * 0.36)
      const p2 = new THREE.Vector3(Math.cos(az) * reach, dy, Math.sin(az) * reach)
      const len = 0.34 - Math.abs(k - 0.45) * 0.1 + (rand() - 0.5) * 0.03
      const clefts: [number[], number[]] = i % 2 ? [[3, 6], [2, 5]] : [[2, 5], [3, 6]]
      return {
        base: [Math.cos(az) * baseR, 0.295, Math.sin(az) * baseR] as [number, number, number],
        tip: [p2.x, p2.y, p2.z] as [number, number, number],
        stemGeo: stemGeometry(p1, p2, 0.009 - k * 0.0015, 0.0045),
        leafGeo: leafGeometry(len, len * (0.8 + rand() * 0.1), 0.042 + rand() * 0.018, 0.022 + rand() * 0.008, clefts, rand),
        leafRot: new THREE.Euler(0.34 - k * 0.66 + (rand() - 0.5) * 0.12, Math.PI / 2 - az, (rand() - 0.5) * 0.22, "YXZ"),
        mat: leafMats[Math.min(leafMats.length - 1, Math.floor(k * 2.5 + rand() * 1.6))],
        phase: rand() * Math.PI * 2,
        sway: 0.007 + k * 0.008,
      }
    })
    return { saucerGeo, potGeo, soilGeo, saucerMat, potMat, soilMat, stemMat, leafMats, fronds }
  }, [])
  useEffect(() => () => {
    for (const r of [data.saucerGeo, data.potGeo, data.soilGeo, data.saucerMat, data.potMat, data.soilMat, data.stemMat, ...data.leafMats]) r.dispose()
    data.fronds.forEach((f) => { f.stemGeo.dispose(); f.leafGeo.dispose() })
  }, [data])
  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    data.fronds.forEach((f, i) => {
      const g = frondsRef.current[i]
      if (!g) return
      g.rotation.z = reduced ? 0 : Math.sin(t * 0.85 + f.phase) * f.sway
      g.rotation.x = reduced ? 0 : Math.cos(t * 0.62 + f.phase * 1.3) * f.sway * 0.7
    })
  })
  return (
    <group {...props}>
      <mesh geometry={data.saucerGeo} material={data.saucerMat} castShadow receiveShadow />
      <mesh geometry={data.potGeo} material={data.potMat} castShadow receiveShadow />
      <mesh geometry={data.soilGeo} material={data.soilMat} castShadow receiveShadow />
      {data.fronds.map((f, i) => (
        <group key={i} ref={(el) => { frondsRef.current[i] = el }} position={f.base}>
          <mesh geometry={f.stemGeo} material={data.stemMat} castShadow receiveShadow />
          <mesh geometry={f.leafGeo} material={f.mat} position={f.tip} rotation={f.leafRot} castShadow receiveShadow />
        </group>
      ))}
    </group>
  )
}
