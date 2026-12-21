/* La rue ne se voit QUE par la fenêtre : chaque pixel de la rue (image précalculée,
   pluie) n'est gardé que si le rayon caméra -> pixel passe par l'ouverture de la
   fenêtre (plan intérieur du mur de gauche). Remplace la coque invisible, qui
   cachait aussi la lueur sous la maquette et scintillait contre le mur. */
import * as THREE from "three"

/** ouverture de la fenêtre dans le plan intérieur du mur (x = -3) */
const OPENING = { x: -3.0, z0: -0.1, z1: 1.3, y0: 1.07, y1: 2.23 }

export const windowClipUniforms = () => ({
  uWin: { value: new THREE.Vector4(OPENING.z0, OPENING.z1, OPENING.y0, OPENING.y1) },
  uWinX: { value: OPENING.x },
})

export const WINDOW_CLIP_GLSL = /* glsl */ `
uniform vec4 uWin;
uniform float uWinX;
bool throughWindow(vec3 w) {
  vec3 rd = w - cameraPosition;
  // caméra déjà du côté de la rue (précalcul) : rien à couper
  if (cameraPosition.x <= uWinX || rd.x >= 0.0) return true;
  vec3 p = cameraPosition + rd * ((uWinX - cameraPosition.x) / rd.x);
  return p.z >= uWin.x && p.z <= uWin.y && p.y >= uWin.z && p.y <= uWin.w;
}`
