/* Intro : montage de briefing sur la fiche de renseignement du sujet (façon
   briefing de mission). Plans larges, crash zooms secs et travellings lents
   très proches (photo, mots qui se font caviarder), coupes franches avec
   éclair, grain, vignette, lignes de balayage.
   Tout est animé par le navigateur (Web Animations, transformations et
   opacité seulement) : ça reste fluide pendant que la scène 3D se charge et
   compile ses shaders en dessous. */
import { useEffect, useMemo, useRef } from "react"
import { useI18n } from "@/context/i18n"
import "./intro.css"
import { BRIEFING_S, REDACT_AT, SHOTS } from "./briefShots"

/** durée du montage (s) */
/** fiche dessinée à 900 x 1200 px, puis mise à l'échelle de l'écran */
const W = 900
const H = 1200

export function Briefing({ onDone, playing, still = false }: { onDone: () => void; playing: boolean; still?: boolean }) {
  const { t, lang } = useI18n()
  const stage = useRef<HTMLDivElement>(null)
  const rig = useRef<HTMLDivElement>(null)
  const anims = useRef<Animation[]>([])
  const done = useRef(onDone)
  done.current = onDone

  // mise à l'échelle : la fiche entière tient à l'écran au grossissement 1
  const fit = useMemo(() => Math.min(window.innerWidth / (W * 1.08), window.innerHeight / (H * 1.08)), [])

  useEffect(() => {
    if (!playing || still) return
    const r = rig.current
    const s = stage.current
    if (!r || !s) return
    const total = BRIEFING_S * 1000
    const list: Animation[] = []
    const at = (sec: number) => sec * 1000

    // caméra : une seule animation, plans enchaînés par coupes franches
    const kf: Keyframe[] = []
    const tf = (p: [number, number], z: number, rot: number) =>
      `scale(${(z * fit).toFixed(4)}) rotate(${rot}deg) translate(${-p[0]}px, ${-p[1]}px)`
    SHOTS.forEach((sh, i) => {
      const end = i + 1 < SHOTS.length ? SHOTS[i + 1].at : BRIEFING_S
      const o0 = sh.at / BRIEFING_S
      const o1 = end / BRIEFING_S
      const tl = sh.tilt ?? [0, 0]
      if (sh.crash) {
        // crash zoom : départ plus large, le grossissement claque en 90 ms
        kf.push({ offset: o0, transform: tf(sh.from, sh.zoom[0] * 0.55, tl[0]), easing: "cubic-bezier(.2,.9,.1,1)" })
        kf.push({ offset: Math.min(o1, o0 + 0.09 / BRIEFING_S), transform: tf(sh.from, sh.zoom[0], tl[0]), easing: "linear" })
      } else {
        kf.push({ offset: o0, transform: tf(sh.from, sh.zoom[0], tl[0]), easing: "cubic-bezier(.35,0,.65,1)" })
      }
      kf.push({ offset: o1 - 0.0001, transform: tf(sh.to, sh.zoom[1], tl[1]) })
    })
    list.push(r.animate(kf, { duration: total, fill: "forwards" }))

    // à chaque coupe : éclair, secousse, grain plus fort
    const q = <T extends Element>(sel: string) => Array.from(s.querySelectorAll<T & HTMLElement>(sel))
    const flash = s.querySelector<HTMLElement>(".bf-flash")
    const shake = s.querySelector<HTMLElement>(".bf-shake")
    SHOTS.slice(1).forEach((sh) => {
      if (flash) list.push(flash.animate([{ opacity: sh.crash ? 0.75 : 0.35 }, { opacity: 0 }], { duration: 160, delay: at(sh.at), fill: "forwards" }))
      if (shake && sh.crash)
        list.push(
          shake.animate(
            [
              { transform: "translate(0,0)" },
              { transform: "translate(-9px,5px)" },
              { transform: "translate(7px,-6px)" },
              { transform: "translate(-4px,3px)" },
              { transform: "translate(0,0)" },
            ],
            { duration: 220, delay: at(sh.at), fill: "both" }
          )
        )
    })
    // fin : pas de coupure, la chute du dossier reprend sur la fiche entière

    // tampons qui claquent
    q(".bf-stamp").forEach((el, i) => {
      const d = i === 0 ? 0.15 : 5.35
      list.push(
        el.animate(
          [
            { opacity: 0, transform: el.dataset.tf + " scale(2.4)" },
            { opacity: 1, transform: el.dataset.tf + " scale(0.94)", offset: 0.6 },
            { opacity: 1, transform: el.dataset.tf + " scale(1)" },
          ],
          { duration: 220, delay: at(d), fill: "both", easing: "cubic-bezier(.3,0,.2,1)" }
        )
      )
    })
    // nom tapé à la machine : le texte se découvre lettre par lettre
    q(".bf-type").forEach((el) => {
      const n = Number(el.dataset.n || 12)
      list.push(el.animate([{ clipPath: "inset(0 100% 0 0)" }, { clipPath: "inset(0 0% 0 0)" }], { duration: 420, delay: at(0.62), fill: "both", easing: `steps(${n})` }))
    })
    q(".bf-idok").forEach((el) => list.push(el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 80, delay: at(2.2), fill: "both", easing: "steps(2)" })))
    // caviardages : la barre se dessine de gauche à droite, au feutre
    q(".rd > i").forEach((el, i) =>
      list.push(
        el.animate([{ transform: "scaleX(0)" }, { transform: "scaleX(1)" }], {
          duration: 260,
          delay: at(REDACT_AT[i] ?? 5.6),
          fill: "both",
          easing: "cubic-bezier(.5,0,.3,1)",
        })
      )
    )
    // soulignement de l'objectif
    q(".bf-hl").forEach((el) => list.push(el.animate([{ transform: "scaleX(0)" }, { transform: "scaleX(1)" }], { duration: 300, delay: at(4.35), fill: "both" })))
    anims.current = list
    const end = window.setTimeout(() => done.current(), total)
    return () => {
      window.clearTimeout(end)
      list.forEach((a) => a.cancel())
    }
  }, [playing, fit, still])

  const F = (fr: string, en: string) => t({ fr, en })
  return (
    <div ref={stage} className={`bf-stage ${still ? "bf-still" : ""}`} aria-hidden>
      <div className="bf-shake">
        <div ref={rig} className="bf-rig" style={{ transform: still ? `scale(${fit}) translate(-450px,-600px)` : `scale(${1.35 * fit}) translate(-450px,-300px)` }}>
          <article className="bf-sheet" lang={lang}>
            <header className="bf-head">
              <p className="bf-rep">{F("RÉPUBLIQUE FRANÇAISE · MINISTÈRE DE L'INTÉRIEUR", "FRENCH REPUBLIC · MINISTRY OF THE INTERIOR")}</p>
              <h1>{F("FICHE DE RENSEIGNEMENT", "INTELLIGENCE RECORD")}</h1>
              <p className="bf-ref">
                {F("Réf.", "Ref.")} 26-MB / <span className="rd">DCPJ-SDLC<i /></span>
              </p>
            </header>
            <span className="bf-stamp bf-stamp-1" data-tf="rotate(-12deg)">
              {F("CONFIDENTIEL", "CONFIDENTIAL")}
            </span>

            <figure className="bf-photo">
              <img src={`${import.meta.env.BASE_URL}images/portrait.webp`} alt="" />
              <span className="bf-clip" />
              <figcaption>
                {F("Cliché n°", "Photo no.")} 4417 · <span className="bf-idok">{F("IDENTIFIÉ", "IDENTIFIED")}</span>
              </figcaption>
            </figure>

            <dl className="bf-fields">
              <dt>{F("NOM / PRÉNOM", "NAME")}</dt>
              <dd className="bf-name">
                <span className="bf-type" data-n="13">
                  BUSALLI Matéo
                </span>
              </dd>
              <dt>ALIAS</dt>
              <dd>
                <span className="rd">« XXXXXXXX »<i /></span>
              </dd>
              <dt>{F("STATUT", "STATUS")}</dt>
              <dd>{F("Étudiant en cybersécurité · Epitech", "Cybersecurity student · Epitech")}</dd>
              <dt>{F("LIEU", "LOCATION")}</dt>
              <dd>
                <span className="rd">Montpellier<i /></span>, France
              </dd>
              <dt>CONTACT</dt>
              <dd>
                <span className="rd">XXXXXXXXXXXXX<i /></span>@XXXXXXX.XX
              </dd>
              <dt>{F("MATRICULE", "SERIAL")}</dt>
              <dd>
                <span className="rd">26-MB-0417-X<i /></span>
              </dd>
            </dl>

            <section className="bf-spec">
              <h2>{F("SPÉCIALITÉS", "SPECIALTIES")}</h2>
              <p>DFIR · OSINT · SecOps</p>
            </section>

            <section className="bf-skills">
              <h2>{F("COMPÉTENCES OBSERVÉES", "OBSERVED SKILLS")}</h2>
              <ul>
                <li>{F("Analyse forensique : disques, mémoire, journaux", "Forensic analysis: disks, memory, logs")}</li>
                <li>{F("Investigations OSINT dans un cadre strictement légal", "OSINT investigations within a strictly legal framework")}</li>
                <li>
                  {F("Outils de sécurité : SAST/DAST, détection,", "Security tooling: SAST/DAST, detection,")} <span className="rd">{F("observabilité", "observability")}<i /></span>
                </li>
              </ul>
            </section>

            <section className="bf-goal">
              <h2>{F("OBJECTIF", "OBJECTIVE")}</h2>
              <p>
                <span className="bf-hl" />
                {F("Stage cybersécurité / forensic · 4 à 5 mois · avril 2027", "Cybersecurity / forensics internship · 4-5 months · April 2027")}
              </p>
            </section>

            <section className="bf-obs">
              <h2>{F("OBSERVATIONS", "REMARKS")}</h2>
              <p>
                {F("Sujet méthodique et curieux. Signalé par", "Methodical, curious subject. Reported by")} <span className="rd">XXXXXXXXXXXX<i /></span>{" "}
                {F("le", "on")} <span className="rd">XX/XX/XXXX<i /></span>. {F("Niveau d'accès :", "Clearance:")} <span className="rd">{F("restreint", "restricted")}<i /></span>.
              </p>
            </section>
            <span className="bf-stamp bf-stamp-2" data-tf="rotate(8deg)">
              {F("ACCÈS RESTREINT", "RESTRICTED")}
            </span>
            <footer className="bf-foot">
              <span>{F("Visa :", "Approved:")} ________</span>
              <span className="bf-bar" />
            </footer>
          </article>
        </div>
      </div>
      {/* effets de pellicule */}
      <div className="bf-grain" />
      <div className="bf-scanlines" />
      <div className="bf-vignette" />
      <div className="bf-letterbox" />
      <div className="bf-flash" />
      <div className="bf-black" />
      <div className="bf-hud">
        <span className="rec">● REC</span>
        <span>ARCHIVES · DCPJ · {F("PIÈCE", "EXHIBIT")} 26-MB</span>
      </div>
    </div>
  )
}
