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
import { anchorRef, ReplicaCtx, WORK_LIGHT } from "./portals"
import { clickable, MONO, Outlined, pickable, SANS } from "./Extras"
import { DrawerContents, KeyRing } from "./DrawerModels"
import { LockHousing, LockWheel } from "./SmallProps"
import { ACQ_MS, DRAWER_CODE, FRAGMENTS, IMAGE_HASH, USB_PIN, acq, caseState, findFragment, setCase, useCase } from "./investigation"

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
      { at: 500, text: `  Bus 002 Dev 007: SecureKey 3NX  [${fr ? "DÉVERROUILLÉE" : "UNLOCKED"} · WRITE-BLOCKED]` },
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
      { at: 7800, text: fr ? `    Cadenas : ${DRAWER_CODE}. Efface ce fichier. »` : `   Padlock: ${DRAWER_CODE}. Delete this file.”`, color: "#e8e6e1" },
    ],
    [fr]
  )
  // clé branchée mais chiffrée : le volume ne se lit pas tant que le PIN n'est pas tapé
  const locked = useMemo<Line[]>(
    () => [
      { at: 0, text: "analyste@dfir:~$ lsusb", color: "#9fe6b0" },
      { at: 0, text: `  Bus 002 Dev 007: SecureKey 3NX  [${fr ? "VERROUILLÉE" : "LOCKED"} · WRITE-BLOCKED]` },
      { at: 0, text: "analyste@dfir:~$ dc3dd if=/dev/sdc of=usb.img hash=sha256", color: "#9fe6b0" },
      { at: 0, text: "  dc3dd: /dev/sdc: No medium found", color: "#ff6b5a" },
      { at: 0, text: fr ? "  ! chiffrement matériel AES-256 : clé verrouillée" : "  ! AES-256 hardware encryption: key is locked", color: "#ffb454" },
      { at: 0, text: fr ? "  ! PIN à saisir sur le clavier de la clé" : "  ! PIN must be entered on the key's own keypad", color: "#ffb454" },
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
    const e = !state.unlocked ? 0 : acq.at < 0 ? ACQ_MS + 1000 : performance.now() - acq.at
    const fresh = state.unlocked && e >= 7300 && !state.frags[1] ? caseState() : null
    if (fresh && fresh.usb === "plugged" && !fresh.frags[1])
      findFragment(1, {
        title: { fr: "Fichier effacé récupéré", en: "Deleted file recovered" },
        text: {
          fr: `Fragment 2/3 : ${FRAGMENTS[1]}. La note donne le code du tiroir du bureau.`,
          en: `Fragment 2/3: ${FRAGMENTS[1]}. The note gives the desk drawer's code.`,
        },
      })
    // 10 images/s pendant l'animation, puis 2/s (curseur qui clignote)
    const step = state.unlocked && e < ACQ_MS + 500 ? Math.floor(e / 100) : 100000 + Math.floor(performance.now() / 500) + (state.unlocked ? 0 : 1e9)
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
    const blink = state.unlocked ? e : performance.now()
    for (const l of state.unlocked ? lines : locked) {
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
    if (Math.floor(blink / 500) % 2 === 0) {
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
  const replica = useContext(ReplicaCtx)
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
    const fresh = !replica && state.drawer && openT.current > 0.85 && !state.frags[2] ? caseState() : null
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
          text: { fr: "Le code venait du fichier effacé de la clé USB. Le tiroir s'ouvre.", en: "The code came from the deleted file on the USB key. The drawer slides open." },
        }
      )
  }

  return (
    <group position={[0.935, 0.638, 0.392]}>
      {/* gros plan : vue plongeante sur la façade et l'intérieur du tiroir ouvert */}
      {/* fermé : de face sur le cadenas (le plateau du bureau déborde au-dessus) ;
          ouvert : vue plongeante sur le contenu du tiroir sorti */}
      <mesh
        ref={replica ? undefined : anchorRef("drawer")}
        position={state.drawer ? [0, -0.05, 0.2] : [0.06, 0, 0.03]}
        rotation={[state.drawer ? -1.0 : -0.22, 0, 0]}
        raycast={() => null}
      >
        <planeGeometry args={[0.1, 0.1]} />
        <meshBasicMaterial visible={false} />
      </mesh>
      {!replica && <pointLight visible={false} userData={WORK_LIGHT} ref={lamp} position={[0.05, 0.3, 0.45]} color="#fff1dc" intensity={0} distance={1.4} decay={1.4} />}
      <group ref={slide}>
        <Outlined enabled={pickable}>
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
          <DrawerContents
            notebookPage={book}
            keysTaken={state.keys}
            canTakeKeys={() => inDrawer() && state.drawer}
            onTakeKeys={() => {
              setCase({ keys: true })
              onPeek(null) // on se relève : les clés passent au premier plan (KeysTrophy)
            }}
          />
        </group>
      </group>
    </group>
  )
}

/* ─── Le double des clés récupéré : moment « bravo » ───
   Les clés passent au premier plan, collées devant la caméra (elles restent en
   place pendant que la vue se relève), tournent sur elles-mêmes devant un halo
   doré à rayons, et une gerbe de confettis part puis retombe. ~3,6 s. */
const TROPHY_MS = 3600
const CONFETTI_N = 70
function haloTexture() {
  const cv = document.createElement("canvas")
  cv.width = cv.height = 256
  const c = cv.getContext("2d")!
  const g = c.createRadialGradient(128, 128, 0, 128, 128, 128)
  g.addColorStop(0, "rgba(255,226,140,0.7)")
  g.addColorStop(0.35, "rgba(242,194,48,0.45)")
  g.addColorStop(1, "rgba(242,194,48,0)")
  c.fillStyle = g
  c.fillRect(0, 0, 256, 256)
  // rayons
  c.translate(128, 128)
  for (let i = 0; i < 16; i++) {
    c.rotate((Math.PI * 2) / 16)
    const r = c.createLinearGradient(0, 0, 128, 0)
    r.addColorStop(0, "rgba(255,236,170,0.5)")
    r.addColorStop(1, "rgba(255,236,170,0)")
    c.fillStyle = r
    c.beginPath()
    c.moveTo(0, 0)
    c.lineTo(128, -7)
    c.lineTo(128, 7)
    c.closePath()
    c.fill()
  }
  const t = new THREE.CanvasTexture(cv)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

export function KeysTrophy() {
  const state = useCase()
  const { reduced } = useContext(Ctx)
  const root = useRef<THREE.Group>(null)
  const spin = useRef<THREE.Group>(null)
  const halo = useRef<THREE.Mesh>(null)
  const confetti = useRef<THREE.InstancedMesh>(null)
  const startAt = useRef(-1)
  const was = useRef(state.keys)
  useEffect(() => {
    // déclenché seulement quand on vient de les prendre (pas au rechargement)
    if (state.keys && !was.current) startAt.current = performance.now()
    was.current = state.keys
  }, [state.keys])
  const res = useMemo(() => {
    const haloTex = haloTexture()
    const haloMat = new THREE.MeshBasicMaterial({ map: haloTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })
    const bitGeo = new THREE.PlaneGeometry(1, 0.6)
    const bitMat = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, toneMapped: false, transparent: true })
    const palette = ["#f2c230", "#ff5a5a", "#5ab4ff", "#7bd88f", "#ffffff", "#ff8a5c"].map((c) => new THREE.Color(c))
    const bits = Array.from({ length: CONFETTI_N }, (_, i) => {
      const a = Math.random() * Math.PI * 2
      const sp = 0.35 + Math.random() * 0.55
      return {
        vx: Math.cos(a) * sp,
        vy: 0.45 + Math.random() * 0.75,
        vz: (Math.random() - 0.5) * 0.2,
        rx: Math.random() * 12,
        ry: Math.random() * 12,
        size: 0.012 + Math.random() * 0.01,
        color: palette[i % palette.length],
      }
    })
    return { haloTex, haloMat, bitGeo, bitMat, bits }
  }, [])
  useEffect(
    () => () => {
      res.haloTex.dispose()
      res.haloMat.dispose()
      res.bitGeo.dispose()
      res.bitMat.dispose()
    },
    [res]
  )
  useEffect(() => {
    const m = confetti.current
    if (!m) return
    res.bits.forEach((b, i) => m.setColorAt(i, b.color))
    if (m.instanceColor) m.instanceColor.needsUpdate = true
  }, [res])
  const tmp = useMemo(() => ({ o: new THREE.Object3D(), fwd: new THREE.Vector3(), up: new THREE.Vector3() }), [])
  useFrame(({ camera, size }) => {
    const g = root.current
    if (!g) return
    const e = startAt.current < 0 ? -1 : (performance.now() - startAt.current) / 1000
    const on = e >= 0 && e * 1000 < TROPHY_MS
    g.visible = on
    if (!on) return
    // devant la caméra, à 0,6 m, légèrement sous le centre (la légende est en dessous)
    const cam = camera as THREE.PerspectiveCamera
    const D = 0.6
    const visHp = 2 * D * Math.tan(THREE.MathUtils.degToRad(cam.fov / 2))
    tmp.fwd.set(0, 0, -1).applyQuaternion(cam.quaternion)
    tmp.up.set(0, 1, 0).applyQuaternion(cam.quaternion)
    g.position.copy(cam.position).addScaledVector(tmp.fwd, D).addScaledVector(tmp.up, visHp * 0.08)
    g.quaternion.copy(cam.quaternion)
    // taille : le trousseau occupe ~26 % de la largeur visible (téléphone compris)
    const visH = 2 * D * Math.tan(THREE.MathUtils.degToRad(cam.fov / 2))
    const visW = visH * (size.width / size.height)
    const fit = Math.min(visW * 0.26, visH * 0.3) / 0.06
    const appear = Math.min(1, e / 0.55)
    const pop = reduced ? 1 : 1 + 2.4 * Math.pow(appear - 1, 3) + 1.4 * Math.pow(appear - 1, 2) // léger dépassement
    const leave = Math.min(1, Math.max(0, (e - 2.9) / 0.7))
    const s = fit * Math.max(0, pop) * (1 - leave * leave)
    if (spin.current) {
      spin.current.scale.setScalar(s)
      spin.current.rotation.set(Math.PI / 2 - 0.25, reduced ? 0 : e * 2.2, 0.15)
      spin.current.position.y = Math.sin(e * 3) * 0.004
    }
    if (halo.current) {
      const hs = fit * 0.11 * (0.6 + 0.4 * appear) * (1 + 0.04 * Math.sin(e * 5))
      halo.current.scale.set(hs, hs, 1)
      halo.current.rotation.z = e * 0.4
      res.haloMat.opacity = 0.6 * appear * (1 - leave)
    }
    // confettis : gerbe depuis le centre, gravité, ils tournoient
    const m = confetti.current
    if (m) {
      res.bitMat.opacity = 1 - leave
      res.bits.forEach((b, i) => {
        const t = reduced ? 0 : e
        tmp.o.position.set(b.vx * t * 0.35, b.vy * t * 0.35 - 0.45 * t * t * 0.35, 0.02 + b.vz * t)
        tmp.o.rotation.set(b.rx * t, b.ry * t, 0)
        tmp.o.scale.setScalar(b.size * 0.5 * (visW / 0.33))
        tmp.o.updateMatrix()
        m.setMatrixAt(i, tmp.o.matrix)
      })
      m.instanceMatrix.needsUpdate = true
    }
  })
  return (
    <group ref={root} visible={false}>
      <mesh ref={halo} position={[0, 0, -0.04]} material={res.haloMat} renderOrder={10}>
        <planeGeometry args={[1, 1]} />
      </mesh>
      <group ref={spin}>
        <KeyRing glow={0.55} />
      </group>
      <instancedMesh ref={confetti} args={[res.bitGeo, res.bitMat, CONFETTI_N]} frustumCulled={false} renderOrder={11} />
    </group>
  )
}

/* ─── Clavier de la clé USB chiffrée (type « SecureKey », chiffrement matériel) ───
   Posé sur la face du dessus de la clé (repère de UsbStick : connecteur vers +x,
   dessus à y ≈ 6,5 mm). Touches 1-9, C, 0, clé (OK) ; trois voyants : rouge
   (verrouillée), orange (touche), vert (déverrouillée). live : la clé branchée,
   dont on tape le PIN en gros plan (« usb »). */
const USB_KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "C", "0", "OK"]
function usbKeyTexture(label: string) {
  const cv = document.createElement("canvas")
  cv.width = 48
  cv.height = 58
  const c = cv.getContext("2d")!
  c.fillStyle = "#2a2d33"
  c.fillRect(0, 0, 48, 58)
  c.fillStyle = "rgba(255,255,255,0.08)"
  c.fillRect(0, 0, 48, 4)
  c.textAlign = "center"
  c.textBaseline = "middle"
  if (label === "OK") {
    // pictogramme de clé
    c.strokeStyle = "#7ee2a0"
    c.lineWidth = 4
    c.beginPath()
    c.arc(16, 29, 7, 0, Math.PI * 2)
    c.moveTo(23, 29)
    c.lineTo(38, 29)
    c.moveTo(33, 29)
    c.lineTo(33, 36)
    c.stroke()
  } else {
    c.fillStyle = label === "C" ? "#ff7a6a" : "#e8e8e8"
    c.font = `600 30px ${MONO}`
    c.fillText(label, 24, 31)
  }
  const t = new THREE.CanvasTexture(cv)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 4
  return t
}

export function UsbKeypad({ live = false, onUnlock }: { live?: boolean; onUnlock?: () => void }) {
  const state = useCase()
  const [entry, setEntry] = useState("")
  const [err, setErr] = useState(false)
  const tex = useMemo(() => USB_KEYS.map(usbKeyTexture), [])
  useEffect(() => () => tex.forEach((t) => t.dispose()), [tex])
  const red = useRef<THREE.MeshStandardMaterial>(null)
  const amber = useRef<THREE.MeshStandardMaterial>(null)
  const green = useRef<THREE.MeshStandardMaterial>(null)
  const keyRefs = useRef<(THREE.Mesh | null)[]>([])
  const pressedAt = useRef<number[]>(USB_KEYS.map(() => -1))
  const unlockTimer = useRef<number | undefined>(undefined)
  useEffect(() => () => window.clearTimeout(unlockTimer.current), [])
  useEffect(() => {
    if (!err) return
    const id = window.setTimeout(() => {
      setErr(false)
      setEntry("")
    }, 1100)
    return () => window.clearTimeout(id)
  }, [err])
  // progression du PIN pour la consigne affichée sous le gros plan
  useEffect(() => {
    if (live) window.dispatchEvent(new CustomEvent("mb:usb-entry", { detail: err ? -1 : entry.length }))
  }, [entry, err, live])
  const press = (k: string) => {
    if (!live || state.unlocked || err) return
    pressedAt.current[USB_KEYS.indexOf(k)] = performance.now()
    if (k === "C") return setEntry("")
    if (k === "OK") {
      if (entry === USB_PIN) {
        acq.at = performance.now() + 700 // l'acquisition démarre quand on revoit le portable
        setCase({ unlocked: true })
        setEntry("")
        // voyant vert, puis retour au kit pour voir l'acquisition sur le portable
        unlockTimer.current = window.setTimeout(() => onUnlock?.(), 900)
      } else setErr(true)
      return
    }
    setEntry((v) => (v + k).slice(-4))
  }
  const pressRef = useRef(press)
  pressRef.current = press
  useEffect(() => {
    if (!live) return
    const on = (e: Event) => pressRef.current((e as CustomEvent<string>).detail)
    window.addEventListener("mb:usb-key", on)
    return () => window.removeEventListener("mb:usb-key", on)
  }, [live])
  useFrame(() => {
    const now = performance.now()
    const off = powerOff() || !live
    const blinkErr = err && Math.floor(now / 140) % 2 === 0
    if (red.current) red.current.emissiveIntensity = off ? 0 : state.unlocked ? 0 : err ? (blinkErr ? 5 : 0) : 2.2
    if (green.current) green.current.emissiveIntensity = off ? 0 : state.unlocked ? 4 : 0
    const last = Math.max(...pressedAt.current)
    if (amber.current) amber.current.emissiveIntensity = off ? 0 : now - last < 160 ? 4 : 0
    keyRefs.current.forEach((m, i) => {
      if (m) m.position.y = 0.00705 - (now - pressedAt.current[i] < 140 ? 0.0004 : 0)
    })
  })
  const enabled = () => live && fx.peek === "usb" && !caseState().unlocked
  return (
    <group>
      {/* platine du clavier */}
      <mesh position={[0.0027, 0.0067, 0]}>
        <boxGeometry args={[0.03, 0.0005, 0.0178]} />
        <meshStandardMaterial color="#121418" roughness={0.6} />
      </mesh>
      {USB_KEYS.map((k, i) => {
        const row = Math.floor(i / 3)
        const col = i % 3
        return (
          <mesh
            key={k}
            ref={(m) => {
              keyRefs.current[i] = m
            }}
            position={[0.0135 - row * 0.0072, 0.00705, -0.0058 + col * 0.0058]}
            rotation={[-Math.PI / 2, 0, -Math.PI / 2]}
            {...clickable(() => press(k), enabled)}
          >
            <planeGeometry args={[0.0048, 0.0058]} />
            <meshStandardMaterial map={tex[i]} roughness={0.55} />
          </mesh>
        )
      })}
      {/* voyants : rouge verrouillée, orange touche, vert déverrouillée */}
      {(
        [
          [red, "#ff3b2f", -0.0045],
          [amber, "#ffb020", 0],
          [green, "#3dff7a", 0.0045],
        ] as const
      ).map(([ref, color, z]) => (
        <mesh key={color} position={[0.0215, 0.0068, z]}>
          <sphereGeometry args={[0.0011, 10, 8]} />
          <meshStandardMaterial ref={ref} color="#1a1a1a" emissive={color} emissiveIntensity={0} toneMapped={false} />
        </mesh>
      ))}
    </group>
  )
}
