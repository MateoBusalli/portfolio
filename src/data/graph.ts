import type { Localized } from "@/data/portfolio"

/* Graphe de connaissances du hero : de vraies entités (pages, projets,
   compétences) et de vraies relations, façon graphe d'analyse de liens.
   Les positions sont calculées dans NetworkScene (ressorts + répulsion). */

export type GraphNodeKind = "page" | "project" | "skill"

export interface GraphNodeDef {
  id: string
  kind: GraphNodeKind
  label: Localized | string
  /* route interne (ancre possible), "terminal", ou URL externe */
  action?: string
}

export const GRAPH_NODES: GraphNodeDef[] = [
  /* Pages : les six portes d'entrée */
  {
    id: "projects",
    kind: "page",
    label: { fr: "Projets", en: "Projects" },
    action: "/projects",
  },
  {
    id: "investigations",
    kind: "page",
    label: "Investigations",
    action: "/investigations",
  },
  { id: "cv", kind: "page", label: "CV", action: "/cv" },
  { id: "contact", kind: "page", label: "Contact", action: "/contact" },
  { id: "github", kind: "page", label: "GitHub", action: "github" },
  { id: "terminal", kind: "page", label: "Terminal", action: "terminal" },

  /* Projets : cliquer mène à la fiche */
  {
    id: "sentinel-x",
    kind: "project",
    label: "Sentinel X",
    action: "/projects#sentinel-x",
  },
  {
    id: "sast-dast",
    kind: "project",
    label: "SAST / DAST",
    action: "/projects#sast-dast",
  },
  {
    id: "epitech-leak",
    kind: "project",
    label: { fr: "Fuite Epitech", en: "Epitech leak" },
    action: "/investigations/epitech-leak-jan2026",
  },
  {
    id: "hack-juice",
    kind: "project",
    label: "Hack & Juice",
    action: "/projects#hack-juice",
  },
  {
    id: "nethunter",
    kind: "project",
    label: "NetHunter",
    action: "/projects#nethunter",
  },
  {
    id: "recon-cli",
    kind: "project",
    label: { fr: "Recon CLI", en: "Recon CLI" },
    action: "/projects#recon-cli",
  },
  {
    id: "etodo",
    kind: "project",
    label: "ETodo",
    action: "/projects#etodo",
  },
  {
    id: "tardis",
    kind: "project",
    label: "Tardis",
    action: "/projects#tardis",
  },

  /* Compétences : non cliquables, elles structurent le graphe */
  { id: "python", kind: "skill", label: "Python" },
  { id: "osint", kind: "skill", label: "OSINT" },
  { id: "dfir", kind: "skill", label: "DFIR" },
  {
    id: "detection",
    kind: "skill",
    label: { fr: "Détection", en: "Detection" },
  },
  { id: "azure", kind: "skill", label: "Azure AD" },
  { id: "docker", kind: "skill", label: "Docker" },
  { id: "ia", kind: "skill", label: { fr: "IA", en: "AI" } },
]

/* Relations réelles : quel projet mobilise quelle compétence,
   quelle page expose quoi. */
export const GRAPH_EDGES: [string, string][] = [
  ["sentinel-x", "projects"],
  ["sentinel-x", "detection"],
  ["sentinel-x", "docker"],
  ["sast-dast", "projects"],
  ["sast-dast", "ia"],
  ["sast-dast", "python"],
  ["epitech-leak", "investigations"],
  ["epitech-leak", "osint"],
  ["epitech-leak", "dfir"],
  ["epitech-leak", "azure"],
  ["hack-juice", "projects"],
  ["hack-juice", "sast-dast"],
  ["nethunter", "projects"],
  ["nethunter", "recon-cli"],
  ["recon-cli", "projects"],
  ["recon-cli", "osint"],
  ["recon-cli", "python"],
  ["etodo", "projects"],
  ["etodo", "docker"],
  ["tardis", "projects"],
  ["tardis", "python"],
  ["tardis", "ia"],
  ["osint", "investigations"],
  ["dfir", "investigations"],
  ["detection", "dfir"],
  ["github", "projects"],
  ["cv", "contact"],
  ["terminal", "github"],
]
