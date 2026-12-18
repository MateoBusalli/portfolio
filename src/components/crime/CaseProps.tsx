/* Pièces 3D de l'enquête 26-MB (voir investigation.ts) :
   - AcqScreen : l'acquisition de la clé USB jouée sur l'écran du portable
   - UsbStick : la clé, dans le coffre puis branchée au bloqueur
   - DeskDrawer : tiroir du haut du bureau, cadenas à 4 molettes, carnet du fragment 3 */
import { useContext, useEffect, useMemo, useRef, useState } from "react"
import { useFrame, type ThreeEvent } from "@react-three/fiber"
import * as THREE from "three"
import { useI18n } from "@/context/i18n"
import { Ctx } from "./primitives"
import { fx, powerOff } from "./eggs"
import { anchorRef } from "./portals"
import { clickable, MONO, Outlined, SANS } from "./Extras"
import { DrawerContents } from "./DrawerModels"
import { LockHousing, LockWheel } from "./SmallProps"
import { ACQ_MS, DRAWER_CODE, FRAGMENTS, IMAGE_HASH, acq, caseState, findFragment, setCase, useCase } from "./investigation"

export { UsbStick } from "./DrawerModels"

/* ─── Écran d'acquisition (collé sur l'écran du portable) ─── */
type Line = { at: number; text: string; color?: string }

export function AcqScreen({ w, h, position }: { w: number; h: number; position: [number, number, number] }) {
  const { lang } = useI18n()
  const state = useCase()
  const mesh = useRef<THREE.Mesh>(null)
  const { cv, tex } = useMemo(() => {
    const cv = document.createElement("canvas")
    cv.width = 1024
    cv.height = 640
    const tex = new THREE.CanvasTexture(cv)
    tex.colorSpace = THREE.SRGBColorSpace
    return { cv, tex }
  }, [])
  useEffect(() => () => tex.dispose(), [tex])
  const fr = lang === "fr"
  const lines = useMemo<Line[]>(
    () => [
      { at: 0, text: "analyste@dfir:~$ lsusb", color: "#9fe6b0" },
      { at: 500, text: "  Bus 002 Dev 007: USB Mass Storage  [WRITE-BLOCKED]" },
      { at: 1000, text: "analyste@dfir:~$ dc3dd if=/dev/sdc of=usb.img hash=sha256", color: "#9fe6b0" },
      { at: -1, text: "progress" },
      { at: 4400, text: `  sha256 ${IMAGE_HASH.slice(0, 32)}` },
      { at: 4400, text: `         ${IMAGE_HASH.slice(32)}   ${fr ? "OK, image vérifiée" : "OK, image verified"}`, color: "#7bd88f" },
      { at: 4900, text: "analyste@dfir:~$ fls -rd usb.img", color: "#9fe6b0" },
      { at: 5500, text: `  r/r * 14:  note_tiroir.txt   (${fr ? "effacé" : "deleted"})`, color: "#ffb454" },
      { at: 6200, text: "analyste@dfir:~$ icat usb.img 14", color: "#9fe6b0" },
      { at: 7000, text: `  ── ${fr ? "fichier récupéré" : "file recovered"} ──`, color: "#9aa3ad" },
      { at: 7300, text: `  ${fr ? "fragment 2/3" : "fragment 2/3"} : ${FRAGMENTS[1]}`, color: "#f5c518" },
      { at: 7800, text: fr ? "  « Le double est dans le tiroir du bureau." : "  “The spare is in the desk drawer.", color: "#e8e6e1" },
      { at: 7800, text: fr ? "    Le code est sur le tableau, invisible à l'œil nu. »" : "   The code is on the board, invisible to the naked eye.”", color: "#e8e6e1" },
    ],
    [fr]
  )
  const last = useRef(-1)
  useFrame(() => {
    const m = mesh.current
    if (!m) return
    const on = state.usb === "plugged" && !powerOff()
    // visibilité portée par le matériau : celle de l'objet appartient à l'intro (Drop)
    ;(m.material as THREE.Material).visible = on
    if (!on) return
    // rechargement de page : l'acquisition est déjà faite, on montre le résultat
    const e = acq.at < 0 ? ACQ_MS + 1000 : performance.now() - acq.at
    const fresh = e >= 7300 && !state.frags[1] ? caseState() : null
    if (fresh && fresh.usb === "plugged" && !fresh.frags[1])
      findFragment(1, {
        title: { fr: "Fichier effacé récupéré", en: "Deleted file recovered" },
        text: {
          fr: `Fragment 2/3 : ${FRAGMENTS[1]}. La note parle du tiroir du bureau, et d'un code qu'on ne voit pas à l'œil nu.`,
          en: `Fragment 2/3: ${FRAGMENTS[1]}. The note points to the desk drawer, and a code you can't see with the naked eye.`,
        },
      })
    // 10 images/s pendant l'animation, puis 2/s (curseur qui clignote)
    const step = e < ACQ_MS + 500 ? Math.floor(e / 100) : 100000 + Math.floor(performance.now() / 500)
    if (step === last.current) return
    last.current = step
    const c = cv.getContext("2d")!
    c.fillStyle = "#07090c"
    c.fillRect(0, 0, 1024, 640)
    c.fillStyle = "#151a22"
    c.fillRect(0, 0, 1024, 44)
    c.fillStyle = "#e8e6e1"
    c.font = `600 22px ${SANS}`
    c.fillText(fr ? "Acquisition · scellé 26-MB-07 (clé USB)" : "Acquisition · exhibit 26-MB-07 (USB key)", 24, 30)
    c.fillStyle = "#f5c518"
    c.font = `600 16px ${MONO}`
    c.fillText("READ ONLY", 880, 29)
    c.font = `500 25px ${MONO}`
    let y = 88
    for (const l of lines) {
      if (l.at === -1) {
        // barre de progression de dc3dd
        if (e < 1300) continue
        const p = Math.min(1, (e - 1300) / 2900)
        const bar = 24
        const n = Math.round(p * bar)
        c.fillStyle = "#f5c518"
        c.fillText(`  [${"#".repeat(n)}${".".repeat(bar - n)}] ${String(Math.round(p * 100)).padStart(3, " ")} %  ${(p * 16).toFixed(1)}/16 GB`, 24, y)
        y += 38
        continue
      }
      if (e < l.at) continue
      c.fillStyle = l.color ?? "#c9d1d9"
      c.fillText(l.text, 24, y)
      y += 38
    }
    // curseur clignotant
    if (Math.floor(e / 500) % 2 === 0) {
      c.fillStyle = "#9fe6b0"
      c.fillRect(24, y - 20, 12, 24)
    }
    tex.needsUpdate = true
  })
  return (
    <mesh ref={mesh} position={position} raycast={() => null}>
      <planeGeometry args={[w, h]} />
      <meshBasicMaterial map={tex} toneMapped={false} visible={false} />
    </mesh>
  )
}

/* ─── Tiroir du bureau à cadenas ─── */
function digitsTexture() {
  // molette : chiffres 0-9 sur la circonférence (u), couchés pour être droits une fois enroulés
  const cv = document.createElement("canvas")
  cv.width = 640
  cv.height = 64
  const c = cv.getContext("2d")!
  c.fillStyle = "#c9a64a"
  c.fillRect(0, 0, 640, 64)
  c.fillStyle = "#1b1408"
  c.font = `700 46px ${MONO}`
  c.textAlign = "center"
  c.textBaseline = "middle"
  for (let d = 0; d < 10; d++) {
    c.save()
    c.translate(64 * d + 32, 32)
    c.rotate(Math.PI / 2)
    c.fillText(String(d), 0, 2)
    c.restore()
    c.fillStyle = "rgba(0,0,0,0.25)"
    c.fillRect(64 * d, 0, 2, 64)
    c.fillStyle = "#1b1408"
  }
  const t = new THREE.CanvasTexture(cv)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

function notebookTexture(fr: boolean) {
  const cv = document.createElement("canvas")
  cv.width = 768
  cv.height = 512
  const c = cv.getContext("2d")!
  c.fillStyle = "#efe9da"
  c.fillRect(0, 0, 768, 512)
  c.strokeStyle = "rgba(60,90,160,0.25)"
  c.lineWidth = 2
  for (let y = 70; y < 512; y += 34) {
    c.beginPath()
    c.moveTo(0, y)
    c.lineTo(768, y)
    c.stroke()
  }
  // pli central
  c.fillStyle = "rgba(0,0,0,0.12)"
  c.fillRect(380, 0, 8, 512)
  c.fillStyle = "#1f2a44"
  c.font = `italic 30px Georgia, serif`
  c.fillText(fr ? "Double des clés : ok." : "Spare keys: done.", 30, 130)
  c.fillText(fr ? "Hôtel Lutetia, ch. 26" : "Hotel Lutetia, rm 26", 30, 198)
  c.fillText(fr ? "Ne rien laisser au bureau…" : "Leave nothing at the office…", 30, 266)
  c.fillStyle = "#b8322a"
  c.font = `700 30px ${MONO}`
  c.fillText(fr ? "FRAGMENT 3/3" : "FRAGMENT 3/3", 410, 130)
  c.fillStyle = "#1d1d1b"
  c.font = `600 34px ${MONO}`
  c.fillText(FRAGMENTS[2], 410, 190)
  c.font = `italic 26px Georgia, serif`
  c.fillStyle = "#1f2a44"
  c.fillText(fr ? "3 fragments → FLAG{…}" : "3 fragments → FLAG{…}", 410, 266)
  c.fillText(fr ? "terminal : submit" : "terminal: submit", 410, 312)
  const t = new THREE.CanvasTexture(cv)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 4
  return t
}

export function DeskDrawer({
  onPeek,
  wood,
  brass,
  inner,
}: {
  onPeek: (id: string | null) => void
  wood: THREE.Material
  brass: THREE.Material
  inner: THREE.Material
}) {
  const { lang } = useI18n()
  const { reduced } = useContext(Ctx)
  const state = useCase()
  const slide = useRef<THREE.Group>(null)
  const lamp = useRef<THREE.PointLight>(null)
  const openT = useRef(state.drawer ? 1 : 0)
  const openV = useRef(0)
  const wheels = useRef<(THREE.Group | null)[]>([])
  const angles = useRef([0, 0, 0, 0])
  const [digits, setDigits] = useState([0, 0, 0, 0])
  const digitTex = useMemo(digitsTexture, [])
  const book = useMemo(() => notebookTexture(lang === "fr"), [lang])
  useEffect(() => () => digitTex.dispose(), [digitTex])
  useEffect(() => () => book.dispose(), [book])
  const inDrawer = () => fx.peek === "drawer"

  useFrame((_, dt) => {
    // petite lumière de lecture en gros plan (toujours montée, éteinte sinon)
    if (lamp.current) lamp.current.intensity = THREE.MathUtils.damp(lamp.current.intensity, inDrawer() ? 0.9 : 0, 4, dt)
    // molettes : chaque cran tourne d'un dixième de tour (le chiffre d face devant)
    const shown = state.drawer ? DRAWER_CODE.split("").map(Number) : digits
    shown.forEach((d, k) => {
      // tiroir ouvert : la caméra plonge d'en haut, les chiffres se tournent vers elle
      const want = (2 * Math.PI * (d + 0.5)) / 10 - (state.drawer ? 1.0 : 0)
      let cur = angles.current[k]
      const diff = Math.atan2(Math.sin(want - cur), Math.cos(want - cur))
      cur = reduced ? cur + diff : cur + diff * (1 - Math.exp(-14 * dt))
      angles.current[k] = cur
      const g = wheels.current[k]
      if (g) g.rotation.x = cur
    })
    // le tiroir coulisse avec un petit rebond une fois le cadenas ouvert
    const goal = state.drawer ? 1 : 0
    if (reduced) openT.current = goal
    else {
      const h = Math.min(dt, 1 / 30)
      openV.current += ((goal - openT.current) * 60 - openV.current * 10) * h
      openT.current += openV.current * h
    }
    if (slide.current) slide.current.position.z = openT.current * 0.3
    const fresh = state.drawer && openT.current > 0.85 && !state.frags[2] ? caseState() : null
    if (fresh && fresh.drawer && !fresh.frags[2])
      findFragment(2, {
        title: { fr: "Le tiroir du bureau", en: "The desk drawer" },
        text: {
          fr: `Fragment 3/3 : ${FRAGMENTS[2]}. Assemblez les trois en FLAG{…} et tapez « submit FLAG{…} » dans le terminal du portable.`,
          en: `Fragment 3/3: ${FRAGMENTS[2]}. Join all three as FLAG{…} and type “submit FLAG{…}” in the laptop terminal.`,
        },
      })
  })

  const turn = (k: number) => {
    if (state.drawer) return
    const next = digits.map((d, i) => (i === k ? (d + 1) % 10 : d))
    setDigits(next)
    if (next.join("") === DRAWER_CODE)
      setCase(
        { drawer: true },
        {
          title: { fr: "Cadenas ouvert", en: "Padlock open" },
          text: { fr: "Le code était écrit à l'encre invisible sur le bureau. Le tiroir s'ouvre.", en: "The code was written in invisible ink on the desk. The drawer slides open." },
        }
      )
  }

  return (
    <group position={[0.935, 0.638, 0.392]}>
      {/* gros plan : vue plongeante sur la façade et l'intérieur du tiroir ouvert */}
      {/* fermé : de face sur le cadenas (le plateau du bureau déborde au-dessus) ;
          ouvert : vue plongeante sur le contenu du tiroir sorti */}
      <mesh
        ref={anchorRef("drawer")}
        position={state.drawer ? [0, -0.05, 0.2] : [0.06, 0, 0.03]}
        rotation={[state.drawer ? -1.0 : -0.22, 0, 0]}
        raycast={() => null}
      >
        <planeGeometry args={[0.1, 0.1]} />
        <meshBasicMaterial visible={false} />
      </mesh>
      <pointLight ref={lamp} position={[0.05, 0.3, 0.45]} color="#fff1dc" intensity={0} distance={1.4} decay={1.4} />
      <group ref={slide}>
        <Outlined enabled={() => fx.idle && !fx.peek}>
          <group {...clickable(() => onPeek("drawer"))}>
            {/* façade + poignée */}
            <mesh material={wood} scale={[0.472, 0.148, 0.018]} castShadow receiveShadow>
              <boxGeometry />
            </mesh>
            <mesh material={brass} position={[0, 0, 0.023]} scale={[0.155, 0.01, 0.01]} castShadow>
              <boxGeometry />
            </mesh>
            {[-0.062, 0.062].map((dx) => (
              <mesh key={dx} material={brass} position={[dx, 0, 0.015]} scale={[0.01, 0.01, 0.016]}>
                <boxGeometry />
              </mesh>
            ))}
            {/* caisson du tiroir (caché dans le meuble tant qu'il est fermé) */}
            <mesh material={inner} position={[0, -0.062, -0.26]} scale={[0.44, 0.008, 0.5]} receiveShadow>
              <boxGeometry />
            </mesh>
            {[-1, 1].map((k) => (
              <mesh key={k} material={inner} position={[k * 0.216, -0.012, -0.26]} scale={[0.008, 0.1, 0.5]} receiveShadow>
                <boxGeometry />
              </mesh>
            ))}
            <mesh material={inner} position={[0, -0.012, -0.508]} scale={[0.44, 0.1, 0.008]}>
              <boxGeometry />
            </mesh>
          </group>
        </Outlined>

        {/* cadenas à molettes encastré, à droite de la poignée */}
        <group position={[0.165, 0, 0.01]}>
          <LockHousing />
          {[0, 1, 2, 3].map((k) => (
            <group
              key={k}
              ref={(g) => {
                wheels.current[k] = g
              }}
              position={[(k - 1.5) * 0.016, 0, 0.004]}
              onPointerOver={() => {
                if (inDrawer() && !state.drawer) document.body.style.cursor = "pointer"
              }}
              onPointerOut={() => {
                document.body.style.cursor = ""
              }}
              onClick={(e: ThreeEvent<MouseEvent>) => {
                if (!inDrawer() || e.delta > 6) return
                e.stopPropagation()
                turn(k)
              }}
            >
              <LockWheel map={digitTex} />
            </group>
          ))}
        </group>

        {/* contenu (modèle Gemini) : carnet du fragment 3, téléphone jetable, reçu d'hôtel… */}
        <group position={[0, -0.058, -0.01]}>
          <DrawerContents notebookPage={book} />
        </group>
      </group>
    </group>
  )
}
