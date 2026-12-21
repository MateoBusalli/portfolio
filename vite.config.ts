import { createHash } from "crypto"
import { readFileSync } from "fs"
import path from "path"
import tailwindcss from "@tailwindcss/vite"
import react from "@vitejs/plugin-react"
import { defineConfig, type Plugin } from "vite"

/* Empreinte du CV calculée au build : affichée sur la page CV pour
   que le lecteur puisse vérifier l'intégrité du PDF téléchargé. */
const cvSha256 = createHash("sha256")
  .update(readFileSync(path.resolve(__dirname, "public/Mateo_Busalli_CV.pdf")))
  .digest("hex")

/* La scène 3D est un module à part (import différé) : sans ça, son téléchargement
   ne commence qu'une fois le module principal téléchargé et exécuté. Préchargé dès
   la page HTML, il arrive en parallèle. */
const preloadScene = (): Plugin => ({
  name: "preload-crime-scene",
  transformIndexHtml(html, ctx) {
    const chunk = Object.values(ctx.bundle ?? {}).find((c) => c.type === "chunk" && c.name === "CrimeScene")
    if (!chunk) return html
    return {
      html,
      tags: [{ tag: "link", attrs: { rel: "modulepreload", crossorigin: true, href: `/${chunk.fileName}` }, injectTo: "head" }],
    }
  },
})

export default defineConfig({
  plugins: [react(), tailwindcss(), preloadScene()],
  define: {
    __CV_SHA256__: JSON.stringify(cvSha256),
  },
  build: {
    rollupOptions: {
      // n8ao (occlusion ambiante) est importé par l'index de @react-three/postprocessing
      // mais jamais utilisé : on autorise rollup à l'écarter
      treeshake: { moduleSideEffects: (id) => !id.includes("/node_modules/n8ao/") },
    },
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
})
