import { Link } from "react-router-dom"
import { ArrowRight, Info } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { PageShell } from "@/components/PageShell"
import { Reveal } from "@/components/Reveal"
import { trackSpotlight } from "@/components/spotlight"
import { useI18n } from "@/context/i18n"

export function InvestigationsPage() {
  const { t } = useI18n()

  const meta = [
    { k: "Date", v: "2026-01-22" },
    { k: t({ fr: "Plateforme", en: "Platform" }), v: "Breachforums" },
    { k: t({ fr: "Vecteur", en: "Vector" }), v: "Azure AD / Graph API" },
    { k: "Volume", v: "5,4 Mo" },
  ]

  return (
    <PageShell
      kicker="OSINT · DFIR"
      title="Investigations"
      lead={t({
        fr: "Analyses de fuites et d'incidents, documentées de bout en bout : vecteur d'attaque, indicateurs techniques, hypothèses et plan de remédiation.",
        en: "Leak and incident analyses, documented end to end: attack vector, technical indicators, hypotheses and remediation plan.",
      })}
    >
      {/* Cadre légal */}
      <Reveal className="mb-10 flex gap-3.5 rounded-lg border border-border bg-card p-5">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-accent-soft" />
        <p className="text-[0.85rem] leading-relaxed text-muted-foreground">
          {t({
            fr: "Toutes les investigations sont menées dans le cadre strict du droit français et des pratiques OSINT éthiques. Aucun accès non autorisé ni technique d'exploitation n'est employé. Ce travail est réalisé à des fins de recherche académique et de sécurité défensive.",
            en: "All investigations are conducted within the strict framework of French law and ethical OSINT practices. No unauthorized access or exploitation technique is used. This work is carried out for academic research and defensive security purposes.",
          })}
        </p>
      </Reveal>

      <Reveal>
        <Link
          to="/investigations/epitech-leak-jan2026"
          onMouseMove={trackSpotlight}
          className="spotlight group block rounded-lg border border-border bg-card p-7 transition-all duration-300 hover:-translate-y-1 hover:border-primary/50 sm:p-9"
        >
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="display w-full text-xl transition-colors group-hover:text-accent-soft sm:text-2xl">
              {t({
                fr: "Fuite revendiquée visant Epitech · janvier 2026",
                en: "Claimed data leak targeting Epitech · January 2026",
              })}
            </h2>
            <Badge
              variant="outline"
              className="rounded-full border-ok/35 text-[0.7rem] font-medium text-ok"
            >
              {t({ fr: "Analyse terminée", en: "Analysis complete" })}
            </Badge>
            <Badge
              variant="outline"
              className="rounded-full text-[0.7rem] font-medium text-muted-foreground"
            >
              {t({ fr: "Recherche académique", en: "Academic research" })}
            </Badge>
          </div>
          <p className="mt-4 max-w-3xl text-[0.92rem] leading-relaxed text-muted-foreground">
            {t({
              fr: "Analyse d'une fuite revendiquée sur Breachforums par l'acteur « telaviv » : identification du vecteur Azure AD B2B / Microsoft Graph API, profilage de l'acteur et plan de réponse à incident.",
              en: "Analysis of a leak claimed on Breachforums by the actor \"telaviv\": identification of the Azure AD B2B / Microsoft Graph API vector, actor profiling and incident-response plan.",
            })}
          </p>
          <dl className="mt-6 grid grid-cols-2 gap-4 border-t border-border/70 pt-6 sm:grid-cols-4">
            {meta.map((m) => (
              <div key={m.k}>
                <dt className="text-[0.72rem] text-faint">{m.k}</dt>
                <dd className="mt-1 text-[0.86rem] font-medium text-foreground">
                  {m.v}
                </dd>
              </div>
            ))}
          </dl>
          <span className="mt-7 inline-flex items-center gap-1.5 text-[0.88rem] font-medium text-accent-soft">
            {t({ fr: "Lire l'analyse", en: "Read the analysis" })}
            <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" />
          </span>
        </Link>
      </Reveal>
    </PageShell>
  )
}
