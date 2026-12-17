import { createHash } from "crypto"
import { readFileSync } from "fs"
import path from "path"
import tailwindcss from "@tailwindcss/vite"
import react from "@vitejs/plugin-react"
import { defineConfig } from "vite"

/* Empreinte du CV calculée au build : affichée sur la page CV pour
   que le lecteur puisse vérifier l'intégrité du PDF téléchargé. */
const cvSha256 = createHash("sha256")
  .update(readFileSync(path.resolve(__dirname, "public/Mateo_Busalli_CV.pdf")))
  .digest("hex")

export default defineConfig({
  plugins: [react(), tailwindcss()],
  define: {
    __CV_SHA256__: JSON.stringify(cvSha256),
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
})
