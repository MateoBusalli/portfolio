/* Les pièces à conviction de la scène : position dans la pièce,
   emplacement du chevalet numéroté et libellés. Chaque pièce ouvre
   un dossier physique (voir EvidenceFolder). */
import type { Localized } from "@/data/portfolio"

export type EvidenceId =
  | "profil"
  | "projets"
  | "enquete"
  | "parcours"
  | "competences"
  | "contact"

export interface Evidence {
  id: EvidenceId
  n: number
  /** Ce que c'est dans la scène */
  item: Localized
  /** Ce que contient le dossier */
  label: Localized
  /** Centre de l'objet (cible caméra) */
  at: [number, number, number]
  /** Pied du chevalet */
  marker: [number, number, number]
  /** Distance caméra en mode focus */
  dist: number
  stamp: Localized
}

export const EVIDENCE: Evidence[] = [
  {
    id: "profil",
    n: 1,
    item: { fr: "Badge d'accès", en: "Access badge" },
    label: { fr: "Profil", en: "Profile" },
    at: [1.35, 0.05, 0.75],
    marker: [1.0, 0, 1.15],
    dist: 2.6,
    stamp: { fr: "IDENTIFIÉ", en: "IDENTIFIED" },
  },
  {
    id: "projets",
    n: 2,
    item: { fr: "Ordinateur portable", en: "Laptop" },
    label: { fr: "Projets", en: "Projects" },
    at: [0.15, 0.95, -2.35],
    marker: [-0.42, 0.79, -2.1],
    dist: 3.0,
    stamp: { fr: "ANALYSÉ", en: "ANALYZED" },
  },
  {
    id: "enquete",
    n: 3,
    item: { fr: "Tableau d'enquête", en: "Investigation board" },
    label: { fr: "Investigations", en: "Investigations" },
    at: [-1.1, 1.95, -2.95],
    marker: [-1.15, 0, -2.45],
    dist: 2.6,
    stamp: { fr: "SCELLÉ", en: "SEALED" },
  },
  {
    id: "parcours",
    n: 4,
    item: { fr: "Classeur de documents", en: "Filing cabinet" },
    label: { fr: "Parcours & CV", en: "Background & resume" },
    at: [-2.45, 0.7, -1.3],
    marker: [-1.75, 0, -0.75],
    dist: 3.4,
    stamp: { fr: "VÉRIFIÉ", en: "VERIFIED" },
  },
  {
    id: "competences",
    n: 5,
    item: { fr: "Serveur saisi", en: "Seized server" },
    label: { fr: "Compétences", en: "Skills" },
    at: [2.35, 0.65, -2.3],
    marker: [2.85, 0, -1.6],
    dist: 3.2,
    stamp: { fr: "EXPERTISÉ", en: "EXAMINED" },
  },
  {
    id: "contact",
    n: 6,
    item: { fr: "Smartphone", en: "Smartphone" },
    label: { fr: "Contact", en: "Contact" },
    at: [-0.9, 0.05, 0.85],
    marker: [-0.45, 0, 1.25],
    dist: 2.4,
    stamp: { fr: "PRIORITAIRE", en: "PRIORITY" },
  },
]

export const evidenceById = (id: EvidenceId) =>
  EVIDENCE.find((e) => e.id === id)!
