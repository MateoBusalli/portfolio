/* Dossiers suspendus de l'armoire (pièce 4) : un par expérience + la formation. */
import { CERTIFICATIONS, EDUCATION, EXPERIENCES, type ExperienceItem } from "@/data/portfolio"

export interface CabinetFolder {
  code: string
  /** Nom court lisible sur l'onglet */
  name: string
  /** Intitulé sur l'étiquette de face */
  title: string
  date: string
  exp?: ExperienceItem
}

const short = (s: string) => s.split(" · ")[0].replace(/\s*\(.*?\)\s*/g, " ").trim()

export function cabinetFolders(lang: "fr" | "en"): CabinetFolder[] {
  return [
    ...EXPERIENCES.map((x, i) => ({
      code: `04-${i + 1}`,
      name: short(x.org[lang]),
      title: short(x.role[lang]),
      date: x.date[lang],
      exp: x,
    })),
    {
      code: "04-F",
      name: lang === "fr" ? "Formation & CV" : "Education & CV",
      title: lang === "fr" ? "Formation" : "Education",
      date: "Epitech · 2025",
    },
  ]
}

export const CABINET_COUNT = EXPERIENCES.length + 1

/* Contenu imprimé sur les papiers d'un dossier (fiche à gauche, feuille à droite) */
export interface FolderDoc {
  card: {
    kicker: string
    title?: string
    subtitle?: string
    fields?: [string, string][]
    tagsLabel?: string
    tags?: string[]
    list?: { date: string; title: string; detail: string }[]
  }
  sheet: {
    form?: [string, string][]
    kicker?: string
    heading: string
    body?: string
    items?: string[]
    buttons?: { label: string; href: string; download?: boolean; primary?: boolean }[]
    certs?: { src: string; alt: string }[]
    footer?: string
  }
  stamp: string
}

export function folderDoc(lang: "fr" | "en", i: number): FolderDoc {
  const L = (fr: string, en: string) => (lang === "fr" ? fr : en)
  const folders = cabinetFolders(lang)
  const f = folders[i]
  if (f.exp) {
    const x = f.exp
    const [title, kind] = x.role[lang].split(" · ")
    return {
      card: {
        kicker: L("Fiche individuelle", "Record card"),
        title,
        subtitle: kind,
        fields: [
          [L("Organisme", "Organisation"), x.org[lang]],
          [L("Période", "Period"), x.date[lang]],
          [L("Statut", "Status"), kind ?? "·"],
        ],
        tagsLabel: L("Mots-clés", "Keywords"),
        tags: x.tags?.[lang],
      },
      sheet: {
        form: [
          [L("Réf.", "Ref."), `EXP-0${i + 1}`],
          [L("Période", "Period"), x.date[lang]],
          [L("Classement", "Filed under"), L("Parcours", "Background")],
        ],
        heading: L("Missions et réalisations", "Duties and achievements"),
        items: x.bullets[lang],
        footer: `${L("Dossier", "Folder")} ${i + 1}/${folders.length} · ${f.name}`,
      },
      stamp: L("Vérifié", "Verified"),
    }
  }
  return {
    card: {
      kicker: L("Cursus", "Education"),
      list: EDUCATION.map((e) => ({ date: e.date[lang], title: e.title[lang], detail: e.detail[lang] })),
    },
    sheet: {
      kicker: L("Curriculum vitæ", "Resume"),
      heading: L("Le CV complet, en une page", "The full resume, on one page"),
      body: L(
        "Expériences, projets, compétences et formation. Version PDF à télécharger ou version en ligne.",
        "Experience, projects, skills and education. PDF download or online version."
      ),
      buttons: [
        { label: L("Télécharger (PDF)", "Download (PDF)"), href: "/Mateo_Busalli_CV.pdf", download: true, primary: true },
        { label: L("CV en ligne", "Online resume"), href: "/cv" },
      ],
      certs: CERTIFICATIONS,
      footer: `${L("Dossier", "Folder")} ${folders.length}/${folders.length} · ${f.name}`,
    },
    stamp: L("Certifié", "Certified"),
  }
}

/* Dossier complet de l'investigation, punaisé au tableau (pièce 3) */
export const INVESTIGATION_FOLDER = (lang: "fr" | "en"): CabinetFolder => ({
  code: "INV-2601",
  name: lang === "fr" ? "Fuite Epitech" : "Epitech leak",
  title: lang === "fr" ? "Fuite revendiquée" : "Claimed leak",
  date: "2026-01-22",
})

export function investigationDoc(lang: "fr" | "en"): FolderDoc {
  const L = (fr: string, en: string) => (lang === "fr" ? fr : en)
  return {
    card: {
      kicker: L("Étiquette du scellé", "Seal label"),
      title: L("Fuite revendiquée visant Epitech", "Claimed leak targeting Epitech"),
      subtitle: L("OSINT / CTI · dossier clos", "OSINT / CTI · case closed"),
      fields: [
        ["Date", "2026-01-22"],
        [L("Plateforme", "Platform"), "Breachforums"],
        [L("Acteur", "Actor"), "« telaviv »"],
        [L("Vecteur", "Vector"), "Azure AD B2B / Graph API"],
        ["Volume", L("5,4 Mo", "5.4 MB")],
      ],
      tagsLabel: L("Mots-clés", "Keywords"),
      tags: ["OSINT", "CTI", "Azure AD", "Graph API"],
    },
    sheet: {
      form: [
        [L("Réf.", "Ref."), "INV-2601"],
        ["Type", "OSINT / CTI"],
        [L("Statut", "Status"), L("Clos", "Closed")],
      ],
      heading: L("Analyse et réponse à incident", "Analysis and incident response"),
      body: L(
        "Analyse d'une fuite revendiquée sur Breachforums par l'acteur « telaviv » : identification du vecteur Azure AD B2B / Microsoft Graph API, profilage de l'acteur et plan de réponse à incident. Menée dans le cadre du droit français, sans aucun accès non autorisé.",
        "Analysis of a leak claimed on Breachforums by the actor \"telaviv\": identification of the Azure AD B2B / Microsoft Graph API vector, actor profiling and incident-response plan. Conducted under French law, with no unauthorized access."
      ),
      items: [
        L("Vecteur d'attaque reconstitué", "Attack vector reconstructed"),
        L("Indicateurs techniques et chronologie", "Technical indicators and timeline"),
        L("Hypothèses et niveau de confiance", "Hypotheses and confidence level"),
        L("Plan de remédiation", "Remediation plan"),
      ],
      buttons: [{ label: L("Lire le rapport complet", "Read the full report"), href: "/investigations/epitech-leak-jan2026", primary: true }],
      footer: L("Pièce 3 · tableau d'enquête", "Exhibit 3 · investigation board"),
    },
    stamp: L("Scellé", "Sealed"),
  }
}
