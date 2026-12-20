/* Contenus DOM collés sur les surfaces 3D (voir portals.ts).
   Chaque vue est dessinée à une taille de maquette fixe puis mise à
   l'échelle (CSS zoom) : le texte reste net. */
import { useEffect, useMemo, useRef, useState } from "react"
import { useI18n } from "@/context/i18n"
import { PROFILE, PROJECTS, type ProjectItem } from "@/data/portfolio"
import { LOG_LINES, screenLog } from "./screenlog"
import { findEgg } from "./eggs"
import { CategoryGlyph, CATEGORY_LABEL, CvApp, ProjectsApp, type ProjectFilter } from "./LaptopApps"
import { ReportApp } from "./ReportApp"
import { fx } from "./eggs"
import { FRAGMENTS, caseState, checkFlag, fragCount, setCase } from "./investigation"

/** Fenêtres du bureau : une seule au premier plan à la fois */
type AppId = "projects" | "terminal" | "cv" | "report"

/* ════════════════ PORTABLE : bureau Linux + terminal ════════════════ */

const CATS: Record<ProjectItem["category"], string> = {
  security: "securite",
  dev: "dev",
  hackathons: "hackathons",
}

type Node = { type: "dir"; children: Record<string, Node> } | { type: "file"; project?: ProjectItem; text?: string }

function buildFs(lang: "fr" | "en"): Node {
  const projets: Record<string, Node> = {}
  for (const p of PROJECTS) {
    const cat = CATS[p.category]
    projets[cat] ??= { type: "dir", children: {} }
    ;(projets[cat] as Extract<Node, { type: "dir" }>).children[p.id] = {
      type: "dir",
      children: { "README.md": { type: "file", project: p } },
    }
  }
  return {
    type: "dir",
    children: {
      projets: { type: "dir", children: projets },
      "LISEZMOI.txt": {
        type: "file",
        text:
          lang === "fr"
            ? "Image disque montée en lecture seule.\nTapez `help` pour la liste des commandes.\nIndice : cd projets"
            : "Disk image mounted read-only.\nType `help` for the command list.\nHint: cd projets",
      },
    },
  }
}

type Line = { id: number; node: React.ReactNode }

/** compact : version téléphone (plein écran, sans démarrage, dock en bas) */
export function LaptopDesktop({ compact = false }: { compact?: boolean }) {
  const { t, lang } = useI18n()
  const fs = useMemo(() => buildFs(lang), [lang])
  const [cwd, setCwd] = useState<string[]>([])
  const [lines, setLines] = useState<Line[]>([])
  const [input, setInput] = useState("")
  /* Ligne de commande : une seule source de vérité, mise à jour de façon
     synchrone à chaque touche (sinon deux frappes rapides se marchent dessus) */
  const valRef = useRef("")
  const setVal = (v: string) => {
    valRef.current = v
    setInput(v)
  }
  const [history, setHistory] = useState<string[]>([])
  const [hIdx, setHIdx] = useState(-1)
  const [booted, setBooted] = useState(false)
  const bootedRef = useRef(false)
  bootedRef.current = booted
  /* Bureau : la galerie des projets s'ouvre d'office (aucune commande à
     taper) ; le terminal est une appli du dock parmi d'autres */
  // appli demandée par la scène (ex. « Lire le rapport complet » du tableau)
  const [askedApp] = useState(() => {
    const a = fx.laptopApp as AppId | null
    fx.laptopApp = null
    return a
  })
  const [win, setWin] = useState<AppId | null>(askedApp ?? "projects")
  const winRef = useRef<AppId | null>(win)
  winRef.current = win
  const [filter, setFilter] = useState<ProjectFilter>("all")
  const [termSeen, setTermSeen] = useState(false)
  useEffect(() => {
    if (win === "terminal") setTermSeen(true)
  }, [win])
  /* Réveil de la machine au zoom :
     0 journal (identique à l'écran 3D) → 1 on lance la session graphique
     (commande tapée sur le tty) → 2 écran noir (changement de mode) →
     3 écran verrouillé → 4 connexion (mot de passe) → 5 déverrouillage
     → 6 bureau. Clic ou touche : on passe directement au bureau. */
  // on arrive pour lire une appli précise : pas de séquence de démarrage
  const [phase, setPhase] = useState(() => (compact || askedApp || window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 6 : 0))
  const phaseRef = useRef(phase)
  phaseRef.current = phase
  const [dots, setDots] = useState(0)
  const [typed, setTyped] = useState(0)
  const logStart = useMemo(() => screenLog.line, [])
  const GDM = "$ sudo systemctl start gdm"
  useEffect(() => {
    if (phase >= 6) return
    const ids = [
      window.setTimeout(() => setPhase((p) => Math.max(p, 1)), 450),
      ...Array.from({ length: GDM.length }, (_, i) => window.setTimeout(() => setTyped(i + 1), 500 + i * 26)),
      window.setTimeout(() => setPhase((p) => Math.max(p, 2)), 1300),
      window.setTimeout(() => setPhase((p) => Math.max(p, 3)), 1750),
      window.setTimeout(() => setPhase((p) => Math.max(p, 4)), 2450),
      ...Array.from({ length: 9 }, (_, i) => window.setTimeout(() => setDots(i + 1), 2650 + i * 60)),
      window.setTimeout(() => setPhase((p) => Math.max(p, 5)), 3300),
      window.setTimeout(() => setPhase(6), 3850),
    ]
    return () => ids.forEach(clearTimeout)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  const skip = () => {
    if (phaseRef.current < 5) setPhase(5)
    window.setTimeout(() => setPhase(6), 450)
  }
  const desktop = phase >= 5
  const skipRef = useRef(skip)
  skipRef.current = skip
  const idRef = useRef(0)
  const cwdRef = useRef<string[]>([])
  const inputRef = useRef<HTMLInputElement>(null)
  const scrollRef = useRef<HTMLDivElement>(null)

  // whitespace-pre : l'espace après « $ » ne doit pas être avalé par le flex
  const prompt = (path: string[]) => (
    <span className="whitespace-pre">
      <span className="text-[#8ae234]">mateo@forensic</span>
      <span className="text-white/60">:</span>
      <span className="text-[#729fcf]">~{path.length ? "/" + path.join("/") : ""}</span>
      <span className="text-white/60">$ </span>
    </span>
  )

  const print = (...nodes: React.ReactNode[]) => {
    const items = nodes.map((node) => ({ id: idRef.current++, node }))
    setLines((l) => [...l, ...items])
  }

  const resolve = (arg: string | undefined, from: string[]): string[] | null => {
    if (!arg || arg === "~") return []
    let parts = arg.startsWith("~/") ? [] : arg.startsWith("/") ? [] : [...from]
    for (const seg of arg.replace(/^~\/?/, "").split("/").filter(Boolean)) {
      if (seg === ".") continue
      if (seg === "..") parts = parts.slice(0, -1)
      else parts.push(seg)
    }
    let n: Node = fs
    return parts.map((seg) => {
      if (n.type !== "dir") return seg
      const real = Object.keys(n.children).find((k) => k.toLowerCase() === seg.toLowerCase()) ?? seg
      n = n.children[real] ?? n
      return real
    })
  }
  const at = (path: string[]): Node | null => {
    let n: Node = fs
    for (const p of path) {
      if (n.type !== "dir" || !n.children[p]) return null
      n = n.children[p]
    }
    return n
  }

  const listing = (path: string[]) => {
    const n = at(path)
    if (!n || n.type !== "dir") return null
    return (
      <div className="flex flex-wrap gap-x-6 gap-y-0.5">
        {Object.entries(n.children).map(([name, child]) => (
          <button
            key={name}
            tabIndex={-1}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => run(child.type === "dir" ? `cd ${[...path, name].join("/").replace(/^/, "~/")}` : `cat ${name}`, path)}
            className={`hover:underline ${child.type === "dir" ? "font-bold text-[#729fcf]" : "text-white/90"}`}
          >
            {name}
            {child.type === "dir" ? "/" : ""}
          </button>
        ))}
      </div>
    )
  }

  const readme = (p: ProjectItem) => (
    <div className="my-1 border-l-2 border-[#f5c518]/70 pl-3">
      <p className="font-bold text-[#f5c518]"># {t(p.title)}</p>
      <p className="text-white/50">{t(p.context)}</p>
      <p className="mt-1.5 max-w-[640px] whitespace-normal text-white/85">{t(p.description)}</p>
      <p className="mt-1.5 text-[#ad7fa8]">tags: {t(p.tags).join(", ")}</p>
      {p.github && (
        <p>
          github:{" "}
          <a href={p.github} target="_blank" rel="noreferrer" className="text-[#34e2e2] underline">
            {p.github.replace("https://", "")}
          </a>
        </p>
      )}
      {p.report && (
        <p>
          {t({ fr: "rapport", en: "report" })}:{" "}
          <button onClick={() => setWin("report")} className="text-[#34e2e2] underline">
            INV-2601
          </button>
        </p>
      )}
    </div>
  )

  /* Fichiers cachés et commandes bonus : ls -a, cat .bash_history, rm… */
  const hiddenCommand = (cmd: string, args: string[], from: string[]): React.ReactNode => {
    const L = (fr: string, en: string) => t({ fr, en })
    const dim = (x: React.ReactNode) => <span className="text-white/70">{x}</span>
    const err = (x: React.ReactNode) => <span className="text-[#ef2929]">{x}</span>
    const flags = args.filter((a) => a.startsWith("-")).join("")
    if ((cmd === "ls" || cmd === "ll") && flags.includes("a")) {
      findEgg("shell")
      const extra = from.length === 0 ? [".bash_history", ".notes", ".flag"] : []
      return (
        <div className="flex flex-wrap gap-x-6">
          {[".", "..", ...extra].map((f) => (
            <span key={f} className={f.startsWith(".") && f.length > 2 ? "text-[#ad7fa8]" : "font-bold text-[#729fcf]"}>
              {f}
            </span>
          ))}
          {listing(from)}
        </div>
      )
    }
    const file = (args[0] ?? "").replace(/^~\//, "")
    if (["cat", "less", "more"].includes(cmd) && file.startsWith(".")) {
      if (from.length !== 0 && !args[0]?.startsWith("~/")) return err(`cat: ${args[0]}: ${L("aucun fichier de ce type", "no such file")}`)
      findEgg("shell")
      if (file === ".bash_history")
        return dim(
          <pre className="whitespace-pre-wrap">
            {[
              L("nmap -sV 127.0.0.1        # on commence toujours par chez soi", "nmap -sV 127.0.0.1        # always start at home"),
              "volatility -f mem.raw windows.malfind",
              L('git commit -m "fix"       # le 14e « fix » de la soirée', 'git commit -m "fix"       # 14th "fix" tonight'),
              "sudo !!",
              L("cat /dev/coffee           # périphérique vide", "cat /dev/coffee           # device empty"),
              L("history -c                # oups, trop tard", "history -c                # oops, too late"),
            ].join("\n")}
          </pre>
        )
      if (file === ".notes")
        return dim(L("Le coffre, dans le coin gauche. Les touches usées en disent long : regardez-les sous UV.", "The safe, in the left corner. Worn keys tell a story: look at them under UV."))
      if (file === ".flag") return dim(L("Pas ici. Le flag est en trois morceaux ; le premier dort dans le coffre.", "Not here. The flag comes in three pieces; the first sleeps in the safe."))
      return err(`cat: ${args[0]}: ${L("aucun fichier de ce type", "no such file")}`)
    }
    if (cmd === "rm") return err(L("rm : système de fichiers en lecture seule. Les preuves restent intactes.", "rm: read-only file system. Evidence stays intact."))
    if (cmd === "exit" || cmd === "logout") return dim(L("Pas de sortie : la scène est sous scellés.", "No way out: the scene is sealed."))
    if (cmd === "coffee" || cmd === "cafe" || cmd === "café") return dim("418 I'm a teapot.")
    if (cmd === "hack" || cmd === "hacker") return dim(L("Ici on fait du défensif. Essayez plutôt « ls -a ».", "We play defense here. Try “ls -a” instead."))
    return null
  }

  const run = (raw: string, from = cwdRef.current) => {
    const cmdline = raw.trim()
    print(
      <span>
        {prompt(from)}
        {cmdline}
      </span>
    )
    if (cmdline) setHistory((h) => [cmdline, ...h])
    setHIdx(-1)
    const [cmd, ...args] = cmdline.split(/\s+/)
    const arg = args[0]
    // commandes et fichiers cachés (easter egg)
    const secret = hiddenCommand(cmd, args, from)
    if (secret) {
      print(secret)
      return
    }
    const setPath = (p: string[]) => {
      cwdRef.current = p
      setCwd(p)
    }
    switch (cmd) {
      case "":
        return
      case "help":
        print(
          <div className="text-white/80">
            {[
              ["ls [dir]", t({ fr: "lister", en: "list" })],
              ["cd <dir>", t({ fr: "changer de dossier (.., ~)", en: "change directory (.., ~)" })],
              ["cat <file>", t({ fr: "lire un fichier", en: "read a file" })],
              ["open", t({ fr: "ouvrir le dépôt du projet courant", en: "open the current project's repo" })],
              ["tree", t({ fr: "arborescence des projets", en: "project tree" })],
              ["enquete", t({ fr: "état de l'enquête 26-MB", en: "case 26-MB status" })],
              ["submit FLAG{…}", t({ fr: "soumettre le flag", en: "submit the flag" })],
              ["clear · pwd · whoami", ""],
            ].map(([c, d]) => (
              <p key={c}>
                <span className="inline-block w-48 text-[#f5c518]">{c}</span>
                {d}
              </p>
            ))}
            <p className="mt-1 text-white/45">{t({ fr: "Tab complète, ↑ ↓ historique, clic sur un nom = ouvrir.", en: "Tab completes, ↑ ↓ history, click a name to open it." })}</p>
          </div>
        )
        return
      case "clear":
        setLines([])
        return
      case "pwd":
        print(`/home/mateo${from.length ? "/" + from.join("/") : ""}`)
        return
      case "enquete":
      case "enquête":
      case "case": {
        const L = (fr: string, en: string) => t({ fr, en })
        // état de l'enquête 26-MB : fragments trouvés, prochaine piste
        const c = caseState()
        const next = !c.frags[0]
          ? L("Piste : un billet dépasse d'une poche, dans le coin gauche.", "Lead: a note sticks out of a pocket, in the left corner.")
          : !c.frags[1]
            ? c.usb === "none"
              ? L("Piste : la clé USB du coffre n'a pas été saisie.", "Lead: the USB key in the safe hasn't been seized.")
              : c.usb === "held"
                ? L("Piste : une preuve numérique passe par le bloqueur d'écriture, sur le bureau.", "Lead: digital evidence goes through the write-blocker, on the desk.")
                : L("Piste : la clé est chiffrée. Son PIN est sur le tableau, à l'encre invisible.", "Lead: the key is encrypted. Its PIN is on the board, in invisible ink.")
            : !c.frags[2]
              ? L("Piste : le tiroir du bureau. Son code est dans le fichier récupéré sur la clé.", "Lead: the desk drawer. Its code is in the file recovered from the key.")
              : c.solved
                ? L("Affaire classée. Merci, inspecteur.", "Case closed. Thank you, inspector.")
                : L("Tout est là : submit FLAG{…}", "Everything is here: submit FLAG{…}")
        print(
          <div>
            <p className="text-[#f5c518]">{L("Enquête 26-MB", "Case 26-MB")} · {fragCount(c)}/3</p>
            {FRAGMENTS.map((f, i) => (
              <p key={f} className={c.frags[i] ? "text-white/85" : "text-white/35"}>
                {`  [${i + 1}/3] ${c.frags[i] ? f : "????"}`}
              </p>
            ))}
            <p className="text-white/55">{next}</p>
          </div>
        )
        return
      }
      case "submit": {
        const L = (fr: string, en: string) => t({ fr, en })
        const answer = args.join("")
        if (!answer) {
          print(<span className="text-white/55">{L("usage : submit FLAG{…}", "usage: submit FLAG{…}")}</span>)
          return
        }
        if (checkFlag(answer)) {
          const already = caseState().solved
          setCase(
            { solved: true },
            already
              ? undefined
              : {
                  title: { fr: "Affaire classée", en: "Case closed" },
                  text: {
                    fr: "Les trois fragments assemblés : bravo. Si vous lisez ceci, écrivez-moi en citant le flag.",
                    en: "All three fragments put together: well done. If you read this, write to me quoting the flag.",
                  },
                }
          )
          print(<span className="text-[#7bd88f]">{L("✓ Flag valide. Affaire 26-MB classée.", "✓ Valid flag. Case 26-MB closed.")}</span>)
          return
        }
        const n = fragCount(caseState())
        print(
          <span className="text-[#ef2929]">
            {L("✗ Flag invalide.", "✗ Invalid flag.")} {n < 3 ? L(`Fragments trouvés : ${n}/3 (tapez « enquete »).`, `Fragments found: ${n}/3 (type “case”).`) : L("Vérifiez l'ordre des fragments.", "Check the order of the fragments.")}
          </span>
        )
        return
      }
      case "whoami":
        print(`mateo · ${t(PROFILE.role)}`)
        return
      case "sudo":
        print(<span className="text-[#ef2929]">{t({ fr: "Image en lecture seule. Bien tenté.", en: "Read-only image. Nice try." })}</span>)
        return
      case "ls":
      case "ll":
      case "dir": {
        // sans argument : le dossier courant (cd seul, lui, ramène à ~)
        const p = arg ? resolve(arg, from) : from
        const l = p && listing(p)
        print(l ?? <span className="text-[#ef2929]">ls: {arg}: {t({ fr: "aucun fichier ou dossier", en: "no such file or directory" })}</span>)
        return
      }
      case "cd": {
        const p = resolve(arg, from)
        const n = p && at(p)
        if (!p || !n) print(<span className="text-[#ef2929]">cd: {arg}: {t({ fr: "aucun dossier de ce type", en: "no such directory" })}</span>)
        else if (n.type !== "dir") print(<span className="text-[#ef2929]">cd: {arg}: {t({ fr: "n'est pas un dossier", en: "not a directory" })}</span>)
        else {
          setPath(p)
          // confort : on liste automatiquement en arrivant
          print(listing(p))
        }
        return
      }
      case "cat":
      case "less":
      case "more": {
        const p = resolve(arg ?? "README.md", from)
        const n = p && at(p)
        if (!n || n.type !== "file") print(<span className="text-[#ef2929]">cat: {arg}: {t({ fr: "aucun fichier de ce type", en: "no such file" })}</span>)
        else if (n.project) print(readme(n.project))
        else print(<pre className="whitespace-pre-wrap text-white/85">{n.text}</pre>)
        return
      }
      case "open":
      case "xdg-open": {
        const n = at([...from, "README.md"])
        const p = n && n.type === "file" ? n.project : undefined
        if (!p) print(<span className="text-white/60">{t({ fr: "Placez-vous dans le dossier d'un projet.", en: "cd into a project folder first." })}</span>)
        else if (p.github) {
          window.open(p.github, "_blank", "noopener")
          print(<span className="text-white/60">→ {p.github}</span>)
        } else if (p.report) setWin("report")
        else print(<span className="text-white/60">{t({ fr: "Dépôt privé.", en: "Private repository." })}</span>)
        return
      }
      case "tree": {
        const root = at(["projets"]) as Extract<Node, { type: "dir" }>
        print(
          <div className="text-white/85">
            <p className="font-bold text-[#729fcf]">~/projets</p>
            {Object.entries(root.children).map(([cat, n], i, arr) => (
              <div key={cat}>
                <p>
                  {i === arr.length - 1 ? "└── " : "├── "}
                  <button tabIndex={-1} onMouseDown={(e) => e.preventDefault()} onClick={() => run(`cd ~/projets/${cat}`, cwdRef.current)} className="font-bold text-[#729fcf] hover:underline">
                    {cat}/
                  </button>
                </p>
                {n.type === "dir" &&
                  Object.keys(n.children).map((pid, j, a2) => (
                    <p key={pid}>
                      {i === arr.length - 1 ? "    " : "│   "}
                      {j === a2.length - 1 ? "└── " : "├── "}
                      <button tabIndex={-1} onMouseDown={(e) => e.preventDefault()} onClick={() => run(`cd ~/projets/${cat}/${pid}`, cwdRef.current)} className="text-[#729fcf] hover:underline">
                        {pid}/
                      </button>
                    </p>
                  ))}
              </div>
            ))}
          </div>
        )
        return
      }
      default:
        print(<span className="text-[#ef2929]">{cmd}: {t({ fr: "commande introuvable (essayez help)", en: "command not found (try help)" })}</span>)
    }
  }

  // Première ouverture du terminal : la machine tape « cd projets » toute seule
  useEffect(() => {
    if (phase < 6 || !termSeen) return
    let cancelled = false
    const timers: number[] = []
    const typeCmd = (cmd: string, delay: number) =>
      new Promise<void>((res) => {
        timers.push(
          window.setTimeout(() => {
            let i = 0
            const iv = window.setInterval(() => {
              if (cancelled) return window.clearInterval(iv)
              i++
              setVal(cmd.slice(0, i))
              if (i >= cmd.length) {
                window.clearInterval(iv)
                timers.push(
                  window.setTimeout(() => {
                    if (cancelled) return
                    setVal("")
                    run(cmd)
                    res()
                  }, 220)
                )
              }
            }, 55)
          }, delay)
        )
      })
    setLines([])
    print(
      <span className="text-white/50">
        {t({ fr: "[ok] /dev/sdb1 monté en lecture seule sur /home/mateo · sha256 vérifié", en: "[ok] /dev/sdb1 mounted read-only on /home/mateo · sha256 verified" })}
      </span>
    )
    typeCmd("cd projets", 650).then(() => {
      if (cancelled) return
      setBooted(true)
      inputRef.current?.focus({ preventScroll: true })
    })
    return () => {
      cancelled = true
      timers.forEach(clearTimeout)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase >= 6 && termSeen])

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight })
  }, [lines])

  /* Clavier du terminal. Branché en capture sur window : même si le
     focus a quitté la ligne de commande (clic sur un nom, sur le bureau),
     la frappe arrive ici et pas aux raccourcis globaux du site
     (T = terminal du site, g+lettre, 1-6…). */
  const handleKey = (key: string, prevent: () => void) => {
    if (key === "Enter") {
      prevent()
      run(valRef.current)
      setVal("")
    } else if (key === "ArrowUp") {
      prevent()
      const i = Math.min(hIdx + 1, history.length - 1)
      if (history[i]) {
        setHIdx(i)
        setVal(history[i])
      }
    } else if (key === "ArrowDown") {
      prevent()
      const i = hIdx - 1
      setHIdx(Math.max(i, -1))
      setVal(i >= 0 ? history[i] : "")
    } else if (key === "Tab") {
      prevent()
      const parts = valRef.current.split(" ")
      const last = parts[parts.length - 1] ?? ""
      const base = last.includes("/") ? last.slice(0, last.lastIndexOf("/") + 1) : ""
      const stem = last.slice(base.length)
      const dir = resolve(base || ".", cwdRef.current)
      const n = dir && at(dir)
      if (n && n.type === "dir") {
        const hits = Object.keys(n.children).filter((k) => k.startsWith(stem))
        if (hits.length === 1) {
          const child = n.children[hits[0]]
          parts[parts.length - 1] = base + hits[0] + (child.type === "dir" ? "/" : "")
          setVal(parts.join(" "))
        } else if (hits.length > 1) {
          // préfixe commun, puis liste des candidats
          let common = hits[0]
          for (const h of hits) while (!h.startsWith(common)) common = common.slice(0, -1)
          if (common.length > stem.length) {
            parts[parts.length - 1] = base + common
            setVal(parts.join(" "))
          } else print(<span className="text-white/70">{hits.join("   ")}</span>)
        }
      }
    }
  }
  const handleRef = useRef(handleKey)
  handleRef.current = handleKey
  const setValRef = useRef(setVal)
  setValRef.current = setVal

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" || e.metaKey || e.ctrlKey || e.altKey) return
      if (phaseRef.current < 6) {
        e.stopPropagation()
        e.preventDefault()
        skipRef.current()
        return
      }
      // le clavier n'appartient au terminal que s'il est au premier plan
      if (winRef.current !== "terminal") return
      const el = inputRef.current
      if (!el) return
      const inInput = e.target === el
      const printable = e.key.length === 1
      const handled = ["Enter", "Tab", "ArrowUp", "ArrowDown", "Backspace"].includes(e.key)
      if (!printable && !handled) return
      // la machine tape encore « cd projets » : on avale la frappe
      if (!bootedRef.current) {
        e.stopPropagation()
        e.preventDefault()
        return
      }
      // la frappe appartient au terminal : rien ne remonte aux raccourcis du site,
      // et c'est toujours nous qui écrivons dans la ligne (jamais le navigateur)
      e.stopPropagation()
      if (!inInput) el.focus({ preventScroll: true })
      if (printable) {
        e.preventDefault()
        setValRef.current(valRef.current + e.key)
        return
      }
      if (e.key === "Backspace") {
        e.preventDefault()
        setValRef.current(valRef.current.slice(0, -1))
        return
      }
      handleRef.current(e.key, () => e.preventDefault())
    }
    window.addEventListener("keydown", onKey, true)
    return () => window.removeEventListener("keydown", onKey, true)
  }, [])

  const apps: { id: AppId; label: string; bg: string; icon: React.ReactNode }[] = [
    { id: "projects", label: t({ fr: "Projets", en: "Projects" }), bg: "#e9a03b", icon: <CategoryGlyph cat="all" className="h-5 w-5 text-white" /> },
    { id: "terminal", label: "Terminal", bg: "#300a24", icon: <span className="font-mono text-[11px] text-white">&gt;_</span> },
    { id: "report", label: t({ fr: "Rapport INV-2601", en: "Report INV-2601" }), bg: "#7a1f1a", icon: <span className="font-mono text-[9px] font-bold leading-tight text-white">INV<br />2601</span> },
    { id: "cv", label: "CV", bg: "#f4f2ec", icon: <span className="text-[10px] font-bold text-[#c8352a]">CV</span> },
  ]

  const terminalBody = (
        <div ref={scrollRef} className="flex-1 overflow-y-auto p-3 font-mono text-[13.5px] leading-[1.5]" style={{ scrollbarWidth: "thin" }}>
          {lines.map((l) => (
            <div key={l.id} className="whitespace-pre-wrap break-words">
              {l.node}
            </div>
          ))}
          <div className="flex">
            {prompt(cwd)}
            <input
              ref={inputRef}
              value={input}
              onChange={(e) => setVal(e.target.value)}
              readOnly={!booted}
              spellCheck={false}
              autoCapitalize="off"
              autoComplete="off"
              className="flex-1 bg-transparent text-white caret-[#8ae234] outline-none"
              aria-label="Terminal"
            />
          </div>
        </div>
  )

  // téléphone : une appli à la fois sur tout l'écran du portable, dock d'onglets
  // en bas, sans le terminal (pas de clavier physique)
  if (compact) {
    const active = win && win !== "terminal" ? win : "projects"
    return (
      <div className="lap-compact flex h-full w-full flex-col font-sans text-white" style={{ background: "#0b0d14" }}>
        <div
          className="flex min-h-0 flex-1 flex-col overflow-hidden"
          style={{ background: active === "cv" ? "#3a3d44" : "rgba(22,24,32,0.97)" }}
        >
          {active === "projects" && <ProjectsApp compact filter={filter} setFilter={setFilter} onReport={() => setWin("report")} />}
          {active === "report" && <ReportApp />}
          {active === "cv" && <CvApp />}
        </div>
        <nav className="grid shrink-0 border-t border-white/10 bg-black/70" style={{ gridTemplateColumns: "repeat(3, minmax(0, 1fr))" }}>
          {apps.filter((a) => a.id !== "terminal").map((a) => (
            <button key={a.id} onClick={() => setWin(a.id)} className={`flex items-center justify-center gap-2 py-1.5 text-[12px] ${active === a.id ? "text-white" : "text-white/55"}`}>
              <span className={`grid h-6 w-6 place-items-center rounded-md ${active === a.id ? "ring-2 ring-white/70" : ""}`} style={{ background: a.bg }}>
                {a.icon}
              </span>
              <span className="max-w-full truncate px-1">{a.id === "report" ? t({ fr: "Rapport", en: "Report" }) : a.label}</span>
            </button>
          ))}
        </nav>
      </div>
    )
  }

  return (
    <div
      className="relative h-full w-full overflow-hidden font-sans text-white"
      style={{
        background:
          "radial-gradient(ellipse at 70% 20%, #3b1f5e 0%, transparent 55%), radial-gradient(ellipse at 20% 90%, #0f3b4f 0%, transparent 50%), #0b0d14",
      }}
    >
      {/* barre du haut */}
      <div className="flex h-7 items-center justify-between bg-black/70 px-3 text-[12px] text-white/80">
        <span className="font-semibold">{t({ fr: "Activités", en: "Activities" })}</span>
        <span>{t({ fr: "jeu. 22 janv.", en: "Thu Jan 22" })} 03:14</span>
        <span className="flex gap-2 text-white/60">
          <span>⏻</span>
          <span>🔊</span>
          <span>▮▮▮</span>
        </span>
      </div>

      {desktop && (
      <>
      {/* dock : les applis, un point sous celle qui est ouverte */}
      <div className="absolute bottom-0 left-0 top-7 flex w-14 flex-col items-center gap-3 bg-black/40 pt-4">
        {apps.map((a, i) => (
          <button
            key={a.id}
            tabIndex={-1}
            title={a.label}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => setWin((w) => (w === a.id ? null : a.id))}
            className={`dock-in relative grid h-10 w-10 place-items-center rounded-lg shadow transition-transform hover:scale-110 ${win === a.id ? "ring-2 ring-white/70" : ""}`}
            style={{ background: a.bg, animationDelay: `${0.15 + i * 0.06}s` }}
          >
            {a.icon}
            {win === a.id && <span className="absolute -left-[7px] top-1/2 h-1.5 w-1.5 -translate-y-1/2 rounded-full bg-white" />}
          </button>
        ))}
      </div>

      {/* icônes du bureau : double usage, chacune ouvre la bonne appli */}
      <div className="desk-icons absolute right-5 top-12 flex flex-col gap-3">
        {(["security", "dev", "hackathons"] as const).map((f) => (
          <button key={f} tabIndex={-1} onMouseDown={(e) => e.preventDefault()} onClick={() => { setFilter(f); setWin("projects") }} className="group flex w-24 flex-col items-center gap-1 rounded p-1 hover:bg-white/10">
            <svg viewBox="0 0 48 40" className="h-10 w-12 drop-shadow">
              <path d="M2 6a3 3 0 0 1 3-3h13l4 4h21a3 3 0 0 1 3 3v25a3 3 0 0 1-3 3H5a3 3 0 0 1-3-3z" fill="#e9a03b" />
              <path d="M2 12h44v23a3 3 0 0 1-3 3H5a3 3 0 0 1-3-3z" fill="#f5b94e" />
            </svg>
            <span className="text-[12px] text-white drop-shadow">{t(CATEGORY_LABEL[f])}</span>
          </button>
        ))}
        <button tabIndex={-1} onMouseDown={(e) => e.preventDefault()} onClick={() => setWin("cv")} className="group flex w-24 flex-col items-center gap-1 rounded p-1 hover:bg-white/10">
          <svg viewBox="0 0 40 48" className="h-10 w-10 drop-shadow">
            <path d="M4 3h22l10 10v32H4z" fill="#f4f2ec" />
            <path d="M26 3v10h10" fill="#d9d5ca" />
            <rect x="9" y="30" width="22" height="9" rx="1.5" fill="#c8352a" />
            <text x="20" y="37" textAnchor="middle" fontSize="7" fontWeight="700" fill="#fff">PDF</text>
          </svg>
          <span className="text-[12px] text-white drop-shadow">CV</span>
        </button>
        <div className="mt-1 text-center text-[10px] text-white/40">MB-FORENSIC</div>
      </div>
      </>
      )}

      {/* fenêtre au premier plan */}
      {phase >= 6 && win && (
      <div
        key={win}
        className="laptop-window absolute left-[70px] top-[38px] flex h-[574px] w-[800px] flex-col overflow-hidden rounded-lg border border-white/10 shadow-2xl"
        style={{ background: win === "terminal" ? "rgba(48,10,36,0.96)" : win === "cv" ? "#3a3d44" : "rgba(22,24,32,0.97)" }}
        onClick={() => win === "terminal" && inputRef.current?.focus({ preventScroll: true })}
      >
        <div className="flex h-8 shrink-0 items-center gap-2 bg-[#2c2c2c] px-3 text-[12px] text-white/80">
          <button tabIndex={-1} aria-label={t({ fr: "Fermer", en: "Close" })} onClick={(e) => { e.stopPropagation(); setWin(null) }} className="h-3 w-3 rounded-full bg-[#ff5f57] hover:brightness-125" />
          <button tabIndex={-1} aria-label={t({ fr: "Réduire", en: "Minimize" })} onClick={(e) => { e.stopPropagation(); setWin(null) }} className="h-3 w-3 rounded-full bg-[#febc2e] hover:brightness-125" />
          <span className="h-3 w-3 rounded-full bg-[#28c840]" />
          <span className="ml-3 font-semibold">
            {win === "terminal" ? `mateo@forensic: ~${cwd.length ? "/" + cwd.join("/") : ""}` : win === "cv" ? "CV · Mateo_Busalli.pdf" : win === "report" ? t({ fr: "Rapport · INV-2601", en: "Report · INV-2601" }) : t({ fr: "Projets", en: "Projects" })}
          </span>
        </div>
        {win === "projects" && <ProjectsApp filter={filter} setFilter={setFilter} onReport={() => setWin("report")} />}
        {win === "report" && <ReportApp />}
        {win === "cv" && <CvApp />}
        {win === "terminal" && terminalBody}
      </div>
      )}

      {/* réveil de la machine */}
      {phase < 6 && (
        <div className="absolute inset-0 z-20 bg-black" onClick={skip}>
          {/* 0-1 : le tty de l'écran 3D, repris à la même ligne ; on y lance la session graphique */}
          {phase < 2 && (
            <div className="absolute inset-0 bg-[#04080d]">
              {Array.from({ length: 13 }, (_, i) => {
                // la commande tapée fait remonter le journal d'une ligne
                const k = i + (phase >= 1 ? 1 : 0)
                const txt = LOG_LINES[(logStart + k) % LOG_LINES.length]
                const color = txt.startsWith("$") ? "#7ee2ff" : txt.includes("<!>") || txt.includes("MATCH") ? "#ff5a5a" : "#9ff0b0"
                return (
                  <p key={i} className="absolute left-[27px] whitespace-pre font-mono text-[33px] leading-none" style={{ top: 55 + i * 43 - 27, color }}>
                    {txt}
                  </p>
                )
              })}
              <p className="absolute left-[27px] flex items-center whitespace-pre font-mono text-[33px] leading-none text-[#7ee2ff]" style={{ top: 55 + 13 * 43 - 27 }}>
                {phase >= 1 ? GDM.slice(0, typed) : ""}
                <span className="tty-cursor ml-[2px] inline-block h-[31px] w-[19px] bg-[#9ff0b0]" />
              </p>
              <div className="absolute inset-0" style={{ background: "repeating-linear-gradient(transparent 0 2px, rgba(255,255,255,0.03) 2px 3px)" }} />
            </div>
          )}
          {/* 2 : changement de mode, écran noir et curseur de console */}
          {phase === 2 && <span className="tty-cursor absolute left-4 top-4 h-[4px] w-[18px] bg-white/80" />}
          {/* 3-5 : écran verrouillé puis connexion, qui sortent du noir */}
          {phase >= 3 && (
            <div
              className={`laptop-lock absolute inset-0 grid place-items-center ${phase >= 5 ? "is-open" : ""}`}
              style={{
                background:
                  "radial-gradient(ellipse at 70% 20%, #3b1f5e 0%, transparent 55%), radial-gradient(ellipse at 20% 90%, #0f3b4f 0%, transparent 50%), #0b0d14",
              }}
            >
              <div className="absolute inset-0 bg-black/35 backdrop-blur-[6px]" />
              <div className={`laptop-clock relative text-center ${phase >= 4 ? "is-up" : ""}`}>
                <p className="text-[120px] font-light leading-none tracking-tight">03:14</p>
                <p className="mt-3 text-[22px] text-white/75">{t({ fr: "jeudi 22 janvier", en: "Thursday, January 22" })}</p>
              </div>
              {phase >= 4 && (
                <div className="laptop-login absolute flex flex-col items-center">
                  <img src="/images/portrait.webp" alt="" className="h-28 w-28 rounded-full object-cover ring-2 ring-white/30" />
                  <p className="mt-4 text-[22px] font-semibold">{PROFILE.name}</p>
                  <div className="mt-4 flex h-11 w-72 items-center gap-1.5 rounded-lg bg-white/10 px-4 ring-1 ring-white/20">
                    {Array.from({ length: dots }, (_, i) => (
                      <span key={i} className="h-2.5 w-2.5 rounded-full bg-white" />
                    ))}
                    {phase === 4 && <span className="ml-0.5 h-5 w-[2px] animate-pulse bg-white/80" />}
                  </div>
                  <p className="mt-3 h-5 text-[14px] text-white/60">{phase >= 5 ? t({ fr: "Déverrouillage…", en: "Unlocking…" }) : ""}</p>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  )
}

/* ════════════════ TÉLÉPHONE : messagerie + formulaire ════════════════ */

type Msg = { from: "me" | "them"; text: string; time: string; id?: number; status?: "sending" | "ok" | "error" }

export function PhoneChat() {
  const { t } = useI18n()
  const [shown, setShown] = useState(0)
  const [typing, setTyping] = useState(true)
  const [sent, setSent] = useState<Msg[]>([])
  const [status, setStatus] = useState<"idle" | "sending" | "ok" | "error">("idle")
  const replyTimer = useRef<number | undefined>(undefined)
  useEffect(() => () => window.clearTimeout(replyTimer.current), [])
  const [form, setForm] = useState({ name: "", email: "", message: "" })
  const scrollRef = useRef<HTMLDivElement>(null)
  /* déverrouillage : 0 écran verrouillé (identique à la texture 3D),
     1 notification touchée, 2 l'écran remonte, 3 conversation */
  const [lock, setLock] = useState(0)
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setLock(3)
      return
    }
    const ids = [
      window.setTimeout(() => setLock(1), 450),
      window.setTimeout(() => setLock(2), 850),
      window.setTimeout(() => setLock(3), 1500),
    ]
    return () => ids.forEach(clearTimeout)
  }, [])

  const intro: Msg[] = [
    { from: "them", text: t({ fr: "Bonjour, c'est Matéo.", en: "Hello, it's Matéo." }), time: "03:14" },
    { from: "them", text: t(PROFILE.availability), time: "03:14" },
    {
      from: "them",
      text: t({ fr: "Écrivez-moi ici, votre message arrive directement dans ma boîte mail.", en: "Write to me here, your message lands straight in my inbox." }),
      time: "03:15",
    },
  ]

  useEffect(() => {
    if (lock < 3) return
    if (shown >= intro.length) {
      setTyping(false)
      return
    }
    setTyping(true)
    const id = window.setTimeout(() => setShown((s) => s + 1), shown === 0 ? 700 : 1000)
    return () => window.clearTimeout(id)
  }, [shown, intro.length, lock])

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" })
  }, [shown, sent, typing])

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!form.email || !form.message || status === "sending") return
    setStatus("sending")
    // chaque message garde son propre état d'envoi (un échec ne touche pas les précédents)
    const id = Date.now()
    const mark = (st: "ok" | "error") => setSent((m) => m.map((x) => (x.id === id ? { ...x, status: st } : x)))
    setSent((m) => [...m, { from: "me", text: form.message, time: "03:16", id, status: "sending" }])
    try {
      const res = await fetch("https://formspree.io/f/mkgqyobr", {
        method: "POST",
        headers: { Accept: "application/json", "Content-Type": "application/json" },
        body: JSON.stringify(form),
      })
      if (!res.ok) throw new Error(String(res.status))
      setStatus("ok")
      mark("ok")
      setForm({ name: "", email: "", message: "" })
      replyTimer.current = window.setTimeout(
        () => setSent((m) => [...m, { from: "them", text: t({ fr: "Bien reçu, je vous réponds très vite.", en: "Received, I'll get back to you shortly." }), time: "03:16" }]),
        1200
      )
    } catch {
      setStatus("error")
      mark("error")
      setSent((m) => [
        ...m,
        { from: "them", text: t({ fr: "Le message n'est pas parti. Vous pouvez réessayer, ou me joindre sur LinkedIn.", en: "The message could not be sent. Please try again, or reach me on LinkedIn." }), time: "03:16" },
      ])
    }
  }

  const all = [...intro.slice(0, shown), ...sent]

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#0e1621] font-sans text-white">
    <div className={`phone-app flex h-full w-full flex-col ${lock >= 2 ? "is-open" : ""}`}>
      <div className="flex h-7 shrink-0 items-center justify-between px-5 text-[12px] font-semibold">
        <span>03:16</span>
        <span className="h-4 w-20 rounded-full bg-black" />
        <span>5G ▮▮▮</span>
      </div>
      <div className="flex shrink-0 items-center gap-3 border-b border-white/10 bg-[#17212b] px-4 py-2.5">
        <img src="/images/portrait.webp" alt="" className="h-9 w-9 rounded-full object-cover" />
        <div>
          <p className="text-[14px] font-bold leading-tight">{PROFILE.name}</p>
          <p className="text-[11px] text-[#6ab3f3]">{typing ? t({ fr: "écrit…", en: "typing…" }) : t({ fr: "en ligne", en: "online" })}</p>
        </div>
      </div>
      <div ref={scrollRef} className="flex-1 space-y-2 overflow-y-auto px-3 py-3" style={{ scrollbarWidth: "none" }}>
        {all.map((m, i) => (
          <div key={i} className={`chat-bubble max-w-[82%] rounded-2xl px-3 py-2 text-[13px] leading-snug ${m.from === "me" ? "ml-auto rounded-br-sm bg-[#2b5278]" : "rounded-bl-sm bg-[#182533]"}`}>
            {m.text}
            <span className="ml-2 align-bottom text-[9px] text-white/45">
              {m.time}
              {m.from === "me" && (m.status === "sending" ? " ◷" : m.status === "error" ? " !" : " ✓✓")}
            </span>
          </div>
        ))}
        {typing && (
          <div className="flex w-14 gap-1 rounded-2xl rounded-bl-sm bg-[#182533] px-3 py-3">
            {[0, 1, 2].map((d) => (
              <span key={d} className="typing-dot h-1.5 w-1.5 rounded-full bg-white/60" style={{ animationDelay: `${d * 0.15}s` }} />
            ))}
          </div>
        )}
      </div>
      <form onSubmit={submit} className="shrink-0 space-y-1.5 border-t border-white/10 bg-[#17212b] p-2.5">
        <div className="flex gap-1.5">
          <input
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            placeholder={t({ fr: "Nom", en: "Name" })}
            className="w-1/2 rounded-lg bg-[#0e1621] px-2.5 py-1.5 text-[12px] outline-none placeholder:text-white/35 focus:ring-1 focus:ring-[#6ab3f3]"
          />
          <input
            type="email"
            required
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
            placeholder="Email"
            className="w-1/2 rounded-lg bg-[#0e1621] px-2.5 py-1.5 text-[12px] outline-none placeholder:text-white/35 focus:ring-1 focus:ring-[#6ab3f3]"
          />
        </div>
        <div className="flex items-end gap-1.5">
          <textarea
            required
            rows={2}
            value={form.message}
            onChange={(e) => setForm({ ...form, message: e.target.value })}
            placeholder={t({ fr: "Votre message…", en: "Your message…" })}
            className="flex-1 resize-none rounded-lg bg-[#0e1621] px-2.5 py-1.5 text-[12px] outline-none placeholder:text-white/35 focus:ring-1 focus:ring-[#6ab3f3]"
          />
          <button
            type="submit"
            disabled={status === "sending"}
            className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[#2b8ae2] text-[15px] transition hover:scale-110 disabled:opacity-50"
            aria-label={t({ fr: "Envoyer", en: "Send" })}
          >
            ➤
          </button>
        </div>
        <div className="flex justify-center gap-3 pt-0.5 text-[10.5px] text-[#6ab3f3]">
          <a href={PROFILE.linkedin} target="_blank" rel="noreferrer" className="hover:underline">
            LinkedIn
          </a>
        </div>
      </form>
      <div className="flex h-5 shrink-0 items-center justify-center bg-[#17212b]">
        <span className="h-1 w-24 rounded-full bg-white/50" />
      </div>
    </div>

      {/* écran verrouillé, calé sur la texture du téléphone 3D (x2) */}
      {lock < 3 && (
        <div className={`phone-lock ${lock >= 2 ? "is-up" : ""}`}>
          <p className="phone-lock-time">03:14</p>
          <div className={`phone-notif ${lock >= 1 ? "is-tapped" : ""}`}>
            <p className="text-[30px] font-bold leading-none">{t({ fr: "1 nouveau message", en: "1 new message" })}</p>
            <p className="mt-[14px] text-[26px] leading-none">{t({ fr: "Proposition de stage ?", en: "Internship offer?" })}</p>
            {lock >= 1 && <span className="phone-tap" />}
          </div>
          <span className="phone-lock-bar" />
        </div>
      )}
      {/* la vitre fissurée reste par-dessus tout */}
      <svg className="pointer-events-none absolute inset-0 h-full w-full" viewBox="0 0 180 360" preserveAspectRatio="none" aria-hidden>
        <path d="M130 360 L110 290 L140 250 L120 220 M110 290 L60 320" fill="none" stroke="rgba(255,255,255,0.4)" strokeWidth="0.5" />
      </svg>
      {/* reflet de la vitre */}
      <div className="phone-glare pointer-events-none absolute inset-0" />
    </div>
  )
}
