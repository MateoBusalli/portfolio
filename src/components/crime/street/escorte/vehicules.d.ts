import type * as THREE from "three"

export interface Vehicule {
  /** avant vers +x, sol en y = 0 */
  root: THREE.Group
  /** gyrophare de toit, feux de calandre (centre et écart), phare droit */
  at: { roof: THREE.Vector3; grille: THREE.Vector3; spread: number; head: THREE.Vector3 }
  dims: { length: number; width: number; height: number }
  /** règle tous les feux bleus à l'instant t ; rend les éclats gauche et droite */
  update: (t: number, from: THREE.Vector3) => { l: number; r: number }
}
export function vehicule(type: "berline" | "fourgon" | "suv", color: number, turn: number): Vehicule
