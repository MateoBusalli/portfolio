/* Mode d'affichage : l'expérience complète partout (rue haussmannienne derrière la
   fenêtre, pluie, véhicules). L'ancien mode « performance » des téléphones n'existe
   plus : la rue est une vidéo précalculée, légère, avec une version réduite pour eux
   (voir PrerenderedStreet). */
export type Quality = "full" | "perf"

const current: Quality = "full"

export const quality = () => current
export const useQuality = () => current
