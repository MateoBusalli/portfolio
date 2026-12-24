import { createContext } from "react"
/* « Portails » : de l'interface DOM collée en perspective exacte sur
   une surface 3D (écran du portable, badge, téléphone, façade du serveur).
   La scène enregistre les surfaces (anchors), la page enregistre les
   éléments DOM (portalEls) ; un useFrame calcule à chaque image la
   matrix3d qui projette l'élément sur les 4 coins de la surface. */
import type * as THREE from "three"
import type { EvidenceId } from "./evidence"

export interface PortalSpec {
  /** Taille de la surface 3D (m) */
  w: number
  h: number
  /** Marge de cadrage caméra (1 = bord à bord) */
  margin: number
  /** Largeur de maquette du contenu DOM (px), mise à l'échelle par zoom */
  design: number
  /** false : la caméra cadre la surface mais aucun DOM n'est collé (tout est en 3D) */
  dom?: boolean
}

export const PORTALS: Partial<Record<EvidenceId, PortalSpec>> = {
  projets: { w: 0.57, h: 0.355, margin: 1.16, design: 1000 },
  enquete: { w: 1.9, h: 1.2, margin: 1.06, design: 0, dom: false },
  profil: { w: 0.16, h: 0.24, margin: 1.2, design: 0, dom: false },
  contact: { w: 0.145, h: 0.295, margin: 1.2, design: 360 },
  parcours: { w: 0.66, h: 0.44, margin: 1.22, design: 0, dom: false },
  competences: { w: 0.41, h: 1.05, margin: 1.2, design: 0, dom: false },
}

/** Rayon des coins de l'écran du téléphone (m), repris par le DOM collé dessus */
export const PHONE_SCREEN_RADIUS = 0.016

/** Façade d'un tiroir de la baie (cadrage quand on en ouvre un) */
export const RACK_UNIT: PortalSpec = { w: 0.4, h: 0.22, margin: 1.12, design: 0, dom: false }

/** Dossier de l'armoire ouvert en livre : double page (DOM collé dessus) */
export const FOLDER_READ: PortalSpec = { w: 0.56, h: 0.4, margin: 1.2, design: 1120 }

/** Gros plans hors registre (easter eggs) */
export const PEEKS: Record<string, PortalSpec> = {
  safe: { w: 0.5, h: 0.66, margin: 1.22, design: 0, dom: false },
  "safe-in": { w: 0.38, h: 0.3, margin: 1.15, design: 0, dom: false },
  case: { w: 0.66, h: 0.5, margin: 1.2, design: 0, dom: false },
  coat: { w: 0.75, h: 1.2, margin: 1.12, design: 0, dom: false },
  // kit d'acquisition : on garde le portable dans le cadre pour voir l'acquisition
  kit: { w: 1.85, h: 1.0, margin: 1.05, design: 0, dom: false },
  registry: { w: 0.33, h: 0.47, margin: 1.12, design: 0, dom: false },
  drawer: { w: 0.5, h: 0.32, margin: 1.1, design: 0, dom: false },
  // clavier de la clé USB chiffrée, branchée sur le bloqueur d'écriture
  usb: { w: 0.11, h: 0.07, margin: 1.05, design: 0, dom: false },
}

/** Toutes les surfaces sur lesquelles on peut coller du DOM, par clé d'ancre */
export const SURFACES: Record<string, PortalSpec> = {
  ...(PORTALS as Record<string, PortalSpec>),
  "folder-read": FOLDER_READ,
}

/** Une interface DOM est collée sur la surface */
export const isPortal = (id: EvidenceId | null): id is EvidenceId =>
  !!id && !!PORTALS[id] && PORTALS[id]!.dom !== false

/** La caméra cadre une surface (avec ou sans DOM) */
export const isFramed = (id: EvidenceId | null): id is EvidenceId => !!id && !!PORTALS[id]

/** copie inerte d'un meuble du diorama (grand bureau de l'intro) : ni ancre de caméra,
    ni lumière, ni effet de jeu */
export const ReplicaCtx = createContext(false)

/** lumière d'appoint (lecture d'une pièce en gros plan) : gardée dans la scène comme
    simple réglage, invisible ; deux vraies lumières la relaient (WorkLights) */
export const WORK_LIGHT = { work: true }

export const anchors = new Map<string, THREE.Mesh>()
export const portalEls = new Map<string, HTMLElement>()

export const anchorRef = (id: string) => (m: THREE.Mesh | null) => {
  if (m) anchors.set(id, m)
  else anchors.delete(id)
}

/** Taille en px que la surface occupera à l'écran une fois cadrée */
export function portalPixelSize(id: string, vw: number, vh: number) {
  const s = SURFACES[id]
  const aspect = s.w / s.h
  const margin = s.margin * (vh < 520 ? 1.22 : 1)
  let h = Math.min(vh, vw / aspect) / margin
  // même règle que la caméra : en portrait, seule une page à lire (dossier ouvert)
  // est zoomée (×1,5 au plus) et se parcourt au doigt ; le reste tient en largeur
  const reading = id === "folder-read" || id === "board-read"
  if (vw < vh && reading && aspect > (1.5 * vw) / vh) h = Math.min(vh / margin, (1.5 * vw) / (aspect * margin))
  return { w: Math.round(h * aspect), h: Math.round(h) }
}

/* ─── Homographie rectangle → quadrilatère (matrix3d) ─── */
type M3 = number[]
const adj = (m: M3): M3 => [
  m[4] * m[8] - m[5] * m[7], m[2] * m[7] - m[1] * m[8], m[1] * m[5] - m[2] * m[4],
  m[5] * m[6] - m[3] * m[8], m[0] * m[8] - m[2] * m[6], m[2] * m[3] - m[0] * m[5],
  m[3] * m[7] - m[4] * m[6], m[1] * m[6] - m[0] * m[7], m[0] * m[4] - m[1] * m[3],
]
const mul = (a: M3, b: M3): M3 => {
  const c: M3 = []
  for (let i = 0; i < 3; i++)
    for (let j = 0; j < 3; j++) {
      let s = 0
      for (let k = 0; k < 3; k++) s += a[3 * i + k] * b[3 * k + j]
      c[3 * i + j] = s
    }
  return c
}
const mulv = (m: M3, v: number[]) => [
  m[0] * v[0] + m[1] * v[1] + m[2] * v[2],
  m[3] * v[0] + m[4] * v[1] + m[5] * v[2],
  m[6] * v[0] + m[7] * v[1] + m[8] * v[2],
]
const basis = (p: number[]) => {
  const m = [p[0], p[2], p[4], p[1], p[3], p[5], 1, 1, 1]
  const v = mulv(adj(m), [p[6], p[7], 1])
  return mul(m, [v[0], 0, 0, 0, v[1], 0, 0, 0, v[2]])
}

/** dst = [x,y] des coins haut-gauche, haut-droit, bas-gauche, bas-droit */
export function quadMatrix(w: number, h: number, dst: number[]) {
  const t = mul(basis(dst), adj(basis([0, 0, w, 0, 0, h, w, h])))
  for (let i = 0; i < 9; i++) t[i] /= t[8]
  return `matrix3d(${t[0]},${t[3]},0,${t[6]},${t[1]},${t[4]},0,${t[7]},0,0,1,0,${t[2]},${t[5]},0,${t[8]})`
}
