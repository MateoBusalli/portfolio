/* Mode d'affichage : « expérience complète » (rue haussmannienne derrière la
   fenêtre, pluie, véhicules) ou « performance » (fenêtre sur la nuit, plus léger).
   Par défaut : complet sur ordinateur, performance sur téléphone. Le choix est
   gardé dans le navigateur (simple confort : sans stockage, on reprend le défaut). */
import { useEffect, useState } from "react"
import { isCompact } from "./useCompact"

export type Quality = "full" | "perf"
const KEY = "mb-quality"

function initial(): Quality {
  try {
    const v = localStorage.getItem(KEY)
    if (v === "full" || v === "perf") return v
  } catch {
    /* pas de stockage */
  }
  return isCompact() ? "perf" : "full"
}

let current: Quality = typeof window === "undefined" ? "full" : initial()

export const quality = () => current

export function setQuality(q: Quality) {
  current = q
  try {
    localStorage.setItem(KEY, q)
  } catch {
    /* pas de stockage */
  }
  window.dispatchEvent(new CustomEvent("mb:quality", { detail: q }))
}

export function useQuality() {
  const [q, setQ] = useState<Quality>(current)
  useEffect(() => {
    const on = (e: Event) => setQ((e as CustomEvent<Quality>).detail)
    window.addEventListener("mb:quality", on)
    return () => window.removeEventListener("mb:quality", on)
  }, [])
  return q
}
