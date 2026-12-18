/* Plaque de laiton du socle, modélisée avec Gemini (la gravure est une texture de textures.ts). */
import { useEffect, useMemo } from "react"
import * as THREE from "three"

const FRAME_W = 2.5
const FRAME_H = 0.33
const FRAME_D = 0.03 // épaisseurs à l'échelle du diorama (sinon le relief disparaît)

const PLATE_W = 2.42
const PLATE_H = 0.29
const PLATE_D = 0.024
const PLATE_Z0 = FRAME_D
const PLATE_Z1 = FRAME_D + PLATE_D

const BORDER_INSET = 0.015
const BORDER_STROKE = 0.006

const ENGRAVING_W = 2.36
const ENGRAVING_H = 0.25
const ENGRAVING_Z = FRAME_D + PLATE_D + 0.0006

const SCREW_RADIUS = 0.022
const SCREW_COLLAR_H = 0.003
const SCREW_DOME_H = 0.009
const SCREW_SLOT_HALF_W = 0.0026

const CORNER_SCREWS: readonly { x: number; y: number; angle: number }[] = [
  { x: -1.155, y: 0.1, angle: 0.48 },
  { x: 1.155, y: 0.1, angle: -0.92 },
  { x: -1.155, y: -0.1, angle: 1.31 },
  { x: 1.155, y: -0.1, angle: -0.34 },
]

function createSeededRandom(seed: number): () => number {
  let state = seed >>> 0
  return () => {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0
    return state / 0x100000000
  }
}

function createRoundedRectShape(width: number, height: number, radius: number): THREE.Shape {
  const hw = width * 0.5
  const hh = height * 0.5
  const r = Math.min(radius, hw, hh)
  const shape = new THREE.Shape()

  shape.moveTo(-hw + r, -hh)
  shape.lineTo(hw - r, -hh)
  shape.absarc(hw - r, -hh + r, r, -Math.PI * 0.5, 0, false)
  shape.lineTo(hw, hh - r)
  shape.absarc(hw - r, hh - r, r, 0, Math.PI * 0.5, false)
  shape.lineTo(-hw + r, hh)
  shape.absarc(-hw + r, hh - r, r, Math.PI * 0.5, Math.PI, false)
  shape.lineTo(-hw, -hh + r)
  shape.absarc(-hw + r, -hh + r, r, Math.PI, Math.PI * 1.5, false)
  shape.closePath()

  return shape
}

function createRoundedRectHole(width: number, height: number, radius: number): THREE.Path {
  const hw = width * 0.5
  const hh = height * 0.5
  const r = Math.min(radius, hw, hh)
  const hole = new THREE.Path()

  hole.moveTo(-hw + r, -hh)
  hole.absarc(-hw + r, -hh + r, r, -Math.PI * 0.5, -Math.PI, true)
  hole.lineTo(-hw, hh - r)
  hole.absarc(-hw + r, hh - r, r, Math.PI, Math.PI * 0.5, true)
  hole.lineTo(hw - r, hh)
  hole.absarc(hw - r, hh - r, r, Math.PI * 0.5, 0, true)
  hole.lineTo(hw, -hh + r)
  hole.absarc(hw - r, -hh + r, r, 0, -Math.PI * 0.5, true)
  hole.closePath()

  return hole
}

function normalizePlanarUVs(geo: THREE.BufferGeometry, width: number, height: number): void {
  const pos = geo.attributes.position
  const uv = geo.attributes.uv
  if (!pos || !uv) return
  const halfW = width * 0.5
  const halfH = height * 0.5
  for (let i = 0; i < pos.count; i += 1) {
    const u = THREE.MathUtils.clamp((pos.getX(i) + halfW) / width, 0, 1)
    const v = THREE.MathUtils.clamp((pos.getY(i) + halfH) / height, 0, 1)
    uv.setXY(i, u, v)
  }
  uv.needsUpdate = true
}

function createBrushedBrassRoughnessTexture(): THREE.CanvasTexture {
  const width = 1024
  const height = 256
  const canvas = document.createElement("canvas")
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext("2d")

  if (ctx) {
    const rand = createSeededRandom(260842)

    // Mid-high roughness base (multiplied by material.roughness = 0.35)
    ctx.fillStyle = "rgb(206, 206, 206)"
    ctx.fillRect(0, 0, width, height)

    // Subtle horizontal rolling bands
    for (let y = 0; y < height; y += 1) {
      const band = Math.floor(194 + rand() * 28)
      ctx.fillStyle = `rgb(${band}, ${band}, ${band})`
      ctx.fillRect(0, y, width, 1)
    }

    // Fine directional horizontal brushing streaks
    for (let i = 0; i < 3200; i += 1) {
      const y = rand() * height
      const x = rand() * width
      const len = 36 + rand() * 240
      const shade = rand() > 0.45 ? 160 + Math.floor(rand() * 35) : 220 + Math.floor(rand() * 32)
      const alpha = 0.06 + rand() * 0.14
      ctx.fillStyle = `rgba(${shade}, ${shade}, ${shade}, ${alpha.toFixed(3)})`
      ctx.fillRect(x, y, len, rand() > 0.78 ? 2 : 1)
    }

    // Light organic patina mottling across the brass surface
    for (let i = 0; i < 42; i += 1) {
      const cx = rand() * width
      const cy = rand() * height
      const rad = 18 + rand() * 58
      const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, rad)
      const alpha = 0.06 + rand() * 0.1
      grad.addColorStop(0, `rgba(248, 248, 248, ${alpha.toFixed(3)})`)
      grad.addColorStop(1, "rgba(248, 248, 248, 0)")
      ctx.fillStyle = grad
      ctx.fillRect(cx - rad, cy - rad, rad * 2, rad * 2)
    }

    // Slight edge tarnish (higher roughness) around all four borders
    const topGrad = ctx.createLinearGradient(0, 0, 0, height * 0.22)
    topGrad.addColorStop(0, "rgba(255, 255, 255, 0.85)")
    topGrad.addColorStop(1, "rgba(255, 255, 255, 0)")
    ctx.fillStyle = topGrad
    ctx.fillRect(0, 0, width, height * 0.22)

    const bottomGrad = ctx.createLinearGradient(0, height, 0, height * 0.78)
    bottomGrad.addColorStop(0, "rgba(255, 255, 255, 0.9)")
    bottomGrad.addColorStop(1, "rgba(255, 255, 255, 0)")
    ctx.fillStyle = bottomGrad
    ctx.fillRect(0, height * 0.78, width, height * 0.22)

    const leftGrad = ctx.createLinearGradient(0, 0, width * 0.08, 0)
    leftGrad.addColorStop(0, "rgba(255, 255, 255, 0.85)")
    leftGrad.addColorStop(1, "rgba(255, 255, 255, 0)")
    ctx.fillStyle = leftGrad
    ctx.fillRect(0, 0, width * 0.08, height)

    const rightGrad = ctx.createLinearGradient(width, 0, width * 0.92, 0)
    rightGrad.addColorStop(0, "rgba(255, 255, 255, 0.85)")
    rightGrad.addColorStop(1, "rgba(255, 255, 255, 0)")
    ctx.fillStyle = rightGrad
    ctx.fillRect(width * 0.92, 0, width * 0.08, height)

    // Subtle oxidised halos around the four corner screw seats
    for (const screw of CORNER_SCREWS) {
      const u = (screw.x + PLATE_W * 0.5) / PLATE_W
      const v = (screw.y + PLATE_H * 0.5) / PLATE_H
      const sx = u * width
      const sy = (1 - v) * height
      const sr = 24
      const screwGrad = ctx.createRadialGradient(sx, sy, 4, sx, sy, sr)
      screwGrad.addColorStop(0, "rgba(255, 255, 255, 0.65)")
      screwGrad.addColorStop(1, "rgba(255, 255, 255, 0)")
      ctx.fillStyle = screwGrad
      ctx.fillRect(sx - sr, sy - sr, sr * 2, sr * 2)
    }
  }

  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.NoColorSpace
  texture.wrapS = THREE.ClampToEdgeWrapping
  texture.wrapT = THREE.ClampToEdgeWrapping
  texture.anisotropy = 4
  texture.needsUpdate = true
  return texture
}

function createSlottedScrewDomeGeometry(
  radius: number,
  domeHeight: number,
  slotHalfWidth: number,
): THREE.BufferGeometry {
  const uSegs = 24
  const vSegs = 8
  const xMax = Math.sqrt(Math.max(0, radius * radius - slotHalfWidth * slotHalfWidth))
  const sphereRadius = (radius * radius + domeHeight * domeHeight) / (2 * domeHeight)
  const sphereCenterZ = domeHeight - sphereRadius

  const domeZ = (x: number, y: number): number => {
    const inside = sphereRadius * sphereRadius - x * x - y * y
    return Math.max(0, Math.sqrt(Math.max(0, inside)) + sphereCenterZ)
  }

  const positions: number[] = []
  const normals: number[] = []
  const uvs: number[] = []
  const indices: number[] = []

  const pushVertex = (
    x: number,
    y: number,
    z: number,
    nx: number,
    ny: number,
    nz: number,
  ): void => {
    positions.push(x, y, z)
    normals.push(nx, ny, nz)
    uvs.push((x + radius) / (2 * radius), (y + radius) / (2 * radius))
  }

  const stride = vSegs + 1

  for (const side of [-1, 1] as const) {
    // Spherical cap half-dome
    const capBase = positions.length / 3
    for (let i = 0; i <= uSegs; i += 1) {
      const theta = -Math.PI * 0.5 + (i / uSegs) * Math.PI
      const x = xMax * Math.sin(theta)
      const yOuter = Math.sqrt(Math.max(0, radius * radius - x * x))

      for (let j = 0; j <= vSegs; j += 1) {
        const t = j / vSegs
        const y = side * (slotHalfWidth + (yOuter - slotHalfWidth) * t)
        const z = domeZ(x, y)
        const nzRaw = z - sphereCenterZ
        const invLen = 1 / Math.hypot(x, y, nzRaw)
        pushVertex(x, y, z, x * invLen, y * invLen, nzRaw * invLen)
      }
    }

    for (let i = 0; i < uSegs; i += 1) {
      for (let j = 0; j < vSegs; j += 1) {
        const a = capBase + i * stride + j
        const b = capBase + (i + 1) * stride + j
        const c = capBase + i * stride + (j + 1)
        const d = capBase + (i + 1) * stride + (j + 1)
        if (side > 0) {
          indices.push(a, b, d, a, d, c)
        } else {
          indices.push(a, d, b, a, c, d)
        }
      }
    }

    // Vertical inner slot wall
    const wallBase = positions.length / 3
    const yWall = side * slotHalfWidth
    const wallNy = -side
    for (let i = 0; i <= uSegs; i += 1) {
      const theta = -Math.PI * 0.5 + (i / uSegs) * Math.PI
      const x = xMax * Math.sin(theta)
      const zTop = domeZ(x, yWall)
      pushVertex(x, yWall, 0, 0, wallNy, 0)
      pushVertex(x, yWall, zTop, 0, wallNy, 0)
    }

    for (let i = 0; i < uSegs; i += 1) {
      const b0 = wallBase + i * 2
      const t0 = b0 + 1
      const b1 = wallBase + (i + 1) * 2
      const t1 = b1 + 1
      if (side > 0) {
        indices.push(b0, b1, t1, b0, t1, t0)
      } else {
        indices.push(b0, t1, b1, b0, t0, t1)
      }
    }
  }

  const geo = new THREE.BufferGeometry()
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3))
  geo.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3))
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2))
  geo.setIndex(indices)
  geo.computeBoundingBox()
  geo.computeBoundingSphere()
  return geo
}

export function NamePlate({ engraving }: { engraving: THREE.Texture }) {
  const resources = useMemo(() => {
    const brassRoughnessTex = createBrushedBrassRoughnessTexture()

    // Black anodised / painted steel backing frame: 2.5 x 0.33, z in [0, 0.012]
    const frameBevelSize = 0.009
    const frameBevelThickness = 0.008
    const frameShape = createRoundedRectShape(
      FRAME_W - frameBevelSize * 2,
      FRAME_H - frameBevelSize * 2,
      0.005,
    )
    const frameGeo = new THREE.ExtrudeGeometry(frameShape, {
      depth: FRAME_D - frameBevelThickness * 2,
      bevelEnabled: true,
      bevelSize: frameBevelSize,
      bevelThickness: frameBevelThickness,
      bevelSegments: 2,
      curveSegments: 10,
    })
    frameGeo.translate(0, 0, frameBevelThickness)

    // Solid bevelled brass plate: 2.42 x 0.29, z in [0.012, 0.018]
    const plateBevelSize = 0.014
    const plateBevelThickness = 0.01
    const plateShape = createRoundedRectShape(
      PLATE_W - plateBevelSize * 2,
      PLATE_H - plateBevelSize * 2,
      0.006,
    )
    const plateGeo = new THREE.ExtrudeGeometry(plateShape, {
      depth: PLATE_D - plateBevelThickness * 2,
      bevelEnabled: true,
      bevelSize: plateBevelSize,
      bevelThickness: plateBevelThickness,
      bevelSegments: 3,
      curveSegments: 12,
    })
    plateGeo.translate(0, 0, PLATE_Z0 + plateBevelThickness)
    normalizePlanarUVs(plateGeo, PLATE_W, PLATE_H)

    // Thin darker inset engraved border line 15 mm from brass plate edge
    const borderBevel = 0.0012
    const borderCenterW = PLATE_W - BORDER_INSET * 2
    const borderCenterH = PLATE_H - BORDER_INSET * 2
    const halfStrokeCore = BORDER_STROKE * 0.5 - borderBevel
    const borderShape = createRoundedRectShape(
      borderCenterW + halfStrokeCore * 2,
      borderCenterH + halfStrokeCore * 2,
      0.004,
    )
    const borderHole = createRoundedRectHole(
      borderCenterW - halfStrokeCore * 2,
      borderCenterH - halfStrokeCore * 2,
      0.002,
    )
    borderShape.holes.push(borderHole)
    const borderGeo = new THREE.ExtrudeGeometry(borderShape, {
      depth: 0.003,
      bevelEnabled: true,
      bevelSize: borderBevel,
      bevelThickness: borderBevel,
      bevelSegments: 1,
      curveSegments: 8,
    })
    borderGeo.translate(0, 0, PLATE_Z1 - 0.0001)

    // Engraving decal plane: 2.36 x 0.25 at z = 0.0185
    const engravingGeo = new THREE.PlaneGeometry(ENGRAVING_W, ENGRAVING_H)

    // Shared corner screw geometries (chamfered collar + slotted dome + dark slot floor)
    const screwCollarGeo = new THREE.CylinderGeometry(
      SCREW_RADIUS,
      SCREW_RADIUS * 1.07,
      SCREW_COLLAR_H,
      24,
    )
    const screwDomeGeo = createSlottedScrewDomeGeometry(
      SCREW_RADIUS,
      SCREW_DOME_H,
      SCREW_SLOT_HALF_W,
    )
    const slotLen = Math.sqrt(SCREW_RADIUS * SCREW_RADIUS - SCREW_SLOT_HALF_W * SCREW_SLOT_HALF_W) * 2 - 0.0012
    const screwSlotFloorGeo = new THREE.BoxGeometry(
      slotLen,
      SCREW_SLOT_HALF_W * 1.9,
      0.0003,
    )

    // Materials (meshStandardMaterial only)
    const frameMat = new THREE.MeshStandardMaterial({
      color: "#0d0e12",
      metalness: 0.4,
      roughness: 0.6,
    })

    const brassMat = new THREE.MeshStandardMaterial({
      color: "#b8964f",
      // légère lueur propre : le socle est dans l'ombre, un laiton très métallique
      // n'y renverrait presque rien (la plaque doit rester lisible)
      emissive: "#a07a30",
      emissiveIntensity: 0.12,
      metalness: 0.7,
      roughness: 0.35,
      roughnessMap: brassRoughnessTex,
    })

    const borderMat = new THREE.MeshStandardMaterial({
      color: "#7a6232",
      metalness: 0.65,
      roughness: 0.48,
    })

    const screwBrassMat = new THREE.MeshStandardMaterial({
      color: "#c4a259",
      metalness: 0.86,
      roughness: 0.3,
    })

    const screwSlotMat = new THREE.MeshStandardMaterial({
      color: "#3a2b10",
      metalness: 0.45,
      roughness: 0.72,
    })

    return {
      textures: [brassRoughnessTex],
      geometries: [
        frameGeo,
        plateGeo,
        borderGeo,
        engravingGeo,
        screwCollarGeo,
        screwDomeGeo,
        screwSlotFloorGeo,
      ],
      materials: [frameMat, brassMat, borderMat, screwBrassMat, screwSlotMat],
      frameGeo,
      plateGeo,
      borderGeo,
      engravingGeo,
      screwCollarGeo,
      screwDomeGeo,
      screwSlotFloorGeo,
      frameMat,
      brassMat,
      borderMat,
      screwBrassMat,
      screwSlotMat,
    }
  }, [])

  const engravingMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        map: engraving,
        bumpMap: engraving,
        bumpScale: -0.008,
        color: "#ffffff",
        roughness: 0.6,
        metalness: 0.3,
        transparent: true,
        alphaTest: 0.02,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      }),
    [engraving],
  )

  useEffect(() => {
    return () => {
      for (const geo of resources.geometries) geo.dispose()
      for (const mat of resources.materials) mat.dispose()
      for (const tex of resources.textures) tex.dispose()
    }
  }, [resources])

  useEffect(() => {
    return () => {
      engravingMat.dispose()
    }
  }, [engravingMat])

  return (
    <group>
      {/* Black anodised / painted steel backing frame */}
      <mesh
        geometry={resources.frameGeo}
        material={resources.frameMat}
        castShadow
        receiveShadow
      />

      {/* Aged brushed solid brass plate with bevelled edge */}
      <mesh
        geometry={resources.plateGeo}
        material={resources.brassMat}
        castShadow
        receiveShadow
      />

      {/* Inset darker engraved rectangular border line (15 mm from plate edge) */}
      <mesh
        geometry={resources.borderGeo}
        material={resources.borderMat}
        receiveShadow
      />

      {/* Engraved lettering decal plane with recessed bump */}
      <mesh
        geometry={resources.engravingGeo}
        material={engravingMat}
        position={[0, 0, ENGRAVING_Z]}
        receiveShadow
      />

      {/* Four domed slotted brass corner screws */}
      {CORNER_SCREWS.map((screw, index) => (
        <group
          key={index}
          position={[screw.x, screw.y, PLATE_Z1]}
          rotation={[0, 0, screw.angle]}
        >
          <mesh
            geometry={resources.screwCollarGeo}
            material={resources.screwBrassMat}
            position={[0, 0, SCREW_COLLAR_H * 0.5]}
            rotation={[Math.PI * 0.5, 0, 0]}
            receiveShadow
          />
          <mesh
            geometry={resources.screwDomeGeo}
            material={resources.screwBrassMat}
            position={[0, 0, SCREW_COLLAR_H]}
            receiveShadow
          />
          <mesh
            geometry={resources.screwSlotFloorGeo}
            material={resources.screwSlotMat}
            position={[0, 0, SCREW_COLLAR_H + 0.0001]}
            receiveShadow
          />
        </group>
      ))}
    </group>
  )
}
