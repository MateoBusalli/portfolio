import { useState } from "react"
import { ArrowUpRight, Check, Copy, Send } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { PageShell } from "@/components/PageShell"
import { useI18n } from "@/context/i18n"
import { PROFILE } from "@/data/portfolio"

export function ContactPage() {
  const { t } = useI18n()
  const [copied, setCopied] = useState(false)

  const copyEmail = async () => {
    try {
      await navigator.clipboard.writeText(PROFILE.email)
      setCopied(true)
      setTimeout(() => setCopied(false), 1800)
    } catch {
      // ignore clipboard errors
    }
  }

  return (
    <PageShell
      kicker={t({ fr: "Prise de contact", en: "Get in touch" })}
      title="Contact"
      lead={t({
        fr: "Une opportunité de stage, une question ou un projet à discuter ? Écrivez-moi directement ou via le formulaire.",
        en: "An internship opportunity, a question, or a project to discuss? Write to me directly or via the form below.",
      })}
    >
      <div className="grid max-w-5xl gap-6 md:grid-cols-5">
        <div className="space-y-3 md:col-span-2">
          <Card>
            <CardContent className="p-4 space-y-3 text-sm">
              <div className="space-y-1">
                <p className="text-xs text-muted-foreground">Email</p>
                <div className="flex items-center justify-between gap-2">
                  <a
                    href={`mailto:${PROFILE.email}`}
                    className="text-xs font-medium text-foreground hover:underline break-all"
                  >
                    {PROFILE.email}
                  </a>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7 shrink-0"
                    onClick={copyEmail}
                    aria-label={t({ fr: "Copier l'email", en: "Copy email" })}
                  >
                    {copied ? (
                      <Check className="h-3.5 w-3.5" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                  </Button>
                </div>
              </div>

              <div className="space-y-1 border-t pt-3">
                <p className="text-xs text-muted-foreground">LinkedIn</p>
                <a
                  href={PROFILE.linkedin}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-medium hover:underline"
                >
                  in/mateo-busalli
                  <ArrowUpRight className="h-3.5 w-3.5 text-muted-foreground" />
                </a>
              </div>

              <div className="space-y-1 border-t pt-3">
                <p className="text-xs text-muted-foreground">GitHub</p>
                <a
                  href={PROFILE.github}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-medium hover:underline"
                >
                  MateoBusalli
                  <ArrowUpRight className="h-3.5 w-3.5 text-muted-foreground" />
                </a>
              </div>

              <div className="space-y-1 border-t pt-3">
                <p className="text-xs text-muted-foreground">
                  {t({ fr: "Localisation", en: "Location" })}
                </p>
                <p className="text-xs font-medium">{t(PROFILE.location)}</p>
              </div>
            </CardContent>
          </Card>
        </div>

        <Card className="md:col-span-3">
          <CardHeader className="p-5 pb-3">
            <CardTitle className="text-[0.95rem] font-semibold">
              {t({ fr: "Formulaire de contact", en: "Contact form" })}
            </CardTitle>
          </CardHeader>
          <CardContent className="p-5 pt-0">
            <form
              action="https://formspree.io/f/mkgqyobr"
              method="POST"
              className="space-y-4"
            >
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="name">
                    {t({ fr: "Nom", en: "Name" })} *
                  </Label>
                  <Input id="name" name="name" type="text" required />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="email">Email *</Label>
                  <Input id="email" name="email" type="email" required />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="company">
                  {t({
                    fr: "Entreprise / organisation",
                    en: "Company / organization",
                  })}
                </Label>
                <Input id="company" name="company" type="text" />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="message">Message *</Label>
                <Textarea id="message" name="message" required />
              </div>

              <Button type="submit">
                <Send className="h-3.5 w-3.5" />
                {t({ fr: "Envoyer le message", en: "Send message" })}
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </PageShell>
  )
}
