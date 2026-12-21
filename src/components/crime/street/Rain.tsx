/* Pluie de la rue, entièrement dans le shader :
   - gouttes : fines traînées (flou de mouvement) toujours tournées vers la
     caméra, plus brillantes à la tête, qui prennent la lumière chaude des
     réverbères et les éclats bleus des gyrophares quand elles passent près ;
   - éclaboussures : petites couronnes qui s'ouvrent et s'éteignent sur la
     chaussée et les trottoirs.
   Mélange additif, sans écriture de profondeur : aucun tri, un seul appel
   de dessin pour chacun. */
import { useEffect, useMemo } from "react"
import { useFrame } from "@react-three/fiber"
import * as THREE from "three"
import { WINDOW_CLIP_GLSL, windowClipUniforms } from "./windowClip"

export type RainLights = {
  /** réverbères (position monde de la lanterne) */
  lamps: THREE.Vector3[]
  /** véhicules (position monde des feux) ; l'intensité est mise à jour par l'appelant */
  vehicles: THREE.Vector4[]
}

const DROP_VERT = /* glsl */ `
uniform float uTime;
uniform vec3 uMin;
uniform vec3 uSize;
attribute vec3 aPos;
attribute float aSeed;
varying vec2 vQ;
varying vec3 vW;
varying float vFade;
#include <fog_pars_vertex>
void main() {
  float speed = 8.0 + aSeed * 4.0;
  vec3 p = aPos;
  p.y = uMin.y + mod(p.y - uMin.y - uTime * speed, uSize.y);
  // vent léger vers la rue : les gouttes penchent (jamais vers la maquette)
  p.x -= (p.y - uMin.y) * 0.05;
  vec3 axis = normalize(vec3(-0.05 * speed / 9.0, 1.0, 0.0));
  vec4 wp = modelMatrix * vec4(p, 1.0);
  vec3 toCam = cameraPosition - wp.xyz;
  float dist = length(toCam);
  vec3 side = normalize(cross(axis, toCam / dist));
  // longueur = chemin parcouru pendant l'exposition (flou de mouvement)
  float len = 0.22 + 0.03 * speed;
  // au moins ~1 pixel de large : au loin on élargit mais on éteint d'autant
  float w = max(0.0045, dist * 0.0011);
  // trop près de l'objectif, une goutte ferait une barre floue : on l'efface
  vFade = 0.0045 / w * smoothstep(0.9, 2.6, dist);
  wp.xyz += axis * position.y * len + side * position.x * w;
  vQ = position.xy * 2.0;
  vW = wp.xyz;
  vec4 mvPosition = viewMatrix * wp;
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`

const LIGHT_FN = /* glsl */ `
uniform vec3 uLamps[6];
uniform vec4 uVeh[4];
vec3 lightAt(vec3 w) {
  // nuit : un fond froid très discret
  vec3 c = vec3(0.30, 0.36, 0.48) * 0.22;
  for (int i = 0; i < 6; i++) {
    vec3 d = w - uLamps[i];
    // sous la lanterne (cône vers le bas) : bien plus fort qu'au-dessus
    float below = smoothstep(0.4, -0.6, d.y) * 0.85 + 0.15;
    c += vec3(1.0, 0.68, 0.36) * 2.4 * below / (1.0 + dot(d, d) * 0.55);
  }
  for (int i = 0; i < 4; i++) {
    vec3 d = w - uVeh[i].xyz;
    c += vec3(0.22, 0.42, 1.0) * uVeh[i].w * 3.2 / (1.0 + dot(d, d) * 0.18);
  }
  return c;
}`

const DROP_FRAG = /* glsl */ `
varying vec2 vQ;
varying vec3 vW;
varying float vFade;
${LIGHT_FN}
${WINDOW_CLIP_GLSL}
#include <fog_pars_fragment>
void main() {
  if (!throughWindow(vW)) discard;
  // profil en travers : cœur net, bords doux
  float across = exp(-vQ.x * vQ.x * 4.0);
  // tête en bas (brillante), traînée qui s'efface vers le haut
  float along = smoothstep(-1.0, -0.82, vQ.y) * mix(1.0, 0.0, smoothstep(-0.9, 1.0, vQ.y));
  float a = across * along * vFade * 0.75;
  vec3 col = min(lightAt(vW) * a, vec3(6.0));
  gl_FragColor = vec4(col, 1.0);
  #include <fog_fragment>
}`

const SPLASH_VERT = /* glsl */ `
uniform float uTime;
attribute vec3 aPos;
attribute float aSeed;
varying vec2 vUv;
varying float vAge;
varying vec3 vW;
#include <fog_pars_vertex>
void main() {
  // chaque éclaboussure renaît à un endroit voisin à chaque cycle
  float period = 0.35 + aSeed * 0.4;
  float cyc = uTime / period + aSeed * 17.0;
  float age = fract(cyc);
  float k = floor(cyc);
  vec2 jitter = vec2(fract(sin(k * 12.9898 + aSeed * 78.233) * 43758.5453), fract(sin(k * 39.346 + aSeed * 11.135) * 24634.6345)) - 0.5;
  vec3 p = aPos + vec3(jitter.x * 1.6, 0.0, jitter.y * 1.6);
  float s = 0.03 + 0.11 * sqrt(age);
  vec4 wp = modelMatrix * vec4(p + vec3(position.x * s, 0.0, -position.y * s), 1.0);
  vUv = position.xy * 2.0;
  vAge = age;
  vW = wp.xyz;
  vec4 mvPosition = viewMatrix * wp;
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`

const SPLASH_FRAG = /* glsl */ `
varying vec2 vUv;
varying float vAge;
varying vec3 vW;
${LIGHT_FN}
${WINDOW_CLIP_GLSL}
#include <fog_pars_fragment>
void main() {
  if (!throughWindow(vW)) discard;
  float r = length(vUv);
  // couronne fine qui s'ouvre, et un point d'impact au tout début
  // couronne brisée (gouttelettes projetées), pas un cercle parfait
  float ang = atan(vUv.y, vUv.x);
  float broken = smoothstep(0.2, 0.8, sin(ang * 7.0 + vAge * 3.0) * 0.5 + 0.5);
  float ring = smoothstep(0.2, 0.0, abs(r - 0.8)) * broken * (1.0 - vAge);
  float dot0 = smoothstep(0.4, 0.0, r) * smoothstep(0.3, 0.0, vAge);
  float a = (ring * 0.3 + dot0 * 0.8) * (1.0 - vAge) * (1.0 - vAge);
  gl_FragColor = vec4(lightAt(vW + vec3(0.0, 0.35, 0.0)) * a * 0.9, 1.0);
  #include <fog_fragment>
}`

function makeMat(vert: string, frag: string, lights: RainLights) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uMin: { value: new THREE.Vector3() },
      uSize: { value: new THREE.Vector3() },
      uLamps: { value: lights.lamps },
      uVeh: { value: lights.vehicles },
      ...windowClipUniforms(),
      ...THREE.UniformsLib.fog,
    },
    vertexShader: vert,
    fragmentShader: frag,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    fog: true,
    toneMapped: false,
  })
}

/** Gouttes dans la boîte [min, min + size] ; éclaboussures sur les sols
    donnés (rectangles x0, x1, z0, z1 à la hauteur y). */
export function Rain({
  min,
  size,
  count = 5200,
  floors,
  splashes = 1100,
  lights,
}: {
  min: [number, number, number]
  size: [number, number, number]
  count?: number
  floors: { x0: number; x1: number; z0: number; z1: number; y: number }[]
  splashes?: number
  lights: RainLights
}) {
  const res = useMemo(() => {
    let s = 12345
    const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647)
    const quad = new THREE.PlaneGeometry(1, 1)

    const drops = new THREE.InstancedBufferGeometry()
    drops.index = quad.index
    drops.setAttribute("position", quad.getAttribute("position"))
    const pos = new Float32Array(count * 3)
    const seed = new Float32Array(count)
    for (let i = 0; i < count; i++) {
      pos.set([min[0] + rnd() * size[0], min[1] + rnd() * size[1], min[2] + rnd() * size[2]], i * 3)
      seed[i] = rnd()
    }
    drops.setAttribute("aPos", new THREE.InstancedBufferAttribute(pos, 3))
    drops.setAttribute("aSeed", new THREE.InstancedBufferAttribute(seed, 1))
    drops.instanceCount = count

    const spl = new THREE.InstancedBufferGeometry()
    spl.index = quad.index
    spl.setAttribute("position", quad.getAttribute("position"))
    const area = floors.map((f) => (f.x1 - f.x0) * (f.z1 - f.z0))
    const total = area.reduce((a, b) => a + b, 0)
    const sp = new Float32Array(splashes * 3)
    const ss = new Float32Array(splashes)
    for (let i = 0; i < splashes; i++) {
      let pick = rnd() * total
      let f = floors[0]
      for (let k = 0; k < floors.length; k++) {
        f = floors[k]
        if ((pick -= area[k]) <= 0) break
      }
      // en retrait des bords (jamais plus d'un cinquième de la largeur : toits des véhicules)
      const m = Math.min(0.8, (f.x1 - f.x0) * 0.2)
      sp.set([f.x0 + m + rnd() * (f.x1 - f.x0 - 2 * m), f.y + 0.012, f.z0 + rnd() * (f.z1 - f.z0)], i * 3)
      ss[i] = rnd()
    }
    spl.setAttribute("aPos", new THREE.InstancedBufferAttribute(sp, 3))
    spl.setAttribute("aSeed", new THREE.InstancedBufferAttribute(ss, 1))
    spl.instanceCount = splashes

    const dropMat = makeMat(DROP_VERT, DROP_FRAG, lights)
    dropMat.uniforms.uMin.value.fromArray(min)
    dropMat.uniforms.uSize.value.fromArray(size)
    const splMat = makeMat(SPLASH_VERT, SPLASH_FRAG, lights)
    return { quad, drops, spl, dropMat, splMat }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [count, splashes])
  useEffect(
    () => () => {
      res.quad.dispose()
      res.drops.dispose()
      res.spl.dispose()
      res.dropMat.dispose()
      res.splMat.dispose()
    },
    [res]
  )
  useFrame(({ clock }) => {
    res.dropMat.uniforms.uTime.value = clock.elapsedTime
    res.splMat.uniforms.uTime.value = clock.elapsedTime
  })
  return (
    <>
      <mesh geometry={res.drops} material={res.dropMat} frustumCulled={false} raycast={() => null} renderOrder={5} />
      <mesh geometry={res.spl} material={res.splMat} frustumCulled={false} raycast={() => null} renderOrder={4} />
    </>
  )
}
