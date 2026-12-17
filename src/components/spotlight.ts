import type { MouseEvent } from "react"

/* Position du curseur exposée en variables CSS (--mx / --my),
   consommées par le halo .spotlight::after. Aucun état React. */
export function trackSpotlight(e: MouseEvent<HTMLElement>) {
  const rect = e.currentTarget.getBoundingClientRect()
  e.currentTarget.style.setProperty("--mx", `${e.clientX - rect.left}px`)
  e.currentTarget.style.setProperty("--my", `${e.clientY - rect.top}px`)
}
