/* Découpage du briefing sur la fiche (900 x 1200 px) : joué en 3D sur la feuille
   du dossier ouvert (Rig de CrimeScene), et en DOM pour le relevé de la fiche. */
export const BRIEFING_S = 5.6

export type Shot = {
  /** début (s) */
  at: number
  /** point de la fiche regardé, au début et à la fin du plan */
  from: [number, number]
  to: [number, number]
  /** grossissement (1 = fiche entière à l'écran), début et fin */
  zoom: [number, number]
  /** roulis (degrés) */
  tilt?: [number, number]
  /** plan d'entrée rapide (crash zoom) : le grossissement monte d'un coup au début */
  crash?: boolean
  /** 3D : inclinaison de la caméra par rapport à la verticale (degrés ; 0 = à l'aplomb) */
  pitch?: [number, number]
  /** 3D : la caméra tourne autour du point regardé (degrés ; négatif = vers la gauche) */
  yaw?: [number, number]
  /** 3D : plan au ras du papier (« le menton sur la feuille ») qui suit la pointe
      du feutre pendant qu'il trace cette barre de caviardage (indice dans REDACT_AT) */
  graze?: number
}

/* Découpage. Les plans s'enchaînent sans transition (coupes franches). */
export const SHOTS: Shot[] = [
  // la fiche, de face : lente avancée sur le haut (photo, nom, tampon)
  { at: 0, from: [450, 420], to: [450, 380], zoom: [1.25, 1.45], pitch: [13, 13] },
  // au ras du papier : la caméra suit la pointe du feutre qui caviarde le contact
  { at: 1.6, from: [486, 446], to: [800, 446], zoom: [7, 8], tilt: [-5, -2], pitch: [81, 79], yaw: [-60, -44], graze: 3 },
  // recul lent sur la fiche entière : derniers caviardages, tampon final
  { at: 3.85, from: [450, 620], to: [450, 600], zoom: [1.3, 1.05], pitch: [13, 12.6] },
]

/** caviardages : quand chaque barre commence à se dessiner (s), et en combien de temps */
export const REDACT_AT = [0.5, 1.65, 1.77, 2.05, 3.6, 4.25, 4.45, 4.65, 4.8]
export const REDACT_DUR = [0.22, 0.2, 0.24, 1.45, 0.2, 0.22, 0.22, 0.22, 0.22]
