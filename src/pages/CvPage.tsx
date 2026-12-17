import { Link } from "react-router-dom"
import { Download, ExternalLink, Mail } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { PageShell } from "@/components/PageShell"
import { useI18n } from "@/context/i18n"

export function CvPage() {
  const { t } = useI18n()

  const details = [
    {
      k: t({ fr: "Recherche", en: "Target role" }),
      v: t({
        fr: "Stage cybersécurité / forensic",
        en: "Cybersecurity / forensics internship",
      }),
    },
    {
      k: t({ fr: "Durée", en: "Duration" }),
      v: t({ fr: "4 à 5 mois", en: "4 to 5 months" }),
    },
    {
      k: t({ fr: "Disponibilité", en: "Availability" }),
      v: t({ fr: "Avril 2027", en: "April 2027" }),
    },
    {
      k: t({ fr: "Localisation", en: "Location" }),
      v: t({ fr: "Montpellier · à distance", en: "Montpellier · remote" }),
    },
    {
      k: t({ fr: "Formation", en: "Education" }),
      v: t({
        fr: "Bachelor Epitech · cybersécurité",
        en: "Epitech Bachelor · cybersecurity",
      }),
    },
    {
      k: t({ fr: "Anglais", en: "English" }),
      v: "TEPITECH 885/990",
    },
  ]

  return (
    <PageShell
      kicker="Curriculum Vitæ"
      title={t({ fr: "CV", en: "Resume" })}
      lead={t({
        fr: "Recherche d'un stage en cybersécurité ou forensic, de 4 à 5 mois, à partir d'avril 2027. Mobilité autour de Montpellier et à distance.",
        en: "Looking for a 4 to 5 month cybersecurity or forensics internship starting April 2027. Available in Montpellier and remotely.",
      })}
    >
      <div className="max-w-5xl space-y-8">
        <div className="flex flex-wrap gap-2">
          <Button asChild size="sm">
            <a href="/Mateo_Busalli_CV.pdf" download>
              <Download className="h-3.5 w-3.5" />
              {t({ fr: "Télécharger (PDF)", en: "Download (PDF)" })}
            </a>
          </Button>
          <Button asChild variant="outline" size="sm">
            <a
              href="/Mateo_Busalli_CV.pdf"
              target="_blank"
              rel="noopener noreferrer"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              {t({ fr: "Ouvrir dans un onglet", en: "Open in new tab" })}
            </a>
          </Button>
          <Button asChild variant="ghost" size="sm">
            <Link to="/contact">
              <Mail className="h-3.5 w-3.5" />
              {t({ fr: "Me contacter", en: "Contact" })}
            </Link>
          </Button>
        </div>

        <p className="text-[0.78rem] leading-relaxed text-faint">
          {t({
            fr: "Intégrité du PDF · SHA-256 : ",
            en: "PDF integrity · SHA-256: ",
          })}
          <code className="break-all font-mono text-[0.72rem] text-muted-foreground">
            {__CV_SHA256__}
          </code>
          <br />
          {t({
            fr: "Vérifiable après téléchargement : sha256sum Mateo_Busalli_CV.pdf",
            en: "Verify after download: sha256sum Mateo_Busalli_CV.pdf",
          })}
        </p>

        <Card>
          <CardContent className="p-5">
            <dl className="grid grid-cols-2 gap-x-4 gap-y-5 sm:grid-cols-3">
              {details.map((d) => (
                <div key={d.k}>
                  <dt className="text-[0.72rem] text-faint">{d.k}</dt>
                  <dd className="mt-1 text-[0.86rem] font-medium text-foreground">
                    {d.v}
                  </dd>
                </div>
              ))}
            </dl>
          </CardContent>
        </Card>

        <div className="space-y-2">
          <iframe
            src="/Mateo_Busalli_CV.pdf#view=FitH"
            title="CV de Matéo Busalli"
            className="h-[780px] w-full rounded-lg border bg-card"
          />
          <p className="text-[0.78rem] text-faint">
            {t({
              fr: "Le document ne s'affiche pas ? ",
              en: "Document not showing? ",
            })}
            <a
              href="/Mateo_Busalli_CV.pdf"
              target="_blank"
              rel="noopener noreferrer"
              className="text-muted-foreground underline underline-offset-4 hover:text-foreground"
            >
              {t({
                fr: "Ouvrir le PDF directement",
                en: "Open the PDF directly",
              })}
            </a>
            .
          </p>
        </div>
      </div>
    </PageShell>
  )
}
