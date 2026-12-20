/* La rue haussmannienne derrière la fenêtre (chargée à part : seulement en
   expérience complète, ou le temps de la sortie par la fenêtre).
   Dans la maquette elle ne se voit QUE par la vitre : une coque invisible (qui
   n'écrit que la profondeur) l'entoure, percée à l'endroit de la fenêtre.
   Modèles conçus avec Gemini (dossier street/). */
import { useContext, useEffect, useLayoutEffect, useMemo, useRef } from "react"
import { useFrame, useThree, type ThreeElements } from "@react-three/fiber"
import * as THREE from "three"
import { BEACON_SPEED, STREET, STREET_LIGHT_LAYER, VAN, VEHICLE_PHASES, WINDOW, lookingOut } from "./trip"
import { Ctx } from "./primitives"
import { WetStreet } from "./street/WetStreet"
import { PoliceCordon } from "./street/PoliceCordon"
import { HaussmannFacade } from "./street/HaussmannFacade"
import { UnmarkedPoliceCar } from "./street/UnmarkedPoliceCar"
import { UnmarkedPoliceVan } from "./street/UnmarkedPoliceVan"
import { LedRoofBeacon } from "./street/LedRoofBeacon"
import { DashStrobe } from "./street/DashStrobe"
import { GrilleStrobes } from "./street/GrilleStrobes"

/* ─── Pluie : traits qui tombent, calculés dans le shader ─── */
const RAIN_VERT = /* glsl */ `
uniform float uTime;
uniform vec3 uMin;
uniform vec3 uSize;
attribute float aEnd;
attribute float aSeed;
varying float vA;
#include <fog_pars_vertex>
void main() {
  vec3 p = position;
  float fall = 9.0 + fract(aSeed * 7.13) * 3.0;
  p.y = uMin.y + mod(p.y - uMin.y - uTime * fall, uSize.y);
  // léger vent vers la rue : les gouttes penchent un peu (jamais vers la maquette)
  p.x -= (p.y - uMin.y) * 0.04;
  p.y += aEnd * 0.42;
  p.x -= aEnd * 0.017;
  vA = aEnd > 0.5 ? 0.0 : 1.0;
  vec4 mvPosition = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`
const RAIN_FRAG = /* glsl */ `
varying float vA;
#include <fog_pars_fragment>
void main() {
  gl_FragColor = vec4(0.7, 0.76, 0.9, 0.55 * vA + 0.08);
  #include <fog_fragment>
}`

function Rain({ count = 4200 }: { count?: number }) {
  const { geo, mat } = useMemo(() => {
    // derrière la coque invisible (x < -3,6) : sinon elle tomberait autour de la maquette
    const min = new THREE.Vector3(-18, STREET.ground, -20)
    const size = new THREE.Vector3(14.4, 16, 40)
    const pos = new Float32Array(count * 6)
    const end = new Float32Array(count * 2)
    const seed = new Float32Array(count * 2)
    let s = 12345
    const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647)
    for (let i = 0; i < count; i++) {
      const x = min.x + rnd() * size.x
      const y = min.y + rnd() * size.y
      const z = min.z + rnd() * size.z
      const r = rnd()
      pos.set([x, y, z, x, y, z], i * 6)
      end.set([0, 1], i * 2)
      seed.set([r, r], i * 2)
    }
    const geo = new THREE.BufferGeometry()
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3))
    geo.setAttribute("aEnd", new THREE.BufferAttribute(end, 1))
    geo.setAttribute("aSeed", new THREE.BufferAttribute(seed, 1))
    const mat = new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 }, uMin: { value: min }, uSize: { value: size }, ...THREE.UniformsLib.fog },
      vertexShader: RAIN_VERT,
      fragmentShader: RAIN_FRAG,
      transparent: true,
      depthWrite: false,
      fog: true,
    })
    return { geo, mat }
  }, [count])
  useEffect(
    () => () => {
      geo.dispose()
      mat.dispose()
    },
    [geo, mat]
  )
  useFrame(({ clock }) => {
    mat.uniforms.uTime.value = clock.elapsedTime
  })
  return <lineSegments geometry={geo} material={mat} frustumCulled={false} raycast={() => null} />
}

/* ─── Coque invisible : depuis la maquette, la rue ne se voit que par la vitre ───
   Elle n'écrit que la profondeur (rien à l'écran) et passe avant tout le reste. */
function Occluder() {
  const res = useMemo(() => {
    const mat = new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide })
    const X0 = -3.5
    const X1 = -40
    const Y0 = STREET.ground - 2
    const Y1 = 30
    const Z = 40
    // face côté pièce, percée à la fenêtre (un peu plus grand : on regarde en biais)
    const s = new THREE.Shape()
    s.moveTo(-Z, Y0)
    s.lineTo(Z, Y0)
    s.lineTo(Z, Y1)
    s.lineTo(-Z, Y1)
    s.closePath()
    const hw = WINDOW.w / 2 + 0.5
    const hh = WINDOW.h / 2 + 0.45
    const h = new THREE.Path()
    // après rotation, le x de la forme devient le z du monde
    h.moveTo(WINDOW.z - hw, WINDOW.y - hh)
    h.lineTo(WINDOW.z + hw, WINDOW.y - hh)
    h.lineTo(WINDOW.z + hw, WINDOW.y + hh)
    h.lineTo(WINDOW.z - hw, WINDOW.y + hh)
    h.closePath()
    s.holes.push(h)
    const front = new THREE.ShapeGeometry(s).rotateY(-Math.PI / 2).translate(X0, 0, 0)
    const box = (sx: number, sy: number, sz: number, x: number, y: number, z: number) => new THREE.BoxGeometry(sx, sy, sz).translate(x, y, z)
    const W = X0 - X1
    const parts = [
      front,
      box(W, Y1 - Y0, 0.01, (X0 + X1) / 2, (Y0 + Y1) / 2, -Z),
      box(W, Y1 - Y0, 0.01, (X0 + X1) / 2, (Y0 + Y1) / 2, Z),
      box(W, 0.01, 2 * Z, (X0 + X1) / 2, Y1, 0),
      box(W, 0.01, 2 * Z, (X0 + X1) / 2, Y0, 0),
      box(0.01, Y1 - Y0, 2 * Z, X1, (Y0 + Y1) / 2, 0),
      // couvercle entre le mur et la coque, au-dessus de la fenêtre (sinon on
      // verrait la rue en passant par-dessus le mur)
      box(-X0 - 3.0, 0.01, 2 * hw, (X0 - 3.0) / 2, WINDOW.y + hh, WINDOW.z),
    ]
    return { mat, parts }
  }, [])
  useEffect(
    () => () => {
      res.mat.dispose()
      res.parts.forEach((g) => g.dispose())
    },
    [res]
  )
  const g = useRef<THREE.Group>(null)
  useFrame(() => {
    // le front contre la vitre : plus de coque, on voit toute la rue
    if (g.current) g.current.visible = !lookingOut()
  })
  return (
    <group ref={g}>
      {res.parts.map((p, i) => (
        <mesh key={i} geometry={p} material={res.mat} renderOrder={-10} raycast={() => null} />
      ))}
    </group>
  )
}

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
  return new THREE.MeshBasicMaterial({ map: glowTexture(), color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })
}

/** Réverbères (repère de la chaussée). Chaque lanterne porte une vraie lumière
    chaude dirigée vers le bas (flaque de lumière douce sur le trottoir et la
    chaussée mouillée) ; les deux en face de la fenêtre portent ombre (potelets,
    arbres, véhicules). Lumières et halos n'existent que le nez à la vitre :
    vus de la maquette, la lanterne allumée suffit. */
const LAMPS: [number, number][] = [-1, 1].flatMap((sx) => [-13.5, 0, 13.5].map((z) => [sx * 4.3, z] as [number, number]))
function LampLights() {
  const res = useMemo(() => ({ halo: glowMat("#ffc77a", 0.32), plane: new THREE.PlaneGeometry(1, 1) }), [])
  useEffect(
    () => () => {
      res.halo.dispose()
      res.plane.dispose()
    },
    [res]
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
  useFrame(({ camera }) => {
    const on = lookingOut()
    for (const h of halos.current) {
      if (!h) continue
      h.visible = on
      // les halos font face à la caméra
      h.quaternion.copy(camera.quaternion)
    }
  })
  return (
    <>
      {LAMPS.map(([x, z], i) => (
        <group key={i}>
          <spotLight
            ref={(l) => {
              if (l) lights.current[i] = l
            }}
            position={[x, 3.9, z]}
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
            position={[x, 4.15, z]}
            scale={1.05}
            visible={false}
            raycast={() => null}
          />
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
  const cabin = useRef<THREE.PointLight>(null)
  const strobeTarget = useRef<THREE.Object3D>(null)
  useLayoutEffect(() => {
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
    cabin.current?.layers.set(STREET_LIGHT_LAYER)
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
    for (const [m, ws] of left.current) m.emissiveIntensity = 0.1 + (ws ? 32 : 10) * l
    for (const [m, ws] of right.current) m.emissiveIntensity = 0.1 + (ws ? 32 : 10) * r
    // ombres du faisceau : à chaque image quand on regarde dehors, sinon de temps en temps
    if (beam.current) {
      beam.current.shadow.autoUpdate = false
      beam.current.shadow.needsUpdate = lookingOut() || (tick.current++ & 7) === 0
    }
    if (strobe.current) strobe.current.intensity = 55 * Math.max(l, r)
    // le stroboscope de pare-brise éclaire l'habitacle et la vitre : il se voit d'en haut
    if (cabin.current) cabin.current.intensity = 7 * Math.max(l, r)
  })
  return (
    <group {...props}>
      <group ref={model}>{children}</group>
      <group ref={extras}>
        <LedRoofBeacon position={roof} />
        <DashStrobe position={dash} />
        <GrilleStrobes position={[grille[0], grille[1], grille[2]]} spread={grille[3]} />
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
      <pointLight ref={cabin} position={[dash[0] - 0.12, dash[1] + 0.12, dash[2]]} color="#3a74ff" intensity={0} distance={2.4} decay={1.6} />
      {/* éclats vers l'avant (pare-brise et calandre) : sur la chaussée devant le véhicule */}
      <spotLight ref={strobe} position={front} color="#3a74ff" intensity={0} angle={0.75} penumbra={0.7} distance={14} decay={1.5} />
      <object3D ref={strobeTarget} position={[front[0] + 6, 0, front[2]]} />
    </group>
  )
}

/** Enfants affichés seulement quand on regarde par la fenêtre */
function OnlyLookingOut({ children }: { children: React.ReactNode }) {
  const g = useRef<THREE.Group>(null)
  useFrame(() => {
    if (g.current) g.current.visible = lookingOut()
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

export default function StreetSceneContent() {
  const G = STREET.ground
  const { t0, reduced } = useContext(Ctx)
  const root = useRef<THREE.Group>(null)
  useLayoutEffect(() => {
    if (root.current) sanitize(root.current)
  }, [])
  // variante « regard par la fenêtre » (lumières de la rue allumées) compilée en
  // tâche de fond après l'intro : pas de gel au premier clic sur la fenêtre
  const { gl, scene, camera } = useThree()
  useEffect(() => {
    const id = window.setTimeout(() => {
      const cam = camera.clone()
      cam.layers.enable(STREET_LIGHT_LAYER)
      gl.compileAsync(scene, cam).catch(() => {})
    }, 7000)
    return () => window.clearTimeout(id)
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
          <PoliceLights phase={VEHICLE_PHASES[0]} roof={[1.04, VAN.roofY, -0.22]} dash={[1.84, 1.2, 0]} front={[2.62, 0.75, 0]} grille={[2.57, 0.795, 0, 0.48]} position={[VAN.x - STREET.x, 0, VAN.z]} rotation={[0, VAN.rotY, 0]}>
            <UnmarkedPoliceVan />
          </PoliceLights>
          <PoliceLights phase={VEHICLE_PHASES[1]} roof={[0.14, 1.43, -0.34]} dash={[0.84, 0.9, 0]} front={[2.38, 0.55, 0]} grille={[2.385, 0.3, 0, 0.55]} position={[-1.7, 0, -6]} rotation={[0, -Math.PI / 2 + 0.12, 0]}>
            <UnmarkedPoliceCar />
          </PoliceLights>
          <PoliceLights phase={VEHICLE_PHASES[2]} roof={[0.14, 1.43, -0.34]} dash={[0.84, 0.9, 0]} front={[2.38, 0.55, 0]} grille={[2.385, 0.3, 0, 0.55]} position={[2.2, 0, -1.5]} rotation={[0, Math.PI / 2 - 0.35, 0]}>
            <UnmarkedPoliceCar />
          </PoliceLights>
        </OnlyLookingOut>
      </group>
      {/* en face : trois immeubles côte à côte */}
      {[-16, 0, 16].map((z, i) => (
        <HaussmannFacade key={z} seed={i + 1} position={[STREET.farFace, G, z]} rotation={[0, Math.PI / 2, 0]} />
      ))}
      <Rain />
    </group>
  )
}

