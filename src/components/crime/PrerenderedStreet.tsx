/* La rue précalculée. Au lieu de la scène 3D (lumières, ombres, véhicules
   calculés à chaque image), une vidéo en boucle rendue à l'avance depuis la
   place de l'œil à la fenêtre, en panorama partiel : tourner la tête revient à
   regarder une autre partie de l'image (exact pour une rotation sur place).
   Une carte de profondeur précalculée (la rue ne bouge pas) donne à chaque
   pixel sa vraie distance : la pluie, en temps réel devant, passe derrière les
   véhicules et les réverbères et éclabousse le sol, les trottoirs, les toits.
   Précalcul : outil tools/street-bake (avec ?street3d pour charger la scène 3D). */
import { useContext, useEffect, useMemo, useRef } from "react"
import { useFrame } from "@react-three/fiber"
import * as THREE from "three"
import { fold } from "./intro/popup"
import { Rain, type RainLights } from "./street/Rain"
import { WINDOW_CLIP_GLSL, windowClipUniforms } from "./street/windowClip"
import { LOOP_S, STREET, VAN, streetClock } from "./trip"
import { Ctx } from "./primitives"
import bake from "./street/bake.json"

/** rue 3D temps réel (pour le précalcul) : ?street3d dans l'adresse */
export const STREET_VIDEO = !(typeof window !== "undefined" && new URLSearchParams(window.location.search).has("street3d"))

const BASE = import.meta.env.BASE_URL
const EYE = new THREE.Vector3(...(bake.eye as [number, number, number]))

const VERT = /* glsl */ `
uniform vec3 uEye;
varying vec3 vDir;
varying vec3 vWorld;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  vDir = w.xyz - uEye;
  vWorld = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}`

const FRAG = /* glsl */ `
uniform sampler2D uTex;
uniform sampler2D uStill;
uniform sampler2D uDepth;
uniform vec4 uRange;
uniform vec3 uEye;
uniform float uDepthMax;
uniform int uSteps;
uniform int uRefine;
uniform mat4 uProj;
varying vec3 vDir;
varying vec3 vWorld;
${WINDOW_CLIP_GLSL}
vec2 dirToUv(vec3 d) {
  float yaw = atan(-d.z, -d.x);
  float pitch = asin(clamp(d.y, -1.0, 1.0));
  return vec2((yaw - uRange.x) / (uRange.y - uRange.x), (pitch - uRange.z) / (uRange.w - uRange.z));
}
bool outside(vec2 uv) { return uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0; }
/** distance œil -> surface dans cette direction (16 bits sur rouge + vert) ; 0 : rien */
float depthAt(vec2 uv) {
  vec4 e = texture2D(uDepth, uv);
  float r = (e.r * 65280.0 + e.g * 255.0) / 65535.0 * uDepthMax;
  return (r < 0.05 || r > uDepthMax * 0.995) ? 0.0 : r;
}
/** les images stockent x / (1 + x) en sRGB : on retrouve la lumière d'origine
    (au-delà de 1 pour les lanternes et les phares, que le flou lumineux reprend) */
vec3 decode(vec3 c) {
  vec3 s = min(pow(c, vec3(2.2)), vec3(0.985));
  return s / (1.0 - s);
}
void main() {
  // seulement à travers l'ouverture de la fenêtre (vu de la maquette comme de la vitre)
  if (!throughWindow(vWorld)) discard;
  vec3 ro = cameraPosition;
  // près de l'œil : la vidéo, telle quelle ; de loin : l'image fixe reprojetée
  float kFar = smoothstep(0.25, 1.5, distance(ro, uEye));
  vec3 dN = normalize(vDir);
  vec2 uvN = dirToUv(dN);
  bool nearOk = !outside(uvN);
  vec3 col = nearOk ? decode(texture2D(uTex, uvN).rgb) : vec3(0.0);
  vec3 d = dN;
  float r = 0.0;
  bool hit = false;
  if (kFar > 0.0) {
    // l'image n'a été rendue que depuis l'œil : on avance le long du rayon de la
    // caméra, depuis la vitre, jusqu'à toucher la surface de la carte de
    // profondeur. Les objets sont des coques minces : derrière un réverbère, on
    // continue (sinon il s'étire). L'image fixe n'a ni faisceaux ni halos, qui
    // n'ont pas de profondeur et se colleraient sur la chaussée.
    vec3 rd = normalize(vWorld - ro);
    float t = max(0.0, (uWinX - ro.x) / min(rd.x, -1e-4));
    float step = 0.05;
    vec3 dF = dN;
    float prevT = t;
    bool prevFront = true;
    for (int i = 0; i < uSteps; i++) {
      vec3 e = ro + rd * t - uEye;
      float len = length(e);
      vec3 dd = e / len;
      vec2 q = dirToUv(dd);
      if (outside(q)) break;
      float rr = depthAt(q);
      bool front = rr == 0.0 || len < rr;
      if (!front && prevFront) {
        // on vient de passer derrière une surface : on resserre le point de passage
        float a = prevT;
        float b = t;
        for (int k = 0; k < uRefine; k++) {
          float m = 0.5 * (a + b);
          vec3 em = ro + rd * m - uEye;
          float rm = depthAt(dirToUv(normalize(em)));
          if (rm == 0.0 || length(em) < rm) a = m; else b = m;
        }
        vec3 eb = ro + rd * b - uEye;
        float lb = length(eb);
        vec3 db = eb / lb;
        float rb = depthAt(dirToUv(db));
        // coque mince (une dizaine de centimètres) : sinon un réverbère s'étire
        if (rb > 0.0 && lb - rb < 0.1 + 0.01 * rb) {
          dF = db;
          r = rb;
          hit = true;
          break;
        }
      }
      prevFront = front;
      prevT = t;
      t += step;
      step = min(step * 1.03, 0.3);
    }
    vec3 cF = hit ? decode(texture2D(uStill, dirToUv(dF)).rgb) : vec3(0.0);
    col = mix(col, cF, kFar);
    if (kFar > 0.5) d = dF;
  }
  if (kFar > 0.5 ? !hit : !nearOk) discard;
  gl_FragColor = vec4(col, 1.0);
  // profondeur réelle du pixel, un peu reculée (1 %) : les éclaboussures posées
  // sur une surface passent devant elle
  if (kFar <= 0.5) r = depthAt(uvN);
  if (r == 0.0) {
    gl_FragDepth = 0.99999;
  } else {
    vec4 clip = uProj * viewMatrix * vec4(uEye + d * r * 1.01, 1.0);
    gl_FragDepth = clamp(clip.z / clip.w * 0.5 + 0.5, 0.0, 0.99999);
  }
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`

const flash3 = (u: number) => {
  let v = 0
  for (let k = 0; k < 3; k++) {
    const x = (u - (0.035 + k * 0.07)) / 0.019
    v += Math.exp(-x * x)
  }
  return Math.min(1, v)
}

export function PrerenderedStreet() {
  const res = useMemo(() => {
    const video = document.createElement("video")
    // téléphones : version 1280 x 828 (H.264 niveau 4.0). L'originale, 2400 x 1552,
    // dépasse ce que beaucoup de téléphones savent décoder (la rue restait noire)
    const small = window.matchMedia("(pointer: coarse), (max-width: 767px)").matches
    video.src = `${BASE}street/${small ? "street-loop-720" : "street-loop"}.mp4`
    video.loop = true
    video.muted = true
    video.playsInline = true
    video.preload = "auto"
    video.crossOrigin = "anonymous"
    const tex = new THREE.VideoTexture(video)
    tex.colorSpace = THREE.NoColorSpace
    tex.minFilter = THREE.LinearFilter
    tex.generateMipmaps = false
    const still = new THREE.TextureLoader().load(`${BASE}street/street-still.jpg`)
    still.colorSpace = THREE.NoColorSpace
    const depth = new THREE.TextureLoader().load(`${BASE}street/street-depth.png`)
    depth.colorSpace = THREE.NoColorSpace
    depth.minFilter = depth.magFilter = THREE.NearestFilter
    depth.generateMipmaps = false
    const mat = new THREE.ShaderMaterial({
      uniforms: {
        uTex: { value: tex },
        uStill: { value: still },
        uDepth: { value: depth },
        uRange: { value: new THREE.Vector4(bake.yaw[0], bake.yaw[1], bake.pitch[0], bake.pitch[1]) },
        uEye: { value: EYE },
        uDepthMax: { value: bake.depthMax },
        // bornes de boucle en uniformes : en constantes, le compilateur déroule les
        // 200 x 6 itérations et le shader met plus de 2 s à se lier (chargement)
        uSteps: { value: 200 },
        uRefine: { value: 6 },
        // projection de la caméra (pas fournie au fragment shader) : mise à jour au rendu
        uProj: { value: new THREE.Matrix4() },
        ...windowClipUniforms(),
      },
      vertexShader: VERT,
      fragmentShader: FRAG,
      side: THREE.BackSide,
    })
    // l'image est posée sur l'intérieur d'une boîte calée sur la coque invisible
    // (rien ne dépasse, vu de la maquette) ; chaque pixel prend la direction
    // œil -> point, la forme de la boîte n'a donc aucune importance
    const y0 = STREET.ground - 1.9
    const geo = new THREE.BoxGeometry(36, 29 - y0, 78).translate(-3.55 - 18, (29 + y0) / 2, 0)
    const onBeforeRender = (_r: THREE.WebGLRenderer, _s: THREE.Scene, cam: THREE.Camera) => {
      mat.uniforms.uProj.value.copy(cam.projectionMatrix)
    }
    return { video, tex, still, depth, mat, geo, onBeforeRender }
  }, [])
  useEffect(() => {
    // en boucle tant qu'elle est montée (expérience complète : visible par la vitre
    // depuis la maquette ; mode léger : le temps du regard par la fenêtre)
    const play = () => void res.video.play().catch(() => {})
    play()
    // lecture automatique refusée (économie d'énergie) : au premier geste
    window.addEventListener("pointerdown", play, { once: true })
    // la lumière bleue de la pièce suit les gyrophares de la vidéo
    streetClock.get = () => (res.video.readyState >= 2 ? bake.t0 + (res.video.currentTime % LOOP_S) : null)
    return () => {
      window.removeEventListener("pointerdown", play)
      streetClock.get = null
      res.video.pause()
      res.video.removeAttribute("src")
      res.video.load()
      res.tex.dispose()
      res.depth.dispose()
      res.still.dispose()
      res.mat.dispose()
      res.geo.dispose()
    }
  }, [res])

  // pluie temps réel : éclairée par les réverbères et les éclats des véhicules (synchronisés)
  const G = STREET.ground
  const V = useMemo(
    () => [
      // fourgons, puis voitures : position des feux, phase de leur horloge, toit (demi-largeur x, demi-longueur z, hauteur)
      { p: [VAN.x, VAN.z], ph: 0, roof: [0.75, 2.1, 1.95] },
      { p: [VAN.x + 0.08, VAN.z + 6.6], ph: 0.83, roof: [0.75, 2.1, 1.95] },
      { p: [STREET.x - 1.7, -6], ph: 0.37, roof: [0.55, 0.9, 1.45] },
      { p: [STREET.x + 2.2, -1.5], ph: 0.61, roof: [0.6, 1.2, 1.64] },
    ],
    []
  )
  const rainLights = useMemo<RainLights>(
    () => ({
      lamps: [-1, 1].flatMap((sx) => [-13.5, 0, 13.5].map((z) => new THREE.Vector3(STREET.x + sx * 4.3, G + 4.05, z))),
      vehicles: V.map((v) => new THREE.Vector4(v.p[0], G + v.roof[2], v.p[1], 0)),
    }),
    [G, V]
  )
  const floors = useMemo(
    () => [
      // chaussée, trottoirs, puis le toit de chaque véhicule
      { x0: STREET.x - 3.9, x1: STREET.x + 3.9, z0: -15, z1: 15, y: G },
      { x0: STREET.x - 7.2, x1: STREET.x - 3.9, z0: -15, z1: 15, y: G + 0.15 },
      { x0: STREET.x + 3.9, x1: -3.7, z0: -15, z1: 15, y: G + 0.15 },
      ...V.map((v) => ({ x0: v.p[0] - v.roof[0], x1: v.p[0] + v.roof[0], z0: v.p[1] - v.roof[1], z1: v.p[1] + v.roof[1], y: G + v.roof[2] })),
    ],
    [G, V]
  )
  const sphere = useRef<THREE.Mesh>(null)
  const root = useRef<THREE.Group>(null)
  const { t0, reduced } = useContext(Ctx)
  useFrame(({ clock }) => {
    // pendant l'intro, le mur de la fenêtre n'est pas encore posé : la rue
    // attend, sinon on la verrait flotter au-dessus du socle
    // et pendant que le diorama se déplie (intro), la rue et la pluie attendent
    if (root.current) root.current.visible = (reduced || clock.elapsedTime - t0.current > 2.6) && fold.k > 0.999
    const t = streetClock.get?.() ?? clock.elapsedTime
    V.forEach((v, i) => {
      const u = (t + v.ph) % 0.42
      rainLights.vehicles[i].w = 0.35 + 0.9 * Math.max(flash3(u), flash3(u - 0.21))
    })
  })
  return (
    <group ref={root} visible={false}>
      <mesh ref={sphere} geometry={res.geo} material={res.mat} raycast={() => null} onBeforeRender={res.onBeforeRender} />
      <Rain min={[-18, G, -20]} size={[14.4, 16, 40]} lights={rainLights} floors={floors} splashes={1300} />
    </group>
  )
}
