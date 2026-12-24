/* Arrivée dans la scène : le dossier 26-MB, ouvert, tombe sur le bureau ; sur
   sa page de gauche, une photo du diorama, d'où le diorama sort (il monte à
   travers le papier, coupé net au niveau de la photo). Le bureau, le dossier et
   le diorama restent ensuite, sur fond sombre. Temps en secondes depuis
   popupState.start (fin du montage). */
import * as THREE from "three"

export const POPUP = {
  /** la chute du dossier est filmée (vidéo de l'intro) : il est déjà posé ici */
  land: [-1, -0.5] as const,
  /** le diorama sort de la photo */
  rise: [0.5, 2.1] as const,
  /** la caméra se pose sur la vue d'ensemble */
  camera: [0.3, 3.2] as const,
}

/** horloge de la scène : `fall` = instant 0 de la vidéo de chute (la fin de la
    chute se joue en temps réel, calée sur elle) ; `start` = départ de l'arrivée
    (le diorama sort de la photo). Infinis tant que le montage joue. */
export const popupState = { start: Infinity, fall: Infinity }

/** dépliage du diorama (livre animé) : 1 = posé, ouvert ; la rue derrière la
    fenêtre (et sa pluie) attend qu'il soit déplié (Diorama, PrerenderedStreet) */
export const fold = { k: 1 }

/** temps courant de la vidéo de chute (fourni par l'intro tant qu'elle joue) */
export const introSync: { videoTime: null | (() => number); pending: boolean; skip: boolean; skipped: boolean } = {
  videoTime: null,
  /** intro passée (reste vrai) : la scène qui démarre après arrive directement au diorama */
  skipped: false,
  /** intro passée : le dossier se retrouve posé et ouvert, le diorama déplié */
  skip: false,
  /** le montage joue encore (la scène démarre dessous, le dossier attend en haut) */
  pending: false,
}

/** hauteur de la photo (dessous du socle) : le diorama est posé dessus */
export const PHOTO_Y = -0.598

/** Plan de coupe : on ne garde que ce qui est au-dessus de la photo pendant que
    le diorama en sort ; relâché ensuite (très bas). */
export const introClip = new THREE.Plane(new THREE.Vector3(0, 1, 0), -PHOTO_Y)

/** pose le plan sur tous les matériaux de la scène, sauf le dossier et le bureau
    (marqués userData.noIntroClip) et les shaders sur mesure (sans découpe) */
export function applyIntroClip(scene: THREE.Object3D, gl: THREE.WebGLRenderer) {
  gl.localClippingEnabled = true
  const skip = new Set<THREE.Object3D>()
  scene.traverse((o) => {
    if (o.userData.noIntroClip) o.traverse((c) => skip.add(c))
  })
  scene.traverse((o) => {
    if (skip.has(o)) return
    const m = (o as THREE.Mesh).material as THREE.Material | THREE.Material[] | undefined
    if (!m) return
    for (const mat of Array.isArray(m) ? m : [m]) {
      if ((mat as THREE.ShaderMaterial).isShaderMaterial) continue
      if (!mat.clippingPlanes || mat.clippingPlanes.length === 0) {
        mat.clippingPlanes = [introClip]
        mat.needsUpdate = true
      }
    }
  })
}

if (import.meta.env.DEV) (window as unknown as Record<string, unknown>).__intro = { popupState, introSync }

/** le dossier de l'intro (groupe three.js), pour en poser une copie miniature sur le
    bureau du diorama (MiniFolder) : mêmes géométries, mêmes matières */
export const folderProto: { obj: THREE.Object3D | null } = { obj: null }

/** plongée dans le mini-dossier du diorama (clic) : la caméra va se placer devant le
    mini-diorama comme elle l'est devant le diorama, puis la vue reprend au départ
    (la pièce où l'on était est devenue la pièce en vraie grandeur). m : du monde vers
    le monde miniature ; off : décalage de caméra en cours (Rig) ; big : la caméra est
    passée dans la pièce en vraie grandeur (fin de la plongée) */
export const dive = { t0: -1, m: new THREE.Matrix4(), off: new THREE.Vector3(), big: false }

/** avancement du chargement de la scène (0 à 1), pour la barre de l'écran d'attente */
export function loadProgress(v: number) {
  window.dispatchEvent(new CustomEvent("mb:load", { detail: Math.min(1, Math.max(0, v)) }))
}

/** une pièce s'anime : jusqu'à cette heure (horloge de la scène), les ombres sont
    recalculées à plein rythme (sinon une image sur 3 à 6, voir Lights) */
export const shadowBoost = { until: 0 }
