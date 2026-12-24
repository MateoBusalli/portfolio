/* Le bureau de l'enquêteur (modèles Gemini : Desk, DeskProps) et le dossier
   26-MB, à l'échelle de la pièce. Le dossier tombe fermé sur le bureau (pouf de
   poussière), s'ouvre (le diorama, collé à la page de gauche, se déplie avec
   elle : voir Diorama), puis le briefing se joue sur la fiche, page de droite,
   dont les mots se caviardent un à un. Tout reste ensuite, sous le diorama. */
import { useEffect, useLayoutEffect, useMemo, useRef } from "react"
import { useFrame } from "@react-three/fiber"
import * as THREE from "three"
import { CaseFolder } from "./CaseFolder"
import { folderProto, introSync, popupState } from "./popup"
import { OPEN, DESK_ORIGIN, DESK_SCALE, FOLDER_Y, INTRO_END, LAND, SCALE, SPINE_X, coverAngle, dropHeight, sheetRect } from "./paths"
import { DeskProps, LAMP_AIM, LAMP_BULB } from "./DeskProps"
import { lookingOut } from "../trip"
import { REDACT_AT, REDACT_DUR } from "./briefShots"
import { REDACT_RECTS } from "./ficheRedact"

/** ombres de la lampe de travail : carte plus petite sur téléphone */
const LAMP_MAP = typeof window !== "undefined" && window.matchMedia("(pointer: coarse)").matches ? 1024 : 2048

/** la fiche de renseignement (sans caviardage : il est dessiné par-dessus) */
export const ficheSrc = (lang: "fr" | "en") => `${import.meta.env.BASE_URL}intro/fiche-${lang}.jpg`
const pageLang = (): "fr" | "en" => (document.documentElement.lang === "fr" ? "fr" : "en")

/** fiche dessinée dans un canevas : l'image, puis les barres de caviardage
    déjà tracées à l'instant bt du briefing (chacune s'étire de gauche à droite) */
function ficheCanvas() {
  const cv = document.createElement("canvas")
  cv.width = 900
  cv.height = 1200
  const c = cv.getContext("2d")!
  const tex = new THREE.CanvasTexture(cv)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 8
  let img: HTMLImageElement | null = null
  let lang = pageLang()
  let key = ""
  const load = () => {
    const im = new Image()
    im.onload = () => {
      img = im
      key = ""
    }
    im.src = ficheSrc(lang)
  }
  load()
  const draw = (bt: number) => {
    const l = pageLang()
    if (l !== lang) {
      lang = l
      load()
    }
    if (!img) return
    const rects = REDACT_RECTS[lang]
    const prog = rects.map((_, i) => Math.min(1, Math.max(0, (bt - (REDACT_AT[i] ?? 6.5)) / (REDACT_DUR[i] ?? 0.22))))
    const k = prog.map((p) => p.toFixed(3)).join(",")
    if (k === key) return
    key = k
    c.drawImage(img, 0, 0, 900, 1200)
    c.fillStyle = "#141210"
    rects.forEach(([x, y, w, h], i) => {
      const p = prog[i]
      if (p <= 0) return
      // feutre noir : bords un peu irréguliers
      c.beginPath()
      c.moveTo(x - 3, y + 2)
      c.lineTo(x + (w + 6) * p - 3, y)
      c.lineTo(x + (w + 6) * p - 5, y + h)
      c.lineTo(x - 2, y + h - 1)
      c.closePath()
      c.fill()
    })
    tex.needsUpdate = true
  }
  return { tex, draw }
}

/** pouf de poussière quand le dossier touche le bureau : particules qui fusent
    du bord du dossier, montent un peu et s'éteignent */
function dustPuff() {
  const N = 160
  const pos = new Float32Array(N * 3)
  const vel = new Float32Array(N * 3)
  const hw = (0.27 * 30) / 2
  const hd = (0.34 * 30) / 2
  let s = 3
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647)
  for (let i = 0; i < N; i++) {
    // un point du pourtour du dossier fermé, poussé vers l'extérieur
    const side = Math.floor(rnd() * 4)
    const u = rnd() * 2 - 1
    const x = side < 2 ? u * hw : side === 2 ? -hw : hw
    const z = side >= 2 ? u * hd : side === 0 ? -hd : hd
    pos.set([x, 0.1, z], i * 3)
    const l = Math.hypot(x, z) || 1
    const sp = 4 + rnd() * 9
    vel.set([(x / l) * sp, 1.2 + rnd() * 3.2, (z / l) * sp], i * 3)
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3))
  geo.setAttribute("velocity", new THREE.BufferAttribute(vel, 3))
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { uT: { value: -1 }, uScale: { value: 300 } },
    vertexShader: /* glsl */ `
      attribute vec3 velocity;
      uniform float uT;
      uniform float uScale;
      varying float vA;
      void main() {
        float t = max(uT, 0.0);
        // freinées par l'air (1 - e^-kt), retombent à peine
        float k = 3.2;
        vec3 p = position + velocity * (1.0 - exp(-k * t)) / k + vec3(0.0, -0.4 * t * t, 0.0);
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        float life = clamp(t / 1.6, 0.0, 1.0);
        vA = (uT < 0.0 ? 0.0 : 1.0) * (1.0 - life) * smoothstep(0.0, 0.06, t);
        gl_PointSize = uScale * (0.5 + 1.6 * life) / -mv.z;
      }`,
    fragmentShader: /* glsl */ `
      varying float vA;
      void main() {
        vec2 c = gl_PointCoord - 0.5;
        float a = smoothstep(0.5, 0.0, length(c)) * vA * 0.45;
        if (a < 0.003) discard;
        gl_FragColor = vec4(vec3(0.78, 0.72, 0.62) * a, a);
      }`,
  })
  return { geo, mat }
}

export function IntroFolder() {
  const fall = useRef<THREE.Group>(null)
  const folder = useRef<THREE.Group>(null)
  const desk = useRef<THREE.Group>(null)
  const lamp = useRef<THREE.SpotLight>(null)
  const LAMP_POWER = 300
  const cover = useRef<THREE.Object3D | null>(null)
  const res = useMemo(() => {
    const fiche = ficheCanvas()
    const dust = dustPuff()
    return { ficheTex: fiche.tex, drawFiche: fiche.draw, dust }
  }, [])
  useEffect(
    () => () => {
      res.ficheTex.dispose()
      res.dust.geo.dispose()
      res.dust.mat.dispose()
    },
    [res]
  )
  const lampPos = useMemo(() => new THREE.Vector3(...LAMP_BULB).multiplyScalar(DESK_SCALE).add(DESK_ORIGIN), [])
  useLayoutEffect(() => {
    folderProto.obj = folder.current
    // relevé de la fiche (page de droite) dans le monde, dossier posé : le briefing la vise
    folder.current?.updateWorldMatrix(true, true)
    folder.current?.traverse((o) => {
      if (o.name === "cover") cover.current = o
      if (o.name === "top-sheet") {
        const b = new THREE.Box3().setFromObject(o)
        Object.assign(sheetRect, { ready: true, x0: b.min.x, x1: b.max.x, z0: b.min.z, z1: b.max.z, y: b.max.y })
      }
    })
    if (lamp.current) {
      lamp.current.target.position.set(...LAMP_AIM).multiplyScalar(DESK_SCALE).add(DESK_ORIGIN)
      lamp.current.parent?.add(lamp.current.target)
    }
  }, [])

  useFrame(({ clock, camera, scene }) => {
    const g = fall.current
    if (!g) return
    const now = clock.elapsedTime
    if (import.meta.env.DEV) {
      // débogage : figer l'intro à l'instant __fallFreeze
      const w = window as unknown as { __fallFreeze?: number }
      if (w.__fallFreeze !== undefined) popupState.fall = now - w.__fallFreeze
    }
    // intro passée : le dossier est posé, ouvert, le diorama déplié
    if (introSync.skip) {
      introSync.skip = false
      popupState.fall = now - INTRO_END - 1
      popupState.start = now + 0.15
    }
    // écran d'accueil : la scène attend au tout début de l'intro
    if (introSync.pending && Number.isFinite(popupState.fall)) {
      popupState.fall = now
      popupState.start = now + INTRO_END
    }
    const tau = now - popupState.fall
    if (import.meta.env.DEV) Object.assign((window as unknown as { __intro: object }).__intro, { tau, cam: camera, scene })
    const live = Number.isFinite(tau)
    // chute : caché au-dessus, tombe, rebondit à peine
    const h = live ? dropHeight(tau) : 0
    g.position.y = h
    // regard par la fenêtre : le bureau et le dossier passeraient devant la rue
    const out = lookingOut()
    g.visible = h < 500 && !out
    if (desk.current) desk.current.visible = !out
    // ouverture : la couverture passe de fermée (sur la fiche) à ouverte à plat
    if (cover.current) cover.current.rotation.z = live ? coverAngle(tau) : Math.PI
    // pas de briefing : la fiche est déjà caviardée
    res.drawFiche(99)
    // lampe de bureau : flaque chaude sur le sous-main ; baissée pendant le
    // briefing (la caméra est collée au papier, sinon il brûle)
    if (lamp.current) {
      const b = live ? Math.min(1, Math.max(0, (tau - OPEN[0] - 0.2) / 1.1)) * (0.6 + 0.4 * Math.min(1, Math.max(0, (INTRO_END + 0.6 - tau) / 0.9))) : 0.6
      lamp.current.intensity = LAMP_POWER * (1 - 0.72 * b)
    }
    // pouf de poussière à l'atterrissage
    const dt = live ? tau - LAND : 99
    res.dust.mat.uniforms.uT.value = dt > -0.01 && dt < 2 ? dt : -1
  })

  return (
    <group userData={{ noIntroClip: true }}>
      {/* bureau et objets (modèles en mètres) : le plateau affleure sous le sous-main du dossier */}
      <group ref={desk} position={DESK_ORIGIN.toArray()} scale={DESK_SCALE}>
        <DeskProps />
      </group>
      <group ref={fall}>
        {/* dossier : la couverture s'ouvre vers la gauche, sous la pièce ; la fiche est à droite */}
        <group ref={folder} position={[SPINE_X, FOLDER_Y, 0]} scale={SCALE}>
          <CaseFolder sheet={res.ficheTex} open={1} />
        </group>
      </group>
      {/* pouf de poussière, autour du dossier fermé */}
      <points geometry={res.dust.geo} material={res.dust.mat} position={[SPINE_X + (0.27 * 30) / 2, FOLDER_Y, 0]} frustumCulled={false} raycast={() => null} />
      {/* lampe de bureau (l'ampoule du modèle) : lumière chaude sur le dossier */}
      <spotLight ref={lamp} position={lampPos.toArray()} angle={0.7} penumbra={0.9} intensity={210} distance={70} decay={1.1} color="#ffd9a6" castShadow userData={{ shadowEvery: 6 }} shadow-mapSize={[LAMP_MAP, LAMP_MAP]} shadow-bias={-0.0002} shadow-normalBias={0.04} shadow-camera-near={2} shadow-camera-far={60} />
    </group>
  )
}
