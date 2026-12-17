import { Link } from "react-router-dom"
import { ArrowLeft, Info } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Separator } from "@/components/ui/separator"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { useI18n } from "@/context/i18n"

export function CaseStudyPage() {
  const { t } = useI18n()

  const summary = [
    { label: t({ fr: "Plateforme", en: "Platform" }), value: "Breachforums" },
    { label: t({ fr: "Acteur", en: "Threat actor" }), value: "telaviv" },
    { label: "Volume", value: "5,4 Mo" },
    {
      label: t({ fr: "Exposition", en: "Exposure" }),
      value: t({ fr: "1 422 vues · 28 réponses", en: "1,422 views · 28 replies" }),
    },
    {
      label: t({ fr: "Récurrence", en: "Recurrence" }),
      value: t({
        fr: "31 incidents similaires du même acteur",
        en: "31 similar incidents from the same actor",
      }),
    },
    {
      label: t({ fr: "Données", en: "Compromised data" }),
      value: t({
        fr: "Nom, prénom, téléphone, e-mail",
        en: "Name, surname, phone, email",
      }),
    },
  ]

  const flow = [
    {
      step: "01",
      title: t({ fr: "Cible", en: "Target" }),
      desc: "Azure AD B2B",
      sub: "epitechfr.onmicrosoft.com",
    },
    {
      step: "02",
      title: t({ fr: "Méthode", en: "Method" }),
      desc: "Microsoft Graph API",
      sub: t({ fr: "Abus d'API / vol de token", en: "API abuse / token theft" }),
    },
    {
      step: "03",
      title: "Extraction",
      desc: t({ fr: "Export JSON automatisé", en: "Automated JSON export" }),
      sub: "Directory.Read.All",
    },
    {
      step: "04",
      title: "Exfiltration",
      desc: "Breachforums",
      sub: t({ fr: "5,4 Mo · 1 422 vues", en: "5.4 MB · 1,422 views" }),
    },
  ]

  const hypotheses = [
    {
      id: "H1",
      title: t({
        fr: "Application OAuth malveillante",
        en: "Malicious OAuth application",
      }),
      desc: t({
        fr: "Application non légitime bénéficiant d'un consentement administrateur ou utilisateur, accordant des droits de lecture excessifs sur l'annuaire.",
        en: "Unauthorized application benefiting from admin or user consent, granting excessive directory read permissions.",
      }),
      confidence: t({ fr: "Élevée", en: "High" }),
    },
    {
      id: "H2",
      title: t({
        fr: "Token Graph API compromis",
        en: "Compromised Graph API token",
      }),
      desc: t({
        fr: "Token d'accès volé portant les scopes Directory.Read.All et User.Read.All.",
        en: "Stolen access token carrying the Directory.Read.All and User.Read.All scopes.",
      }),
      confidence: t({ fr: "Élevée", en: "High" }),
    },
    {
      id: "H3",
      title: t({
        fr: "Pipeline d'export automatisé",
        en: "Automated export pipeline",
      }),
      desc: t({
        fr: "Script PowerShell/REST enchaînant les appels Graph API pour une extraction massive de l'annuaire.",
        en: "PowerShell/REST script chaining Graph API calls for mass directory extraction.",
      }),
      confidence: t({ fr: "Moyenne", en: "Medium" }),
    },
  ]

  const phases = [
    {
      value: "p1",
      label: t({ fr: "0–24 h · Immédiat", en: "0–24 h · Immediate" }),
      columns: [
        {
          title: t({ fr: "Confinement", en: "Containment" }),
          items: t({
            fr: [
              "Bloquer les accès suspects dans les logs",
              "Désactiver les endpoints publics vulnérables",
              "Appliquer un rate limiting strict sur l'API",
              "Activer les règles anti-scraping du WAF",
            ],
            en: [
              "Block suspicious access in the logs",
              "Disable vulnerable public endpoints",
              "Apply strict API rate limiting",
              "Enable WAF anti-scraping rules",
            ],
          }),
        },
        {
          title: "Notification",
          items: t({
            fr: [
              "Notifier la CNIL sous 72 h (RGPD)",
              "Préparer la communication aux utilisateurs",
              "Informer le service juridique & le DPO",
            ],
            en: [
              "Notify the CNIL within 72 h (GDPR)",
              "Prepare user communication",
              "Inform the legal team & DPO",
            ],
          }),
        },
        {
          title: "Investigation",
          items: t({
            fr: [
              "Extraire les logs du serveur web",
              "Identifier le vecteur d'attaque exact",
              "Établir une timeline complète",
              "Vérifier l'intégrité des systèmes",
            ],
            en: [
              "Extract web server logs",
              "Identify the exact attack vector",
              "Establish a complete timeline",
              "Verify system integrity",
            ],
          }),
        },
      ],
    },
    {
      value: "p2",
      label: t({ fr: "1–7 jours · Court terme", en: "1–7 days · Short term" }),
      columns: [
        {
          title: "Anti-scraping",
          items: t({
            fr: [
              "Déployer un CAPTCHA sur les pages sensibles",
              "Mettre en place des honeypots",
              "Exiger l'authentification pour l'accès aux profils",
            ],
            en: [
              "Deploy a CAPTCHA on sensitive pages",
              "Set up honeypots",
              "Require authentication for profile access",
            ],
          }),
        },
        {
          title: t({ fr: "Surveillance", en: "Monitoring" }),
          items: t({
            fr: [
              "Alerter sur les schémas de requêtes anormaux",
              "Fingerprinting avancé des bots",
              "Veille sur les forums du dark web",
              "Imposer la MFA sur les comptes à privilèges",
            ],
            en: [
              "Alert on anomalous request patterns",
              "Advanced bot fingerprinting",
              "Dark web forum watch",
              "Enforce MFA on privileged accounts",
            ],
          }),
        },
        {
          title: t({
            fr: "Protection utilisateurs",
            en: "User protection",
          }),
          items: t({
            fr: [
              "Notification individuelle des personnes concernées",
              "Recommander le changement de mot de passe",
              "Alertes de sensibilisation au phishing",
            ],
            en: [
              "Individual notification of affected people",
              "Recommend password changes",
              "Phishing awareness alerts",
            ],
          }),
        },
      ],
    },
    {
      value: "p3",
      label: t({
        fr: "1–4 semaines · Moyen terme",
        en: "1–4 weeks · Medium term",
      }),
      columns: [
        {
          title: t({ fr: "Audit de sécurité", en: "Security audit" }),
          items: t({
            fr: [
              "Pentest externe",
              "Scan de vulnérabilités complet",
              "Revue d'architecture de sécurité",
              "Vérification de conformité RGPD",
            ],
            en: [
              "External pentest",
              "Full vulnerability scan",
              "Security architecture review",
              "GDPR compliance check",
            ],
          }),
        },
        {
          title: t({ fr: "Gouvernance", en: "Governance" }),
          items: t({
            fr: [
              "Registre des incidents de sécurité",
              "Matrice des risques actualisée",
              "Procédures de réponse à incident",
              "Formation DevSecOps des équipes",
            ],
            en: [
              "Security incident registry",
              "Updated risk matrix",
              "Incident-response procedures",
              "DevSecOps team training",
            ],
          }),
        },
        {
          title: "Transformation",
          items: t({
            fr: [
              "Architecture Zero Trust",
              "Principe du moindre privilège",
              "Chiffrement de bout en bout",
              "Privacy by Design",
            ],
            en: [
              "Zero Trust architecture",
              "Principle of least privilege",
              "End-to-end encryption",
              "Privacy by Design",
            ],
          }),
        },
      ],
    },
  ]

  return (
    <div className="mx-auto max-w-5xl space-y-10 px-5 pt-[64px] pb-20 sm:px-8">
      <div className="space-y-6 border-b border-border/70 pb-10 pt-10 sm:pt-14">
        <Link
          to="/investigations"
          className="inline-flex items-center gap-1.5 text-[0.8rem] text-faint transition-colors hover:text-foreground"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          {t({ fr: "Investigations", en: "Investigations" })}
          <span>/ epitech-leak-jan2026</span>
        </Link>

        <header className="space-y-4">
          <span className="exhibit">
            {t({ fr: "Étude de cas · DFIR", en: "Case study · DFIR" })}
          </span>
          <h1 className="display text-3xl sm:text-4xl lg:text-5xl">
            {t({
              fr: "Fuite revendiquée visant Epitech · janvier 2026",
              en: "Claimed data leak targeting Epitech · January 2026",
            })}
          </h1>
          <p className="max-w-3xl text-[0.95rem] leading-relaxed text-muted-foreground">
            {t({
              fr: "Analyse OSINT d'une fuite de données revendiquée publiquement, reconstituant le vecteur d'attaque probable et proposant un plan de réponse. Aucune donnée réelle n'est reproduite ici.",
              en: "OSINT analysis of a publicly claimed data leak, reconstructing the likely attack vector and proposing a response plan. No real data is reproduced here.",
            })}
          </p>
          <div className="flex flex-wrap items-center gap-1.5">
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
            <Badge
              variant="outline"
              className="rounded-full border-primary/40 text-[0.7rem] font-medium text-accent-soft"
            >
              2026-01-22
            </Badge>
          </div>
        </header>
      </div>

      <div className="flex items-start gap-3 rounded-lg border bg-muted/40 p-4 text-xs leading-relaxed text-muted-foreground">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-foreground" />
        <p>
          {t({
            fr: "Recherche conduite dans le cadre strict du droit français et des pratiques OSINT éthiques. Aucun accès non autorisé ni technique d'exploitation n'est employé.",
            en: "Research conducted strictly within French law and ethical OSINT practices. No unauthorized access or exploitation technique is used.",
          })}
        </p>
      </div>

      {/* Synthèse */}
      <section className="space-y-4">
        <h2 className="display text-xl sm:text-2xl">
          {t({ fr: "Synthèse du dossier", en: "Executive summary" })}
        </h2>
        <Card>
          <CardContent className="p-5">
            <dl className="grid grid-cols-2 gap-4 text-xs sm:grid-cols-3">
              {summary.map((item) => (
                <div key={item.label}>
                  <dt className="text-muted-foreground">{item.label}</dt>
                  <dd className="mt-1 font-medium text-foreground">
                    {item.value}
                  </dd>
                </div>
              ))}
            </dl>
          </CardContent>
        </Card>
      </section>

      <Separator />

      {/* Vecteur d'attaque */}
      <section className="space-y-4">
        <h2 className="display text-xl sm:text-2xl">
          {t({ fr: "Vecteur d'attaque", en: "Attack vector" })}
        </h2>
        <div className="grid gap-3 sm:grid-cols-2">
          {flow.map((item) => (
            <Card key={item.step}>
              <CardHeader className="p-4 pb-1">
                <span className="font-mono text-xs text-muted-foreground">
                  {item.step}
                </span>
                <CardTitle className="text-sm font-medium">
                  {item.title}
                </CardTitle>
              </CardHeader>
              <CardContent className="p-4 pt-1">
                <p className="text-sm text-foreground/90">{item.desc}</p>
                <p className="mt-1 font-mono text-xs text-muted-foreground break-all">
                  {item.sub}
                </p>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      <Separator />

      {/* Analyse technique */}
      <section className="space-y-4">
        <h2 className="display text-xl sm:text-2xl">
          {t({ fr: "Analyse technique", en: "Technical analysis" })}
        </h2>

        <div className="overflow-hidden rounded-lg border bg-muted/30">
          <div className="flex items-center justify-between border-b px-4 py-2 font-mono text-xs text-muted-foreground">
            <span>sample_data.json</span>
            <span>
              {t({ fr: "Échantillon anonymisé", en: "Anonymized sample" })}
            </span>
          </div>
          <pre className="overflow-x-auto p-4 font-mono text-xs leading-relaxed text-foreground/90">
{`// Échantillon anonymisé : motif de compte invité B2B
{
  "email": "alice.martin_example.fr#EXT#@demo.onmicrosoft.com",
  "nom":   "Alice Martin",
  "phone": "+33 6 12 34 56 78"
}

// Indicateur clé : le suffixe #EXT# = invité Azure AD B2B
// Tenant hôte    : epitechfr.onmicrosoft.com
// Domaine source : @iseg.fr (partenaire externe)`}
          </pre>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <Card>
            <CardHeader className="p-4 pb-2">
              <CardTitle className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
                {t({
                  fr: "Scopes d'API suspectés",
                  en: "Suspected API scopes",
                })}
              </CardTitle>
            </CardHeader>
            <CardContent className="p-4 pt-0 space-y-1.5 font-mono text-xs">
              <div>Directory.Read.All</div>
              <div>User.Read.All</div>
              <div>Contacts.Read</div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="p-4 pb-2">
              <CardTitle className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
                {t({ fr: "Outillage possible", en: "Possible tooling" })}
              </CardTitle>
            </CardHeader>
            <CardContent className="p-4 pt-0">
              <ul className="space-y-1 text-xs text-muted-foreground list-disc pl-4">
                <li>Connect-MgGraph (PowerShell)</li>
                <li>Graph Explorer</li>
                <li>
                  {t({
                    fr: "Script REST sur-mesure",
                    en: "Custom REST script",
                  })}
                </li>
              </ul>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="p-4 pb-2">
              <CardTitle className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
                {t({
                  fr: "Indicateurs forensiques",
                  en: "Forensic indicators",
                })}
              </CardTitle>
            </CardHeader>
            <CardContent className="p-4 pt-0">
              <ul className="space-y-1 text-xs text-muted-foreground list-disc pl-4">
                <li>
                  {t({
                    fr: "Format JSON homogène",
                    en: "Homogeneous JSON format",
                  })}
                </li>
                <li>
                  {t({
                    fr: "Motif #EXT# (invités Azure AD)",
                    en: "#EXT# pattern (Azure AD guests)",
                  })}
                </li>
                <li>
                  {t({
                    fr: "Aucune erreur de parsing (automatisé)",
                    en: "No parsing errors (automated)",
                  })}
                </li>
              </ul>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="p-4 pb-2">
              <CardTitle className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
                {t({
                  fr: "Niveau de sophistication",
                  en: "Sophistication level",
                })}
              </CardTitle>
            </CardHeader>
            <CardContent className="p-4 pt-0 text-xs text-muted-foreground leading-relaxed">
              {t({
                fr: "Moyen : extraction automatisée propre, loin d'un scraping brut.",
                en: "Medium: clean automated extraction, far from raw scraping.",
              })}
            </CardContent>
          </Card>
        </div>
      </section>

      <Separator />

      {/* Hypothèses */}
      <section className="space-y-4">
        <h2 className="display text-xl sm:text-2xl">
          {t({ fr: "Hypothèses d'attaque", en: "Attack hypotheses" })}
        </h2>
        <div className="space-y-3">
          {hypotheses.map((h) => (
            <Card key={h.id}>
              <CardContent className="flex flex-col gap-2 p-4 sm:flex-row sm:items-start sm:justify-between">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs text-muted-foreground">
                      {h.id}
                    </span>
                    <h3 className="text-sm font-medium">{h.title}</h3>
                  </div>
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    {h.desc}
                  </p>
                </div>
                <Badge variant="outline" className="w-fit shrink-0">
                  {h.confidence}
                </Badge>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      <Separator />

      {/* Plan de réponse */}
      <section className="space-y-4">
        <h2 className="display text-xl sm:text-2xl">
          {t({
            fr: "Plan de réponse à incident",
            en: "Incident-response plan",
          })}
        </h2>

        <Tabs defaultValue="p1" className="w-full">
          <TabsList className="h-auto flex-wrap justify-start gap-1">
            {phases.map((p) => (
              <TabsTrigger key={p.value} value={p.value}>
                {p.label}
              </TabsTrigger>
            ))}
          </TabsList>

          {phases.map((p) => (
            <TabsContent key={p.value} value={p.value}>
              <div className="grid gap-3 sm:grid-cols-3">
                {p.columns.map((col) => (
                  <Card key={col.title}>
                    <CardHeader className="p-4 pb-2">
                      <CardTitle className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                        {col.title}
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="p-4 pt-0">
                      <ul className="space-y-1.5 pl-4 text-xs text-muted-foreground list-disc">
                        {col.items.map((item) => (
                          <li key={item} className="leading-relaxed">
                            {item}
                          </li>
                        ))}
                      </ul>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </TabsContent>
          ))}
        </Tabs>
      </section>

      <Separator />

      {/* Profil acteur */}
      <section className="space-y-4">
        <h2 className="display text-xl sm:text-2xl">
          {t({ fr: "Profil de l'acteur", en: "Actor profile" })}
        </h2>
        <Card>
          <CardContent className="p-5 space-y-4">
            <div className="flex items-baseline gap-2.5">
              <span className="font-mono text-sm font-semibold">telaviv</span>
              <span className="font-mono text-xs text-muted-foreground">
                Breachforums
              </span>
            </div>

            <dl className="grid grid-cols-3 gap-4 text-xs">
              <div>
                <dt className="text-muted-foreground">
                  {t({ fr: "Fuites connues", en: "Known leaks" })}
                </dt>
                <dd className="mt-0.5 font-mono font-medium">31</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">
                  {t({ fr: "Réputation", en: "Reputation" })}
                </dt>
                <dd className="mt-0.5 font-mono font-medium">50</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">
                  {t({ fr: "Compte créé", en: "Account created" })}
                </dt>
                <dd className="mt-0.5 font-mono font-medium">
                  {t({ fr: "déc. 2025", en: "Dec 2025" })}
                </dd>
              </div>
            </dl>

            <blockquote className="border-l-2 pl-3 text-xs italic text-muted-foreground">
              {t({
                fr: "« Protégez vos données. » La CNIL a-t-elle réellement agi à ce jour ? NON.",
                en: '"Protect your data." Has the CNIL actually done anything to date? NO.',
              })}
            </blockquote>
            <p className="text-xs text-muted-foreground">
              {t({
                fr: "Message accompagné du logo de la CNIL, signalant une posture anti-régulation.",
                en: "Message accompanied by the CNIL logo, signalling an anti-regulation stance.",
              })}
            </p>
          </CardContent>
        </Card>
      </section>
    </div>
  )
}
