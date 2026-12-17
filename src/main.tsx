import { StrictMode } from "react"
import { createRoot } from "react-dom/client"
import App from "./App"
import "./index.css"

/* Message pour qui ouvre la console. Volontaire. */
console.log(
  "%cintelith.com%c\n\nOuvrir la console : encore un bon réflexe.\nIndice 3/4 : NEBULA  (touche T sur le site, puis \"indice NEBULA\")\n\nAu passage : ne collez jamais ici du code que vous ne comprenez pas.\nC'est comme ça qu'on se fait avoir (self-XSS).",
  "color:#93a5ff;font-size:16px;font-weight:600;font-family:Inter,sans-serif",
  "color:#a0a0a8;font-size:12px;font-family:monospace"
)

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>
)
