/* La rue haussmannienne derrière la fenêtre (chargée à part : seulement en
   expérience complète, ou le temps de la sortie par la fenêtre).
   Dans la maquette elle ne se voit QUE par la vitre : une coque invisible (qui
   n'écrit que la profondeur) l'entoure, percée à l'endroit de la fenêtre.
   Modèles conçus avec Gemini (dossier street/). */
import { useContext, useEffect, useLayoutEffect, useMemo, useRef } from "react"
import { useFrame, useThree, type ThreeElements } from "@react-three/fiber"
import * as THREE from "three"
import { BEACON_SPEED, EYE, STREET, STREET_LIGHT_LAYER, VAN, VEHICLE_PHASES, lookingOut } from "./trip"
import { Ctx } from "./primitives"
import { WetStreet } from "./street/WetStreet"
import { PoliceCordon } from "./street/PoliceCordon"
import { HaussmannFacade } from "./street/HaussmannFacade"
import { UnmarkedPoliceCar } from "./street/UnmarkedPoliceCar"
import { UnmarkedPoliceVan } from "./street/UnmarkedPoliceVan"
import { LedRoofBeacon } from "./street/LedRoofBeacon"
import { DashStrobe } from "./street/DashStrobe"
import { GrilleStrobes } from "./street/GrilleStrobes"
import { Rain, type RainLights } from "./street/Rain"
import { Occluder } from "./street/Occluder"
import { noSpecular } from "./noSpecular"
import { ParisLamp } from "./street/ParisLamp"
import { LightCone } from "./street/LightCone"

/* ─── Lumières factices : flaques de lumière au sol et halos (de vraies lampes
   alourdiraient tous les matériaux de la scène) ─── */
let glowTex: THREE.Texture | null = null
function glowTexture() {
  if (glowTex) return glowTex
  const cv = document.createElement("canvas")
  cv.width = cv.height = 128
  const c = cv.getContext("2d")!
  const g = c.createRadialGradient(64, 64, 0, 64, 64, 64)
  g.addColorStop(0, "rgba(255,255,255,1)")
  g.addColorStop(0.35, "rgba(255,255,255,0.45)")
  g.addColorStop(1, "rgba(255,255,255,0)")
  c.fillStyle = g
  c.fillRect(0, 0, 128, 128)
  glowTex = new THREE.CanvasTexture(cv)
  return glowTex
}
/** éclat de stroboscope : cœur très vif, retombée rapide, bords à zéro (pas de disque) */
let flareTex: THREE.Texture | null = null
function flareTexture() {
  if (flareTex) return flareTex
  const cv = document.createElement("canvas")
  cv.width = cv.height = 128
  const c = cv.getContext("2d")!
  const g = c.createRadialGradient(64, 64, 0, 64, 64, 64)
  g.addColorStop(0, "rgba(255,255,255,1)")
  g.addColorStop(0.08, "rgba(255,255,255,0.7)")
  g.addColorStop(0.22, "rgba(255,255,255,0.16)")
  g.addColorStop(0.5, "rgba(255,255,255,0.03)")
  g.addColorStop(1, "rgba(255,255,255,0)")
  c.fillStyle = g
  c.fillRect(0, 0, 128, 128)
  flareTex = new THREE.CanvasTexture(cv)
  return flareTex
}
/** traînée horizontale d'éclat (comme sur une optique de caméra) : fine, effilée aux bouts */
let streakTex: THREE.Texture | null = null
function streakTexture() {
  if (streakTex) return streakTex
  const cv = document.createElement("canvas")
  cv.width = 256
  cv.height = 16
  const c = cv.getContext("2d")!
  const img = c.createImageData(256, 16)
  for (let y = 0; y < 16; y++)
    for (let x = 0; x < 256; x++) {
      const u = (x - 127.5) / 128
      const v = (y - 7.5) / 8
      const a = Math.pow(Math.max(0, 1 - Math.abs(u)), 3) * Math.exp(-v * v * 9)
      const i = (y * 256 + x) * 4
      img.data[i] = img.data[i + 1] = img.data[i + 2] = 255
      img.data[i + 3] = Math.round(255 * a)
    }
  c.putImageData(img, 0, 0)
  streakTex = new THREE.CanvasTexture(cv)
  return streakTex
}
function glowMat(color: string, opacity: number) {
  return new THREE.MeshBasicMaterial({
    map: glowTexture(),
    color,
    transparent: true,
    opacity,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  })
}

/** Réverbères (repère de la chaussée). Chaque lanterne porte une vraie lumière
    chaude dirigée vers le bas (flaque de lumière douce sur le trottoir et la
    chaussée mouillée) ; les deux en face de la fenêtre portent ombre (potelets,
    arbres, véhicules). Lumières et halos n'existent que le nez à la vitre :
    vus de la maquette, la lanterne allumée suffit. */
const LAMPS: [number, number][] = [-1, 1].flatMap((sx) => [-13.5, 0, 13.5].map((z) => [sx * 4.3, z] as [number, number]))
/** notre trottoir (x > 0) aux deux bouts : jamais dans le champ de la fenêtre (mesuré) */
const seenFromWindow = (x: number, z: number) => !(x > 0 && z !== 0)
function LampLights() {
  const res = useMemo(
    () => ({
      halo: glowMat("#ffc77a", 0.32),
      plane: new THREE.PlaneGeometry(1, 1),
    }),
    [],
  )
  useEffect(
    () => () => {
      res.halo.dispose()
      res.plane.dispose()
    },
    [res],
  )
  const halos = useRef<THREE.Mesh[]>([])
  const lights = useRef<THREE.SpotLight[]>([])
  useLayoutEffect(() => {
    for (const l of lights.current) {
      if (!l) continue
      l.layers.set(STREET_LIGHT_LAYER)
      l.target.position.set(l.position.x, 0, l.position.z)
      l.parent?.add(l.target)
    }
  }, [])
  const tick = useRef(0)
  useFrame(({ camera }) => {
    const on = lookingOut()
    // ombres des réverbères : seulement le nez à la vitre, une image sur deux
    const k = tick.current++
    for (const l of lights.current) {
      if (!l || !l.castShadow) continue
      l.shadow.autoUpdate = false
      l.shadow.needsUpdate = on && (k & 1) === 0
    }
    for (const h of halos.current) {
      if (!h) continue
      h.visible = on || prewarm.on
      // les halos font face à la caméra
      h.quaternion.copy(camera.quaternion)
    }
  })
  return (
    <>
      {LAMPS.map(([x, z], i) => (
        <group key={i}>
          <ParisLamp position={[x, 0.15, z]} rotation={[0, x < 0 ? Math.PI / 2 : -Math.PI / 2, 0]} />
          {/* lumière, faisceau et halo : seulement les réverbères qu'on voit de la fenêtre
              (ceux de notre trottoir aux deux bouts de la rue sont hors champ) */}
          {seenFromWindow(x, z) && (
            <>
              <LightCone color="#ffb768" power={0.16} length={3.75} r0={0.16} r1={2.3} position={[x, 3.92, z]} />
              <spotLight
                ref={(l) => {
                  if (l) lights.current[i] = l
                }}
                position={[x, 3.92, z]}
                color="#ffb468"
                intensity={60}
                angle={1.05}
                penumbra={0.85}
                distance={14}
                decay={1.5}
                castShadow={z === 0}
                shadow-mapSize={[512, 512]}
                shadow-bias={-0.0008}
                shadow-camera-near={0.2}
                shadow-camera-far={13}
              />
              <mesh
                ref={(m) => {
                  if (m) halos.current[i] = m
                }}
                geometry={res.plane}
                material={res.halo}
                position={[x, 4.25, z]}
                scale={1.05}
                visible={false}
                raycast={() => null}
              />
            </>
          )}
        </group>
      ))}
    </>
  )
}

/* ─── Feux de police des véhicules banalisés (repérés par nom dans les modèles) :
   gyrophare de toit qui tourne (le faisceau balaie, le dôme s'illumine quand il
   passe vers nous), stroboscopes de pare-brise et de calandre en triples éclats
   alternés gauche / droite, comme la lumière qui entre par la fenêtre. ─── */
const flash3 = (u: number) => {
  let v = 0
  for (let k = 0; k < 3; k++) {
    const d = (u - (0.035 + k * 0.07)) / 0.019
    v += Math.exp(-d * d)
  }
  return Math.min(1, v)
}
/** Feux d'un véhicule : gyrophare LED de toit (les LED s'allument en tournant,
    un projecteur suit le faisceau et porte des ombres réelles sur la rue et les
    façades), stroboscope de tableau de bord au bas du pare-brise et feux de
    calandre en triples éclats gauche / droite, avec la lumière qu'ils jettent
    devant le véhicule. Les anciens feux du modèle (dôme, rotor, barres de
    pare-brise) sont remplacés. */
function PoliceLights({
  phase,
  roof,
  dash,
  front,
  grille,
  heads,
  headBeam = true,
  rain,
  children,
  ...props
}: {
  phase: number
  /** gyrophare de toit, bas du pare-brise, avant (repère du véhicule, avant vers +x) */
  roof: [number, number, number]
  dash: [number, number, number]
  front: [number, number, number]
  /** centre des feux de calandre et écart entre les deux têtes */
  grille: [number, number, number, number]
  /** phares : hauteur et abscisse de l'avant (le faisceau part du centre de la face avant) */
  heads: [number, number, number]
  /** projecteur des phares (non si un véhicule est garé juste devant) */
  headBeam?: boolean
  /** source bleue de ce véhicule dans la pluie (intensité mise à jour ici) */
  rain?: THREE.Vector4
  children: React.ReactNode
} & ThreeElements["group"]) {
  const model = useRef<THREE.Group>(null)
  const extras = useRef<THREE.Group>(null)
  const leds = useRef<THREE.MeshStandardMaterial[]>([])
  const left = useRef<[THREE.MeshStandardMaterial, boolean][]>([])
  const right = useRef<[THREE.MeshStandardMaterial, boolean][]>([])
  const tick = useRef(0)
  const beam = useRef<THREE.SpotLight>(null)
  const beamTarget = useRef<THREE.Object3D>(null)
  const strobe = useRef<THREE.SpotLight>(null)
  const strobeTarget = useRef<THREE.Object3D>(null)
  const head = useRef<THREE.SpotLight>(null)
  // éclat visible de chaque tête de stroboscope (pare-brise et calandre), gauche / droite
  // éclats des stroboscopes (pare-brise et calandre) : point vif + fine traînée,
  // la lumière, elle, est projetée par les projecteurs (pas de cône visible)
  const flare = useMemo(() => {
    const mk = (map: THREE.Texture, k: number) =>
      new THREE.SpriteMaterial({ map, color: new THREE.Color(0.55 * k, 0.95 * k, 3 * k), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })
    return { L: mk(flareTexture(), 1), R: mk(flareTexture(), 1), sL: mk(streakTexture(), 0.8), sR: mk(streakTexture(), 0.8) }
  }, [])
  useEffect(() => () => Object.values(flare).forEach((m) => m.dispose()), [flare])

  const headTarget = useRef<THREE.Object3D>(null)
  useLayoutEffect(() => {
    // phares et feux arrière allumés (moteur qui tourne)
    model.current?.traverse((o) => {
      const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined
      if (!m) return
      if (o.name.startsWith("headlight")) {
        m.emissive.set("#fff1da")
        m.emissiveIntensity = 2.2
      } else if (o.name.startsWith("taillight")) m.emissiveIntensity = 2.6
    })
    if (head.current && headTarget.current) head.current.target = headTarget.current
    head.current?.layers.set(STREET_LIGHT_LAYER)
    // anciens feux du modèle : retirés
    model.current?.traverse((o) => {
      if (["beacon-rotor", "beacon-dome", "strobe-ws-L", "strobe-ws-R", "strobe-grille-L", "strobe-grille-R"].includes(o.name)) o.visible = false
    })
    const L: THREE.MeshStandardMaterial[] = []
    const lf: [THREE.MeshStandardMaterial, boolean][] = []
    const rt: [THREE.MeshStandardMaterial, boolean][] = []
    const take = (root: THREE.Object3D | null, withLeds: boolean) =>
      root?.traverse((o) => {
        const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined
        if (!m || !o.visible) return
        const led = /^led-(\d+)$/.exec(o.name)
        if (withLeds && led) L[Number(led[1])] = m
        else if (o.name.endsWith("-L") && o.name.startsWith("strobe-")) lf.push([m, o.name.startsWith("strobe-ws")])
        else if (o.name.endsWith("-R") && o.name.startsWith("strobe-")) rt.push([m, o.name.startsWith("strobe-ws")])
      })
    take(model.current, false)
    take(extras.current, true)
    leds.current = L.filter(Boolean)
    left.current = lf
    right.current = rt
    if (beam.current && beamTarget.current) beam.current.target = beamTarget.current
    beam.current?.layers.set(STREET_LIGHT_LAYER)
    strobe.current?.layers.set(STREET_LIGHT_LAYER)
    if (strobe.current && strobeTarget.current) strobe.current.target = strobeTarget.current
  }, [])
  useFrame(({ clock }) => {
    const t = clock.elapsedTime + phase
    // rotation rapide ; chaque LED s'allume quand le faisceau passe
    const a = t * BEACON_SPEED
    const n = leds.current.length
    leds.current.forEach((m, k) => {
      const d = Math.cos(a - (k / n) * Math.PI * 2)
      m.emissiveIntensity = 0.15 + 9 * Math.pow(Math.max(0, d), 10)
    })
    // le projecteur suit le faisceau (même sens que l'ordre des LED : de +x vers -z)
    if (beamTarget.current) beamTarget.current.position.set(roof[0] + Math.cos(a) * 8, roof[1] - 0.9, roof[2] - Math.sin(a) * 8)
    // stroboscopes : triples éclats, gauche puis droite
    const u = t % 0.42
    const l = flash3(u)
    const r = flash3(u - 0.21)
    // derrière le pare-brise teinté, il faut des éclats bien plus forts pour qu'ils se voient
    for (const [m, ws] of left.current) m.emissiveIntensity = 0.1 + (ws ? 32 : 30) * l
    for (const [m, ws] of right.current) m.emissiveIntensity = 0.1 + (ws ? 32 : 30) * r
    // ombres du faisceau : à chaque image quand on regarde dehors, sinon de temps en temps
    if (beam.current) {
      beam.current.shadow.autoUpdate = false
      // en alternance d'un véhicule à l'autre : chaque ombre de faisceau redessine
      // toute la rue, quatre par image coûtaient cher pour une différence invisible
      const k = tick.current++
      // hors de la vue par la fenêtre, ces lumières n'éclairent rien : pas d'ombre à calculer
      beam.current.shadow.needsUpdate = lookingOut() && (k + Math.floor(phase * 4)) % 2 === 0
    }
    // l'éclat au sol vient du côté qui flashe
    const side = l >= r ? -1 : 1
    if (strobe.current) {
      strobe.current.intensity = 45 * Math.max(l, r)
      strobe.current.position.z = front[2] + (side * grille[3]) / 2
    }
    if (strobeTarget.current) strobeTarget.current.position.z = front[2] + side * 1.2
    // le stroboscope de pare-brise éclaire l'habitacle et la vitre : il se voit d'en haut
    flare.L.opacity = flare.sL.opacity = l
    flare.R.opacity = flare.sR.opacity = r
    if (rain && model.current) {
      // la pluie autour du véhicule prend les éclats et le faisceau qui passe
      model.current.getWorldPosition(tmpV)
      rain.set(tmpV.x, tmpV.y + roof[1], tmpV.z, 0.35 + 0.9 * Math.max(l, r))
    }
  })
  return (
    <group {...props}>
      <group ref={model}>{children}</group>
      <group ref={extras}>
        <LedRoofBeacon position={roof} />
        <DashStrobe position={dash} />
        <GrilleStrobes position={[grille[0], grille[1], grille[2]]} spread={grille[3]} />
      </group>
      <group>
        {/* éclats : halos qui s'allument à chaque flash, au bas du pare-brise et sur la calandre */}
        {(
          [
            [dash[0] + 0.05, dash[1] + 0.07, dash[2] - 0.09, "L", 0.13],
            [dash[0] + 0.05, dash[1] + 0.07, dash[2] + 0.09, "R", 0.13],
            [grille[0] + 0.04, grille[1], grille[2] - grille[3] / 2, "L", 0.16],
            [grille[0] + 0.04, grille[1], grille[2] + grille[3] / 2, "R", 0.16],
          ] as const
        ).map(([x, y, z, k, sc], i) => (
          <group key={i} position={[x, y, z]}>
            <sprite material={k === "L" ? flare.L : flare.R} scale={sc} />
            <sprite material={k === "L" ? flare.sL : flare.sR} scale={[sc * 5, sc * 0.35, 1]} />
          </group>
        ))}
      </group>
      {/* faisceau du gyrophare : tourne, éclaire la rue et les façades, ombres réelles */}
      <spotLight
        ref={beam}
        position={[roof[0], roof[1] + 0.05, roof[2]]}
        color="#2f6bff"
        intensity={140}
        angle={0.42}
        penumbra={0.55}
        distance={28}
        decay={1.35}
        castShadow
        shadow-mapSize={[512, 512]}
        shadow-bias={-0.0006}
        shadow-camera-near={0.3}
        shadow-camera-far={28}
      />
      <object3D ref={beamTarget} />
      {/* éclats vers l'avant (pare-brise et calandre) : sur la chaussée devant le véhicule */}
      <spotLight ref={strobe} position={front} color="#3a74ff" intensity={0} angle={0.75} penumbra={0.7} distance={14} decay={1.5} />
      <object3D ref={strobeTarget} position={[front[0] + 6, 0, front[2]]} />
      {/* phares : un seul projecteur large au centre de la face avant (les deux
          optiques allumées, la lumière sur la chaussée mouillée devant) */}
      <spotLight
        ref={head}
        position={[heads[1], heads[0], 0]}
        color="#fff0d8"
        intensity={headBeam ? 38 : 0}
        angle={0.62}
        penumbra={0.75}
        distance={24}
        decay={1.4}
      />
      <object3D ref={headTarget} position={[heads[1] + 10, -0.6, 0]} />
      {/* faisceaux des phares dans la pluie (un par optique) */}
      {headBeam &&
        [-1, 1].map((sz) => (
          <LightCone
            key={sz}
            color="#fff2dc"
            power={0.085}
            length={7}
            r0={0.07}
            r1={1.05}
            position={[heads[1], heads[0], sz * heads[2]]}
            rotation={[0, 0, Math.PI / 2 - 0.07]}
          />
        ))}
    </group>
  )
}

const tmpV = new THREE.Vector3()

/** Enfants affichés seulement quand on regarde par la fenêtre */
/** préparation en coulisse de la vue par la fenêtre (voir StreetSceneContent) */
const prewarm = { on: false, groups: new Set<THREE.Object3D>() }

function OnlyLookingOut({ children }: { children: React.ReactNode }) {
  const g = useRef<THREE.Group>(null)
  useEffect(() => {
    const o = g.current
    if (!o) return
    prewarm.groups.add(o)
    return () => void prewarm.groups.delete(o)
  }, [])
  useFrame(() => {
    if (g.current) g.current.visible = lookingOut() || prewarm.on
  })
  return (
    <group ref={g} visible={false}>
      {children}
    </group>
  )
}

/** Normales invalides (NaN) dans certains maillages générés : à chaque éclair de
    gyrophare, le flou lumineux (bloom) les étale en carrés noirs. On les répare. */
function sanitize(root: THREE.Object3D) {
  root.traverse((o) => {
    const mat = (o as THREE.Mesh).material as THREE.Material | THREE.Material[] | undefined
    if (mat) for (const x of Array.isArray(mat) ? mat : [mat]) noSpecular(x)
    const g = (o as THREE.Mesh).geometry as THREE.BufferGeometry | undefined
    if (!g) return
    // ombres des gyrophares : les petits et moyens objets portent ombre (véhicules,
    // potelets, arbres, réverbères, barrières), tout reçoit
    if (!g.boundingSphere) g.computeBoundingSphere()
    const m = o as THREE.Mesh
    m.receiveShadow = true
    m.castShadow = (g.boundingSphere?.radius ?? 99) < 7 && !(m.material as THREE.Material).transparent
    if (g.userData.sane) return
    g.userData.sane = true
    for (const name of ["position", "normal", "uv"]) {
      const a = g.getAttribute(name) as THREE.BufferAttribute | undefined
      if (!a) continue
      const arr = a.array as Float32Array
      let bad = false
      for (let i = 0; i < arr.length; i++) {
        if (!Number.isFinite(arr[i])) {
          arr[i] = name === "normal" && i % 3 === 1 ? 1 : 0
          bad = true
        }
      }
      if (bad) a.needsUpdate = true
    }
    // normales nulles (triangles dégénérés) : normalize(0) donne NaN dans le shader
    const n = g.getAttribute("normal") as THREE.BufferAttribute | undefined
    if (n) {
      let fixed = false
      for (let i = 0; i < n.count; i++) {
        const x = n.getX(i)
        const y = n.getY(i)
        const z = n.getZ(i)
        if (x * x + y * y + z * z < 1e-8) {
          n.setXYZ(i, 0, 1, 0)
          fixed = true
        }
      }
      if (fixed) n.needsUpdate = true
    }
  })
}

/** les deux fourgons, l'un derrière l'autre sur la voie d'en face */
const VANS = [
  { x: VAN.x, z: VAN.z, rotY: VAN.rotY, phase: VEHICLE_PHASES[0] },
  { x: VAN.x + 0.08, z: VAN.z + 6.6, rotY: VAN.rotY - 0.04, phase: 0.83 },
]

export default function StreetSceneContent() {
  const G = STREET.ground
  // sources de lumière de la pluie : réverbères (fixes) et véhicules (animés)
  const rainLights = useMemo<RainLights>(
    () => ({
      lamps: LAMPS.map(([x, z]) => new THREE.Vector3(STREET.x + x, G + 4.05, z)),
      vehicles: [0, 1, 2, 3].map(() => new THREE.Vector4(0, -999, 0, 0)),
    }),
    [G],
  )
  const { t0, reduced } = useContext(Ctx)
  const root = useRef<THREE.Group>(null)
  useLayoutEffect(() => {
    if (root.current) sanitize(root.current)
  }, [])
  // variante « regard par la fenêtre » (lumières de la rue allumées) compilée en
  // tâche de fond après l'intro : pas de gel au premier clic sur la fenêtre
  const { gl, scene, camera } = useThree()
  // Sans ça, le premier regard par la fenêtre gelait ~4 s : toutes les lumières
  // de la rue s'allument (nouvelle variante de chaque shader), les véhicules
  // (jamais dessinés) envoient leurs géométries et textures, les ombres des
  // projecteurs créent leurs cartes. On fait tout ça en avance, rue montrée en
  // coulisse (derrière la coque invisible), puis un rendu hors écran.
  useEffect(() => {
    let dead = false
    const frame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
    const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))
    const id = window.setTimeout(async () => {
      // après l'intro (pendant le chargement, la boucle de rendu est à l'arrêt) :
      // la rue a pris sa place
      while (!dead && (root.current?.position.y ?? -300) < -1) await wait(400)
      await wait(1200)
      if (dead || lookingOut()) return
      prewarm.on = true
      // montrés tout de suite (sans attendre une image), cachés par la coque
      for (const g of prewarm.groups) g.visible = true
      await frame()
      const cam = new THREE.PerspectiveCamera(110, 1.8, 0.1, 80)
      cam.layers.mask = camera.layers.mask
      cam.layers.enable(STREET_LIGHT_LAYER)
      cam.position.set(EYE.x, EYE.y, EYE.z)
      try {
        cam.lookAt(EYE.x - 5, EYE.y - 2.5, EYE.z)
        await gl.compileAsync(scene, cam)
        if (dead) return
        const rt = new THREE.WebGLRenderTarget(192, 108)
        const prev = gl.getRenderTarget()
        // trois directions (gauche, face, droite) : tout ce qu'on peut voir est envoyé à la carte
        for (const dz of [-6, 0, 6]) {
          scene.traverse((o) => {
            const l = o as THREE.SpotLight
            if (l.isLight && l.castShadow && l.shadow) l.shadow.needsUpdate = true
          })
          gl.shadowMap.needsUpdate = true
          cam.lookAt(EYE.x - 5, EYE.y - 2.5, EYE.z + dz)
          gl.setRenderTarget(rt)
          gl.render(scene, cam)
          await frame()
        }
        gl.setRenderTarget(prev)
        rt.dispose()
      } finally {
        prewarm.on = false
      }
    }, 6000)
    return () => {
      dead = true
      window.clearTimeout(id)
    }
  }, [gl, scene, camera])
  // pendant l'intro, la rue attend sous terre (garée, pas masquée : elle porte
  // des lumières) ; elle prend sa place une fois le mur de la fenêtre posé
  useFrame(({ clock }) => {
    const g = root.current
    if (!g) return
    const ready = reduced || clock.elapsedTime - t0.current > 2.6
    g.position.y = ready ? 0 : -300
  })
  return (
    <group ref={root} position={[0, -300, 0]}>
      <Occluder />
      <group position={[STREET.x, G, 0]}>
        <WetStreet />
        <LampLights />
        {/* véhicules et rubalises : seulement le nez à la vitre (vus de la maquette, ils
            sont hors du champ de la fenêtre et coûtaient ~150 000 triangles par image) */}
        <OnlyLookingOut>
          <PoliceCordon width={13.8} position={[0, 0, STREET.cordonZ]} />
          <PoliceCordon width={13.8} position={[0, 0, -STREET.cordonZ]} rotation={[0, Math.PI, 0]} />
          {/* fourgon : gyrophare sur le toit de la cabine ; voitures : au-dessus du conducteur */}
          {VANS.map((v, i) => (
            <PoliceLights
              key={i}
              phase={v.phase}
              headBeam={i === 0}
              rain={rainLights.vehicles[i]}
              roof={[1.04, VAN.roofY, -0.58]}
              dash={[1.84, 1.2, 0]}
              front={[2.62, 0.75, 0]}
              grille={[2.57, 0.795, 0, 0.48]}
              heads={[0.9, 2.5, 0.66]}
              position={[v.x - STREET.x, 0, v.z]}
              rotation={[0, v.rotY, 0]}
            >
              <UnmarkedPoliceVan />
            </PoliceLights>
          ))}
          <PoliceLights
            phase={VEHICLE_PHASES[1]}
            rain={rainLights.vehicles[2]}
            roof={[0.14, 1.43, -0.34]}
            dash={[0.85, 0.95, 0]}
            front={[2.38, 0.55, 0]}
            grille={[2.385, 0.3, 0, 0.55]}
            heads={[0.68, 2.36, 0.62]}
            position={[-1.7, 0, -6]}
            rotation={[0, -Math.PI / 2 + 0.12, 0]}
          >
            <UnmarkedPoliceCar />
          </PoliceLights>
          <PoliceLights
            phase={VEHICLE_PHASES[2]}
            rain={rainLights.vehicles[3]}
            roof={[0.14, 1.43, -0.34]}
            dash={[0.85, 0.95, 0]}
            front={[2.38, 0.55, 0]}
            grille={[2.385, 0.3, 0, 0.55]}
            heads={[0.68, 2.36, 0.62]}
            position={[2.2, 0, -1.5]}
            rotation={[0, Math.PI / 2 - 0.35, 0]}
          >
            <UnmarkedPoliceCar />
          </PoliceLights>
        </OnlyLookingOut>
      </group>
      {/* en face : trois immeubles côte à côte */}
      {[-16, 0, 16].map((z, i) => (
        <HaussmannFacade key={z} seed={i + 1} position={[STREET.farFace, G, z]} rotation={[0, Math.PI / 2, 0]} />
      ))}
      <Rain
        min={[-18, G, -20]}
        size={[14.4, 16, 40]}
        lights={rainLights}
        floors={[
          // chaussée, puis les deux trottoirs (repère monde)
          { x0: STREET.x - 3.9, x1: STREET.x + 3.9, z0: -15, z1: 15, y: G },
          {
            x0: STREET.x - 7.2,
            x1: STREET.x - 3.9,
            z0: -15,
            z1: 15,
            y: G + 0.15,
          },
          { x0: STREET.x + 3.9, x1: -3.7, z0: -15, z1: 15, y: G + 0.15 },
        ]}
      />
    </group>
  )
}
