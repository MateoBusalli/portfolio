/* Trajectoires de l'intro, entièrement en 3D temps réel (Rig de CrimeScene,
   IntroFolder, Diorama). Temps T en secondes depuis le départ de l'intro :
   1. travelling lent en contre-plongée vers le bureau (un peu sous le plateau) ;
   2. plan en plongée, presque isométrique : le dossier tombe sur le bureau
      (pouf de poussière) ;
   3. sans coupe, la caméra glisse pendant que le dossier s'ouvre (le diorama,
      collé à la page de gauche, se déplie avec elle, comme un livre animé) ;
   4. briefing sur la fiche (page de droite), caviardage dessiné ;
   5. recul sur le diorama (vue d'ensemble, Rig). */
import * as THREE from "three"
import { FOLDER_W, SPINE_HINGE_Y } from "./CaseFolder"
import { PHOTO_Y } from "./popup"
import { REDACT_AT, REDACT_DUR, SHOTS } from "./briefShots"
import { REDACT_RECTS } from "./ficheRedact"

export const ease = (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t))
const lerp = (a: number, b: number, t: number) => a + (b - a) * t
const clamp01 = (v: number) => Math.min(1, Math.max(0, v))
const easeInOut = (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)

/* ── dossier posé sur le bureau, à l'échelle de la pièce ── */
/** dossier à l'échelle : 30 fois sa taille, épaisseur réduite (sinon un plateau) */
export const SCALE: [number, number, number] = [30, 10, 30]
/** dessous du dossier : la couverture ouverte (page de gauche) affleure sous le diorama */
export const FOLDER_Y = PHOTO_Y - SPINE_HINGE_Y * SCALE[1] - 0.002
/** reliure : la page de gauche (couverture ouverte) est centrée sous la pièce */
export const SPINE_X = (FOLDER_W * SCALE[0]) / 2
/** bureau (modèle en mètres, origine sur le plateau, au dos du dossier) : échelle et sous-main */
export const DESK_SCALE = 30
/** où le dossier est posé sur le bureau, en coordonnées du diorama (dos du dossier,
    sur le plateau) : le grand bureau de l'intro est ce bureau-là, 30 fois plus grand */
export const FOLDER_SPOT: [number, number, number] = [0.8, 0.79, -2.48]
export const BLOTTER = 0.0004
export const DESK_ORIGIN = new THREE.Vector3(SPINE_X, FOLDER_Y - BLOTTER * DESK_SCALE, 0)
/** centre du dossier fermé (page de droite) */
const CLOSED_C = new THREE.Vector3(SPINE_X + (FOLDER_W * SCALE[0]) / 2, FOLDER_Y, 0)

/* ── chronologie ── */
/** travelling en contre-plongée */
export const SHOT_A = 3.2
/** chute du dossier : il entre dans le champ, touche le bureau à LAND */
export const DROP0 = SHOT_A + 0.35
export const LAND = DROP0 + 0.55
/** ouverture du dossier */
export const OPEN: readonly [number, number] = [LAND + 0.75, LAND + 2.35]
/** la caméra quitte le plan en plongée pour le plan d'ouverture (sans coupe) */
const GLIDE: readonly [number, number] = [LAND + 0.45, OPEN[1] + 0.2]
/** briefing sur la fiche (plans de briefShots, temps relatifs) */
export const BRIEF0 = OPEN[1] + 0.45
/** durée du briefing sur la fiche : 0 = pas de briefing (retiré de l'intro ; les plans
    restent décrits dans briefShots) */
export const BRIEF_S: number = 0
/** fin du montage : recul sur le diorama (popupState.start) */
export const INTRO_END = BRIEF0 + BRIEF_S

/** angle de la couverture : 0 fermé, PI ouvert à plat */
export const coverAngle = (T: number) => Math.PI * easeInOut((T - OPEN[0]) / (OPEN[1] - OPEN[0]))
/** dépliage du diorama (livre animé) selon l'angle de la couverture : 0 à plat, 1 debout */
export const popUnfold = (angle: number) =>
  // collé à la couverture : il garde sa hauteur dès qu'il ne peut plus toucher la
  // fiche (au-delà d'environ 60°), avant il est tassé juste ce qu'il faut
  angle >= Math.PI / 2 ? 1 : Math.max(0.001, Math.min(1, Math.tan(angle) * 0.6))

/** hauteur du dossier au-dessus du bureau : caché, chute, rebond */
export function dropHeight(T: number) {
  if (T < DROP0) return 1e3
  if (T < LAND) {
    const u = (T - DROP0) / (LAND - DROP0)
    return 26 * (1 - u * u)
  }
  return Math.abs(Math.sin((T - LAND) * 16)) * 0.35 * Math.exp(-(T - LAND) * 8)
}

/* ── caméra ── */
const set = (v: THREE.Vector3, x: number, y: number, z: number) => v.set(x, y, z)

/** 1. contre-plongée : un peu sous le plateau, de face, on s'approche lentement */
function shotA(T: number, aspect: number, pos: THREE.Vector3, look: THREE.Vector3) {
  const u = easeInOut(T / SHOT_A) * 0.85 + (T / SHOT_A) * 0.15
  // écran en portrait : on ne recule pas jusqu'à voir tout le bureau (il serait
  // minuscule), on cadre le portable et la place du dossier
  const portrait = aspect < 1
  const fit = portrait ? Math.min(2, 1.5 / aspect) : Math.max(1, 1.5 / aspect)
  set(pos, portrait ? lerp(-2, -5, u) : lerp(10, 5, u), FOLDER_Y - lerp(3.2, 1.6, u), lerp(100, 62, u) * fit)
  set(look, portrait ? lerp(-5, -6, u) : lerp(0, -1, u), FOLDER_Y + lerp(9, 6, u), lerp(-8, -6, u))
}

/** 2. plongée presque isométrique sur la place du dossier, légère dérive */
function shotB(T: number, aspect: number, pos: THREE.Vector3, look: THREE.Vector3) {
  const u = clamp01((T - SHOT_A) / (OPEN[1] - SHOT_A))
  const fit = Math.max(1, 1.6 / aspect)
  const d = lerp(48, 44, u) * fit
  const az = lerp(0.62, 0.5, u)
  const el = 0.72
  look.copy(CLOSED_C)
  pos.set(look.x + Math.sin(az) * Math.cos(el) * d, look.y + Math.sin(el) * d, look.z + Math.cos(az) * Math.cos(el) * d)
}

/** 3. plan d'ouverture : tout le dossier (les deux pages et le diorama qui se déplie) */
export function openView(T: number, aspect: number, pos: THREE.Vector3, look: THREE.Vector3) {
  const push = ease((T - OPEN[0]) / (BRIEF0 - OPEN[0]))
  const fit = Math.max(1, 1.75 / aspect)
  const d = (30 - 4 * push) * fit
  const az = 0.12 - 0.08 * push
  const el = 0.98 - 0.08 * push
  const o = ease((T - OPEN[0]) / (OPEN[1] - OPEN[0]))
  look.set(lerp(CLOSED_C.x, SPINE_X * 0.85, o), PHOTO_Y + 1.2 * push, 0.4)
  pos.set(look.x + Math.sin(az) * Math.cos(el) * d, look.y + Math.sin(el) * d, look.z + Math.cos(az) * Math.cos(el) * d)
}

const tp = new THREE.Vector3()
const tl = new THREE.Vector3()
/** caméra de l'intro avant le briefing (renvoie false ensuite) */
export function introCam(T: number, aspect: number, pos: THREE.Vector3, look: THREE.Vector3) {
  if (T < SHOT_A) {
    shotA(T, aspect, pos, look)
    return true
  }
  if (T >= BRIEF0) return false
  shotB(T, aspect, pos, look)
  // glissement continu vers le plan d'ouverture, pendant que le dossier s'ouvre
  const g = easeInOut((T - GLIDE[0]) / (GLIDE[1] - GLIDE[0]))
  if (g > 0) {
    openView(T, aspect, tp, tl)
    pos.lerp(tp, g)
    look.lerp(tl, g)
  }
  // le choc de l'atterrissage
  const k = T - LAND
  if (k > 0 && k < 0.4) pos.y += Math.sin(k * 60) * 0.25 * (1 - k / 0.4)
  return true
}

/** feuille du dessus (fiche) dans le monde, relevée sur le dossier posé (IntroFolder) */
export const sheetRect = { ready: false, x0: 0, x1: 0, z0: 0, z1: 0, y: 0 }

export function briefingCam(bt: number, aspect: number, pos: THREE.Vector3, look: THREE.Vector3) {
  let i = 0
  while (i + 1 < SHOTS.length && SHOTS[i + 1].at <= bt) i++
  const sh = SHOTS[i]
  const end = i + 1 < SHOTS.length ? SHOTS[i + 1].at : BRIEF_S
  const dt = Math.max(0, bt - sh.at)
  const u = clamp01(dt / (end - sh.at))
  const e = 0.5 - 0.5 * Math.cos(Math.PI * u)
  let px: number, py: number, z: number
  if (sh.graze != null) {
    // au ras du papier : on regarde juste devant la pointe du feutre, qui avance
    const lang = typeof document !== "undefined" && document.documentElement.lang === "en" ? "en" : "fr"
    const [rx, ry, rw, rh] = REDACT_RECTS[lang][sh.graze]
    const p = clamp01((bt - REDACT_AT[sh.graze]) / REDACT_DUR[sh.graze])
    px = rx + rw * p + 10 + 26 * u
    // visée un peu au-dessus de la ligne : la barre passe dans le bas du cadre,
    // le bureau reste en fond
    py = ry + rh * 0.5 - 38
    z = lerp(sh.zoom[0], sh.zoom[1], e)
  } else if (sh.crash) {
    // le grossissement claque en 90 ms, puis avance à peine
    const c = clamp01(dt / 0.09)
    const v = clamp01((dt - 0.09) / Math.max(0.01, end - sh.at - 0.09))
    z = dt < 0.09 ? lerp(sh.zoom[0] * 0.55, sh.zoom[0], 1 - Math.pow(1 - c, 3)) : lerp(sh.zoom[0], sh.zoom[1], v)
    px = lerp(sh.from[0], sh.to[0], u)
    py = lerp(sh.from[1], sh.to[1], u)
  } else {
    z = lerp(sh.zoom[0], sh.zoom[1], e)
    px = lerp(sh.from[0], sh.to[0], e)
    py = lerp(sh.from[1], sh.to[1], e)
  }
  const r = sheetRect
  const x = r.x0 + (px / 900) * (r.x1 - r.x0)
  const zz = r.z0 + (py / 1200) * (r.z1 - r.z0)
  // grossissement 1 : la fiche entière tient à l'écran
  const half = Math.tan(THREE.MathUtils.degToRad(15))
  const L = Math.abs(r.z1 - r.z0)
  const Wd = Math.abs(r.x1 - r.x0)
  const d1 = Math.max((L * 1.08) / 2 / half, (Wd * 1.08) / 2 / (half * aspect))
  const d = d1 / z
  // angle de prise de vue : inclinaison par rapport à la verticale, et tour autour du point
  const k = sh.crash ? u : e
  const pitch = THREE.MathUtils.degToRad(sh.pitch ? lerp(sh.pitch[0], sh.pitch[1], k) : 12.6)
  const yaw = THREE.MathUtils.degToRad(sh.yaw ? lerp(sh.yaw[0], sh.yaw[1], k) : 0)
  // caméra à l'épaule : léger flottement, proportionnel au cadre
  const j = d * (sh.graze != null ? 0.006 : 0.0015)
  look.set(x + Math.sin(bt * 2.3 + i) * j, r.y, zz + Math.sin(bt * 1.7 + i * 2.1) * j)
  pos.set(x + d * Math.sin(pitch) * Math.sin(yaw), r.y + d * Math.cos(pitch), zz + d * Math.sin(pitch) * Math.cos(yaw))
  const tl = sh.tilt ?? [0, 0]
  return THREE.MathUtils.degToRad(lerp(tl[0], tl[1], u) + (sh.graze != null ? Math.sin(bt * 1.3 + i) * 0.35 : 0))
}
