/* Rapport complet de l'investigation INV-2601, lisible dans le portable
   (ancienne page /investigations/epitech-leak-jan2026, transposée ici).
   Ouvert depuis la galerie Projets, le dossier punaisé du tableau ou le terminal. */
import { useState } from "react"
import { useI18n } from "@/context/i18n"

export function ReportApp() {
  const { t } = useI18n()
  const [phase, setPhase] = useState("p1")

  const summary = [
    { label: t({ fr: "Plateforme", en: "Platform" }), value: "Breachforums" },
    { label: t({ fr: "Acteur", en: "Threat actor" }), value: "telaviv" },
    { label: "Volume", value: t({ fr: "5,4 Mo", en: "5.4 MB" }) },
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

  const H = ({ children }: { children: React.ReactNode }) => (
    <h3 className="mt-7 border-b border-white/10 pb-1.5 text-[18px] font-semibold text-white">{children}</h3>
  )
  const Box = ({ title, children }: { title: string; children: React.ReactNode }) => (
    <div className="rounded-lg border border-white/10 bg-white/[0.05] p-3">
      <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-white/45">{title}</p>
      <div className="mt-1.5 text-[13px] text-white/80">{children}</div>
    </div>
  )
  const cur = phases.find((p) => p.value === phase) ?? phases[0]

  return (
    <div className="h-full min-h-0 overflow-y-auto px-7 py-6 text-white" style={{ scrollbarWidth: "thin" }}>
      <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#f5c518]">
        INV-2601 · {t({ fr: "Étude de cas · DFIR", en: "Case study · DFIR" })}
      </p>
      <h2 className="mt-1.5 text-[26px] font-semibold leading-tight">
        {t({ fr: "Fuite revendiquée visant Epitech · janvier 2026", en: "Claimed data leak targeting Epitech · January 2026" })}
      </h2>
      <p className="mt-2 max-w-[660px] text-[14.5px] leading-relaxed text-white/75">
        {t({
          fr: "Analyse OSINT d'une fuite de données revendiquée publiquement, reconstituant le vecteur d'attaque probable et proposant un plan de réponse. Aucune donnée réelle n'est reproduite ici.",
          en: "OSINT analysis of a publicly claimed data leak, reconstructing the likely attack vector and proposing a response plan. No real data is reproduced here.",
        })}
      </p>
      <div className="mt-3 flex flex-wrap gap-1.5 text-[11.5px]">
        <span className="rounded-full px-2.5 py-0.5 text-[#7ee2a0] ring-1 ring-[#7ee2a0]/40">{t({ fr: "Analyse terminée", en: "Analysis complete" })}</span>
        <span className="rounded-full px-2.5 py-0.5 text-white/65 ring-1 ring-white/20">{t({ fr: "Recherche académique", en: "Academic research" })}</span>
        <span className="rounded-full px-2.5 py-0.5 text-[#f5c518] ring-1 ring-[#f5c518]/40">2026-01-22</span>
      </div>
      <p className="mt-4 rounded-lg border border-white/10 bg-white/[0.04] p-3 text-[12.5px] leading-relaxed text-white/60">
        {t({
          fr: "Recherche conduite dans le cadre strict du droit français et des pratiques OSINT éthiques. Aucun accès non autorisé ni technique d'exploitation n'est employé.",
          en: "Research conducted strictly within French law and ethical OSINT practices. No unauthorized access or exploitation technique is used.",
        })}
      </p>

      <H>{t({ fr: "Synthèse du dossier", en: "Executive summary" })}</H>
      <dl className="mt-3 grid grid-cols-3 gap-4 text-[13px]">
        {summary.map((s) => (
          <div key={s.label}>
            <dt className="text-white/45">{s.label}</dt>
            <dd className="mt-0.5 font-medium">{s.value}</dd>
          </div>
        ))}
      </dl>

      <H>{t({ fr: "Vecteur d'attaque", en: "Attack vector" })}</H>
      <div className="mt-3 grid grid-cols-4 gap-2">
        {flow.map((f) => (
          <div key={f.step} className="rounded-lg border border-white/10 bg-white/[0.05] p-3">
            <p className="font-mono text-[11px] text-white/40">{f.step}</p>
            <p className="text-[13px] font-semibold">{f.title}</p>
            <p className="mt-1 text-[13px] text-white/85">{f.desc}</p>
            <p className="mt-1 break-all font-mono text-[11px] text-white/45">{f.sub}</p>
          </div>
        ))}
      </div>

      <H>{t({ fr: "Analyse technique", en: "Technical analysis" })}</H>
      <div className="mt-3 overflow-hidden rounded-lg border border-white/10 bg-black/30">
        <div className="flex justify-between border-b border-white/10 px-3 py-1.5 font-mono text-[11px] text-white/45">
          <span>sample_data.json</span>
          <span>{t({ fr: "Échantillon anonymisé", en: "Anonymized sample" })}</span>
        </div>
        <pre className="overflow-x-auto p-3 font-mono text-[12px] leading-relaxed text-white/85">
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
      <div className="mt-2 grid grid-cols-2 gap-2">
        <Box title={t({ fr: "Scopes d'API suspectés", en: "Suspected API scopes" })}>
          <div className="space-y-0.5 font-mono text-[12px]">
            <div>Directory.Read.All</div>
            <div>User.Read.All</div>
            <div>Contacts.Read</div>
          </div>
        </Box>
        <Box title={t({ fr: "Outillage possible", en: "Possible tooling" })}>
          <ul className="list-disc space-y-0.5 pl-4">
            <li>Connect-MgGraph (PowerShell)</li>
            <li>Graph Explorer</li>
            <li>{t({ fr: "Script REST sur-mesure", en: "Custom REST script" })}</li>
          </ul>
        </Box>
        <Box title={t({ fr: "Indicateurs forensiques", en: "Forensic indicators" })}>
          <ul className="list-disc space-y-0.5 pl-4">
            <li>{t({ fr: "Format JSON homogène", en: "Homogeneous JSON format" })}</li>
            <li>{t({ fr: "Motif #EXT# (invités Azure AD)", en: "#EXT# pattern (Azure AD guests)" })}</li>
            <li>{t({ fr: "Aucune erreur de parsing (automatisé)", en: "No parsing errors (automated)" })}</li>
          </ul>
        </Box>
        <Box title={t({ fr: "Niveau de sophistication", en: "Sophistication level" })}>
          {t({ fr: "Moyen : extraction automatisée propre, loin d'un scraping brut.", en: "Medium: clean automated extraction, far from raw scraping." })}
        </Box>
      </div>

      <H>{t({ fr: "Hypothèses d'attaque", en: "Attack hypotheses" })}</H>
      <div className="mt-3 space-y-2">
        {hypotheses.map((h) => (
          <div key={h.id} className="flex items-start justify-between gap-4 rounded-lg border border-white/10 bg-white/[0.05] p-3">
            <div>
              <p className="text-[13.5px] font-semibold">
                <span className="mr-2 font-mono text-[11px] text-white/40">{h.id}</span>
                {h.title}
              </p>
              <p className="mt-1 text-[12.5px] leading-relaxed text-white/65">{h.desc}</p>
            </div>
            <span className="shrink-0 rounded-full px-2.5 py-0.5 text-[11.5px] text-white/75 ring-1 ring-white/25">{h.confidence}</span>
          </div>
        ))}
      </div>

      <H>{t({ fr: "Plan de réponse à incident", en: "Incident-response plan" })}</H>
      <div className="mt-3 inline-flex rounded-lg bg-white/[0.06] p-1">
        {phases.map((p) => (
          <button
            key={p.value}
            tabIndex={-1}
            onClick={() => setPhase(p.value)}
            className={`rounded-md px-3 py-1.5 text-[12.5px] ${phase === p.value ? "bg-white/15 font-semibold text-white" : "text-white/60 hover:text-white"}`}
          >
            {p.label}
          </button>
        ))}
      </div>
      <div className="mt-2 grid grid-cols-3 gap-2">
        {cur.columns.map((col) => (
          <Box key={col.title} title={col.title}>
            <ul className="list-disc space-y-1 pl-4 text-[12.5px] leading-relaxed text-white/70">
              {col.items.map((it) => (
                <li key={it}>{it}</li>
              ))}
            </ul>
          </Box>
        ))}
      </div>

      <H>{t({ fr: "Profil de l'acteur", en: "Actor profile" })}</H>
      <div className="mt-3 rounded-lg border border-white/10 bg-white/[0.05] p-4">
        <p>
          <span className="font-mono text-[14px] font-semibold">telaviv</span>
          <span className="ml-2 font-mono text-[12px] text-white/45">Breachforums</span>
        </p>
        <dl className="mt-3 grid grid-cols-3 gap-4 text-[13px]">
          <div>
            <dt className="text-white/45">{t({ fr: "Fuites connues", en: "Known leaks" })}</dt>
            <dd className="font-mono font-medium">31</dd>
          </div>
          <div>
            <dt className="text-white/45">{t({ fr: "Réputation", en: "Reputation" })}</dt>
            <dd className="font-mono font-medium">50</dd>
          </div>
          <div>
            <dt className="text-white/45">{t({ fr: "Compte créé", en: "Account created" })}</dt>
            <dd className="font-mono font-medium">{t({ fr: "déc. 2025", en: "Dec 2025" })}</dd>
          </div>
        </dl>
        <blockquote className="mt-3 border-l-2 border-white/25 pl-3 text-[13px] italic text-white/65">
          {t({
            fr: "« Protégez vos données. » La CNIL a-t-elle réellement agi à ce jour ? NON.",
            en: '"Protect your data." Has the CNIL actually done anything to date? NO.',
          })}
        </blockquote>
        <p className="mt-2 text-[12.5px] text-white/50">
          {t({
            fr: "Message accompagné du logo de la CNIL, signalant une posture anti-régulation.",
            en: "Message accompanied by the CNIL logo, signalling an anti-regulation stance.",
          })}
        </p>
      </div>
    </div>
  )
}
