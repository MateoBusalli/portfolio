import React, { useEffect, useRef, useState } from "react"
import { useNavigate } from "react-router-dom"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { useI18n } from "@/context/i18n"
import { useTheme } from "@/context/theme"
import { PROFILE } from "@/data/portfolio"
import {
  addFoundClue,
  checkChallengeAnswer,
  checkClue,
  CHALLENGE,
  CLUES,
  getChallengeLevel,
  getFoundClues,
  setChallengeLevel,
} from "@/lib/hunt"

interface Line {
  id: number
  text: string
  tone?: "default" | "muted" | "error" | "input"
}

interface TerminalDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function TerminalDialog({ open, onOpenChange }: TerminalDialogProps) {
  const { lang, toggleLang } = useI18n()
  const { toggleTheme } = useTheme()
  const navigate = useNavigate()
  const [input, setInput] = useState("")
  const [history, setHistory] = useState<string[]>([])
  const [histIdx, setHistIdx] = useState(-1)
  const [lines, setLines] = useState<Line[]>([])
  const bodyRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const counterRef = useRef(0)

  const L = (fr: string, en: string) => (lang === "en" ? en : fr)

  const append = (text: string, tone: Line["tone"] = "default") => {
    counterRef.current += 1
    setLines((prev) => [...prev, { id: counterRef.current, text, tone }])
  }

  useEffect(() => {
    if (open) {
      if (lines.length === 0) {
        append(
          L(
            "mb-shell · tapez 'help' pour afficher les commandes.",
            "mb-shell · type 'help' to list commands."
          ),
          "muted"
        )
      }
      setTimeout(() => inputRef.current?.focus(), 60)
    }
  }, [open])

  useEffect(() => {
    if (bodyRef.current) {
      bodyRef.current.scrollTop = bodyRef.current.scrollHeight
    }
  }, [lines])

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (open) return
      const target = e.target as HTMLElement | null
      const tag = target?.tagName?.toLowerCase()
      if (
        tag === "input" ||
        tag === "textarea" ||
        target?.isContentEditable
      ) {
        return
      }
      if ((e.key === "t" || e.key === "T") && !e.metaKey && !e.ctrlKey && !e.altKey) {
        e.preventDefault()
        onOpenChange(true)
      }
    }
    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [open, onOpenChange])

  const go = (path: string) => {
    append(L(`Navigation vers ${path}`, `Navigating to ${path}`), "muted")
    setTimeout(() => {
      onOpenChange(false)
      navigate(path)
    }, 180)
  }

  const runCommand = (raw: string) => {
    const cmd = raw.trim()
    if (!cmd) return
    append(`visiteur@intelith:~$ ${cmd}`, "input")
    const nextHistory = [...history, cmd]
    setHistory(nextHistory)
    setHistIdx(nextHistory.length)

    const name = cmd.split(/\s+/)[0].toLowerCase()

    switch (name) {
      case "help":
      case "man":
      case "?":
        append(
          L(
            [
              "whoami          présentation",
              "projets         ouvrir les projets",
              "investigations  dossiers OSINT / DFIR",
              "stage           recherche de stage",
              "cv              consulter le CV",
              "contact         me joindre",
              "github / linkedin / email",
              "indices         jeu de piste : 4 indices cachés sur le site",
              "defi            trois énigmes à résoudre",
              "lang            basculer FR / EN",
              "theme           basculer sombre / clair",
              "clear · exit",
            ].join("\n"),
            [
              "whoami          short bio",
              "projects        open projects",
              "investigations  OSINT / DFIR case studies",
              "internship      internship availability",
              "cv              view resume",
              "contact         get in touch",
              "github / linkedin / email",
              "indices         scavenger hunt: 4 clues hidden on this site",
              "defi            three puzzles to solve",
              "lang            toggle FR / EN",
              "theme           toggle dark / light",
              "clear · exit",
            ].join("\n")
          )
        )
        break
      case "whoami":
        append(
          L(
            "Matéo Busalli · Étudiant en cybersécurité à Epitech Montpellier.\nDomaines : DFIR, OSINT, SecOps, SAST/DAST.\nDisponible pour un stage (4–5 mois) dès avril 2027.",
            "Matéo Busalli · Cybersecurity student at Epitech Montpellier.\nFocus: DFIR, OSINT, SecOps, SAST/DAST.\nAvailable for a 4–5 month internship from April 2027."
          )
        )
        break
      case "stage":
      case "internship":
        append(
          L(
            "Stage cybersécurité / forensic · 4 à 5 mois · à partir d'avril 2027 (Montpellier ou à distance).",
            "Cybersecurity / forensics internship · 4–5 months · from April 2027 (Montpellier or remote)."
          )
        )
        break
      case "accueil":
      case "home":
        go("/")
        break
      case "projets":
      case "projects":
        go("/projects")
        break
      case "investigations":
        go("/investigations")
        break
      case "cv":
      case "resume":
        go("/cv")
        break
      case "contact":
        go("/contact")
        break
      case "github":
        append(PROFILE.github)
        window.open(PROFILE.github, "_blank", "noopener,noreferrer")
        break
      case "linkedin":
        append(PROFILE.linkedin)
        window.open(PROFILE.linkedin, "_blank", "noopener,noreferrer")
        break
      case "email":
      case "mail":
        append(PROFILE.email)
        break
      case "lang":
        toggleLang()
        append(
          L("Langue basculée en anglais.", "Language switched to French."),
          "muted"
        )
        break
      case "theme":
        toggleTheme()
        append(L("Thème basculé.", "Theme toggled."), "muted")
        break
      case "ls":
        append("projets/  investigations/  cv.pdf  contact.txt")
        break
      case "pwd":
        append("/home/visiteur/portfolio", "muted")
        break
      case "date":
        append(new Date().toString(), "muted")
        break
      case "indices": {
        const found = getFoundClues()
        const header = L(
          `Jeu de piste · ${found.length}/${CLUES.length} indices trouvés`,
          `Scavenger hunt · ${found.length}/${CLUES.length} clues found`
        )
        const rows = CLUES.map((clue, i) => {
          const ok = found.includes(clue.id)
          return ok
            ? `  [x] ${L("indice", "clue")} ${i + 1}`
            : `  [ ] ${L("indice", "clue")} ${i + 1} · ${L(clue.hint.fr, clue.hint.en)}`
        })
        const usage = L(
          "Un code trouvé ? Enregistrez-le : indice <CODE>",
          "Found a code? Register it: indice <CODE>"
        )
        append([header, ...rows, "", usage].join("\n"))
        if (found.length === CLUES.length) {
          append(
            L(
              "Les 4 indices sont réunis. Mentionnez ORION dans votre message de contact : il sera lu en priorité.",
              "All 4 clues collected. Mention ORION in your contact message: it will be read first."
            ),
            "muted"
          )
        }
        break
      }
      case "indice": {
        const code = cmd.split(/\s+/).slice(1).join(" ")
        if (!code) {
          append(
            L("Usage : indice <CODE>", "Usage: indice <CODE>"),
            "error"
          )
          break
        }
        void checkClue(code).then((id) => {
          if (!id) {
            append(
              L(
                `"${code}" ne correspond à aucun indice.`,
                `"${code}" does not match any clue.`
              ),
              "error"
            )
            return
          }
          const already = getFoundClues().includes(id)
          addFoundClue(id)
          const found = getFoundClues()
          if (already) {
            append(
              L("Indice déjà enregistré.", "Clue already registered."),
              "muted"
            )
          } else {
            append(
              L(
                `Indice enregistré · ${found.length}/${CLUES.length}`,
                `Clue registered · ${found.length}/${CLUES.length}`
              )
            )
          }
          if (found.length === CLUES.length && !already) {
            append(
              L(
                [
                  "",
                  "================================",
                  " Jeu de piste terminé. Bien joué.",
                  "================================",
                  "Peu de visiteurs arrivent jusqu'ici.",
                  "Mentionnez ORION dans votre message de contact :",
                  "il sera lu en priorité, promis.",
                ].join("\n"),
                [
                  "",
                  "================================",
                  " Hunt complete. Well played.",
                  "================================",
                  "Few visitors make it this far.",
                  "Mention ORION in your contact message:",
                  "it will be read first, promise.",
                ].join("\n")
              )
            )
          }
        })
        break
      }
      case "defi":
      case "défi": {
        const answer = cmd.split(/\s+/).slice(1).join(" ")
        const level = getChallengeLevel()
        if (level >= CHALLENGE.length) {
          append(
            L(
              "Défi terminé (3/3). Signez votre message de contact avec votre flag.",
              "Challenge complete (3/3). Sign your contact message with your flag."
            ),
            "muted"
          )
          break
        }
        if (!answer) {
          append(
            L(
              `Défi · énigme ${level + 1}/${CHALLENGE.length}`,
              `Challenge · puzzle ${level + 1}/${CHALLENGE.length}`
            ),
            "muted"
          )
          append(L(CHALLENGE[level].statement.fr, CHALLENGE[level].statement.en))
          break
        }
        void checkChallengeAnswer(level, answer).then((ok) => {
          if (!ok) {
            append(
              L("Mauvaise réponse. Réessayez.", "Wrong answer. Try again."),
              "error"
            )
            return
          }
          const next = level + 1
          setChallengeLevel(next)
          if (next < CHALLENGE.length) {
            append(
              L(
                `Correct. Énigme ${next + 1} débloquée : tapez defi`,
                `Correct. Puzzle ${next + 1} unlocked: type defi`
              )
            )
          } else {
            append(
              L(
                [
                  "Correct.",
                  "",
                  "================================",
                  " Défi terminé · 3/3",
                  "================================",
                  "Vous savez chercher. Ça tombe bien, moi aussi.",
                  "Signez votre message de contact avec votre flag.",
                ].join("\n"),
                [
                  "Correct.",
                  "",
                  "================================",
                  " Challenge complete · 3/3",
                  "================================",
                  "You know how to dig. So do I.",
                  "Sign your contact message with your flag.",
                ].join("\n")
              )
            )
          }
        })
        break
      }
      case "clear":
        setLines([])
        break
      case "exit":
        onOpenChange(false)
        break
      case "sudo":
      case "rm":
        append(
          L(
            "Permission refusée : session visiteur en lecture seule.",
            "Permission denied: read-only guest session."
          ),
          "error"
        )
        break
      default:
        append(
          L(
            `Commande inconnue : ${name} (tapez 'help')`,
            `Command not found: ${name} (type 'help')`
          ),
          "error"
        )
    }
  }

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      runCommand(input)
      setInput("")
    } else if (e.key === "ArrowUp") {
      e.preventDefault()
      if (histIdx > 0) {
        const next = histIdx - 1
        setHistIdx(next)
        setInput(history[next] ?? "")
      }
    } else if (e.key === "ArrowDown") {
      e.preventDefault()
      if (histIdx < history.length - 1) {
        const next = histIdx + 1
        setHistIdx(next)
        setInput(history[next] ?? "")
      } else {
        setHistIdx(history.length)
        setInput("")
      }
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="gap-0">
        <DialogHeader>
          <DialogTitle className="font-mono text-xs font-medium text-muted-foreground">
            visiteur@intelith
          </DialogTitle>
          <DialogDescription className="sr-only">
            Interactive portfolio terminal
          </DialogDescription>
        </DialogHeader>

        <div
          ref={bodyRef}
          className="h-72 overflow-y-auto px-4 py-3 font-mono text-xs leading-relaxed space-y-1.5"
        >
          {lines.map((line) => (
            <pre
              key={line.id}
              className={
                line.tone === "error"
                  ? "whitespace-pre-wrap text-destructive"
                  : line.tone === "muted"
                  ? "whitespace-pre-wrap text-muted-foreground"
                  : line.tone === "input"
                  ? "whitespace-pre-wrap text-foreground font-medium"
                  : "whitespace-pre-wrap text-foreground/90"
              }
            >
              {line.text}
            </pre>
          ))}
        </div>

        <div className="flex items-center gap-2 border-t bg-muted/30 px-4 py-2.5 font-mono text-xs">
          <span className="shrink-0 text-muted-foreground">
            visiteur@intelith:~$
          </span>
          <input
            ref={inputRef}
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={onKeyDown}
            autoComplete="off"
            autoCapitalize="off"
            spellCheck={false}
            aria-label="Commande"
            className="w-full bg-transparent text-foreground outline-none"
          />
        </div>
      </DialogContent>
    </Dialog>
  )
}
