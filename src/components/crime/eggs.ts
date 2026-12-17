/* Easter eggs de la scène : liste, progression (localStorage), message
   affiché à la découverte et modes de la pièce (UV, coupure de courant).
   Sans three.js : partagé par la scène 3D, le HUD et le portable. */
import type { Localized } from "@/data/portfolio"

export type EggId =
  | "coat"
  | "hat"
  | "safe"
  | "uv"
  | "konami"
  | "clock"
  | "mug"
  | "window"
  | "duck"
  | "shell"

/** silent : simple clin d'œil, compté mais sans message (l'animation suffit) */
export const EGGS: Record<EggId, { title: Localized; text: Localized; silent?: boolean }> = {
  coat: {
    silent: true,
    title: { fr: "Poche du trench", en: "Trench coat pocket" },
    text: { fr: "Une note froissée : « Il est quelle heure ? »", en: "A crumpled note: “What time is it?”" },
  },
  hat: {
    silent: true,
    title: { fr: "Le chapeau", en: "The hat" },
    text: { fr: "« Élémentaire, mon cher Watson. » Holmes ne l'a jamais dit dans les livres.", en: "“Elementary, my dear Watson.” Holmes never says it in the books." },
  },
  safe: {
    title: { fr: "Coffre ouvert", en: "Safe cracked" },
    text: { fr: "FLAG{03h14_tout_est_dans_les_details}. Citez-le dans votre message : il sera lu en priorité.", en: "FLAG{03h14_tout_est_dans_les_details}. Quote it in your message: it will be read first." },
  },
  uv: {
    title: { fr: "Lampe UV", en: "UV lamp" },
    text: { fr: "Mode UV : promenez la lampe, les traces invisibles apparaissent.", en: "UV mode: sweep the light, invisible traces show up." },
  },
  konami: {
    title: { fr: "Code Konami", en: "Konami code" },
    text: { fr: "Coupure de courant. Il ne reste que les gyrophares.", en: "Power cut. Only the police lights remain." },
  },
  clock: {
    silent: true,
    title: { fr: "L'horloge", en: "The clock" },
    text: { fr: "03:14, toujours. Le temps s'est figé avec la scène.", en: "03:14, always. Time froze with the scene." },
  },
  mug: {
    silent: true,
    title: { fr: "La tasse", en: "The mug" },
    text: { fr: "Café froid depuis 03:14. L'enquêteur avait d'autres priorités.", en: "Cold since 03:14. The investigator had other priorities." },
  },
  window: {
    silent: true,
    title: { fr: "Radio de police", en: "Police radio" },
    text: { fr: "« Ici la 26, périmètre bouclé, l'enquêteur numérique est sur place. »", en: "“Unit 26, perimeter secured, the digital investigator is on site.”" },
  },
  duck: {
    silent: true,
    title: { fr: "Le canard", en: "The duck" },
    text: { fr: "Coin. Le canard en plastique, meilleur outil de débogage connu.", en: "Quack. The rubber duck, best debugging tool known to mankind." },
  },
  shell: {
    silent: true,
    title: { fr: "Fichiers cachés", en: "Hidden files" },
    text: { fr: "ls -a : il y a toujours plus que ce qu'on voit.", en: "ls -a: there's always more than meets the eye." },
  },
}

export const EGG_COUNT = Object.keys(EGGS).length
const KEY = "mb-eggs"

export function foundEggs(): EggId[] {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? "[]") as EggId[]
  } catch {
    return []
  }
}

/** Signale une découverte : message affiché (même si déjà trouvé), compteur mis à jour */
export function findEgg(id: EggId) {
  const list = foundEggs()
  const fresh = !list.includes(id)
  if (fresh) {
    list.push(id)
    try {
      localStorage.setItem(KEY, JSON.stringify(list))
    } catch {
      /* navigation privée : tant pis pour la mémoire */
    }
  }
  window.dispatchEvent(new CustomEvent("mb:egg", { detail: { id, fresh, count: list.length } }))
}

/** Modes de la pièce, lus à chaque image par la scène 3D */
export const fx = {
  /** lampe torche en UV : révèle les traces cachées */
  uv: false,
  /** coupure de courant (code Konami) jusqu'à cet instant (ms, performance.now) */
  blackoutUntil: 0,
  /** niveau de coupure lissé (0..1), calculé par la scène */
  b: 0,
  /** point visé par la lampe torche (sol), mis à jour par la scène */
  spot: { x: 0, y: 0, z: 0 },
  /** aucune pièce ouverte : les objets à easter egg sont cliquables */
  idle: true,
  /** gros plan sur un objet hors registre (ex. le coffre) */
  peek: null as string | null,
  /** le billet du trench est sorti de la poche (on le lit) */
  noteOut: false,
}
