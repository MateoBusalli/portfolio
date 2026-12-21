import { StrictMode, Suspense, lazy } from "react"
import { createRoot } from "react-dom/client"
import App from "./App"
import "./index.css"

const bakeMode = import.meta.env.DEV ? new URLSearchParams(window.location.search).get("bake") : null
// dev : fiche dans son état final (?bake=fiche), pour en faire l'image des modèles 3D
const FicheStill =
  bakeMode === "fiche"
    ? lazy(async () => {
        const [{ Briefing }, { I18nProvider }] = await Promise.all([import("./components/crime/intro/Briefing"), import("./context/i18n")])
        return {
          default: () => (
            <I18nProvider>
              <Briefing still playing={false} onDone={() => {}} />
            </I18nProvider>
          ),
        }
      })
    : null

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    {FicheStill ? (
      <Suspense fallback={null}>{FicheStill ? <FicheStill /> : null}</Suspense>
    ) : (
      <App />
    )}
  </StrictMode>
)
