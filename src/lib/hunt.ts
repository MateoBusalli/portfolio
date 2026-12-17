/* Jeu de piste (4 indices cachés sur le site) et défi (3 énigmes).
   Les codes et réponses ne figurent jamais en clair dans le bundle :
   seules leurs empreintes SHA-256 sont embarquées. La progression vit
   dans le localStorage du visiteur. */

export async function sha256Hex(text: string): Promise<string> {
  const data = new TextEncoder().encode(text)
  const digest = await crypto.subtle.digest("SHA-256", data)
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("")
}

export interface Clue {
  id: string
  hash: string
  hint: { fr: string; en: string }
}

export const CLUES: Clue[] = [
  {
    id: "c1",
    hash: "a925617886e8799cc5be05aee17f9b70fa3e91370a471e06c21277c10804d0dc",
    hint: {
      fr: "Toute page a un envers. Ctrl+U.",
      en: "Every page has a flip side. Ctrl+U.",
    },
  },
  {
    id: "c2",
    hash: "686d22d695e2c21166a89498a3a3f198e8d4ad8b09190bd1d86e350a79597341",
    hint: {
      fr: "Que lisent les robots avant de visiter un site ? Suivez ce qu'on leur demande d'éviter.",
      en: "What do robots read before visiting a site? Follow what they are told to avoid.",
    },
  },
  {
    id: "c3",
    hash: "16d74232d666243e3dd9711daaef2b7538f849efaa62cf19f91a97e82c420e34",
    hint: {
      fr: "F12. Certains messages ne s'affichent que pour les curieux.",
      en: "F12. Some messages only show for the curious.",
    },
  },
  {
    id: "c4",
    hash: "79f950e57d58f374c9ad4f40680ec2d2560644de2acfe9ccd282f61974759028",
    hint: {
      fr: "RFC 9116 : le fichier bien connu que l'on lit en premier sur un domaine.",
      en: "RFC 9116: the well-known file one reads first on a domain.",
    },
  },
]

export interface ChallengeLevel {
  hash: string
  statement: { fr: string; en: string }
}

export const CHALLENGE: ChallengeLevel[] = [
  {
    hash: "6077e63824e7f482634e290f315169e9b4ec57f587216164e13b3807db389734",
    statement: {
      fr: 'Énigme 1 · Message intercepté : "CPNPSHUJL"\nUn empereur romain l\'aurait lu sans effort. Le décalage, à vous de le trouver.\nRépondre : defi <mot décodé>',
      en: 'Puzzle 1 · Intercepted message: "CPNPSHUJL"\nA Roman emperor would read it at a glance. The shift is yours to find.\nAnswer: defi <decoded word>',
    },
  },
  {
    hash: "386056d9fe7fdaaae9e0fc67e84d7a0df6f79e4250cfb4e4036ff71d3eb8ce95",
    statement: {
      fr: 'Énigme 2 · Transmission brouillée : "TUVSSURJRU4="\nLe signe égal final trahit son encodage. Répondre en minuscules.\nRépondre : defi <mot décodé>',
      en: 'Puzzle 2 · Garbled transmission: "TUVSSURJRU4="\nThe trailing equals sign gives the encoding away. Answer in lowercase.\nAnswer: defi <decoded word>',
    },
  },
  {
    hash: "cd912ef93616ee87a52667114075529a0e778bbe4aaa1c3d485d6e922293dd79",
    statement: {
      fr: "Énigme 3 · Une image n'est pas toujours ce qu'elle montre.\nTéléchargez /defis/evidence.png et regardez au-delà de la fin apparente du fichier.\nRépondre : defi MB{...}",
      en: "Puzzle 3 · An image is not always what it shows.\nDownload /defis/evidence.png and look past the apparent end of the file.\nAnswer: defi MB{...}",
    },
  },
]

/* Progression (localStorage, tolérant aux environnements qui le bloquent) */

const CLUES_KEY = "mb.indices"
const CHALLENGE_KEY = "mb.defi"

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key)
    return raw ? (JSON.parse(raw) as T) : fallback
  } catch {
    return fallback
  }
}

function writeJson(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    /* stockage indisponible : la progression ne persiste pas */
  }
}

export function getFoundClues(): string[] {
  return readJson<string[]>(CLUES_KEY, [])
}

export function addFoundClue(id: string) {
  const found = getFoundClues()
  if (!found.includes(id)) writeJson(CLUES_KEY, [...found, id])
}

export function getChallengeLevel(): number {
  const n = readJson<number>(CHALLENGE_KEY, 0)
  return Number.isInteger(n) && n >= 0 && n <= CHALLENGE.length ? n : 0
}

export function setChallengeLevel(n: number) {
  writeJson(CHALLENGE_KEY, n)
}

/* Vérifie une proposition d'indice ; renvoie l'id trouvé ou null */
export async function checkClue(code: string): Promise<string | null> {
  const h = await sha256Hex(code.trim().toLowerCase())
  const clue = CLUES.find((c) => c.hash === h)
  return clue ? clue.id : null
}

/* Vérifie la réponse du niveau courant du défi */
export async function checkChallengeAnswer(
  level: number,
  answer: string
): Promise<boolean> {
  if (level < 0 || level >= CHALLENGE.length) return false
  const h = await sha256Hex(answer.trim().toLowerCase())
  return h === CHALLENGE[level].hash
}
