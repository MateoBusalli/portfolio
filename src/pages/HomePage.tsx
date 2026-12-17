import { lazy, Suspense, useEffect, useMemo, useRef, useState } from "react"
import { Link, useNavigate } from "react-router-dom"
import { ArrowRight, ArrowUpRight } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Reveal } from "@/components/Reveal"
import { SectionHead } from "@/components/SectionHead"
import { trackSpotlight } from "@/components/spotlight"
import { useI18n } from "@/context/i18n"
import { GRAPH_EDGES, GRAPH_NODES } from "@/data/graph"
import {
  CERTIFICATIONS,
  EDUCATION,
  EXPERIENCES,
  PROFILE,
  PROJECTS,
  SKILL_GROUPS,
} from "@/data/portfolio"

const NetworkScene = lazy(
  () => import("@/components/three/NetworkScene")
)

/* Mot qui tourne dans le sous-titre du hero */
function RotatingWord({ words }: { words: string[] }) {
  const [i, setI] = useState(0)
  useEffect(() => {
    const id = setInterval(
      () => setI((prev) => (prev + 1) % words.length),
      2400
    )
    return () => clearInterval(id)
  }, [words.length])
  return (
    <span key={i} className="word-swap text-accent-soft">
      {words[i]}
    </span>
  )
}

function useHeroVisibility() {
  const ref = useRef<HTMLElement>(null)
  const [visible, setVisible] = useState(true)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const io = new IntersectionObserver(
      ([entry]) => setVisible(entry.isIntersecting),
      { threshold: 0.05 }
    )
    io.observe(el)
    return () => io.disconnect()
  }, [])
  return { ref, visible }
}

function Hero() {
  const { t, lang } = useI18n()
  const navigate = useNavigate()
  const { ref, visible } = useHeroVisibility()

  const reducedMotion = useMemo(
    () => window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    []
  )
  const finePointer = useMemo(
    () => window.matchMedia("(pointer: fine)").matches,
    []
  )

  const nodes = useMemo(
    () =>
      GRAPH_NODES.map((node) => ({
        id: node.id,
        kind: node.kind,
        label: typeof node.label === "string" ? node.label : t(node.label),
        action: node.action,
      })),
    [t]
  )

  const onSelect = (action: string) => {
    if (action === "terminal") {
      window.dispatchEvent(new CustomEvent("mb:open-terminal"))
    } else if (action === "github") {
      window.open(PROFILE.github, "_blank", "noopener")
    } else if (action.startsWith("http")) {
      window.open(action, "_blank", "noopener")
    } else {
      navigate(action)
    }
  }

  return (
    <section
      ref={ref}
      className="relative flex min-h-svh flex-col justify-center overflow-hidden pt-[64px]"
    >
      {/* Halo de lumière */}
      <div className="glow-hero inset-0" aria-hidden="true" />

      {/* Scène 3D : graphe de liens orbitable, nœuds cliquables */}
      {!reducedMotion && (
        <div
          className="enter-fade absolute inset-y-0 left-0 z-0 w-full lg:left-[16%]"
          style={{ animationDelay: "500ms" }}
        >
          <Suspense fallback={null}>
            <NetworkScene
              nodes={nodes}
              edges={GRAPH_EDGES}
              onSelect={onSelect}
              interactive={finePointer}
              paused={!visible}
            />
          </Suspense>
        </div>
      )}

      {/* Contenu : laisse passer les interactions vers la scène */}
      <div className="pointer-events-none relative z-10 mx-auto w-full max-w-6xl px-5 pb-20 sm:px-8">
        <div className="max-w-xl">
          <div className="enter">
            <div className="pill pointer-events-auto">
              <span className="pulse-dot" />
              {t({
                fr: "Disponible pour un stage dès avril 2027",
                en: "Available for an internship from April 2027",
              })}
            </div>
          </div>

          <div className="enter" style={{ animationDelay: "90ms" }}>
            <h1 className="display mt-7 text-[clamp(2.6rem,6.5vw,4.4rem)]">
              Matéo Busalli<span className="text-accent-soft">.</span>
            </h1>
          </div>
          <div className="enter" style={{ animationDelay: "180ms" }}>
            <p className="display mt-1 text-[clamp(1.3rem,3vw,1.9rem)] text-muted-foreground">
              {t({ fr: "Cybersécurité · ", en: "Cybersecurity · " })}
              <RotatingWord
                words={
                  lang === "fr"
                    ? ["DFIR", "OSINT", "SecOps", "forensic", "détection"]
                    : ["DFIR", "OSINT", "SecOps", "forensics", "detection"]
                }
              />
            </p>
          </div>

          <div className="enter" style={{ animationDelay: "270ms" }}>
            <p className="mt-6 max-w-lg text-[0.98rem] leading-relaxed text-muted-foreground">
              {t(PROFILE.bio)}
            </p>
            <p className="mt-4 text-[0.85rem] leading-relaxed text-faint">
              {t({
                fr: "En ce moment : 2e année à Epitech Montpellier, et Sentinel X, une plateforme de détection d'incidents.",
                en: "Right now: 2nd year at Epitech Montpellier, and Sentinel X, an incident-detection platform.",
              })}
            </p>
          </div>

          <div className="enter" style={{ animationDelay: "360ms" }}>
            <div className="pointer-events-auto mt-8 flex flex-wrap items-center gap-3">
              <Button asChild size="lg" className="group">
                <Link to="/projects">
                  {t({ fr: "Voir les projets", en: "View projects" })}
                  <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                </Link>
              </Button>
              <Button
                asChild
                size="lg"
                variant="ghost"
                className="group text-muted-foreground hover:text-foreground"
              >
                <Link to="/contact">
                  {t({ fr: "Me contacter", en: "Get in touch" })}
                  <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                </Link>
              </Button>
            </div>
          </div>

          <div className="enter" style={{ animationDelay: "450ms" }}>
            <div className="pointer-events-auto mt-10 flex flex-wrap gap-x-6 gap-y-2 text-[0.82rem] text-faint">
              <span>Montpellier, France</span>
              <a
                href={PROFILE.github}
                target="_blank"
                rel="noopener noreferrer"
                className="transition-colors hover:text-foreground"
              >
                GitHub
              </a>
              <a
                href={PROFILE.linkedin}
                target="_blank"
                rel="noopener noreferrer"
                className="transition-colors hover:text-foreground"
              >
                LinkedIn
              </a>
            </div>
          </div>
        </div>
      </div>

      {/* Indication d'interaction avec la scène */}
      {!reducedMotion && (
        <div
          className="enter-fade pointer-events-none absolute bottom-6 left-1/2 z-10 -translate-x-1/2"
          style={{ animationDelay: "900ms" }}
        >
          <span className="text-[0.75rem] text-faint">
            {finePointer
              ? t({
                  fr: "Chaque nœud est réel : faites pivoter, cliquez",
                  en: "Every node is real: drag around, click one",
                })
              : t({ fr: "Défiler", en: "Scroll" })}
          </span>
        </div>
      )}
    </section>
  )
}

export function HomePage() {
  const { t } = useI18n()
  const featured = PROJECTS.filter((p) => p.featured)

  return (
    <div>
      <Hero />

      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        {/* Expérience */}
        <section className="border-t border-border/70 py-20 sm:py-24">
          <SectionHead
            num="01"
            kicker={t({ fr: "Parcours", en: "Background" })}
            title={t({ fr: "Expérience", en: "Experience" })}
          />
          <div className="relative space-y-10 border-l border-border/70 pl-7 sm:pl-10">
            {EXPERIENCES.map((exp, i) => (
              <Reveal key={exp.id} delay={i * 70} className="relative">
                <span
                  className="tl-dot absolute top-[0.45rem] -left-[calc(1.75rem+4.5px)] h-[9px] w-[9px] rounded-full border-2 border-primary bg-background sm:-left-[calc(2.5rem+4.5px)]"
                  aria-hidden="true"
                />
                <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
                  <h3 className="text-lg font-semibold tracking-tight sm:text-xl">
                    {t(exp.role)}
                  </h3>
                  <span className="text-[0.85rem] text-muted-foreground">
                    {t(exp.org)}
                  </span>
                  <span className="ml-auto text-[0.8rem] text-faint">
                    {t(exp.date)}
                  </span>
                </div>
                <ul className="mt-3 max-w-3xl space-y-1.5 text-[0.9rem] text-muted-foreground">
                  {t(exp.bullets).map((bullet, idx) => (
                    <li key={idx} className="flex gap-2.5 leading-relaxed">
                      <span className="mt-[1px] shrink-0 text-faint">·</span>
                      {bullet}
                    </li>
                  ))}
                </ul>
                {exp.tags && (
                  <div className="mt-3.5 flex flex-wrap gap-1.5">
                    {t(exp.tags).map((tag) => (
                      <Badge
                        key={tag}
                        variant="secondary"
                        className="rounded-full text-[0.7rem] font-medium text-muted-foreground"
                      >
                        {tag}
                      </Badge>
                    ))}
                  </div>
                )}
              </Reveal>
            ))}
          </div>
        </section>

        {/* Projets marquants */}
        <section className="border-t border-border/70 py-20 sm:py-24">
          <SectionHead
            num="02"
            kicker={t({ fr: "Sélection", en: "Selection" })}
            title={t({ fr: "Projets marquants", en: "Featured projects" })}
          />
          <div className="grid gap-4 md:grid-cols-3">
            {featured.map((project, i) => (
              <Reveal key={project.id} delay={i * 70}>
                <Link
                  to={project.internalLink ?? "/projects"}
                  onMouseMove={trackSpotlight}
                  className="spotlight group flex h-full flex-col rounded-lg border border-border bg-card p-6 transition-all duration-300 hover:-translate-y-1 hover:border-primary/50"
                >
                  <div className="flex items-start justify-between gap-3">
                    <h3 className="text-[1.05rem] font-semibold tracking-tight transition-colors group-hover:text-accent-soft">
                      {t(project.title)}
                    </h3>
                    <ArrowUpRight className="h-4 w-4 shrink-0 text-faint transition-all group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-accent-soft" />
                  </div>
                  <p className="mt-1 text-[0.78rem] text-faint">
                    {t(project.context)}
                  </p>
                  <p className="mt-3 flex-1 text-[0.88rem] leading-relaxed text-muted-foreground">
                    {t(project.summary)}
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
                </Link>
              </Reveal>
            ))}
          </div>
          <Reveal className="mt-7">
            <Link
              to="/projects"
              className="inline-flex items-center gap-1.5 text-[0.88rem] font-medium text-accent-soft transition-colors hover:text-foreground"
            >
              {t({ fr: "Tous les projets", en: "All projects" })}
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </Reveal>
        </section>

        {/* Compétences */}
        <section className="border-t border-border/70 py-20 sm:py-24">
          <SectionHead
            num="03"
            kicker="Stack"
            title={t({ fr: "Compétences", en: "Skills" })}
          />
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {SKILL_GROUPS.map((group, i) => (
              <Reveal
                key={group.id}
                delay={i * 80}
                className="spotlight h-full rounded-lg border border-border bg-card p-6"
                onMouseMove={trackSpotlight}
              >
                <h3 className="text-[0.92rem] font-semibold">{t(group.title)}</h3>
                <ul className="mt-3.5 space-y-1.5">
                  {t(group.items).map((item) => (
                    <li
                      key={item}
                      className="text-[0.85rem] leading-relaxed text-muted-foreground"
                    >
                      {item}
                    </li>
                  ))}
                </ul>
              </Reveal>
            ))}
          </div>
        </section>

        {/* Formation */}
        <section className="border-t border-border/70 py-20 sm:py-24">
          <SectionHead
            num="04"
            kicker={t({ fr: "Formation", en: "Education" })}
            title={t({
              fr: "Formation & certifications",
              en: "Education & certifications",
            })}
          />
          <div className="divide-y divide-border/70 rounded-lg border border-border bg-card px-6">
            {EDUCATION.map((edu, i) => (
              <Reveal
                key={edu.title.fr}
                delay={i * 90}
                className="flex flex-wrap items-baseline gap-x-5 gap-y-1 py-5"
              >
                <h3 className="text-[0.95rem] font-semibold">{t(edu.title)}</h3>
                <span className="text-[0.85rem] text-muted-foreground">
                  {t(edu.detail)}
                </span>
                <span className="ml-auto text-[0.8rem] text-faint">
                  {t(edu.date)}
                </span>
              </Reveal>
            ))}
          </div>
          <Reveal className="mt-8 flex flex-wrap items-center gap-x-10 gap-y-4">
            {CERTIFICATIONS.map((cert) => (
              <img
                key={cert.alt}
                src={cert.src}
                alt={cert.alt}
                className="h-9 w-auto object-contain opacity-45 grayscale brightness-150 transition-all duration-300 hover:opacity-100 hover:grayscale-0 hover:brightness-100"
              />
            ))}
          </Reveal>
        </section>
      </div>

      {/* CTA final */}
      <section className="relative overflow-hidden border-t border-border/70 py-24 sm:py-32">
        <div className="glow-section inset-x-0 bottom-0 h-full" aria-hidden="true" />
        <div className="relative mx-auto max-w-6xl px-5 text-center sm:px-8">
          <Reveal>
            <h2 className="display shimmer mx-auto max-w-2xl text-3xl sm:text-5xl">
              {t({
                fr: "Travaillons ensemble.",
                en: "Let’s work together.",
              })}
            </h2>
            <p className="mx-auto mt-5 max-w-xl text-[0.95rem] leading-relaxed text-muted-foreground">
              {t(PROFILE.availability)}
            </p>
            <a
              href={`mailto:${PROFILE.email}`}
              className="link-grow mt-9 inline-block text-xl font-semibold tracking-tight text-accent-soft hover:text-foreground sm:text-3xl"
            >
              {PROFILE.email}
            </a>
            <div className="mt-9 flex flex-wrap justify-center gap-3">
              <Button asChild size="lg" className="group">
                <Link to="/contact">
                  {t({
                    fr: "Formulaire de contact",
                    en: "Contact form",
                  })}
                  <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                </Link>
              </Button>
              <Button asChild size="lg" variant="outline">
                <Link to="/cv">
                  {t({ fr: "Consulter le CV", en: "View resume" })}
                </Link>
              </Button>
            </div>
          </Reveal>
        </div>
      </section>
    </div>
  )
}
