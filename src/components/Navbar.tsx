import { useEffect, useRef, useState } from "react"
import { Link, useLocation } from "react-router-dom"
import { Menu, Terminal, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { useI18n } from "@/context/i18n"
import { cn } from "@/lib/utils"

interface NavbarProps {
  onOpenTerminal: () => void
}

/* Fine barre de progression de lecture sous la navbar */
function ScrollProgress() {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    let raf = 0
    const update = () => {
      raf = 0
      const h = document.documentElement
      const max = h.scrollHeight - h.clientHeight
      if (ref.current) {
        ref.current.style.transform = `scaleX(${max > 0 ? h.scrollTop / max : 0})`
      }
    }
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update)
    }
    update()
    window.addEventListener("scroll", onScroll, { passive: true })
    window.addEventListener("resize", onScroll)
    return () => {
      window.removeEventListener("scroll", onScroll)
      window.removeEventListener("resize", onScroll)
      if (raf) cancelAnimationFrame(raf)
    }
  }, [])
  return (
    <div
      ref={ref}
      className="absolute inset-x-0 -bottom-px h-[2px] origin-left scale-x-0 bg-gradient-to-r from-primary to-accent-soft"
      aria-hidden="true"
    />
  )
}

export function Navbar({ onOpenTerminal }: NavbarProps) {
  const { pathname } = useLocation()
  const { lang, toggleLang, t } = useI18n()
  const [mobileOpen, setMobileOpen] = useState(false)

  const links = [
    { to: "/", label: t({ fr: "Scène", en: "Scene" }) },
    { to: "/profil", label: t({ fr: "Profil", en: "Profile" }) },
    { to: "/projects", label: t({ fr: "Projets", en: "Projects" }) },
    { to: "/investigations", label: "Investigations" },
    { to: "/cv", label: t({ fr: "CV", en: "Resume" }) },
    { to: "/contact", label: "Contact" },
  ]

  const isActive = (to: string) =>
    to === "/" ? pathname === "/" : pathname.startsWith(to)

  return (
    <header className="fixed top-0 z-40 w-full border-b border-border/60 bg-background/75 backdrop-blur-md">
      <div className="mx-auto flex h-[64px] max-w-6xl items-center justify-between gap-4 px-5 sm:px-8">
        <Link
          to="/"
          className="flex items-center gap-2.5 whitespace-nowrap text-[0.92rem] font-semibold tracking-tight"
          onClick={() => setMobileOpen(false)}
        >
          <span className="relative flex h-2 w-2" aria-hidden="true">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-primary opacity-30 [animation-duration:2.6s]" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-primary" />
          </span>
          Matéo Busalli
        </Link>

        <nav className="hidden items-center gap-1 md:flex" aria-label="Primary">
          {links.map((link) => (
            <Link
              key={link.to}
              to={link.to}
              className={cn(
                "rounded-md px-3 py-1.5 text-[0.85rem] font-medium transition-colors",
                isActive(link.to)
                  ? "bg-accent text-foreground"
                  : "text-muted-foreground hover:bg-accent/60 hover:text-foreground"
              )}
            >
              {link.label}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-1">
          <Button
            variant="ghost"
            size="icon"
            onClick={onOpenTerminal}
            className="h-8 w-8 text-muted-foreground hover:text-foreground"
            aria-label={t({ fr: "Ouvrir le terminal", en: "Open terminal" })}
            title={t({ fr: "Terminal (T)", en: "Terminal (T)" })}
          >
            <Terminal className="h-4 w-4" />
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={toggleLang}
            className="h-8 px-2.5 text-[0.78rem] font-medium text-muted-foreground hover:text-foreground"
            aria-label={t({ fr: "Changer de langue", en: "Switch language" })}
          >
            {lang === "fr" ? "EN" : "FR"}
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8 md:hidden"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label="Menu"
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </Button>
        </div>
      </div>
      <ScrollProgress />

      {mobileOpen && (
        <nav className="border-t border-border/60 bg-background md:hidden" aria-label="Mobile">
          <div className="flex flex-col gap-1 px-4 py-3">
            {links.map((link) => (
              <Link
                key={link.to}
                to={link.to}
                onClick={() => setMobileOpen(false)}
                className={cn(
                  "rounded-md px-3 py-2.5 text-[0.95rem] font-medium transition-colors",
                  isActive(link.to)
                    ? "bg-accent text-foreground"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                {link.label}
              </Link>
            ))}
          </div>
        </nav>
      )}
    </header>
  )
}
