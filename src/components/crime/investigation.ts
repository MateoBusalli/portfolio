/* Enquête 26-MB : le mini-CTF de la scène, en cinq temps.
   1. billet du trench → horloge (03:14) → coffre : fragment 1/3 + clé USB
   2. clé USB chiffrée (clavier intégré) branchée sur le bloqueur d'écriture :
      verrouillée, rien à lire. Son PIN est sur le tableau, à l'encre invisible (UV)
   3. PIN tapé sur la clé : acquisition sur le portable, un fichier effacé récupéré
      donne le fragment 2/3 et le code du tiroir (écrit nulle part ailleurs)
   4. tiroir ouvert : carnet avec le fragment 3/3
   5. `submit FLAG{...}` dans le terminal du portable : affaire classée
   Progression en mémoire : un rechargement de page repart de zéro. Sans three.js. */
import { useEffect, useState } from "react"
import type { Localized } from "@/data/portfolio"

export const FRAGMENTS = ["03h14_", "tout_est_", "dans_les_details"] as const
export const FLAG = `FLAG{${FRAGMENTS.join("")}}`
/** PIN de la clé USB chiffrée : sur le tableau, à l'encre invisible */
export const USB_PIN = "0426"
/** Code du tiroir : seulement dans le fichier récupéré sur la clé */
export const DRAWER_CODE = "5809"

export type UsbState = "none" | "held" | "plugged"
export interface CaseState {
  usb: UsbState
  /** clé USB déverrouillée par son PIN (l'acquisition peut lire le volume) */
  unlocked: boolean
  drawer: boolean
  /** double des clés pris dans le tiroir (moment « bravo » au premier plan) */
  keys: boolean
  frags: [boolean, boolean, boolean]
  solved: boolean
}

const EMPTY: CaseState = { usb: "none", unlocked: false, drawer: false, keys: false, frags: [false, false, false], solved: false }

// en mémoire seulement : recharger la page remet l'enquête à zéro
let current: CaseState = { ...EMPTY, frags: [...EMPTY.frags] }
try {
  localStorage.removeItem("mb-case") // ancienne sauvegarde (versions précédentes)
} catch {
  /* pas de stockage */
}

export function caseState(): CaseState {
  return { ...current, frags: [...current.frags] }
}

/** Message affiché quand l'enquête avance */
export interface CaseNote {
  title: Localized
  text: Localized
}

export function setCase(patch: Partial<CaseState>, note?: CaseNote) {
  current = { ...current, ...patch }
  window.dispatchEvent(new CustomEvent("mb:case", { detail: { state: caseState(), note } }))
}

export function findFragment(i: 0 | 1 | 2, note?: CaseNote) {
  const s = caseState()
  if (s.frags[i]) return
  const frags = [...s.frags] as CaseState["frags"]
  frags[i] = true
  setCase({ frags }, note)
}

export const fragCount = (s: CaseState) => s.frags.filter(Boolean).length

/** Réponse saisie dans le terminal : avec ou sans FLAG{}, casse et espaces ignorés */
export function checkFlag(input: string) {
  const v = input.trim().toLowerCase().replace(/\s+/g, "")
  const bare = FRAGMENTS.join("").toLowerCase()
  return v === FLAG.toLowerCase() || v === bare
}

/** Horloge de l'acquisition (ms, performance.now) : -1 tant que rien n'est branché */
export const acq = { at: -1 }

/** Durée de l'acquisition à l'écran, jusqu'au fichier récupéré */
export const ACQ_MS = 8200

/** Empreinte de l'image de la clé (reprise par l'écran de chargement) */
export const IMAGE_HASH = "3f9a1c07e4b2d85a6c19f0e7b3a4d2c8915e6f0a7b2c4d8e1f3a5c7e9b0d2f46"

/** État de l'enquête, tenu à jour par l'événement mb:case */
export function useCase() {
  const [s, setS] = useState(caseState)
  useEffect(() => {
    const on = (e: Event) => setS((e as CustomEvent<{ state: CaseState }>).detail.state)
    window.addEventListener("mb:case", on)
    return () => window.removeEventListener("mb:case", on)
  }, [])
  return s
}
