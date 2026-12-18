/* Mode téléphone : écran étroit, ou écran tactile bas (téléphone en paysage).
   Sert à basculer les interfaces de bureau (portable) en version mobile. */
import { useEffect, useState } from "react"

const QUERY = "(max-width: 767px), (max-height: 520px) and (pointer: coarse)"

export const isCompact = () => typeof window !== "undefined" && window.matchMedia(QUERY).matches

export function useCompact() {
  const [compact, setCompact] = useState(isCompact)
  useEffect(() => {
    const mq = window.matchMedia(QUERY)
    const on = () => setCompact(mq.matches)
    mq.addEventListener("change", on)
    return () => mq.removeEventListener("change", on)
  }, [])
  return compact
}

/** Consignes écrites pour la souris et le clavier, reformulées pour le doigt */
export function touchText(text: string, compact: boolean) {
  if (!compact) return text
  return text
    .replace(/\s*\((?:ou touches 1 à 6|or keys 1 to 6|clavier ou touches|keyboard or keypad)\)/g, "")
    .replace(/\bCliquez\b/g, "Touchez")
    .replace(/\bcliquez\b/g, "touchez")
    .replace(/\bClick\b/g, "Tap")
    .replace(/\bclick\b/g, "tap")
}
