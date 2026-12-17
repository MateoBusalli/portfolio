import { useEffect } from "react"
import { Link, useLocation } from "react-router-dom"
import { ArrowUpRight } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { PageShell } from "@/components/PageShell"
import { Reveal } from "@/components/Reveal"
import { trackSpotlight } from "@/components/spotlight"
import { useI18n } from "@/context/i18n"
import { PROJECTS, type ProjectItem } from "@/data/portfolio"

function ProjectCard({ project }: { project: ProjectItem }) {
  const { t } = useI18n()

  const inner = (
    <>
      <div className="flex items-start justify-between gap-3">
        <h3 className="text-[1.05rem] font-semibold tracking-tight transition-colors group-hover:text-accent-soft">
          {t(project.title)}
        </h3>
        {(project.internalLink || project.github) && (
          <ArrowUpRight className="h-4 w-4 shrink-0 text-faint transition-all group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-accent-soft" />
        )}
      </div>
      <p className="mt-1 text-[0.78rem] text-faint">{t(project.context)}</p>
      <p className="mt-3 flex-1 text-[0.88rem] leading-relaxed text-muted-foreground">
        {t(project.description)}
      </p>
      <div className="mt-4 flex flex-wrap gap-1.5">
        {t(project.tags).map((tag) => (
          <Badge
            key={tag}
            variant="secondary"
            className="rounded-full text-[0.68rem] font-medium text-muted-foreground"
          >
            {tag}
          </Badge>
        ))}
      </div>
    </>
  )

  const className =
    "spotlight group flex h-full flex-col rounded-lg border border-border bg-card p-6 transition-all duration-300 hover:-translate-y-1 hover:border-primary/50"

  if (project.internalLink) {
    return (
      <Link
        to={project.internalLink}
        onMouseMove={trackSpotlight}
        className={className}
      >
        {inner}
      </Link>
    )
  }
  if (project.github) {
    return (
      <a
        href={project.github}
        target="_blank"
        rel="noopener noreferrer"
        onMouseMove={trackSpotlight}
        className={className}
      >
        {inner}
      </a>
    )
  }
  return (
    <article onMouseMove={trackSpotlight} className={className}>
      {inner}
    </article>
  )
}

export function ProjectsPage() {
  const { t } = useI18n()
  const { hash } = useLocation()

  // Arrivée depuis le graphe du hero : défile jusqu'au projet visé
  useEffect(() => {
    if (!hash) return
    const el = document.getElementById(hash.slice(1))
    if (!el) return
    const timer = setTimeout(() => {
      el.scrollIntoView({ behavior: "smooth", block: "center" })
      el.classList.add("anchor-hit")
      setTimeout(() => el.classList.remove("anchor-hit"), 3200)
    }, 350)
    return () => clearTimeout(timer)
  }, [hash])

  const groups: { id: ProjectItem["category"]; title: string }[] = [
    {
      id: "security",
      title: t({ fr: "Sécurité & forensic", en: "Security & forensics" }),
    },
    {
      id: "dev",
      title: t({ fr: "Développement & data", en: "Development & data" }),
    },
    {
      id: "hackathons",
      title: t({
        fr: "Hackathons & compétitions",
        en: "Hackathons & competitions",
      }),
    },
  ]

  return (
    <PageShell
      kicker={t({ fr: "Réalisations", en: "Work" })}
      title={t({ fr: "Projets", en: "Projects" })}
      lead={t({
        fr: "Une sélection de projets académiques, personnels et de compétitions, du développement d'outils de sécurité à l'analyse de données et aux hackathons.",
        en: "A selection of academic, personal and competition projects, from building security tools to data analysis and hackathons.",
      })}
    >
      <div className="space-y-16">
        {groups.map((group) => {
          const items = PROJECTS.filter((p) => p.category === group.id)
          return (
            <section key={group.id}>
              <Reveal className="mb-6 flex items-center gap-4">
                <h2 className="text-[0.95rem] font-semibold">{group.title}</h2>
                <span className="h-px flex-1 bg-border/70" />
                <span className="text-[0.78rem] text-faint">
                  {items.length} {t({ fr: "projets", en: "projects" })}
                </span>
              </Reveal>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {items.map((project, i) => (
                  <Reveal
                    key={project.id}
                    delay={i * 60}
                    id={project.id}
                    className="h-full scroll-mt-24"
                  >
                    <ProjectCard project={project} />
                  </Reveal>
                ))}
              </div>
            </section>
          )
        })}
      </div>
    </PageShell>
  )
}
