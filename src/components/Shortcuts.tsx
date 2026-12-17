import { useEffect, useRef, useState } from "react"
import { useNavigate } from "react-router-dom"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { useI18n } from "@/context/i18n"

/* Raccourcis clavier globaux, à la vim :
   g puis une lettre pour naviguer, j/k pour défiler, ? pour l'aide.
   La touche T (terminal) est gérée par TerminalDialog. */

const GOTO: Record<string, string> = {
  h: "/",
  p: "/projects",
  i: "/investigations",
  v: "/cv",
  c: "/contact",
}

function Kbd({ children }: { children: React.ReactNode }) {
  return (
    <kbd className="rounded border border-border bg-muted px-1.5 py-0.5 font-mono text-[0.72rem] text-muted-foreground">
      {children}
    </kbd>
  )
}

export function Shortcuts() {
  const navigate = useNavigate()
  const { t } = useI18n()
  const [helpOpen, setHelpOpen] = useState(false)
  const pendingG = useRef<number | null>(null)

  useEffect(() => {
    const clearPending = () => {
      if (pendingG.current !== null) {
        window.clearTimeout(pendingG.current)
        pendingG.current = null
      }
    }

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return
      const target = e.target as HTMLElement | null
      const tag = target?.tagName?.toLowerCase()
      if (tag === "input" || tag === "textarea" || target?.isContentEditable) {
        return
      }

      const key = e.key

      // Séquence "g puis lettre"
      if (pendingG.current !== null) {
        clearPending()
        const path = GOTO[key.toLowerCase()]
        if (path) {
          e.preventDefault()
          navigate(path)
        }
        return
      }

      if (key === "g" || key === "G") {
        e.preventDefault()
        pendingG.current = window.setTimeout(() => {
          pendingG.current = null
        }, 1500)
        return
      }

      if (key === "?") {
        e.preventDefault()
        setHelpOpen((v) => !v)
        return
      }

      if (key === "j" || key === "k") {
        e.preventDefault()
        window.scrollBy({ top: key === "j" ? 160 : -160, behavior: "smooth" })
      }
    }

    window.addEventListener("keydown", onKeyDown)
    return () => {
      window.removeEventListener("keydown", onKeyDown)
      clearPending()
    }
  }, [navigate])

  const rows: { keys: React.ReactNode; label: string }[] = [
    {
      keys: <Kbd>T</Kbd>,
      label: t({ fr: "Ouvrir le terminal", en: "Open the terminal" }),
    },
    {
      keys: (
        <>
          <Kbd>g</Kbd> <Kbd>h</Kbd>
        </>
      ),
      label: t({ fr: "Accueil", en: "Home" }),
    },
    {
      keys: (
        <>
          <Kbd>g</Kbd> <Kbd>p</Kbd>
        </>
      ),
      label: t({ fr: "Projets", en: "Projects" }),
    },
    {
      keys: (
        <>
          <Kbd>g</Kbd> <Kbd>i</Kbd>
        </>
      ),
      label: "Investigations",
    },
    {
      keys: (
        <>
          <Kbd>g</Kbd> <Kbd>v</Kbd>
        </>
      ),
      label: "CV",
    },
    {
      keys: (
        <>
          <Kbd>g</Kbd> <Kbd>c</Kbd>
        </>
      ),
      label: "Contact",
    },
    {
      keys: (
        <>
          <Kbd>j</Kbd> / <Kbd>k</Kbd>
        </>
      ),
      label: t({ fr: "Défiler bas / haut", en: "Scroll down / up" }),
    },
    {
      keys: <Kbd>?</Kbd>,
      label: t({ fr: "Cette aide", en: "This help" }),
    },
  ]

  return (
    <Dialog open={helpOpen} onOpenChange={setHelpOpen}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle className="text-sm font-semibold">
            {t({ fr: "Raccourcis clavier", en: "Keyboard shortcuts" })}
          </DialogTitle>
          <DialogDescription className="sr-only">
            {t({
              fr: "Liste des raccourcis clavier du site",
              en: "List of the site keyboard shortcuts",
            })}
          </DialogDescription>
        </DialogHeader>
        <ul className="space-y-2.5 px-1 pb-2">
          {rows.map((row, i) => (
            <li
              key={i}
              className="flex items-center justify-between gap-6 text-[0.85rem]"
            >
              <span className="text-muted-foreground">{row.label}</span>
              <span className="flex items-center gap-1">{row.keys}</span>
            </li>
          ))}
        </ul>
      </DialogContent>
    </Dialog>
  )
}
