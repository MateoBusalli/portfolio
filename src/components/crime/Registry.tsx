/* Registre des pièces : un porte-bloc accroché au poteau de devant (au centre) de la
   rubalise (remplace le panneau du HUD). Dans la pièce, un clic le cadre en
   gros plan ; là, chaque ligne se survole et ouvre la pièce correspondante. */
import { useEffect, useMemo, useRef, useState } from "react"
import { useFrame, type ThreeEvent } from "@react-three/fiber"
import * as THREE from "three"
import { useI18n } from "@/context/i18n"
import { EVIDENCE, type EvidenceId } from "./evidence"
import { fx } from "./eggs"
import { anchorRef } from "./portals"
import { clickable, MONO, Outlined, SANS } from "./Extras"
import { ClipboardModel } from "./ClipboardModel"

const W = 0.3
const H = 0.42
const PX = 1000 // hauteur de la feuille en pixels (largeur : W/H)
const PW = Math.round((PX * W) / H)
const ROW0 = 300
const ROW_H = 105

function sheetTexture(t: (l: { fr: string; en: string }) => string) {
  const cv = document.createElement("canvas")
  cv.width = PW
  cv.height = PX
  const c = cv.getContext("2d")!
  c.fillStyle = "#efeadc"
  c.fillRect(0, 0, PW, PX)
  // en-tête administratif
  c.fillStyle = "#1b1b1b"
  c.font = `600 22px ${MONO}`
  c.fillText(t({ fr: "POLICE JUDICIAIRE · DOSSIER 26-MB", en: "CRIMINAL POLICE · CASE 26-MB" }), 40, 150)
  c.font = `700 46px ${SANS}`
  c.fillText(t({ fr: "Registre des pièces", en: "Evidence log" }), 40, 210)
  c.fillStyle = "#b8322a"
  c.fillRect(40, 232, PW - 80, 4)
  EVIDENCE.forEach((e, i) => {
    const y = ROW0 + i * ROW_H
    // case numérotée jaune, comme les marqueurs posés au sol
    c.fillStyle = "#f5c518"
    c.fillRect(40, y + 18, 60, 60)
    c.fillStyle = "#141414"
    c.font = `700 36px ${MONO}`
    c.textAlign = "center"
    c.fillText(String(e.n), 70, y + 61)
    c.textAlign = "left"
    c.fillStyle = "#151515"
    c.font = `700 38px ${SANS}`
    c.fillText(t(e.label), 124, y + 50)
    c.fillStyle = "#5d574b"
    c.font = `400 24px ${SANS}`
    c.fillText(t(e.item), 124, y + 82)
    c.strokeStyle = "rgba(0,0,0,0.15)"
    c.lineWidth = 2
    c.beginPath()
    c.moveTo(40, y + ROW_H - 4)
    c.lineTo(PW - 40, y + ROW_H - 4)
    c.stroke()
  })
  // tampon et paraphe
  c.save()
  c.translate(PW - 160, PX - 70)
  c.rotate(-0.12)
  c.strokeStyle = "rgba(184,50,42,0.75)"
  c.lineWidth = 4
  c.strokeRect(-110, -34, 220, 60)
  c.fillStyle = "rgba(184,50,42,0.8)"
  c.font = `700 26px ${MONO}`
  c.textAlign = "center"
  c.fillText(t({ fr: "SCELLÉ 03:14", en: "SEALED 03:14" }), 0, 6)
  c.restore()
  const tex = new THREE.CanvasTexture(cv)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 4
  return tex
}

export function Registry({
  onPeek,
  onSelect,
  onHover,
}: {
  onPeek: (id: string | null) => void
  onSelect: (id: EvidenceId) => void
  onHover: (id: EvidenceId | null) => void
}) {
  const { lang } = useI18n()
  const sheet = useMemo(() => sheetTexture((l) => l[lang]), [lang])
  useEffect(() => () => sheet.dispose(), [sheet])
  const [hot, setHot] = useState<number | null>(null)
  const swing = useRef<THREE.Group>(null)
  const sway = useRef(1)
  const reading = () => fx.peek === "registry"
  // liseré jaune qui s'allume brièvement, en fondu, pour signaler qu'on peut cliquer ;
  // il s'arrête une fois le registre ouvert
  const glow = useRef<THREE.MeshBasicMaterial>(null)
  const glow2 = useRef<THREE.MeshBasicMaterial>(null)
  const ring1 = useRef<THREE.Mesh>(null)
  const ring2 = useRef<THREE.Mesh>(null)
  // il s'arrête une fois ouvert, jusqu'au prochain rechargement (pas de mémoire durable)
  const seen = useRef(false)
  useEffect(() => {
    try {
      localStorage.removeItem("mb-registry-seen") // ancienne version : drapeau persistant
    } catch {
      /* pas de stockage */
    }
  }, [])
  const frameGeo = useMemo(() => {
    const m = 0.022 // écart autour de la planchette
    const tk = 0.016 // épaisseur du liseré
    const rect = (w: number, h: number) => {
      const p = new THREE.Path()
      p.moveTo(-w / 2, -h / 2)
      p.lineTo(w / 2, -h / 2)
      p.lineTo(w / 2, h / 2)
      p.lineTo(-w / 2, h / 2)
      p.closePath()
      return p
    }
    const ow = W + 0.03 + 2 * (m + tk)
    const oh = H + 0.05 + 2 * (m + tk)
    const shape = new THREE.Shape(rect(ow, oh).getPoints())
    shape.holes.push(rect(ow - 2 * tk, oh - 2 * tk))
    return new THREE.ShapeGeometry(shape)
  }, [])
  useEffect(() => () => frameGeo.dispose(), [frameGeo])
  const open = () => {
    seen.current = true
    onPeek("registry")
  }
  // il pend à une ficelle : léger balancement
  useFrame(({ clock }, dt) => {
    const t = clock.elapsedTime
    // balancement coupé quand on le lit : la caméra le cadre et tanguerait avec
    sway.current = THREE.MathUtils.damp(sway.current, reading() ? 0 : 1, 3, dt)
    if (swing.current) swing.current.rotation.z = Math.sin(t * 0.9) * 0.025 * sway.current
    // « bip, biiip… pause » toutes les 2,4 s : chaque bip est une onde qui part
    // vers l'extérieur en s'effaçant, comme les anneaux des chevalets
    const live = fx.idle && !fx.peek && !seen.current && t > 7
    const c = t % 2.4
    const wave = (ring: THREE.Mesh | null, mat: THREE.MeshBasicMaterial | null, start: number, len: number, grow: number) => {
      if (!ring || !mat) return
      const u = (c - start) / len
      const on = live && u > 0 && u < 1
      mat.visible = on
      if (!on) return
      const e = 1 - Math.pow(1 - u, 3)
      ring.scale.set(1 + grow * e, 1 + grow * e * 0.72, 1)
      mat.opacity = Math.pow(1 - u, 1.6) * 0.95
    }
    wave(ring1.current, glow.current, 0, 0.55, 0.16)
    wave(ring2.current, glow2.current, 0.32, 0.95, 0.3)
  })
  // en sortant du gros plan, plus aucune ligne survolée
  useEffect(() => {
    const id = window.setInterval(() => {
      if (!reading() && hot !== null) setHot(null)
    }, 300)
    return () => window.clearInterval(id)
  }, [hot])

  return (
    // poteau de devant, au centre (rubalise), face à la caméra de la vue d'ensemble
    <group position={[3.25, 0, 3.25]} rotation={[0, Math.PI / 4, 0]}>
      {/* ficelle nouée au poteau */}
      <mesh position={[0, 0.79, 0.035]} rotation={[0, 0, 0]}>
        <torusGeometry args={[0.024, 0.003, 6, 18]} />
        <meshStandardMaterial color="#d8cfb8" roughness={0.9} />
      </mesh>
      <group ref={swing} position={[0, 0.79, 0.05]}>
        <mesh position={[0, -0.04, 0]}>
          <cylinderGeometry args={[0.0025, 0.0025, 0.08, 5]} />
          <meshStandardMaterial color="#d8cfb8" roughness={0.9} />
        </mesh>
        <group position={[0, -0.08 - H / 2, 0]} rotation={[-0.08, 0, 0]}>
          {/* cadrage du gros plan */}
          <mesh ref={anchorRef("registry")} position={[0, 0, 0.012]} raycast={() => null}>
            <planeGeometry args={[0.1, 0.1]} />
            <meshBasicMaterial visible={false} />
          </mesh>
          {[ring1, ring2].map((r, k) => (
            <mesh key={k} ref={r} geometry={frameGeo} position={[0, -0.0025, 0.001]} raycast={() => null} renderOrder={3}>
              <meshBasicMaterial ref={k === 0 ? glow : glow2} color="#f2c230" transparent opacity={0} depthWrite={false} toneMapped={false} visible={false} />
            </mesh>
          ))}
          <Outlined enabled={() => fx.idle && !fx.peek}>
            <group {...clickable(open)}>
              {/* planchette, pince, liasse, stylo : modèle Gemini (la feuille imprimée est la nôtre) */}
              <ClipboardModel sheet={sheet} />
            </group>
          </Outlined>
          {/* lignes cliquables (gros plan seulement) */}
          {EVIDENCE.map((e, i) => {
            const y = -0.01 + H / 2 - ((ROW0 + i * ROW_H + ROW_H / 2 - 4) / PX) * H
            return (
              <mesh
                key={e.id}
                position={[0, y, 0.0055]}
                onPointerOver={(ev: ThreeEvent<PointerEvent>) => {
                  if (!reading()) return
                  ev.stopPropagation()
                  setHot(i)
                  onHover(e.id)
                  document.body.style.cursor = "pointer"
                }}
                onPointerOut={() => {
                  if (hot === i) setHot(null)
                  onHover(null)
                  document.body.style.cursor = ""
                }}
                onClick={(ev: ThreeEvent<MouseEvent>) => {
                  if (!reading() || ev.delta > 6) return
                  ev.stopPropagation()
                  onHover(null)
                  onPeek(null)
                  onSelect(e.id)
                }}
              >
                <planeGeometry args={[W - 0.02, (ROW_H / PX) * H * 0.96]} />
                <meshBasicMaterial color="#f5c518" transparent opacity={hot === i ? 0.22 : 0} depthWrite={false} />
              </mesh>
            )
          })}
        </group>
      </group>
    </group>
  )
}
