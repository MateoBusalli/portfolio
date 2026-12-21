/* Mots caviardés de la fiche (public/intro/fiche-*.jpg, 900 x 1200 px, relevés
   sur Briefing en mode figé) : [x, y, largeur, hauteur] en pixels de la fiche,
   dans l'ordre des barres (voir REDACT_AT). */
type Rect = [number, number, number, number]
const COMMON: Rect[] = [
  [753.6, 44.8, 94.4, 20.6],
  [486, 265.2, 159.2, 26.9],
  [486, 386.2, 146.6, 26.9],
  // contact : toute l'adresse (le plan au ras du papier suit cette barre)
  [486, 432.5, 312, 26.9],
  [486, 478.9, 159.2, 26.9],
]
export const REDACT_RECTS: Record<"fr" | "en", Rect[]> = {
  fr: [...COMMON, [645.4, 775.5, 179.5, 28.8], [593, 948.1, 166.3, 28.7], [52, 977.8, 139.9, 28.8], [434.7, 977.8, 126.7, 28.8]],
  en: [...COMMON, [605.8, 775.5, 179.5, 28.8], [593, 948.1, 166.3, 28.7], [52, 977.8, 139.9, 28.8], [355.5, 977.8, 139.9, 28.8]],
}
