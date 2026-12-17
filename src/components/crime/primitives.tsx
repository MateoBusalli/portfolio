/* Primitives partagées par la scène et ses extras (évite un import circulaire). */
import { createContext } from "react"
import type { ThreeElements } from "@react-three/fiber"

export type V3 = [number, number, number]

export const Ctx = createContext<{ reduced: boolean; t0: { current: number } }>({
  reduced: false,
  t0: { current: 0 },
})

export function Box({
  size,
  color,
  rough = 0.7,
  metal = 0,
  emissive,
  emissiveIntensity = 1,
  shadow = true,
  ...props
}: {
  size: V3
  color: string
  rough?: number
  metal?: number
  emissive?: string
  emissiveIntensity?: number
  shadow?: boolean
} & ThreeElements["mesh"]) {
  return (
    <mesh castShadow={shadow} receiveShadow {...props}>
      <boxGeometry args={size} />
      <meshStandardMaterial
        color={color}
        roughness={rough}
        metalness={metal}
        emissive={emissive ?? "#000"}
        emissiveIntensity={emissiveIntensity}
      />
    </mesh>
  )
}

export function Cyl({
  r,
  h,
  color,
  rough = 0.6,
  metal = 0,
  seg = 24,
  ...props
}: { r: number | [number, number]; h: number; color: string; rough?: number; metal?: number; seg?: number } & ThreeElements["mesh"]) {
  const [rt, rb] = Array.isArray(r) ? r : [r, r]
  return (
    <mesh castShadow receiveShadow {...props}>
      <cylinderGeometry args={[rt, rb, h, seg]} />
      <meshStandardMaterial color={color} roughness={rough} metalness={metal} />
    </mesh>
  )
}
