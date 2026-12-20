/* Regarder par la fenêtre (easter egg) : état et géographie, sans three.js.
   On clique la fenêtre : la caméra s'approche du bord de la vitre, à hauteur
   d'homme, et on regarde dehors librement (souris, ou doigt sur téléphone) :
   la rue haussmannienne bouclée sous la pluie, véhicules banalisés, rubalise
   aux deux bouts. Échap ou Retour : on revient à la maquette. */

export type TripPhase = "off" | "approach" | "window" | "exit"

export const trip = {
  phase: "off" as TripPhase,
  /** secondes dans la phase, avancées image par image (un gel ne saute rien) */
  t: 0,
}

// dev : accès depuis la console
if (import.meta.env.DEV) (window as unknown as { __trip?: unknown }).__trip = trip

export const APPROACH_S = 1.9
export const EXIT_S = 1.2

export function setTripPhase(p: TripPhase) {
  trip.phase = p
  trip.t = 0
  window.dispatchEvent(new CustomEvent("mb:trip", { detail: p }))
}

export function tickTrip(dt: number) {
  if (trip.phase !== "off") trip.t += Math.min(dt, 1 / 30)
}

/** la caméra est menée par WindowTrip (approche et regard par la fenêtre) */
export const tripActive = () => trip.phase === "approach" || trip.phase === "window"
/** on regarde dehors de près : la rue se voit en entier (plus de coque) */
export const lookingOut = () => trip.phase === "window" || (trip.phase === "approach" && trip.t > APPROACH_S * 0.6)

/* ─── Géographie (repère de la maquette, 1 = 1 m) ───
   Pièce : x de -3 à 3, sol à y = 0 = premier étage. Le mur de la fenêtre est
   en x = -3 : la rue est de ce côté, 4,6 m plus bas, le long de l'axe z. */
export const STREET = {
  ground: -4.6,
  /** axe de la chaussée : notre trottoir s'arrête en x = -3,6, hors de la maquette */
  x: -10.5,
  /** façade de notre immeuble (côté rue) */
  ourFace: -3.14,
  /** façades d'en face */
  farFace: -17.4,
  /** rubalises qui ferment la rue */
  cordonZ: 15,
}

/** Fenêtre (centre de la vitre) */
export const WINDOW = { x: -2.98, y: 1.65, z: 0.6, w: 1.38, h: 1.13 }

/** Où se tient la tête quand on regarde dehors : tout près du carreau bas droit
    (vu de la pièce), qui remplit le cadre */
export const EYE = { x: -2.74, y: 1.37, z: 0.6 - 0.345 }
/** regard de départ : un peu vers le bas (la rue est 4,6 m plus bas) */
export const EYE_PITCH = -0.32

/* ─── Feux de police : rythme commun à la rue et à la lumière de la fenêtre ─── */
/** vitesse des gyrophares de toit (rad/s) : un peu plus de 2 tours par seconde */
export const BEACON_SPEED = Math.PI * 4.6
/** décalage d'horloge de chaque véhicule (fourgon, voiture, voiture) */
export const VEHICLE_PHASES = [0, 0.37, 0.61] as const
/** fourgon (le plus proche de la fenêtre) : position au sol et cap, repère de la maquette */
/** sur la voie d'en face (côté des immeubles d'en face), garé dans le sens de la circulation */
export const VAN = { x: STREET.x - 1.9, z: 7.5, rotY: -Math.PI / 2 + 0.05, roofY: 1.95 }
/** angle du faisceau du fourgon (repère du véhicule) quand il pointe vers notre fenêtre */
export const VAN_TO_WINDOW = (() => {
  const wx = WINDOW.x - VAN.x
  const wz = WINDOW.z - VAN.z
  const c = Math.cos(VAN.rotY)
  const s = Math.sin(VAN.rotY)
  const lx = c * wx - s * wz
  const lz = s * wx + c * wz
  return Math.atan2(-lz, lx)
})()

/** Calque des lumières de la rue (gyrophares) : elles n'éclairent que lorsqu'on
    regarde par la fenêtre. Sinon chaque objet de la maquette calculerait six
    lumières de plus pour une rue qu'on ne voit qu'à travers la vitre. */
export const STREET_LIGHT_LAYER = 3
