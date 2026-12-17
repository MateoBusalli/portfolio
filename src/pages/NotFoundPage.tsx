import { Link } from "react-router-dom"
import { ArrowLeft } from "lucide-react"
import { Button } from "@/components/ui/button"
import { useI18n } from "@/context/i18n"

export function NotFoundPage() {
  const { t } = useI18n()

  return (
    <div className="relative flex min-h-svh flex-col items-center justify-center overflow-hidden px-5 pt-[64px] text-center">
      <div className="glow-section inset-x-0 top-0 h-[420px]" aria-hidden="true" />
      <p className="enter eyebrow">404</p>
      <h1
        className="display enter mt-3 text-4xl sm:text-6xl"
        style={{ animationDelay: "80ms" }}
      >
        {t({ fr: "Piste perdue.", en: "Trail gone cold." })}
      </h1>
      <p
        className="enter mt-5 max-w-md text-[0.95rem] leading-relaxed text-muted-foreground"
        style={{ animationDelay: "160ms" }}
      >
        {t({
          fr: "Cette page n'existe pas, ou plus. Même une bonne investigation tombe parfois sur une impasse.",
          en: "This page doesn't exist, or not anymore. Even a good investigation sometimes hits a dead end.",
        })}
      </p>
      <div className="enter mt-8" style={{ animationDelay: "240ms" }}>
        <Button asChild size="lg" className="group">
          <Link to="/">
            <ArrowLeft className="h-4 w-4 transition-transform group-hover:-translate-x-0.5" />
            {t({ fr: "Retour à l'accueil", en: "Back to home" })}
          </Link>
        </Button>
      </div>
      <p
        className="enter mt-10 text-[0.78rem] text-faint"
        style={{ animationDelay: "320ms" }}
      >
        {t({
          fr: "Indice : la touche T ouvre le terminal.",
          en: "Hint: the T key opens the terminal.",
        })}
      </p>
    </div>
  )
}
