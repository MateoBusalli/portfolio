import { I18nProvider } from "@/context/i18n"
import { CrimeScenePage } from "@/pages/CrimeScenePage"

/* Le site tient en une page : toute autre adresse revient à « / » (sans routeur) */
if (typeof window !== "undefined" && window.location.pathname !== "/") window.history.replaceState(null, "", "/")

export default function App() {
  return (
    <I18nProvider>
      <CrimeScenePage />
    </I18nProvider>
  )
}
