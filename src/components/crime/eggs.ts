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
    text: {
      fr: "Fragment 1/3 : 03h14_. L'heure du crime était la clé. Et cette clé USB à côté mérite une acquisition propre.",
      en: "Fragment 1/3: 03h14_. The time of the crime was the key. And that USB key next to it deserves a proper acquisition.",
    },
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
    title: { fr: "Par la fenêtre", en: "Through the window" },
    text: { fr: "Dehors, la rue est bouclée. Il pleut sur les voitures banalisées.", en: "Outside, the street is sealed off. Rain falls on the unmarked cars." },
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
    const raw: unknown = JSON.parse(localStorage.getItem(KEY) ?? "[]")
    // stockage corrompu ou ancien : on ne garde que des ids connus, sans doublon
    return Array.isArray(raw) ? [...new Set(raw.filter((id): id is EggId => typeof id === "string" && id in EGGS))] : []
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
  /** secousse de caméra (0..1), déclenchée par l'atterrissage des murs, amortie par la caméra */
  shake: 0,
  /** lampe torche en UV : révèle les traces cachées */
  uv: false,
  /** coupure de courant (code Konami) : début et fin (ms, performance.now) */
  blackoutAt: 0,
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
  /** fiche du tableau d'enquête décrochée et retournée (sa clé), sinon null */
  boardCard: null as string | null,
  /** appli à ouvrir d'office au prochain zoom sur le portable (ex. le rapport) */
  laptopApp: null as string | null,
  /** rubalise soulevée à la main (police scientifique) : point et intensité 0..1 */
  tapeLift: [
    { x: 0, y: 0, z: 0, on: 0 },
    { x: 0, y: 0, z: 0, on: 0 },
  ],
}

/* ─── Coupure de courant (code Konami) ───
   Chronologie : grésillement (0,4 s) → coupure nette → noir complet
   (seuls les gyrophares, dehors, et la lampe torche restent) → retour
   hésitant, comme un néon qui se rallume. */
export const BLACKOUT_MS = 14000
const CRACKLE = 420 // ms de grésillement avant la coupure
const RESTORE = 900 // ms de retour hésitant

export function startBlackout() {
  const now = performance.now()
  fx.blackoutAt = now
  fx.blackoutUntil = now + CRACKLE + BLACKOUT_MS
  window.dispatchEvent(new CustomEvent("mb:blackout"))
}

/** Obscurité 0..1 à l'instant donné, en paliers francs (pas de fondu) */
export function darkness(now = performance.now()) {
  if (!fx.blackoutUntil || now < fx.blackoutAt || now > fx.blackoutUntil + RESTORE) return 0
  const t = now - fx.blackoutAt
  if (t < CRACKLE) return [0, 1, 0, 0, 1, 0][Math.floor(t / 70)] ?? 1
  if (now < fx.blackoutUntil) return 1
  return [1, 0, 1, 1, 0, 1, 0, 0, 0, 0][Math.floor((now - fx.blackoutUntil) / 90)] ?? 0
}

/** Appareils sur secteur (portable, serveur) : éteints de la coupure au retour complet */
export function powerOff(now = performance.now()) {
  return !!fx.blackoutUntil && now >= fx.blackoutAt + CRACKLE && now < fx.blackoutUntil + RESTORE
}

/** Millisecondes écoulées depuis la coupure nette (négatif avant) */
export function sinceCut(now = performance.now()) {
  return now - fx.blackoutAt - CRACKLE
}
