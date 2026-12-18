/* Applications graphiques du bureau du portable : accès aux projets sans
   taper de commande (pensé pour les visiteurs non techniques), et CV.
   Le terminal reste disponible pour les curieux (voir PortalViews). */
import { useMemo, useState } from "react"
import { useI18n } from "@/context/i18n"
import { PROFILE, PROJECTS, type ProjectItem } from "@/data/portfolio"

export type ProjectFilter = "all" | ProjectItem["category"]

export const CATEGORY_LABEL: Record<ProjectItem["category"], { fr: string; en: string }> = {
  security: { fr: "Sécurité", en: "Security" },
  dev: { fr: "Développement", en: "Development" },
  hackathons: { fr: "Hackathons", en: "Hackathons" },
}

/* Pictogrammes simples, un par catégorie */
export function CategoryGlyph({ cat, className = "h-5 w-5" }: { cat: ProjectFilter; className?: string }) {
  const common = { fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round" as const, strokeLinejoin: "round" as const }
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden>
      {cat === "security" && <path {...common} d="M12 3l7 3v5c0 4.5-3 8.3-7 10-4-1.7-7-5.5-7-10V6l7-3zM9 12l2 2 4-4" />}
      {cat === "dev" && <path {...common} d="M8 8l-4 4 4 4M16 8l4 4-4 4M13.5 5l-3 14" />}
      {cat === "hackathons" && <path {...common} d="M8 4h8v5a4 4 0 0 1-8 0V4zM8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 13v4M9 20h6M10 17h4" />}
      {cat === "all" && <path {...common} d="M4 5h6v6H4zM14 5h6v6h-6zM4 15h6v6H4zM14 15h6v6h-6z" />}
    </svg>
  )
}

const ACCENT: Record<ProjectItem["category"], string> = {
  security: "#f5c518",
  dev: "#5ab4ff",
  hackathons: "#ff8a5c",
}

/* ═════════ Projets : galerie filtrable, puis fiche détaillée ═════════ */
export function ProjectsApp({
  filter,
  setFilter,
  onReport,
  compact = false,
}: {
  filter: ProjectFilter
  setFilter: (f: ProjectFilter) => void
  onReport: () => void
  /** téléphone : catégories en onglets défilants, une seule colonne */
  compact?: boolean
}) {
  const { t } = useI18n()
  const [openId, setOpenId] = useState<string | null>(null)
  const list = useMemo(() => {
    const l = filter === "all" ? PROJECTS : PROJECTS.filter((p) => p.category === filter)
    // projets phares d'abord
    return [...l].sort((a, b) => Number(!!b.featured) - Number(!!a.featured))
  }, [filter])
  const open = PROJECTS.find((p) => p.id === openId) ?? null
  const idx = open ? list.findIndex((p) => p.id === open.id) : -1
  const filters: ProjectFilter[] = ["all", "security", "dev", "hackathons"]
  const count = (f: ProjectFilter) => (f === "all" ? PROJECTS.length : PROJECTS.filter((p) => p.category === f).length)

  return (
    <div className={`flex h-full min-h-0 text-white ${compact ? "flex-col" : ""}`}>
      {/* téléphone : catégories en onglets défilants en haut */}
      {compact && (
        <nav className="flex shrink-0 gap-2 overflow-x-auto border-b border-white/10 bg-black/25 px-3 py-2" style={{ scrollbarWidth: "none" }}>
          {filters.map((f) => (
            <button
              key={f}
              onClick={() => {
                setFilter(f)
                setOpenId(null)
              }}
              className={`flex shrink-0 items-center gap-2 rounded-full px-3 py-1.5 text-[14px] ${filter === f && !open ? "bg-white/15 text-white" : "bg-white/[0.05] text-white/70"}`}
            >
              <span style={{ color: f === "all" ? "#fff" : ACCENT[f] }}>
                <CategoryGlyph cat={f} className="h-4 w-4" />
              </span>
              {f === "all" ? t({ fr: "Tous", en: "All" }) : t(CATEGORY_LABEL[f])}
              <span className="text-[12px] text-white/40">{count(f)}</span>
            </button>
          ))}
        </nav>
      )}
      {/* barre latérale : catégories */}
      {!compact && (
      <aside className="flex w-[196px] shrink-0 flex-col gap-1 border-r border-white/10 bg-black/25 p-3">
        <p className="mb-1 px-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-white/40">{t({ fr: "Catégories", en: "Categories" })}</p>
        {filters.map((f) => (
          <button
            key={f}
            tabIndex={-1}
            onClick={() => {
              setFilter(f)
              setOpenId(null)
            }}
            className={`flex items-center gap-2.5 rounded-md px-2.5 py-2 text-left text-[14px] transition-colors ${
              filter === f && !open ? "bg-white/15 text-white" : "text-white/75 hover:bg-white/8 hover:text-white"
            }`}
          >
            <span style={{ color: f === "all" ? "#fff" : ACCENT[f] }}>
              <CategoryGlyph cat={f} className="h-[18px] w-[18px]" />
            </span>
            <span className="flex-1">{f === "all" ? t({ fr: "Tous", en: "All" }) : t(CATEGORY_LABEL[f])}</span>
            <span className="text-[12px] text-white/40">{count(f)}</span>
          </button>
        ))}
        <div className="mt-auto rounded-md border border-white/10 bg-white/5 p-2.5 text-[12px] leading-snug text-white/55">
          {t({ fr: "Cliquez sur un projet pour lire sa fiche.", en: "Click a project to read about it." })}
        </div>
      </aside>
      )}

      {/* contenu : galerie ou fiche */}
      <section className="min-h-0 flex-1 overflow-y-auto" style={{ scrollbarWidth: "thin" }}>
        {!open ? (
          <div className={compact ? "p-3" : "p-5"}>
            {!compact && (
              <>
                <h2 className="text-[22px] font-semibold">{filter === "all" ? t({ fr: "Projets", en: "Projects" }) : t(CATEGORY_LABEL[filter])}</h2>
                <p className="mt-0.5 text-[13px] text-white/50">
                  {list.length} {t({ fr: "projets", en: "projects" })}
                </p>
              </>
            )}
            <div className={`grid gap-3 ${compact ? "grid-cols-1" : "mt-4 grid-cols-3"}`}>
              {list.map((p) => (
                <button
                  key={p.id}
                  tabIndex={-1}
                  onClick={() => setOpenId(p.id)}
                  className="app-card group flex flex-col rounded-lg border border-white/10 bg-white/[0.06] p-3.5 text-left transition-colors hover:border-white/30 hover:bg-white/[0.11]"
                >
                  <span className="flex items-center gap-2">
                    <span className="grid h-7 w-7 place-items-center rounded-md" style={{ background: `${ACCENT[p.category]}22`, color: ACCENT[p.category] }}>
                      <CategoryGlyph cat={p.category} className="h-4 w-4" />
                    </span>
                    {p.featured && (
                      <span className="rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[#f5c518] ring-1 ring-[#f5c518]/40">
                        {t({ fr: "À la une", en: "Featured" })}
                      </span>
                    )}
                  </span>
                  <span className="mt-2.5 text-[15px] font-semibold leading-tight">{t(p.title)}</span>
                  <span className="mt-0.5 text-[12px] text-white/45">{t(p.context)}</span>
                  <span className="mt-2 line-clamp-3 text-[12.5px] leading-snug text-white/70">{t(p.summary)}</span>
                  <span className="mt-auto pt-3 text-[12px] font-semibold text-white/50 group-hover:text-white">
                    {t({ fr: "Voir la fiche →", en: "Open →" })}
                  </span>
                </button>
              ))}
            </div>
          </div>
        ) : (
          <article className={`app-detail ${compact ? "p-4" : "p-6"}`}>
            <div className="flex items-center justify-between">
              <button tabIndex={-1} onClick={() => setOpenId(null)} className="rounded-md px-2 py-1 text-[13px] text-white/70 hover:bg-white/10 hover:text-white">
                ‹ {t({ fr: "Tous les projets", en: "All projects" })}
              </button>
              <span className="flex items-center gap-1 text-[12px] text-white/45">
                <button tabIndex={-1} disabled={idx <= 0} onClick={() => setOpenId(list[idx - 1].id)} className="rounded px-2 py-1 hover:bg-white/10 disabled:opacity-30">
                  ←
                </button>
                {idx + 1} / {list.length}
                <button tabIndex={-1} disabled={idx >= list.length - 1} onClick={() => setOpenId(list[idx + 1].id)} className="rounded px-2 py-1 hover:bg-white/10 disabled:opacity-30">
                  →
                </button>
              </span>
            </div>
            <div className="mt-4 flex items-center gap-2" style={{ color: ACCENT[open.category] }}>
              <CategoryGlyph cat={open.category} className="h-5 w-5" />
              <span className="text-[12px] font-semibold uppercase tracking-[0.12em]">{t(CATEGORY_LABEL[open.category])}</span>
            </div>
            <h2 className="mt-2 text-[28px] font-semibold leading-tight">{t(open.title)}</h2>
            <p className="mt-1 text-[14px] text-white/50">{t(open.context)}</p>
            <p className="mt-4 max-w-[620px] text-[16px] leading-relaxed text-white/85">{t(open.description)}</p>
            <div className="mt-4 flex flex-wrap gap-1.5">
              {t(open.tags).map((tag) => (
                <span key={tag} className="rounded-full bg-white/10 px-2.5 py-1 text-[12px] text-white/75">
                  {tag}
                </span>
              ))}
            </div>
            <div className="mt-6 flex flex-wrap gap-2">
              {open.report && (
                <button tabIndex={-1} onClick={onReport} className="rounded-md bg-[#f5c518] px-4 py-2 text-[14px] font-semibold text-black hover:brightness-110">
                  {t({ fr: "Lire le rapport complet", en: "Read the full report" })}
                </button>
              )}
              {open.github && (
                <a
                  tabIndex={-1}
                  href={open.github}
                  target="_blank"
                  rel="noreferrer"
                  className={`rounded-md px-4 py-2 text-[14px] font-semibold ${open.report ? "bg-white/10 text-white hover:bg-white/20" : "bg-[#f5c518] text-black hover:brightness-110"}`}
                >
                  {t({ fr: "Voir le code sur GitHub", en: "View the code on GitHub" })}
                </a>
              )}
              {!open.github && !open.report && (
                <span className="rounded-md bg-white/5 px-4 py-2 text-[13px] text-white/50">
                  {t({ fr: "Code privé (projet d'entreprise ou d'école)", en: "Private code (company or school project)" })}
                </span>
              )}
            </div>
          </article>
        )}
      </section>
    </div>
  )
}

/* ═════════ CV : transposition fidèle du PDF (public/Mateo_Busalli_CV.pdf) ═════════
   Même contenu et même mise en page que le document : si le PDF change,
   mettre à jour CV_DOC ci-dessous. */
type CvBlock = {
  title: string
  where?: string
  note?: string
  lead?: string
  bullets: (string | [string, string])[]
}
const CV_DOC: { heading: string; blocks: CvBlock[] }[] = [
  {
    heading: "Expérience professionnelle",
    blocks: [
      {
        title: "Développeur SecOps, stage (juin - juillet 2026)",
        where: "SEPTEO, Sophia Antipolis (à distance)",
        lead: "Missions :",
        bullets: [
          "Développement full stack d'un outil SAST et DAST agentique, réalisé seul de A à Z",
          "IA utilisée comme juge des faux positifs",
          "Rapport à deux niveaux : lisible en 5 secondes par des non-initiés, plus une partie spécialiste avec les corrections à apporter",
          "Chaîne de traçabilité et d'intégrité : hash du rapport et du code, le code n'est jamais exécuté ni modifié, seulement copié",
        ],
      },
      {
        title: "AER, assistant pédagogique bénévole (septembre - octobre 2026)",
        where: "EPITECH Montpellier",
        bullets: [
          "Encadrement d'une piscine (session intensive en C)",
          "Aide aux étudiants pour comprendre où chercher, sans donner les réponses",
          "Sensibilisation à la sécurité des postes laissés déverrouillés",
        ],
      },
      {
        title: "Technicien informatique, CDD (juillet - août 2023)",
        where: "Septeo Hospitality (ex Sequoiasoft), Sophia Antipolis",
        note: "Leader européen du marché de l'hospitalité",
        lead: "Membre de l'équipe infrastructure :",
        bullets: [
          "Maintenance du matériel (PC, onduleurs, écrans, etc...)",
          "Intervention et support sur site en cas de problème avec le matériel ou les logiciels",
          "Migration Microsoft Azure (SSO) de l'ensemble des postes sous Windows",
          "Configurations des nouveaux PC, étiquetage et tri du matériel",
          "Formation de cybersécurité avec un membre hautement expérimenté de l'équipe cyber du groupe Septeo",
        ],
      },
      {
        title: "Assistant contrôleur technique BTP, stage (février 2022)",
        where: "Qualiconsult, Valbonne",
        note: "Acteur majeur dans les domaines du contrôle technique",
        lead: "Missions :",
        bullets: [
          "Contrôle du respect des normes sur les chantiers et inspection de plans",
          "Réunions avec les architectes, chefs de chantiers, ouvriers et autres intervenants",
          "Visites de plusieurs chantiers et rédaction de comptes rendus",
        ],
      },
    ],
  },
  {
    heading: "Éducation",
    blocks: [
      {
        title: "Bachelor Informatique à EPITECH, spécialité cybersécurité (depuis septembre 2025)",
        bullets: ["2ème année à Epitech Montpellier (1ère année à Epitech Nice)", "TEPITECH (équivalent TOEIC) : 885/990 points"],
      },
      {
        title: "Lycée et Collège FENELON Grasse",
        bullets: ["Baccalauréat série générale mention bien (2025), Brevet mention bien (2022)"],
      },
    ],
  },
  {
    heading: "Projets",
    blocks: [
      {
        title: "",
        bullets: [
          ["Sentinel X", " (projet Epitech) : observabilité et détection avec Wazuh, Prometheus et Grafana, en équipe de 3"],
          ["Multitool cybersécurité", " sur OnePlus 6 : Kali NetHunter (LineageOS, root Magisk, kernel NetHunter, chroot Kali) pour du scan réseau, du Wi-Fi en mode monitor et des attaques HID sur mes propres appareils"],
          ["Hackathon JAM x Papyrus", " (Epitech Nice) : 2ème place avec un platform fighter multijoueur sur Unity"],
          ["ACT IN SPACE Cannes", " : hackathon de 24h (CNES / ESA), création d'un projet et pitch devant un jury"],
          ["Outil de force brute", " (bruteforce) en Python avec interface CLI complète"],
          ["Base de données", " en lien avec Parcoursup avec une interface fonctionnelle pour mon lycée"],
        ],
      },
    ],
  },
  {
    heading: "Compétences",
    blocks: [
      {
        title: "",
        bullets: [
          ["Langages :", " C, Python, Java, SQL, HTML, Javascript"],
          ["Cybersécurité :", " SAST, DAST, DevSecOps, Wazuh, Prometheus, Grafana, Kali Linux, notions de forensic"],
          ["Systèmes :", " Linux, Windows, Android, Microsoft Azure (SSO)"],
          ["Langues :", " Français (maternel), Anglais (TEPITECH 885/990)"],
          "Résolution de problèmes, travail en équipe",
        ],
      },
    ],
  },
]

export function CvApp() {
  const { t } = useI18n()
  const NAVY = "#1f3b63"
  return (
    <div className="flex h-full min-h-0 flex-col bg-[#3a3d44]">
      {/* barre du lecteur PDF */}
      <div className="flex h-10 shrink-0 items-center justify-between border-b border-black/30 bg-[#2a2c31] px-4 text-[12px] text-white/70">
        <span>Mateo_Busalli_CV.pdf · 1 / 1</span>
        <a tabIndex={-1} href="/Mateo_Busalli_CV.pdf" download className="rounded-md bg-white/10 px-3 py-1.5 font-semibold text-white hover:bg-white/20">
          {t({ fr: "Télécharger le PDF", en: "Download PDF" })}
        </a>
      </div>
      {/* la page, en police sans empattement comme le document */}
      <div className="min-h-0 flex-1 overflow-y-auto px-6 py-5" style={{ scrollbarWidth: "thin" }}>
        <article
          className="mx-auto max-w-[720px] bg-white px-10 py-8 text-[12.5px] leading-[1.38] text-[#1a1a1a] shadow-[0_6px_24px_rgba(0,0,0,0.45)]"
          style={{ fontFamily: "Arial, Helvetica, 'Liberation Sans', sans-serif" }}
        >
          <h2 className="text-[30px] font-bold leading-none" style={{ color: NAVY }}>
            MATÉO BUSALLI
          </h2>
          <p className="mt-1.5 text-[13.5px] font-bold">ÉTUDIANT EN INFORMATIQUE, SPÉCIALITÉ CYBERSÉCURITÉ</p>
          <p className="text-[13.5px] font-bold">RECHERCHE STAGE CYBERSÉCURITÉ / FORENSIC (4 à 5 mois, à partir d'avril 2027)</p>
          <p className="mt-1.5 text-[11.5px] text-[#6b6b6b]">
            Montpellier | +33 6 50 15 38 13 | {PROFILE.email} |{" "}
            <a tabIndex={-1} href={PROFILE.linkedin} target="_blank" rel="noreferrer" className="hover:underline">
              linkedin.com/in/mateo-busalli
            </a>{" "}
            |{" "}
            <a tabIndex={-1} href={PROFILE.github} target="_blank" rel="noreferrer" className="hover:underline">
              github.com/MateoBusalli
            </a>
          </p>
          {CV_DOC.map((sec) => (
            <section key={sec.heading} className="mt-4">
              <h3 className="border-b pb-0.5 text-[14px] font-bold uppercase" style={{ color: NAVY, borderColor: NAVY }}>
                {sec.heading}
              </h3>
              {sec.blocks.map((b, i) => (
                <div key={i} className="mt-2">
                  {b.title && <p className="font-bold">{b.title}</p>}
                  {b.where && <p>{b.where}</p>}
                  {b.note && <p className="italic text-[#6b6b6b]">{b.note}</p>}
                  {b.lead && <p>{b.lead}</p>}
                  <ul className="mt-0.5 list-disc pl-5">
                    {b.bullets.map((x, k) => (
                      <li key={k}>
                        {typeof x === "string" ? (
                          x
                        ) : (
                          <>
                            <b>{x[0]}</b>
                            {x[1]}
                          </>
                        )}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </section>
          ))}
          <section className="mt-4">
            <h3 className="border-b pb-0.5 text-[14px] font-bold uppercase" style={{ color: NAVY, borderColor: NAVY }}>
              Loisirs
            </h3>
            <p className="mt-2">Tir à l'arc, Tennis de Table, Tennis, Escalade, Échecs, Airsoft, Beta Tests (jeux vidéos)</p>
          </section>
        </article>
      </div>
    </div>
  )
}
