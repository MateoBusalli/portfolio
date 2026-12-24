/* La rue haussmannienne derrière la fenêtre (chargée à part : seulement en
   expérience complète, ou le temps de la sortie par la fenêtre).
   Dans la maquette elle ne se voit QUE par la vitre : une coque invisible (qui
   n'écrit que la profondeur) l'entoure, percée à l'endroit de la fenêtre.
   Décor conçu avec Gemini (dossier street/) ; véhicules et gyrophares : ceux du
   jeu Escorte (street/escorte, fichier généré). */
import { useContext, useEffect, useLayoutEffect, useMemo, useRef } from "react"
import { useFrame, useThree, type ThreeElements } from "@react-three/fiber"
import * as THREE from "three"
import { BEACON_SPEED, EYE, STREET, STREET_LIGHT_LAYER, VAN, VEHICLE_PHASES, lookingOut } from "./trip"
import { Ctx } from "./primitives"
import { WetStreet } from "./street/WetStreet"
import { PoliceCordon } from "./street/PoliceCordon"
import { HaussmannFacade } from "./street/HaussmannFacade"
import { vehicule } from "./street/escorte/vehicules.js"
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

/* ─── Véhicules banalisés du jeu Escorte (Talisman, 5008, Transporter) avec leurs
   feux : gyrophare rond de toit qui tourne, barrette de pare-brise, modules de
   calandre et de lunette en triples éclats. Ici, seulement la lumière qu'ils
   projettent sur la rue (jamais de cône visible pour les feux de police). ─── */
function PoliceVehicle({
  type,
  color,
  phase,
  headBeam = true,
  rain,
  ...props
}: {
  type: "berline" | "fourgon" | "suv"
  color: number
  /** décalage de l'horloge des feux */
  phase: number
  /** projecteur des phares (non si un véhicule est garé juste devant) */
  headBeam?: boolean
  /** source bleue de ce véhicule dans la pluie (intensité mise à jour ici) */
  rain?: THREE.Vector4
} & ThreeElements["group"]) {
  const car = useMemo(() => vehicule(type, color, BEACON_SPEED), [type, color])
  const { roof, grille, spread, head: lamp } = car.at
  const front = car.dims.length / 2 + 0.05
  const tick = useRef(0)
  const beam = useRef<THREE.SpotLight>(null)
  const beamTarget = useRef<THREE.Object3D>(null)
  const strobe = useRef<THREE.SpotLight>(null)
  const strobeTarget = useRef<THREE.Object3D>(null)
  const head = useRef<THREE.SpotLight>(null)
  const headTarget = useRef<THREE.Object3D>(null)
  useLayoutEffect(() => {
    for (const [l, t] of [
      [beam, beamTarget],
      [strobe, strobeTarget],
      [head, headTarget],
    ] as const) {
      if (!l.current || !t.current) continue
      l.current.target = t.current
      l.current.layers.set(STREET_LIGHT_LAYER)
    }
  }, [])
  useFrame(({ clock }) => {
    const t = clock.elapsedTime + phase
    const { l, r } = car.update(t, EYE_V)
    // le projecteur suit le faisceau (de +x vers -z)
    const a = t * BEACON_SPEED
    if (beamTarget.current) beamTarget.current.position.set(roof.x + Math.cos(a) * 8, roof.y - 0.9, roof.z - Math.sin(a) * 8)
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
      strobe.current.position.z = (side * spread) / 2
    }
    if (strobeTarget.current) strobeTarget.current.position.z = side * 1.2
    if (rain) {
      // la pluie autour du véhicule prend les éclats et le faisceau qui passe
      car.root.getWorldPosition(tmpV)
      rain.set(tmpV.x, tmpV.y + roof.y, tmpV.z, 0.35 + 0.9 * Math.max(l, r))
    }
  })
  return (
    <group {...props}>
      <primitive object={car.root} />
      {/* faisceau du gyrophare : tourne, éclaire la rue et les façades, ombres réelles */}
      <spotLight
        ref={beam}
        position={[roof.x, roof.y + 0.05, roof.z]}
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
      {/* éclats de calandre : sur la chaussée devant le véhicule */}
      <spotLight ref={strobe} position={[front, grille.y, 0]} color="#3a74ff" intensity={0} angle={0.75} penumbra={0.7} distance={14} decay={1.5} />
      <object3D ref={strobeTarget} position={[front + 6, 0, 0]} />
      {/* phares : un seul projecteur large au centre de la face avant (les deux
          optiques allumées, la lumière sur la chaussée mouillée devant) */}
      <spotLight ref={head} position={[lamp.x, lamp.y, 0]} color="#fff0d8" intensity={headBeam ? 38 : 0} angle={0.62} penumbra={0.75} distance={24} decay={1.4} />
      <object3D ref={headTarget} position={[lamp.x + 10, -0.6, 0]} />
      {/* faisceaux des phares dans la pluie (un par optique) */}
      {headBeam &&
        [-1, 1].map((sz) => (
          <LightCone key={sz} color="#fff2dc" power={0.085} length={7} r0={0.07} r1={1.05} position={[lamp.x, lamp.y, sz * lamp.z]} rotation={[0, 0, Math.PI / 2 - 0.07]} />
        ))}
    </group>
  )
}

/** place de l'œil à la fenêtre (les halos des feux dépendent de l'angle de vue) */
const EYE_V = new THREE.Vector3(EYE.x, EYE.y, EYE.z)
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
          {/* deux Transporter en face, une Talisman, un 5008 garé sous la fenêtre */}
          {VANS.map((v, i) => (
            <PoliceVehicle
              key={i}
              type="fourgon"
              color={i ? 0x8b9096 : 0x4a525e}
              phase={v.phase}
              headBeam={i === 0}
              rain={rainLights.vehicles[i]}
              position={[v.x - STREET.x, 0, v.z]}
              rotation={[0, v.rotY, 0]}
            />
          ))}
          <PoliceVehicle
            type="berline"
            color={0x9aa1a9}
            phase={VEHICLE_PHASES[1]}
            rain={rainLights.vehicles[2]}
            position={[-1.7, 0, -6]}
            rotation={[0, -Math.PI / 2 + 0.12, 0]}
          />
          <PoliceVehicle
            type="suv"
            color={0x2f4570}
            phase={VEHICLE_PHASES[2]}
            rain={rainLights.vehicles[3]}
            position={[2.2, 0, -1.5]}
            rotation={[0, Math.PI / 2 - 0.35, 0]}
          />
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
