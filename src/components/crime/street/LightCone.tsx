/* Faisceau de lumière visible dans la pluie (même principe que le cône de la
   lampe de bureau) : cône ouvert, mélange additif, plus dense au cœur et vers
   la source, qui s'éteint au bout ; la pluie qui le traverse le fait scintiller.
   Le sommet est à l'origine, le cône part vers -Y : on l'oriente avec la
   rotation du groupe parent ou avec aim(). */
import { forwardRef, useEffect, useMemo } from "react"
import { useFrame } from "@react-three/fiber"
import * as THREE from "three"

const VERT = /* glsl */ `
varying vec2 vUv;
varying vec3 vN;
varying vec3 vV;
varying vec3 vW;
void main() {
  vUv = uv;
  vN = normalize(normalMatrix * normal);
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vV = normalize(-mv.xyz);
  vW = (modelMatrix * vec4(position, 1.0)).xyz;
  gl_Position = projectionMatrix * mv;
}`

const FRAG = /* glsl */ `
uniform vec3 uColor;
uniform float uPower;
uniform float uTime;
varying vec2 vUv;
varying vec3 vN;
varying vec3 vV;
varying vec3 vW;
float hash(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
void main() {
  // uv.y : 1 à la source, 0 au bout
  float along = smoothstep(0.0, 0.75, vUv.y) * smoothstep(1.0, 0.94, vUv.y);
  along *= 0.35 + 0.65 * vUv.y * vUv.y;
  // cœur dense, bords doux (face à la caméra = traverse plus de brume)
  float core = pow(abs(dot(normalize(vN), normalize(vV))), 1.6);
  // pluie dans le faisceau : fines stries qui tombent
  vec3 q = vec3(vW.x * 90.0, vW.y * 4.0 + uTime * 30.0, vW.z * 90.0);
  float streak = step(0.96, hash(floor(q)));
  float shimmer = 0.9 + 0.3 * streak;
  // plafonné : une valeur démesurée (ou invalide) noircirait tout l'écran via le flou lumineux
  gl_FragColor = vec4(min(uColor * along * core * shimmer * uPower, vec3(6.0)), 1.0);
}`

type Props = {
  color: string
  /** intensité de départ (mise à jour ensuite via material.uniforms.uPower) */
  power: number
  length: number
  /** rayon à la source et au bout */
  r0: number
  r1: number
} & Omit<React.ComponentProps<"mesh">, "args">

export const LightCone = forwardRef<THREE.Mesh, Props>(function LightCone({ color, power, length, r0, r1, ...props }, ref) {
  const res = useMemo(() => {
    const geo = new THREE.CylinderGeometry(r0, r1, length, 32, 1, true)
    geo.translate(0, -length / 2, 0)
    const mat = new THREE.ShaderMaterial({
      uniforms: { uColor: { value: new THREE.Color(color) }, uPower: { value: power }, uTime: { value: 0 } },
      vertexShader: VERT,
      fragmentShader: FRAG,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      toneMapped: false,
    })
    return { geo, mat }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [r0, r1, length, color])
  useEffect(
    () => () => {
      res.geo.dispose()
      res.mat.dispose()
    },
    [res]
  )
  useFrame(({ clock }) => {
    res.mat.uniforms.uTime.value = clock.elapsedTime
  })
  return <mesh ref={ref} geometry={res.geo} material={res.mat} raycast={() => null} castShadow={false} receiveShadow={false} renderOrder={6} {...props} />
})

const DOWN = new THREE.Vector3(0, -1, 0)
const tmp = new THREE.Vector3()
/** oriente le cône (sommet en `from`, repère du parent) vers `to` */
export function aim(cone: THREE.Object3D, from: THREE.Vector3Like, to: THREE.Vector3Like) {
  cone.position.copy(from as THREE.Vector3)
  tmp.set(to.x - from.x, to.y - from.y, to.z - from.z).normalize()
  cone.quaternion.setFromUnitVectors(DOWN, tmp)
}
