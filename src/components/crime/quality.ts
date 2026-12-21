/* Mode d'affichage, choisi tout seul (plus de bouton) : « expérience complète »
   (rue haussmannienne derrière la fenêtre, pluie, véhicules) sur ordinateur,
   « performance » (fenêtre sur la nuit, plus léger) sur téléphone. */
import { isCompact } from "./useCompact"

export type Quality = "full" | "perf"

const current: Quality = typeof window === "undefined" || !isCompact() ? "full" : "perf"

export const quality = () => current
export const useQuality = () => current
