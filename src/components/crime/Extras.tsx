/* Objets « bonus » de la scène (easter eggs) : portemanteau avec trench
   en tissu simulé et chapeau, coffre-fort à code, traces visibles en UV,
   canard en plastique. Tout passe par eggs.ts (findEgg, fx). */
import { useEffect, useMemo, useRef, useState } from "react"
import { useFrame, type ThreeEvent } from "@react-three/fiber"
import { Select } from "@react-three/postprocessing"
import * as THREE from "three"
import { Box, Cyl, type V3 } from "./primitives"
import { findEgg, fx } from "./eggs"
import { anchorRef, WORK_LIGHT } from "./portals"
import { SafeBody, SafeDoor } from "./SafeShell"
import { coatParts, notePocket } from "./TrenchModel"
import { CoffeeMug, RubberDuck } from "./SmallProps"
import { UsbKeypad, UsbStick } from "./CaseProps"
import { FRAGMENTS, findFragment, setCase, useCase } from "./investigation"

export const MONO = "'IBM Plex Mono', ui-monospace, monospace"
export const SANS = "'IBM Plex Sans Condensed', 'Arial Narrow', sans-serif"

export function canvasTex(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) {
  const cv = document.createElement("canvas")
  cv.width = w
  cv.height = h
  draw(cv.getContext("2d")!)
  const t = new THREE.CanvasTexture(cv)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 4
  return t
}

/** Props d'un objet cliquable quand aucune pièce n'est ouverte */
/** on peut cliquer une pièce : aucune n'est ouverte, ou l'on regarde le bloqueur
    d'écriture (gros plan sur le bureau : ce qui est posé dessus reste cliquable) */
export const pickable = () => fx.idle && (!fx.peek || fx.peek === "kit")

export function clickable(onHit: (e: ThreeEvent<MouseEvent>) => void, enabled = pickable) {
  return {
    // pas de stopPropagation au survol : le contour jaune (Outlined) doit le recevoir
    onPointerOver: () => {
      if (!enabled()) return
      document.body.style.cursor = "pointer"
    },
    onPointerOut: () => {
      document.body.style.cursor = ""
    },
    onClick: (e: ThreeEvent<MouseEvent>) => {
      if (!enabled() || e.delta > 6) return
      e.stopPropagation()
      onHit(e)
    },
  }
}

/** Contour jaune au survol (comme les pièces du registre), quand enabled() */
export function Outlined({ enabled, children }: { enabled: () => boolean; children: React.ReactNode }) {
  const [hot, setHot] = useState(false)
  useFrame(() => {
    if (hot && !enabled()) setHot(false)
  })
  return (
    <Select enabled={hot}>
      <group onPointerOver={() => enabled() && setHot(true)} onPointerOut={() => setHot(false)}>
        {children}
      </group>
    </Select>
  )
}

/* ══════════════ Portemanteau, trench et chapeau ══════════════ */

/* ══ Trench 3D statique (low-poly, comme le reste du diorama) ══════════
   Repère : origine au col (sur la patère), +x = devant (vers la pièce),
   z = côtés, y vers le bas en négatif. */
/* Trench d'inspecteur pendu par le col (modèle conçu avec Gemini) : épaules
   qui tombent depuis la patère, plis souples plus marqués vers l'ourlet, coupe
   évasée et fente dans le dos, col rabattu, larges revers crantés, patte de
   tempête, ceinture à boucle et pans libres, épaulettes, manches à pattes,
   poches passepoilées en biais (la droite cache le billet). */
const HOOK = 0.15
const NOTE_W = 0.05
const NOTE_H = 0.068

type NotePose = { pos: THREE.Vector3; quat: THREE.Quaternion }

const UPV = new THREE.Vector3(0, 1, 0)
function Coat3D({ onPeek, note }: { onPeek: (id: string | null) => void; note: NotePose }) {
  const mats = useRef<THREE.MeshStandardMaterial[]>([])
  const hot = useRef(false)
  const parts = useMemo(() => coatParts(), [])
  useEffect(() => () => parts.forEach((p) => p.geo.dispose()), [parts])

  // pose du billet : derrière le rabat droit (vu de face), le haut dépasse
  useMemo(() => {
    const { p, n } = notePocket()
    note.quat.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3().crossVectors(UPV, n).normalize(), UPV, n))
    note.pos.copy(p).add(new THREE.Vector3(0, NOTE_H * 0.32, 0))
  }, [note])

  // survol : le tissu se réchauffe légèrement
  useFrame((_, dt) => {
    const e = hot.current && fx.idle && !fx.peek ? 0.14 : 0
    for (const m of mats.current) if (m) m.emissiveIntensity = THREE.MathUtils.damp(m.emissiveIntensity, e, 10, dt)
  })

  return (
    <group
      onPointerOver={() => {
        hot.current = true
        if (pickable()) document.body.style.cursor = "pointer"
      }}
      onPointerOut={() => {
        hot.current = false
        document.body.style.cursor = ""
      }}
      onClick={(e: ThreeEvent<MouseEvent>) => {
        if (!fx.idle || fx.peek || e.delta > 6) return
        e.stopPropagation()
        onPeek("coat")
      }}
    >
      {parts.map((part, i) => (
        <mesh key={i} geometry={part.geo} castShadow receiveShadow>
          <meshStandardMaterial
            ref={(m) => {
              if (m) mats.current[i] = m
            }}
            color={part.color}
            roughness={0.85}
            flatShading
            emissive="#ffd890"
            emissiveIntensity={0}
            side={THREE.DoubleSide}
          />
        </mesh>
      ))}
    </group>
  )
}

/* Billet glissé dans la poche droite. Le rabat est un morceau découpé de
   la même illustration, posé devant : il masque le bas du billet, qui a
   l'air rangé dans la poche. Le billet suit le tissu avec un léger retard
   (ressort). Clic : il sort et vient se placer devant nous, lisible ;
   nouveau clic (ou Échap) : il y retourne. */
function noteTexture(lang: "fr" | "en") {
  const cv = document.createElement("canvas")
  cv.width = 384
  cv.height = 522
  const c = cv.getContext("2d")!
  const tex = new THREE.CanvasTexture(cv)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 8
  const draw = () => {
    c.fillStyle = "#f2eee3"
    c.fillRect(0, 0, 384, 522)
    // pli au milieu, lignes du carnet
    c.fillStyle = "rgba(0,0,0,0.07)"
    c.fillRect(0, 260, 384, 3)
    c.strokeStyle = "rgba(60,90,160,0.22)"
    c.lineWidth = 2
    for (let y = 96; y < 522; y += 52) {
      c.beginPath()
      c.moveTo(22, y)
      c.lineTo(362, y)
      c.stroke()
    }
    c.fillStyle = "#22336e"
    c.font = `italic 400 50px 'IBM Plex Serif', Georgia, serif`
    // une seule question, écrite à la main sur les lignes du carnet
    const lines = lang === "fr" ? ["Il est", "quelle heure ?"] : ["What time", "is it?"]
    lines.forEach((l, i) => c.fillText(l, 30, 200 + i * 104))
    tex.needsUpdate = true
  }
  draw()
  document.fonts?.load("italic 400 50px 'IBM Plex Serif'").then(draw).catch(() => {})
  return tex
}

function CoatNote({ note, lang }: { note: NotePose; lang: "fr" | "en" }) {
  const tex = useMemo(() => noteTexture(lang), [lang])
  useEffect(() => () => tex.dispose(), [tex])
  const ref = useRef<THREE.Group>(null)
  const st = useMemo(
    () => ({
      p: new THREE.Vector3(0, -0.5, 0),
      v: new THREE.Vector3(),
      q: new THREE.Quaternion(),
      out: 0,
      read: new THREE.Vector3(),
      readQ: new THREE.Quaternion(),
      pq: new THREE.Quaternion(),
      fwd: new THREE.Vector3(),
      f: new THREE.Vector3(),
    }),
    []
  )
  useFrame(({ camera }, dt) => {
    const g = ref.current
    if (!g || !g.parent) return
    if (fx.noteOut && fx.peek !== "coat") fx.noteOut = false
    // ressort : le billet suit la poche avec un léger retard (il ballotte)
    // collé à sa poche : il bouge exactement avec le manteau
    st.p.copy(note.pos)
    st.q.copy(note.quat)
    // sortie de la poche : devant la caméra, face à nous
    st.out = THREE.MathUtils.clamp(st.out + (fx.noteOut ? dt : -dt) / 0.55, 0, 1)
    const e = st.out < 0.5 ? 4 * st.out ** 3 : 1 - Math.pow(-2 * st.out + 2, 3) / 2
    camera.getWorldDirection(st.fwd)
    st.read.copy(camera.position).addScaledVector(st.fwd, 0.42)
    g.parent.worldToLocal(st.read)
    g.parent.getWorldQuaternion(st.pq)
    st.readQ.copy(st.pq).invert().multiply(camera.quaternion)
    // d'abord il remonte hors de la poche, puis il vole vers nous
    const lift = Math.min(1, st.out / 0.3)
    st.f.set(0, NOTE_H * 0.75 * lift, 0).applyQuaternion(st.q)
    g.position.copy(st.p).add(st.f).lerp(st.read, e)
    g.quaternion.slerpQuaternions(st.q, st.readQ, e)
    g.scale.setScalar(1 + e * 1.6)
  })
  // clic ailleurs que sur le billet : on le range (on reste devant le manteau)
  const onNote = useRef(false)
  useEffect(() => {
    const on = () => {
      if (fx.noteOut && !onNote.current) fx.noteOut = false
      onNote.current = false
    }
    window.addEventListener("click", on)
    return () => window.removeEventListener("click", on)
  }, [])
  const can = () => fx.peek === "coat"
  return (
    <>
      <Outlined enabled={() => can() && !fx.noteOut}>
        <group
          ref={ref}
          {...clickable(() => {
            onNote.current = true
            fx.noteOut = !fx.noteOut
            if (fx.noteOut) findEgg("coat")
          }, can)}
        >
          <mesh castShadow>
            <planeGeometry args={[NOTE_W, NOTE_H]} />
            <meshStandardMaterial map={tex} roughness={0.9} side={THREE.DoubleSide} />
          </mesh>
        </group>
      </Outlined>
    </>
  )
}

function Hat() {
  const ref = useRef<THREE.Group>(null)
  const hop = useRef(-1)
  const want = useRef(false)
  useFrame(({ clock }) => {
    const g = ref.current
    if (!g) return
    if (want.current) {
      hop.current = clock.elapsedTime
      want.current = false
    }
    if (hop.current < 0) return
    const p = Math.min(1, (clock.elapsedTime - hop.current) / 0.9)
    g.position.y = 1.8 + Math.sin(p * Math.PI) * 0.28
    g.rotation.y = p * Math.PI * 2
    if (p >= 1) hop.current = -1
  })
  return (
    // posé de travers sur la boule, il penche vers la pièce comme s'il allait glisser
    <group ref={ref} position={[0.012, 1.79, 0]} rotation={[0, 0, -0.3]}>
      <group
        {...clickable(() => {
          want.current = true
          findEgg("hat")
        })}
      >
        <Cyl r={[0.068, 0.082]} h={0.1} color="#2d2622" rough={0.85} position={[0, 0.06, 0]} />
        <Cyl r={0.0835} h={0.022} color="#111" rough={0.6} position={[0, 0.022, 0]} />
        <Cyl r={0.16} h={0.008} color="#2d2622" rough={0.85} position={[0, 0.012, 0]} />
      </group>
    </group>
  )
}

/* Lumière douce sur le manteau pendant le gros plan (coin sombre) */
function CoatLight() {
  const l = useRef<THREE.PointLight>(null)
  useFrame((_, dt) => {
    if (l.current) l.current.intensity = THREE.MathUtils.damp(l.current.intensity, fx.peek === "coat" ? 1.4 : 0, 4, dt)
  })
  return <pointLight visible={false} userData={WORK_LIGHT} ref={l} position={[HOOK + 0.9, 1.45, 0.25]} color="#fff0dc" intensity={0} distance={2.2} decay={1.3} />
}

export function CoatRack({ position, rotation, onPeek, lang }: { position: V3; rotation: V3; onPeek: (id: string | null) => void; lang: "fr" | "en" }) {
  const note = useMemo<NotePose>(
    () => ({ pos: new THREE.Vector3(0, -0.5, 0), quat: new THREE.Quaternion() }),
    []
  )
  return (
    <group position={position} rotation={rotation}>
      <CoatLight />
      {/* gros plan : cadrage du devant du manteau */}
      <mesh ref={anchorRef("coat")} position={[HOOK + 0.15, 1.22, 0]} rotation={[0, Math.PI / 2, 0]} raycast={() => null}>
        <planeGeometry args={[0.1, 0.1]} />
        <meshBasicMaterial visible={false} />
      </mesh>
      <Outlined enabled={pickable}>
      <Cyl r={[0.17, 0.2]} h={0.04} color="#2a1c14" rough={0.6} position={[0, 0.02, 0]} />
      <Cyl r={0.022} h={1.82} color="#3a271a" rough={0.5} position={[0, 0.93, 0]} />
      <mesh position={[0, 1.85, 0]} castShadow>
        <sphereGeometry args={[0.035, 16, 12]} />
        <meshStandardMaterial color="#3a271a" roughness={0.5} />
      </mesh>
      {/* patères */}
      {[0, Math.PI].map((a) => (
        <group key={a} position={[0, 1.66, 0]} rotation={[0, a, 0]}>
          <Box size={[0.13, 0.016, 0.016]} color="#3a271a" rough={0.5} position={[0.06, 0.03, 0]} rotation={[0, 0, 0.5]} />
        </group>
      ))}
      {/* patère côté pièce : le manteau y pend par le col */}
      <group position={[HOOK, 1.66, 0]}>
        <Coat3D onPeek={onPeek} note={note} />
      </group>
      <Hat />
      </Outlined>
      {/* monté après le manteau : il lit la pose de la poche de l'image en cours */}
      <group position={[HOOK, 1.66, 0]}>
        <CoatNote note={note} lang={lang} />
      </group>
    </group>
  )
}

/* ══════════════ Coffre-fort à code ══════════════ */

const CODE = "0314"
const KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "C", "0", "OK"]

function keyTexture(label: string) {
  return canvasTex(64, 64, (c) => {
    c.fillStyle = "#1b1d21"
    c.fillRect(0, 0, 64, 64)
    c.fillStyle = label === "OK" ? "#7ee2a0" : label === "C" ? "#ff7a6a" : "#e8e8e8"
    c.font = `600 ${label.length > 1 ? 24 : 34}px ${MONO}`
    c.textAlign = "center"
    c.textBaseline = "middle"
    c.fillText(label, 32, 34)
  })
}

function flagTexture() {
  return canvasTex(512, 340, (c) => {
    c.fillStyle = "#efe7d2"
    c.fillRect(0, 0, 512, 340)
    c.strokeStyle = "#b8322a"
    c.lineWidth = 8
    c.strokeRect(10, 10, 492, 320)
    c.fillStyle = "#b8322a"
    c.font = `700 50px ${MONO}`
    c.fillText("FRAGMENT 1/3", 40, 96)
    c.fillStyle = "#1d1d1b"
    c.font = `600 52px ${MONO}`
    c.fillText(FRAGMENTS[0], 40, 186)
    c.font = `500 26px ${MONO}`
    c.fillStyle = "#6a655a"
    c.fillText("3 fragments → FLAG{…}", 40, 270)
  })
}

/* Face de la porte : vert bouteille, double filet doré, coins ornés */
function doorTexture(lang: "fr" | "en") {
  return canvasTex(512, 640, (c) => {
    c.fillStyle = "#22302a"
    c.fillRect(0, 0, 512, 640)
    // léger dégradé de laque
    const g = c.createLinearGradient(0, 0, 512, 640)
    g.addColorStop(0, "rgba(255,255,255,0.05)")
    g.addColorStop(1, "rgba(0,0,0,0.12)")
    c.fillStyle = g
    c.fillRect(0, 0, 512, 640)
    c.strokeStyle = "#c9a64a"
    c.lineWidth = 5
    c.strokeRect(34, 34, 444, 572)
    c.lineWidth = 2
    c.strokeRect(48, 48, 416, 544)
    // fleurons dans les coins
    c.fillStyle = "#c9a64a"
    for (const [x, y] of [
      [48, 48],
      [464, 48],
      [48, 592],
      [464, 592],
    ]) {
      c.beginPath()
      c.arc(x, y, 9, 0, Math.PI * 2)
      c.fill()
    }
    c.font = `600 30px ${SANS}`
    c.textAlign = "center"
    c.fillText("MB · 26", 256, 112)
    c.font = `500 15px ${MONO}`
    c.fillText(lang === "fr" ? "COFFRE  ·  CLASSE IV" : "SAFE  ·  CLASS IV", 256, 140)
  })
}

/* Coffre-fort (hors registre) : compact, arêtes arrondies, porte affleurante.
   Porte côté +x, charnières côté -z. Code : l'heure du crime. Une fois
   ouvert, la caméra plonge à l'intérieur. */
export function Safe({ position, onPeek, lang }: { position: V3; onPeek: (id: string | null) => void; lang: "fr" | "en" }) {
  const kase = useCase()
  const door = useRef<THREE.Group>(null)
  const glow = useRef<THREE.PointLight>(null)
  const face = useRef<THREE.PointLight>(null)
  const lever = useRef<THREE.Group>(null)
  const [entry, setEntry] = useState("")
  const [state, setState] = useState<"idle" | "err" | "open">("idle")
  const openT = useRef(0)
  const labels = useMemo(() => KEYS.map(keyTexture), [])
  const flag = useMemo(() => flagTexture(), [])
  const front = useMemo(() => doorTexture(lang), [lang])
  useEffect(() => () => front.dispose(), [front])
  const screen = useMemo(() => {
    const cv = document.createElement("canvas")
    cv.width = 256
    cv.height = 80
    const t = new THREE.CanvasTexture(cv)
    t.colorSpace = THREE.SRGBColorSpace
    return { cv, t }
  }, [])
  useEffect(() => {
    const c = screen.cv.getContext("2d")!
    c.fillStyle = "#06140c"
    c.fillRect(0, 0, 256, 80)
    c.font = `600 44px ${MONO}`
    c.textAlign = "center"
    c.textBaseline = "middle"
    c.fillStyle = state === "err" ? "#ff5a4a" : state === "open" ? "#7ee2a0" : "#9ff0b0"
    const txt =
      state === "err" ? (lang === "fr" ? "ERREUR" : "ERROR") : state === "open" ? (lang === "fr" ? "OUVERT" : "OPEN") : (entry + "____").slice(0, 4).split("").join(" ")
    c.fillText(txt, 128, 42)
    screen.t.needsUpdate = true
  }, [entry, state, screen, lang])
  useEffect(() => {
    if (state !== "err") return
    const id = window.setTimeout(() => {
      setState("idle")
      setEntry("")
    }, 900)
    return () => window.clearTimeout(id)
  }, [state])
  const openAt = useRef(-1)
  const diveTimer = useRef<number | undefined>(undefined)
  useEffect(() => () => window.clearTimeout(diveTimer.current), [])
  useFrame(({ clock }, dt) => {
    if (face.current) face.current.intensity = THREE.MathUtils.damp(face.current.intensity, fx.peek === "safe" ? 1.1 : 0, 4, dt)
    // ouverture en deux temps : le levier bascule, petite pause, puis la porte pivote
    if (state === "open" && openAt.current < 0) openAt.current = clock.elapsedTime
    const e = openAt.current < 0 ? 0 : clock.elapsedTime - openAt.current
    const leverP = Math.min(1, e / 0.45)
    const doorP = Math.min(1, Math.max(0, (e - 0.6) / 1.1))
    openT.current = doorP
    // au repos le levier est à l'horizontale (vers la droite) ; il bascule vers le bas
    if (lever.current) lever.current.rotation.x = (Math.PI / 2) * (1 - leverP) ** 3
    if (door.current) door.current.rotation.y = (doorP < 0.5 ? 4 * doorP ** 3 : 1 - (-2 * doorP + 2) ** 3 / 2) * 1.9
    if (glow.current) glow.current.intensity = THREE.MathUtils.damp(glow.current.intensity, state === "open" ? 0.35 : 0, 3, dt)
  })
  const press = (k: string) => {
    if (state === "open" || state === "err") return
    if (k === "C") return setEntry("")
    if (k === "OK") {
      if (entry === CODE) {
        setState("open")
        findEgg("safe")
        findFragment(0)
        // le levier bascule, la porte pivote, puis on plonge dans le coffre
        diveTimer.current = window.setTimeout(() => {
          if (fx.peek === "safe") onPeek("safe-in")
        }, 1900)
      } else setState("err")
      return
    }
    setEntry((v) => (v + k).slice(-4))
  }
  const peeking = () => fx.peek === "safe"
  const pressRef = useRef(press)
  pressRef.current = press
  useEffect(() => {
    const on = (e: Event) => pressRef.current((e as CustomEvent<string>).detail)
    window.addEventListener("mb:safe-key", on)
    return () => window.removeEventListener("mb:safe-key", on)
  }, [])
  const openRef = useRef(state)
  openRef.current = state

  const W = 0.5 // largeur (z)
  const H = 0.6 // hauteur
  const D = 0.46 // profondeur (x)
  const T = 0.045 // épaisseur des parois
  const F = 0.04 // hauteur des pieds
  const BRASS = { color: "#c9a64a", metalness: 0.85, roughness: 0.3 }
  const iy = F + T // plancher intérieur
  const ih = H - T * 2
  const dz = W - 0.012 // porte presque aussi large que la façade
  const inQuat = useMemo(() => {
    const a = 0.42
    return new THREE.Quaternion().setFromRotationMatrix(
      new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 0, -1), new THREE.Vector3(-Math.sin(a), Math.cos(a), 0), new THREE.Vector3(Math.cos(a), Math.sin(a), 0))
    )
  }, [])
  const toPeek = () => onPeek(openRef.current === "open" ? "safe-in" : "safe")
  return (
    <Outlined enabled={pickable}>
      <group position={position}>
        <group {...clickable(toPeek)}>
          {/* caisson (modèle Gemini) : parois, pieds, feutrine, charnières */}
          <SafeBody />
        </group>
        {/* clé USB et fiche du flag, posées sur la feutrine */}
        {/* clé USB : on la prend (enquête 26-MB), elle ira sur le bloqueur d'écriture */}
        {kase.usb === "none" && (
          <Outlined enabled={() => fx.peek === "safe-in"}>
            <group
              {...clickable(
                () =>
                  setCase(
                    { usb: "held" },
                    {
                      title: { fr: "Clé USB saisie", en: "USB key seized" },
                      text: {
                        fr: "Une preuve numérique ne s'ouvre jamais telle quelle : branchez-la sur le bloqueur d'écriture du bureau.",
                        en: "Digital evidence is never opened as is: plug it into the write-blocker on the desk.",
                      },
                    }
                  ),
                () => fx.peek === "safe-in"
              )}
            >
              <UsbStick position={[0.05, iy + 0.013, -0.12]} rotation={[0, 0.4, 0]}>
                <UsbKeypad />
              </UsbStick>
            </group>
          </Outlined>
        )}
        <group position={[0.02, iy + 0.058, 0.04]} rotation={[0, Math.PI / 2, 0]} {...clickable(() => findEgg("safe"), () => state === "open")}>
          <mesh rotation={[-0.5, 0, 0]}>
            <planeGeometry args={[0.2, 0.133]} />
            <meshStandardMaterial map={flag} color="#d6cfbf" roughness={0.95} side={THREE.DoubleSide} />
          </mesh>
        </group>
        <pointLight visible={false} userData={WORK_LIGHT} ref={glow} position={[-0.02, iy + ih * 0.8, 0]} color="#ffd9a0" intensity={0} distance={0.7} decay={1.6} />
        <pointLight visible={false} userData={WORK_LIGHT} ref={face} position={[0.95, F + H * 0.75, 0.15]} color="#fff1dc" intensity={0} distance={1.8} decay={1.4} />
        {/* gros plans : la porte, puis l'intérieur */}
        <mesh ref={anchorRef("safe")} position={[D / 2 + 0.03, F + H / 2, 0]} rotation={[0, Math.PI / 2, 0]} raycast={() => null}>
          <planeGeometry args={[0.1, 0.1]} />
          <meshBasicMaterial visible={false} />
        </mesh>
        <mesh ref={anchorRef("safe-in")} position={[0.04, iy + 0.11, 0]} quaternion={inQuat} raycast={() => null}>
          <planeGeometry args={[0.1, 0.1]} />
          <meshBasicMaterial visible={false} />
        </mesh>

        {/* porte affleurante : charnières côté -z */}
        <group ref={door} position={[D / 2, F + H / 2, -W / 2 + 0.006]}>
          <group {...clickable(toPeek)}>
            <SafeDoor />
            {/* laque à filets dorés */}
            <mesh position={[0.0355, 0, dz / 2]} rotation={[0, Math.PI / 2, 0]}>
              <planeGeometry args={[dz - 0.02, H - 0.03]} />
              <meshStandardMaterial map={front} metalness={0.35} roughness={0.4} />
            </mesh>
            {/* poignée au centre : levier qui pend, il pivote d'un quart de tour avant l'ouverture */}
            <group position={[0.036, -0.02, dz * 0.42]}>
              <mesh rotation={[0, 0, Math.PI / 2]}>
                <cylinderGeometry args={[0.03, 0.03, 0.008, 20]} />
                <meshStandardMaterial {...BRASS} />
              </mesh>
              <group ref={lever} position={[0.016, 0, 0]} rotation={[Math.PI / 2, 0, 0]}>
                <mesh rotation={[0, 0, Math.PI / 2]}>
                  <cylinderGeometry args={[0.015, 0.015, 0.024, 14]} />
                  <meshStandardMaterial {...BRASS} />
                </mesh>
                <mesh position={[0, -0.055, 0]}>
                  <cylinderGeometry args={[0.009, 0.007, 0.1, 10]} />
                  <meshStandardMaterial {...BRASS} />
                </mesh>
                <mesh position={[0, -0.108, 0]}>
                  <sphereGeometry args={[0.014, 12, 10]} />
                  <meshStandardMaterial {...BRASS} />
                </mesh>
              </group>
            </group>
            {/* entrée de serrure, sous le clavier */}
            <mesh position={[0.037, -0.175, dz * 0.7]} rotation={[0, Math.PI / 2, 0]}>
              <circleGeometry args={[0.015, 16]} />
              <meshStandardMaterial {...BRASS} />
            </mesh>
            <Box size={[0.003, 0.015, 0.005]} color="#111" position={[0.0385, -0.177, dz * 0.7]} />
          </group>
          {/* petit clavier encastré */}
          <Box size={[0.008, 0.25, 0.14]} color="#121416" rough={0.5} position={[0.039, -0.005, dz * 0.7]} />
          <mesh position={[0.0436, 0.085, dz * 0.7]} rotation={[0, Math.PI / 2, 0]}>
            <planeGeometry args={[0.11, 0.034]} />
            <meshStandardMaterial map={screen.t} emissiveMap={screen.t} emissive="#ffffff" emissiveIntensity={0.9} toneMapped={false} />
          </mesh>
          {KEYS.map((k, i) => {
            const col = i % 3
            const row = Math.floor(i / 3)
            return (
              <mesh
                key={k}
                position={[0.0437, 0.035 - row * 0.037, dz * 0.7 + 0.036 - col * 0.036]}
                rotation={[0, Math.PI / 2, 0]}
                {...clickable(() => press(k), peeking)}
              >
                <planeGeometry args={[0.028, 0.028]} />
                <meshStandardMaterial map={labels[i]} roughness={0.5} />
              </mesh>
            )
          })}
          {/* traces de doigts sur les touches usées : visibles seulement en UV */}
          {["0", "1", "3", "4"].map((k) => {
            const i = KEYS.indexOf(k)
            return (
              <UvDecal
                key={k}
                kind="finger"
                size={[0.026, 0.026]}
                position={[0.045, 0.035 - Math.floor(i / 3) * 0.037, dz * 0.7 + 0.036 - (i % 3) * 0.036]}
                rotation={[0, Math.PI / 2, 0]}
              />
            )
          })}
        </group>
      </group>
    </Outlined>
  )
}

/* ══════════════ Traces visibles en UV ══════════════ */

const uvUniforms = {
  uSpot: { value: new THREE.Vector3() },
  uOn: { value: 0 },
}

type UvKind = "shoe" | "finger" | "hand" | "text"
const uvTextures: Record<string, THREE.Texture> = {}
function uvTexture(kind: UvKind, text = "") {
  const key = kind + text
  if (uvTextures[key]) return uvTextures[key]
  const t =
    kind === "shoe"
      ? canvasTex(96, 256, (c) => {
          c.fillStyle = "#fff"
          c.beginPath()
          c.ellipse(48, 78, 38, 70, 0, 0, Math.PI * 2)
          c.fill()
          c.beginPath()
          c.ellipse(48, 200, 30, 44, 0, 0, Math.PI * 2)
          c.fill()
          // crampons de la semelle
          c.globalCompositeOperation = "destination-out"
          for (let y = 20; y < 250; y += 14) c.fillRect(10, y, 76, 5)
        })
      : kind === "hand"
        ? canvasTex(160, 210, (c) => {
            c.fillStyle = "#fff"
            // paume
            c.beginPath()
            c.ellipse(80, 150, 46, 52, 0, 0, Math.PI * 2)
            c.fill()
            // doigts + pouce
            const f: [number, number, number, number][] = [
              [42, 70, 11, 34],
              [66, 52, 11, 40],
              [92, 54, 11, 39],
              [116, 72, 10, 32],
            ]
            for (const [x, y, rx, ry] of f) {
              c.beginPath()
              c.ellipse(x, y, rx, ry, (x - 80) * 0.004, 0, Math.PI * 2)
              c.fill()
            }
            c.beginPath()
            c.ellipse(132, 138, 12, 30, -0.7, 0, Math.PI * 2)
            c.fill()
            // texture de la peau (crêtes) : trace partielle, plus réaliste
            c.globalCompositeOperation = "destination-out"
            for (let i = 0; i < 260; i++) {
              c.fillStyle = `rgba(0,0,0,${0.3 + Math.random() * 0.5})`
              c.fillRect(Math.random() * 160, Math.random() * 210, 3 + Math.random() * 8, 2)
            }
          })
        : kind === "finger"
        ? canvasTex(64, 64, (c) => {
            c.strokeStyle = "#fff"
            c.lineWidth = 2
            for (let r = 4; r < 26; r += 4) {
              c.beginPath()
              c.ellipse(32, 34, r * 0.8, r, 0.2, 0, Math.PI * 2)
              c.stroke()
            }
          })
        : canvasTex(1024, 160, (c) => {
              c.fillStyle = "#fff"
              c.font = `600 84px ${SANS}`
              c.fillText(text, 20, 110)
            })
  uvTextures[key] = t
  return t
}

function uvMaterial(map: THREE.Texture, color = "#7dffcf") {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
    uniforms: { map: { value: map }, uColor: { value: new THREE.Color(color) }, uSpot: uvUniforms.uSpot, uOn: uvUniforms.uOn },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vWorld;
      void main() {
        vUv = uv;
        vec4 w = modelMatrix * vec4(position, 1.0);
        vWorld = w.xyz;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D map;
      uniform vec3 uColor;
      uniform vec3 uSpot;
      uniform float uOn;
      varying vec2 vUv;
      varying vec3 vWorld;
      void main() {
        float a = texture2D(map, vUv).a;
        float m = smoothstep(0.95, 0.25, distance(vWorld, uSpot));
        gl_FragColor = vec4(uColor * a * m * uOn * 1.4, 1.0);
      }`,
  })
}

export function UvDecal({ kind, text, size, position, rotation }: { kind: UvKind; text?: string; size: [number, number]; position: V3; rotation: V3 }) {
  const mat = useMemo(() => uvMaterial(uvTexture(kind, text), kind === "finger" ? "#a8ffe0" : "#7dffcf"), [kind, text])
  useEffect(() => () => mat.dispose(), [mat])
  return (
    <mesh position={position} rotation={rotation} material={mat} raycast={() => null} renderOrder={2}>
      <planeGeometry args={size} />
    </mesh>
  )
}

/** Pilote : allume les traces quand la lampe est en UV, suit le point visé */
export function UvTraces() {
  useFrame((_, dt) => {
    uvUniforms.uOn.value = THREE.MathUtils.damp(uvUniforms.uOn.value, fx.uv ? 1 : 0, 6, dt)
    uvUniforms.uSpot.value.set(fx.spot.x, fx.spot.y, fx.spot.z)
  })
  // traces de pas : de la fenêtre jusqu'au coffre puis vers le bureau
  const steps = useMemo(() => {
    const pts: [number, number][] = [
      [-2.75, 0.6],
      [-2.45, 1.0],
      [-2.2, 1.35],
      [-1.85, 1.0],
      [-1.55, 0.55],
      [-1.25, 0.05],
      [-0.95, -0.45],
      [-0.7, -0.95],
      [-0.45, -1.45],
    ]
    return pts.map(([x, z], i) => {
      const [nx, nz] = pts[Math.min(i + 1, pts.length - 1)]
      const [px, pz] = pts[Math.max(i - 1, 0)]
      const ang = Math.atan2(nx - px, nz - pz)
      const side = i % 2 ? 1 : -1
      return { x: x + Math.cos(ang) * 0.07 * side, z: z - Math.sin(ang) * 0.07 * side, ang }
    })
  }, [])
  return (
    <group>
      {steps.map((s, i) => (
        <UvDecal key={i} kind="shoe" size={[0.1, 0.27]} position={[s.x, 0.004, s.z]} rotation={[-Math.PI / 2, 0, s.ang]} />
      ))}
      {/* mains plaquées sous la fenêtre (mur de gauche) : quelqu'un est entré par là */}
      {/* une main gauche, une main droite (miroir), doigts vers le rebord */}
      {(
        [
          [0.98, 0.94, -0.12, 1],
          [0.3, 0.95, 0.14, -1],
        ] as const
      ).map(([z, y, r, flip], i) => (
        <UvDecal key={`h${i}`} kind="hand" size={[0.16 * flip, 0.21]} position={[-2.985, y, z]} rotation={[0, Math.PI / 2, r]} />
      ))}
    </group>
  )
}

/* ══════════════ Canard en plastique ══════════════ */

export function Duck({ position, rotation }: { position: V3; rotation: V3 }) {
  const ref = useRef<THREE.Group>(null)
  const hop = useRef(-1)
  const want = useRef(false)
  useFrame(({ clock }) => {
    const g = ref.current
    if (!g) return
    if (want.current) {
      hop.current = clock.elapsedTime
      want.current = false
    }
    if (hop.current < 0) return
    const p = Math.min(1, (clock.elapsedTime - hop.current) / 0.6)
    g.position.y = position[1] + Math.sin(p * Math.PI) * 0.12
    g.scale.setScalar(1 + Math.sin(p * Math.PI * 2) * 0.12)
    if (p >= 1) hop.current = -1
  })
  return (
    <group
      ref={ref}
      position={position}
      rotation={rotation}
      {...clickable(() => {
        want.current = true
        findEgg("duck")
      })}
    >
      <RubberDuck />
    </group>
  )
}

/* ══════════════ Tasse (avec un reste de vapeur au clic) ══════════════ */

export function Mug({ position }: { position: V3 }) {
  const puffs = useRef<THREE.Group>(null)
  const start = useRef(-1)
  const want = useRef(false)
  useFrame(({ clock }) => {
    const g = puffs.current
    if (!g) return
    if (want.current) {
      start.current = clock.elapsedTime
      want.current = false
    }
    const e = start.current < 0 ? 9 : clock.elapsedTime - start.current
    g.children.forEach((c, i) => {
      const p = (e - i * 0.18) / 1.6
      const on = p > 0 && p < 1
      c.visible = on
      if (!on) return
      c.position.set(Math.sin(p * 6 + i) * 0.015, 0.12 + p * 0.22, Math.cos(p * 5 + i) * 0.012)
      c.scale.setScalar(0.6 + p * 1.4)
      ;((c as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = 0.35 * Math.sin(p * Math.PI)
    })
  })
  return (
    <group
      position={position}
      {...clickable(() => {
        want.current = true
        findEgg("mug")
      })}
    >
      <CoffeeMug />
      <group ref={puffs}>
        {[0, 1, 2, 3, 4].map((i) => (
          <mesh key={i} visible={false} raycast={() => null}>
            <sphereGeometry args={[0.02, 10, 8]} />
            <meshBasicMaterial color="#ffffff" transparent opacity={0} depthWrite={false} />
          </mesh>
        ))}
      </group>
    </group>
  )
}
