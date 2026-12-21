import { useEffect, useMemo, useRef } from "react"
import { useFrame } from "@react-three/fiber"
import * as THREE from "three"
import { STREET, WINDOW, lookingOut } from "../trip"

/* ─── Coque invisible : depuis la maquette, la rue ne se voit que par la vitre ───
   Elle n'écrit que la profondeur (rien à l'écran) et passe avant tout le reste. */
export function Occluder() {
  const res = useMemo(() => {
    const mat = new THREE.MeshBasicMaterial({
      colorWrite: false,
      side: THREE.DoubleSide,
    })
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
      box(-X0 - 3.06, 0.01, 2 * hw, (X0 - 3.06) / 2, WINDOW.y + hh, WINDOW.z),
    ]
    return { mat, parts }
  }, [])
  useEffect(
    () => () => {
      res.mat.dispose()
      res.parts.forEach((g) => g.dispose())
    },
    [res],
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
