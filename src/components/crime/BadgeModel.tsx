/* Badge d'accès, modélisé avec Gemini : porte-badge rigide, attache, cordon tissé. */
import { useEffect, useMemo } from "react"
import * as THREE from "three"

const CARD_HALF_W = 0.08
const CARD_HALF_L = 0.12
const RIM_W = 0.005
const SLOT_Z = -0.106
const SLOT_HALF_W = 0.016
const SLOT_HALF_H = 0.0035
const THUMB_X = 0.049
const THUMB_HALF_W = 0.0115
const RING_Z = -0.137
const RING_RADIUS = 0.008
const RING_WIRE = 0.0018

const LANYARD_SEGMENTS = 64
const LANYARD_RINGS = LANYARD_SEGMENTS + 1
const LANYARD_VERTS = LANYARD_RINGS * 8 + 8
const LANYARD_HALF_W = 0.0075
const LANYARD_HALF_T = 0.0006
const LANYARD_REPEAT_M = 0.15

const _lanyardCurve = new THREE.CatmullRomCurve3()
const _pt = new THREE.Vector3()
const _samplePos = new Float32Array(LANYARD_RINGS * 3)
const _sampleTan = new Float32Array(LANYARD_RINGS * 3)
const _sampleLen = new Float32Array(LANYARD_RINGS)

function buildLanyardIndices(): Uint16Array {
  const indices = new Uint16Array(LANYARD_SEGMENTS * 24 + 12)
  let ptr = 0
  for (let i = 0; i < LANYARD_SEGMENTS; i++) {
    const r0 = i * 8
    const r1 = (i + 1) * 8

    // Top face (+N)
    indices[ptr++] = r0 + 0
    indices[ptr++] = r0 + 1
    indices[ptr++] = r1 + 1
    indices[ptr++] = r0 + 0
    indices[ptr++] = r1 + 1
    indices[ptr++] = r1 + 0

    // Bottom face (-N)
    indices[ptr++] = r0 + 2
    indices[ptr++] = r1 + 3
    indices[ptr++] = r0 + 3
    indices[ptr++] = r0 + 2
    indices[ptr++] = r1 + 2
    indices[ptr++] = r1 + 3

    // Right edge (+S)
    indices[ptr++] = r0 + 4
    indices[ptr++] = r1 + 4
    indices[ptr++] = r1 + 5
    indices[ptr++] = r0 + 4
    indices[ptr++] = r1 + 5
    indices[ptr++] = r0 + 5

    // Left edge (-S)
    indices[ptr++] = r0 + 6
    indices[ptr++] = r1 + 7
    indices[ptr++] = r1 + 6
    indices[ptr++] = r0 + 6
    indices[ptr++] = r0 + 7
    indices[ptr++] = r1 + 7
  }

  // Start cap (-T)
  const capStart = LANYARD_RINGS * 8
  indices[ptr++] = capStart + 0
  indices[ptr++] = capStart + 1
  indices[ptr++] = capStart + 2
  indices[ptr++] = capStart + 0
  indices[ptr++] = capStart + 2
  indices[ptr++] = capStart + 3

  // End cap (+T)
  const capEnd = capStart + 4
  indices[ptr++] = capEnd + 0
  indices[ptr++] = capEnd + 2
  indices[ptr++] = capEnd + 1
  indices[ptr++] = capEnd + 0
  indices[ptr++] = capEnd + 3
  indices[ptr++] = capEnd + 2

  return indices
}

const _lanyardIndices = buildLanyardIndices()

function addStadiumHole(shape: THREE.Shape, cx: number, cy: number, halfW: number, halfH: number) {
  const flatHalf = Math.max(0.0001, halfW - halfH)
  const hole = new THREE.Path()
  hole.moveTo(cx - flatHalf, cy - halfH)
  hole.absarc(cx - flatHalf, cy, halfH, -Math.PI / 2, Math.PI / 2, true)
  hole.lineTo(cx + flatHalf, cy + halfH)
  hole.absarc(cx + flatHalf, cy, halfH, Math.PI / 2, -Math.PI / 2, true)
  hole.closePath()
  shape.holes.push(hole)
}

function createStadiumShape(cx: number, cy: number, halfW: number, halfH: number): THREE.Shape {
  const flatHalf = Math.max(0.0001, halfW - halfH)
  const sh = new THREE.Shape()
  sh.moveTo(cx - flatHalf, cy - halfH)
  sh.lineTo(cx + flatHalf, cy - halfH)
  sh.absarc(cx + flatHalf, cy, halfH, -Math.PI / 2, Math.PI / 2, false)
  sh.lineTo(cx - flatHalf, cy + halfH)
  sh.absarc(cx - flatHalf, cy, halfH, Math.PI / 2, Math.PI * 1.5, false)
  sh.closePath()
  return sh
}

function buildFrameGeometry(): THREE.BufferGeometry {
  const bevel = 0.0007
  const depth = 0.0056
  const ox = CARD_HALF_W + RIM_W - bevel
  const oz = CARD_HALF_L + RIM_W - bevel
  const ix = CARD_HALF_W - 0.0004 + bevel
  const iz = CARD_HALF_L - 0.0004 + bevel
  const ro = 0.0078
  const ri = 0.0038
  const capR = (oz - iz) * 0.5
  const capY = -(oz + iz) * 0.5
  const txL = THUMB_X - THUMB_HALF_W
  const txR = THUMB_X + THUMB_HALF_W

  const sh = new THREE.Shape()
  sh.moveTo(txR, -oz)
  sh.lineTo(ox - ro, -oz)
  sh.absarc(ox - ro, -oz + ro, ro, -Math.PI / 2, 0, false)
  sh.lineTo(ox, oz - ro)
  sh.absarc(ox - ro, oz - ro, ro, 0, Math.PI / 2, false)
  sh.lineTo(-ox + ro, oz)
  sh.absarc(-ox + ro, oz - ro, ro, Math.PI / 2, Math.PI, false)
  sh.lineTo(-ox, -oz + ro)
  sh.absarc(-ox + ro, -oz + ro, ro, Math.PI, Math.PI * 1.5, false)

  // Reinforced top header crown above the punched slot
  sh.lineTo(-0.028, -oz)
  sh.quadraticCurveTo(-0.024, -oz - 0.0014, -0.019, -oz - 0.0014)
  sh.lineTo(0.019, -oz - 0.0014)
  sh.quadraticCurveTo(0.024, -oz - 0.0014, 0.028, -oz)

  // Left lip of top-edge thumb slot cut-out
  sh.lineTo(txL, -oz)
  sh.absarc(txL, capY, capR, -Math.PI / 2, Math.PI / 2, false)

  // Inner edge traced CW back around to right lip of thumb cut-out
  sh.lineTo(-ix + ri, -iz)
  sh.absarc(-ix + ri, -iz + ri, ri, -Math.PI / 2, -Math.PI, true)
  sh.lineTo(-ix, iz - ri)
  sh.absarc(-ix + ri, iz - ri, ri, Math.PI, Math.PI / 2, true)
  sh.lineTo(ix - ri, iz)
  sh.absarc(ix - ri, iz - ri, ri, Math.PI / 2, 0, true)
  sh.lineTo(ix, -iz + ri)
  sh.absarc(ix - ri, -iz + ri, ri, 0, -Math.PI / 2, true)
  sh.lineTo(txR, -iz)
  sh.absarc(txR, capY, capR, Math.PI / 2, Math.PI * 1.5, false)
  sh.closePath()

  const geo = new THREE.ExtrudeGeometry(sh, {
    depth,
    curveSegments: 16,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 3,
  })
  geo.translate(0, 0, -depth * 0.5)
  geo.rotateX(Math.PI / 2)
  geo.computeVertexNormals()
  return geo
}

function buildReinforcedTabGeometry(): THREE.BufferGeometry {
  const bevel = 0.0002
  const depth = 0.0007
  const hw = 0.0235
  const topY = -0.1252
  const botY = -0.0988
  const r = 0.0042

  const sh = new THREE.Shape()
  sh.moveTo(-hw, topY)
  sh.lineTo(hw, topY)
  sh.lineTo(hw, botY - r)
  sh.absarc(hw - r, botY - r, r, 0, Math.PI / 2, false)
  sh.lineTo(-hw + r, botY)
  sh.absarc(-hw + r, botY - r, r, Math.PI / 2, Math.PI, false)
  sh.closePath()

  addStadiumHole(sh, 0, SLOT_Z, SLOT_HALF_W + bevel, SLOT_HALF_H + bevel)

  const geo = new THREE.ExtrudeGeometry(sh, {
    depth,
    curveSegments: 16,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 2,
  })
  geo.translate(0, 0, -depth * 0.5)
  geo.rotateX(Math.PI / 2)
  geo.computeVertexNormals()
  return geo
}

function buildSlotBezelGeometry(): THREE.BufferGeometry {
  const bevel = 0.00025
  const depth = 0.0073
  const sh = createStadiumShape(0, SLOT_Z, SLOT_HALF_W + 0.0014, SLOT_HALF_H + 0.0014)
  addStadiumHole(sh, 0, SLOT_Z, SLOT_HALF_W + bevel, SLOT_HALF_H + bevel)

  const geo = new THREE.ExtrudeGeometry(sh, {
    depth,
    curveSegments: 16,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 2,
  })
  geo.translate(0, 0, -depth * 0.5)
  geo.rotateX(Math.PI / 2)
  geo.computeVertexNormals()
  return geo
}

function buildSlotRecessGeometry(): THREE.BufferGeometry {
  const sh = createStadiumShape(0, SLOT_Z, SLOT_HALF_W - 0.0002, SLOT_HALF_H - 0.0002)
  const depth = 0.0023
  const geo = new THREE.ExtrudeGeometry(sh, {
    depth,
    curveSegments: 14,
    bevelEnabled: false,
  })
  geo.translate(0, 0, -depth * 0.5)
  geo.rotateX(Math.PI / 2)
  geo.computeVertexNormals()
  return geo
}

function buildSheetGeometry(frontFace: boolean): THREE.BufferGeometry {
  const hw = CARD_HALF_W + 0.0002
  const hl = CARD_HALF_L + 0.0002
  const r = 0.0035
  const txL = THUMB_X - THUMB_HALF_W
  const txR = THUMB_X + THUMB_HALF_W

  const sh = new THREE.Shape()
  if (frontFace) {
    // rotateX(-PI/2) maps +y_shape -> -z_world, normal -> +y_world
    sh.moveTo(-hw + r, -hl)
    sh.lineTo(hw - r, -hl)
    sh.absarc(hw - r, -hl + r, r, -Math.PI / 2, 0, false)
    sh.lineTo(hw, hl - r)
    sh.absarc(hw - r, hl - r, r, 0, Math.PI / 2, false)
    sh.lineTo(txR, hl)
    sh.absarc(THUMB_X, hl, THUMB_HALF_W, 0, -Math.PI, true)
    sh.lineTo(-hw + r, hl)
    sh.absarc(-hw + r, hl - r, r, Math.PI / 2, Math.PI, false)
    sh.lineTo(-hw, -hl + r)
    sh.absarc(-hw + r, -hl + r, r, Math.PI, Math.PI * 1.5, false)
    sh.closePath()
    addStadiumHole(sh, 0, -SLOT_Z, SLOT_HALF_W, SLOT_HALF_H)
  } else {
    // rotateX(+PI/2) maps +y_shape -> +z_world, normal -> -y_world
    sh.moveTo(-hw + r, -hl)
    sh.lineTo(txL, -hl)
    sh.absarc(THUMB_X, -hl, THUMB_HALF_W, Math.PI, 0, true)
    sh.lineTo(hw - r, -hl)
    sh.absarc(hw - r, -hl + r, r, -Math.PI / 2, 0, false)
    sh.lineTo(hw, hl - r)
    sh.absarc(hw - r, hl - r, r, 0, Math.PI / 2, false)
    sh.lineTo(-hw + r, hl)
    sh.absarc(-hw + r, hl - r, r, Math.PI / 2, Math.PI, false)
    sh.lineTo(-hw, -hl + r)
    sh.absarc(-hw + r, -hl + r, r, Math.PI, Math.PI * 1.5, false)
    sh.closePath()
    addStadiumHole(sh, 0, SLOT_Z, SLOT_HALF_W, SLOT_HALF_H)
  }

  const geo = new THREE.ShapeGeometry(sh, 16)
  geo.rotateX(frontFace ? -Math.PI / 2 : Math.PI / 2)
  return geo
}

function buildVinylStrapGeometry(): THREE.BufferGeometry {
  // 2D shape in (u=z, v=y), extruded along X via rotateY(-PI/2)
  const bevel = 0.0002
  const width = 0.0126
  const ringWireZ = RING_Z + RING_RADIUS // -0.129
  const outerR = 0.0033
  const innerR = 0.0023

  const sh = new THREE.Shape()
  sh.absarc(ringWireZ, 0, outerR, Math.PI / 2, Math.PI * 1.5, false)
  sh.bezierCurveTo(ringWireZ + 0.0018, -outerR, -0.1268, -0.0051, -0.1245, -0.0051)
  sh.lineTo(-0.1082, -0.0051)
  sh.bezierCurveTo(-0.1046, -0.0051, -0.1046, 0.0051, -0.1082, 0.0051)
  sh.lineTo(-0.1245, 0.0051)
  sh.bezierCurveTo(-0.1268, 0.0051, ringWireZ + 0.0018, outerR, ringWireZ, outerR)
  sh.closePath()

  const hole = new THREE.Path()
  hole.absarc(ringWireZ, 0, innerR, -Math.PI / 2, Math.PI / 2, true)
  hole.bezierCurveTo(ringWireZ + 0.0014, innerR, -0.1266, 0.0041, -0.1245, 0.0041)
  hole.lineTo(-0.1088, 0.0041)
  hole.bezierCurveTo(-0.1069, 0.0041, -0.1069, -0.0041, -0.1088, -0.0041)
  hole.lineTo(-0.1245, -0.0041)
  hole.bezierCurveTo(-0.1266, -0.0041, ringWireZ + 0.0014, -innerR, ringWireZ, -innerR)
  hole.closePath()
  sh.holes.push(hole)

  const geo = new THREE.ExtrudeGeometry(sh, {
    depth: width,
    curveSegments: 16,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 2,
  })
  geo.translate(0, 0, -width * 0.5)
  geo.rotateY(-Math.PI / 2)
  geo.computeVertexNormals()
  return geo
}

function buildStrapCollarGeometry(): THREE.BufferGeometry {
  // Folded nickel clip saddle clamping the vinyl strap neck just above the holder rim
  const bevel = 0.00018
  const width = 0.0144
  const z0 = -0.1268
  const z1 = -0.1246
  const yH = 0.0056

  const sh = new THREE.Shape()
  sh.moveTo(z0, -yH)
  sh.lineTo(z1, -yH)
  sh.lineTo(z1, yH)
  sh.lineTo(z0, yH)
  sh.closePath()

  const hole = new THREE.Path()
  hole.moveTo(z0 + 0.0005, -0.0047)
  hole.lineTo(z0 + 0.0005, 0.0047)
  hole.lineTo(z1 - 0.0005, 0.0047)
  hole.lineTo(z1 - 0.0005, -0.0047)
  hole.closePath()
  sh.holes.push(hole)

  const geo = new THREE.ExtrudeGeometry(sh, {
    depth: width,
    curveSegments: 8,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 2,
  })
  geo.translate(0, 0, -width * 0.5)
  geo.rotateY(-Math.PI / 2)
  geo.computeVertexNormals()
  return geo
}

function buildSplitRingGeometry(): {
  coil: THREE.BufferGeometry
  startPos: [number, number, number]
  endPos: [number, number, number]
} {
  const turns = 1.85
  const startAngle = 0.25
  const totalAngle = Math.PI * 2 * turns
  const steps = 64
  const pts: THREE.Vector3[] = []
  const ySpan = 0.0035

  for (let i = 0; i <= steps; i++) {
    const t = i / steps
    const a = startAngle + t * totalAngle
    pts.push(new THREE.Vector3(Math.cos(a) * RING_RADIUS, (t - 0.5) * ySpan, Math.sin(a) * RING_RADIUS))
  }

  const curve = new THREE.CatmullRomCurve3(pts)
  const coil = new THREE.TubeGeometry(curve, 64, RING_WIRE, 10, false)
  const p0 = pts[0]
  const p1 = pts[pts.length - 1]
  return {
    coil,
    startPos: [p0.x, p0.y, p0.z],
    endPos: [p1.x, p1.y, p1.z],
  }
}

export function BadgeHolder() {
  const geos = useMemo(() => {
    const splitRing = buildSplitRingGeometry()
    return {
      frame: buildFrameGeometry(),
      tab: buildReinforcedTabGeometry(),
      slotBezel: buildSlotBezelGeometry(),
      slotRecess: buildSlotRecessGeometry(),
      frontSheet: buildSheetGeometry(true),
      backSheet: buildSheetGeometry(false),
      cornerPin: new THREE.CylinderGeometry(0.0014, 0.0014, 0.0068, 12),
      gripRib: new THREE.BoxGeometry(0.0012, 0.0005, 0.0044),
      vinylStrap: buildVinylStrapGeometry(),
      collar: buildStrapCollarGeometry(),
      snapCapBase: new THREE.CylinderGeometry(0.0043, 0.0046, 0.0009, 24),
      snapCapDome: new THREE.SphereGeometry(0.0043, 24, 10, 0, Math.PI * 2, 0, Math.PI * 0.36),
      snapBackDisc: new THREE.CylinderGeometry(0.0045, 0.0042, 0.0008, 24),
      snapBackRing: new THREE.TorusGeometry(0.0019, 0.00042, 8, 20),
      splitRingCoil: splitRing.coil,
      splitRingCap: new THREE.SphereGeometry(RING_WIRE * 0.98, 10, 8),
      ringStart: splitRing.startPos,
      ringEnd: splitRing.endPos,
    }
  }, [])

  const mats = useMemo(
    () => ({
      polyFrame: new THREE.MeshPhysicalMaterial({
        color: "#d6e2f0",
        roughness: 0.2,
        metalness: 0.04,
        transparent: true,
        opacity: 0.72,
        clearcoat: 0.85,
        clearcoatRoughness: 0.1,
      }),
      polyTab: new THREE.MeshPhysicalMaterial({
        color: "#dce7f4",
        roughness: 0.24,
        metalness: 0.03,
        transparent: true,
        opacity: 0.68,
        clearcoat: 0.75,
        clearcoatRoughness: 0.12,
      }),
      polySheet: new THREE.MeshPhysicalMaterial({
        color: "#eef5ff",
        roughness: 0.55,
        opacity: 0.1,
        transparent: true,
        depthWrite: false,
      }),
      slotDark: new THREE.MeshStandardMaterial({
        color: "#0c0e13",
        roughness: 0.78,
        metalness: 0.05,
      }),
      vinyl: new THREE.MeshPhysicalMaterial({
        color: "#e2eaf2",
        roughness: 0.28,
        metalness: 0.02,
        transparent: true,
        opacity: 0.66,
        clearcoat: 0.55,
        clearcoatRoughness: 0.2,
      }),
      nickel: new THREE.MeshStandardMaterial({
        color: "#cfd4dc",
        metalness: 0.88,
        roughness: 0.22,
      }),
      nickelBrushed: new THREE.MeshStandardMaterial({
        color: "#bcc3cd",
        metalness: 0.84,
        roughness: 0.32,
      }),
    }),
    []
  )

  useEffect(() => {
    return () => {
      geos.frame.dispose()
      geos.tab.dispose()
      geos.slotBezel.dispose()
      geos.slotRecess.dispose()
      geos.frontSheet.dispose()
      geos.backSheet.dispose()
      geos.cornerPin.dispose()
      geos.gripRib.dispose()
      geos.vinylStrap.dispose()
      geos.collar.dispose()
      geos.snapCapBase.dispose()
      geos.snapCapDome.dispose()
      geos.snapBackDisc.dispose()
      geos.snapBackRing.dispose()
      geos.splitRingCoil.dispose()
      geos.splitRingCap.dispose()
      Object.values(mats).forEach((m) => m.dispose())
    }
  }, [geos, mats])

  const cornerPositions: [number, number, number][] = [
    [-0.0823, 0, -0.1223],
    [0.0823, 0, -0.1223],
    [-0.0823, 0, 0.1223],
    [0.0823, 0, 0.1223],
  ]

  const gripRibX = [0.0315, 0.0342, 0.0638, 0.0665]

  return (
    <group>
      {/* Rigid clear polycarbonate outer rim with rounded corners and top thumb-slot cut-out */}
      <mesh geometry={geos.frame} material={mats.polyFrame} castShadow receiveShadow />

      {/* Reinforced top tab plates (front & back) with punched stadium slot at z=-0.106 */}
      <mesh geometry={geos.tab} material={mats.polyTab} position={[0, 0.00325, 0]} castShadow receiveShadow />
      <mesh geometry={geos.tab} material={mats.polyTab} position={[0, -0.00325, 0]} castShadow receiveShadow />
      <mesh geometry={geos.slotBezel} material={mats.polyFrame} castShadow receiveShadow />
      <mesh geometry={geos.slotRecess} material={mats.slotDark} receiveShadow />

      {/* Molded polycarbonate corner snap-pins */}
      {cornerPositions.map((pos, i) => (
        <mesh key={i} geometry={geos.cornerPin} material={mats.polyFrame} position={pos} castShadow receiveShadow />
      ))}

      {/* Tactile thumb-grip micro-ribs flanking the thumb slot cut-out */}
      {gripRibX.map((rx, i) => (
        <mesh key={`f-${i}`} geometry={geos.gripRib} material={mats.polyTab} position={[rx, 0.00365, -0.1223]} castShadow receiveShadow />
      ))}
      {gripRibX.map((rx, i) => (
        <mesh key={`b-${i}`} geometry={geos.gripRib} material={mats.polyTab} position={[rx, -0.00365, -0.1223]} castShadow receiveShadow />
      ))}

      {/* Very thin transparent polycarbonate front & back window sheets (|y| >= 0.0025) */}
      <mesh geometry={geos.frontSheet} material={mats.polySheet} position={[0, 0.0026, 0]} />
      <mesh geometry={geos.backSheet} material={mats.polySheet} position={[0, -0.0026, 0]} />

      {/* Clear vinyl badge strap looping through the punched slot and split key ring */}
      <mesh geometry={geos.vinylStrap} material={mats.vinyl} castShadow receiveShadow />

      {/* Nickel strap retaining collar at top rim */}
      <mesh geometry={geos.collar} material={mats.nickelBrushed} castShadow receiveShadow />

      {/* Nickel press-stud snap fastener (front domed cap + back crimped stud) */}
      <group position={[0, 0, -0.1168]}>
        <mesh geometry={geos.snapCapBase} material={mats.nickel} position={[0, 0.00565, 0]} castShadow receiveShadow />
        <mesh geometry={geos.snapCapDome} material={mats.nickel} position={[0, 0.00555, 0]} scale={[1, 0.28, 1]} castShadow receiveShadow />
        <mesh geometry={geos.snapBackDisc} material={mats.nickelBrushed} position={[0, -0.0056, 0]} castShadow receiveShadow />
        <mesh
          geometry={geos.snapBackRing}
          material={mats.nickel}
          position={[0, -0.006, 0]}
          rotation={[Math.PI / 2, 0, 0]}
          castShadow
          receiveShadow
        />
      </group>

      {/* Nickel split key ring lying flat, centered exactly at (0, 0, -0.137), radius 0.008, wire 0.0018 */}
      <group position={[0, 0, RING_Z]} scale={[1, 0.52, 1]}>
        <mesh geometry={geos.splitRingCoil} material={mats.nickel} castShadow receiveShadow />
        <mesh geometry={geos.splitRingCap} material={mats.nickel} position={geos.ringStart} castShadow receiveShadow />
        <mesh geometry={geos.splitRingCap} material={mats.nickel} position={geos.ringEnd} castShadow receiveShadow />
      </group>
    </group>
  )
}

export function lanyardGeometry(points: THREE.Vector3[]): THREE.BufferGeometry {
  if (points.length < 2) return new THREE.BufferGeometry()

  _lanyardCurve.points = points
  _lanyardCurve.curveType = "centripetal"

  let totalLen = 0
  for (let i = 0; i <= LANYARD_SEGMENTS; i++) {
    const t = i / LANYARD_SEGMENTS
    _lanyardCurve.getPoint(t, _pt)
    const i3 = i * 3
    _samplePos[i3] = _pt.x
    _samplePos[i3 + 1] = _pt.y
    _samplePos[i3 + 2] = _pt.z
    if (i > 0) {
      const dx = _pt.x - _samplePos[i3 - 3]
      const dy = _pt.y - _samplePos[i3 - 2]
      const dz = _pt.z - _samplePos[i3 - 1]
      totalLen += Math.sqrt(dx * dx + dy * dy + dz * dz)
    }
    _sampleLen[i] = totalLen
  }

  for (let i = 0; i <= LANYARD_SEGMENTS; i++) {
    const iPrev = i > 0 ? (i - 1) * 3 : 0
    const iNext = i < LANYARD_SEGMENTS ? (i + 1) * 3 : LANYARD_SEGMENTS * 3
    let tx = _samplePos[iNext] - _samplePos[iPrev]
    let ty = _samplePos[iNext + 1] - _samplePos[iPrev + 1]
    let tz = _samplePos[iNext + 2] - _samplePos[iPrev + 2]
    const inv = 1 / (Math.sqrt(tx * tx + ty * ty + tz * tz) || 1)
    tx *= inv
    ty *= inv
    tz *= inv
    const i3 = i * 3
    _sampleTan[i3] = tx
    _sampleTan[i3 + 1] = ty
    _sampleTan[i3 + 2] = tz
  }

  const pos = new Float32Array(LANYARD_VERTS * 3)
  const norm = new Float32Array(LANYARD_VERTS * 3)
  const uv = new Float32Array(LANYARD_VERTS * 2)

  let pnx = 0
  let pny = 1
  let pnz = 0

  for (let i = 0; i <= LANYARD_SEGMENTS; i++) {
    const i3 = i * 3
    const px = _samplePos[i3]
    const py = _samplePos[i3 + 1]
    const pz = _samplePos[i3 + 2]
    const tx = _sampleTan[i3]
    const ty = _sampleTan[i3 + 1]
    const tz = _sampleTan[i3 + 2]

    // Project world +Y perpendicular to tangent
    let ux = -tx * ty
    let uy = 1 - ty * ty
    let uz = -tz * ty
    const uLenSq = ux * ux + uy * uy + uz * uz

    let bnx: number
    let bny: number
    let bnz: number

    if (i === 0) {
      if (uLenSq > 1e-4) {
        const invU = 1 / Math.sqrt(uLenSq)
        bnx = ux * invU
        bny = uy * invU
        bnz = uz * invU
      } else {
        // Fallback when curve starts near-vertical
        const rx = -tx * tz
        const ry = -ty * tz
        const rz = 1 - tz * tz
        const invR = 1 / (Math.sqrt(rx * rx + ry * ry + rz * rz) || 1)
        bnx = rx * invR
        bny = ry * invR
        bnz = rz * invR
      }
    } else {
      // Parallel-transport previous normal orthogonal to current tangent
      const dot = pnx * tx + pny * ty + pnz * tz
      let rx = pnx - dot * tx
      let ry = pny - dot * ty
      let rz = pnz - dot * tz
      const rLen = Math.sqrt(rx * rx + ry * ry + rz * rz) || 1
      rx /= rLen
      ry /= rLen
      rz /= rLen

      if (uLenSq > 1e-4) {
        const invU = 1 / Math.sqrt(uLenSq)
        ux *= invU
        uy *= invU
        uz *= invU
        const horiz = 1 - ty * ty
        const pull = 0.25 + 0.75 * horiz * horiz
        const invPull = 1 - pull
        bnx = rx * invPull + ux * pull
        bny = ry * invPull + uy * pull
        bnz = rz * invPull + uz * pull
        const bLen = Math.sqrt(bnx * bnx + bny * bny + bnz * bnz) || 1
        bnx /= bLen
        bny /= bLen
        bnz /= bLen
      } else {
        bnx = rx
        bny = ry
        bnz = rz
      }
    }

    pnx = bnx
    pny = bny
    pnz = bnz

    // Subtle natural twist when the ribbon rises above the horizontal plane
    let nx = bnx
    let ny = bny
    let nz = bnz
    const roll = 0.36 * ty * Math.sin((i / LANYARD_SEGMENTS) * Math.PI)
    if (roll > 1e-5 || roll < -1e-5) {
      const c = Math.cos(roll)
      const s = Math.sin(roll)
      const cx = ty * bnz - tz * bny
      const cy = tz * bnx - tx * bnz
      const cz = tx * bny - ty * bnx
      nx = bnx * c + cx * s
      ny = bny * c + cy * s
      nz = bnz * c + cz * s
    }

    // Side vector S = normalize(T x N)
    let sx = ty * nz - tz * ny
    let sy = tz * nx - tx * nz
    let sz = tx * ny - ty * nx
    const sInv = 1 / (Math.sqrt(sx * sx + sy * sy + sz * sz) || 1)
    sx *= sInv
    sy *= sInv
    sz *= sInv

    const hwx = sx * LANYARD_HALF_W
    const hwy = sy * LANYARD_HALF_W
    const hwz = sz * LANYARD_HALF_W
    const htx = nx * LANYARD_HALF_T
    const hty = ny * LANYARD_HALF_T
    const htz = nz * LANYARD_HALF_T

    const u = _sampleLen[i] / LANYARD_REPEAT_M
    const vBase = i * 8
    const pBase = vBase * 3
    const uBase = vBase * 2

    // 0: Top-left (-S, +N)
    pos[pBase + 0] = px - hwx + htx
    pos[pBase + 1] = py - hwy + hty
    pos[pBase + 2] = pz - hwz + htz
    norm[pBase + 0] = nx
    norm[pBase + 1] = ny
    norm[pBase + 2] = nz
    uv[uBase + 0] = u
    uv[uBase + 1] = 1

    // 1: Top-right (+S, +N)
    pos[pBase + 3] = px + hwx + htx
    pos[pBase + 4] = py + hwy + hty
    pos[pBase + 5] = pz + hwz + htz
    norm[pBase + 3] = nx
    norm[pBase + 4] = ny
    norm[pBase + 5] = nz
    uv[uBase + 2] = u
    uv[uBase + 3] = 0

    // 2: Bottom-left (-S, -N)
    pos[pBase + 6] = px - hwx - htx
    pos[pBase + 7] = py - hwy - hty
    pos[pBase + 8] = pz - hwz - htz
    norm[pBase + 6] = -nx
    norm[pBase + 7] = -ny
    norm[pBase + 8] = -nz
    uv[uBase + 4] = u
    uv[uBase + 5] = 0

    // 3: Bottom-right (+S, -N)
    pos[pBase + 9] = px + hwx - htx
    pos[pBase + 10] = py + hwy - hty
    pos[pBase + 11] = pz + hwz - htz
    norm[pBase + 9] = -nx
    norm[pBase + 10] = -ny
    norm[pBase + 11] = -nz
    uv[uBase + 6] = u
    uv[uBase + 7] = 1

    // 4: Right-bottom (+S, -N)
    pos[pBase + 12] = px + hwx - htx
    pos[pBase + 13] = py + hwy - hty
    pos[pBase + 14] = pz + hwz - htz
    norm[pBase + 12] = sx
    norm[pBase + 13] = sy
    norm[pBase + 14] = sz
    uv[uBase + 8] = u
    uv[uBase + 9] = 0.04

    // 5: Right-top (+S, +N)
    pos[pBase + 15] = px + hwx + htx
    pos[pBase + 16] = py + hwy + hty
    pos[pBase + 17] = pz + hwz + htz
    norm[pBase + 15] = sx
    norm[pBase + 16] = sy
    norm[pBase + 17] = sz
    uv[uBase + 10] = u
    uv[uBase + 11] = 0.04

    // 6: Left-bottom (-S, -N)
    pos[pBase + 18] = px - hwx - htx
    pos[pBase + 19] = py - hwy - hty
    pos[pBase + 20] = pz - hwz - htz
    norm[pBase + 18] = -sx
    norm[pBase + 19] = -sy
    norm[pBase + 20] = -sz
    uv[uBase + 12] = u
    uv[uBase + 13] = 0.96

    // 7: Left-top (-S, +N)
    pos[pBase + 21] = px - hwx + htx
    pos[pBase + 22] = py - hwy + hty
    pos[pBase + 23] = pz - hwz + htz
    norm[pBase + 21] = -sx
    norm[pBase + 22] = -sy
    norm[pBase + 23] = -sz
    uv[uBase + 14] = u
    uv[uBase + 15] = 0.96

    if (i === 0 || i === LANYARD_SEGMENTS) {
      const isEnd = i === LANYARD_SEGMENTS
      const cVert = LANYARD_RINGS * 8 + (isEnd ? 4 : 0)
      const cp = cVert * 3
      const cu = cVert * 2
      const cnx = isEnd ? tx : -tx
      const cny = isEnd ? ty : -ty
      const cnz = isEnd ? tz : -tz

      // 0: (-S, -N)
      pos[cp + 0] = px - hwx - htx
      pos[cp + 1] = py - hwy - hty
      pos[cp + 2] = pz - hwz - htz
      // 1: (+S, -N)
      pos[cp + 3] = px + hwx - htx
      pos[cp + 4] = py + hwy - hty
      pos[cp + 5] = pz + hwz - htz
      // 2: (+S, +N)
      pos[cp + 6] = px + hwx + htx
      pos[cp + 7] = py + hwy + hty
      pos[cp + 8] = pz + hwz + htz
      // 3: (-S, +N)
      pos[cp + 9] = px - hwx + htx
      pos[cp + 10] = py - hwy + hty
      pos[cp + 11] = pz - hwz + htz

      for (let k = 0; k < 4; k++) {
        norm[cp + k * 3 + 0] = cnx
        norm[cp + k * 3 + 1] = cny
        norm[cp + k * 3 + 2] = cnz
        uv[cu + k * 2 + 0] = u
        uv[cu + k * 2 + 1] = 0.5
      }
    }
  }

  const geo = new THREE.BufferGeometry()
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3))
  geo.setAttribute("normal", new THREE.BufferAttribute(norm, 3))
  geo.setAttribute("uv", new THREE.BufferAttribute(uv, 2))
  geo.setIndex(new THREE.BufferAttribute(_lanyardIndices, 1))
  return geo
}

export function useLanyardTexture(): THREE.Texture {
  const tex = useMemo(() => {
    const W = 1024
    const H = 128
    const canvas = document.createElement("canvas")
    canvas.width = W
    canvas.height = H
    const ctx = canvas.getContext("2d")

    if (ctx) {
      // Base navy blue webbing
      ctx.fillStyle = "#1d3a8a"
      ctx.fillRect(0, 0, W, H)

      // Subtle woven polyester twill / rib pattern
      for (let x = 0; x < W; x += 4) {
        ctx.fillStyle = x % 8 === 0 ? "rgba(8, 16, 46, 0.22)" : "rgba(120, 155, 240, 0.08)"
        ctx.fillRect(x, 0, 2, H)
      }
      for (let y = 0; y < H; y += 6) {
        ctx.fillStyle = y % 12 === 0 ? "rgba(6, 12, 36, 0.16)" : "rgba(140, 170, 245, 0.05)"
        ctx.fillRect(0, y, W, 2)
      }

      // Selvedge darkened edges
      ctx.fillStyle = "rgba(8, 16, 44, 0.45)"
      ctx.fillRect(0, 0, W, 6)
      ctx.fillRect(0, H - 6, W, 6)

      // Thin yellow edge stripes
      ctx.fillStyle = "#f2c324"
      ctx.fillRect(0, 11, W, 7)
      ctx.fillRect(0, H - 18, W, 7)

      // Weave grain across the yellow stripes
      ctx.fillStyle = "rgba(29, 58, 138, 0.24)"
      for (let x = 0; x < W; x += 6) {
        ctx.fillRect(x, 11, 2, 7)
        ctx.fillRect(x + 3, H - 18, 2, 7)
      }

      // Repeated crisp white DFIR access text (2 cycles per 15 cm tile)
      const label = "ACCÈS SCÈNE · DFIR ·"
      ctx.font = '700 46px "IBM Plex Sans Condensed", "Arial Narrow", system-ui, sans-serif'
      ctx.textAlign = "center"
      ctx.textBaseline = "middle"
      const measured = ctx.measureText(label).width || 440
      const targetSpan = 468
      const scaleX = Math.min(0.86, targetSpan / measured)

      for (const cx of [W * 0.25, W * 0.75]) {
        ctx.save()
        ctx.translate(cx, H * 0.5 + 1)
        ctx.scale(scaleX, 1)
        ctx.fillStyle = "rgba(7, 15, 42, 0.42)"
        ctx.fillText(label, 0, 2)
        ctx.fillStyle = "#f4f6fb"
        ctx.fillText(label, 0, 0)
        ctx.restore()
      }

      // Faint fabric micro-stitching overlay so print sits in the weave
      ctx.fillStyle = "rgba(29, 58, 138, 0.14)"
      for (let x = 0; x < W; x += 5) {
        ctx.fillRect(x, 22, 1, H - 44)
      }
    }

    const texture = new THREE.CanvasTexture(canvas)
    texture.wrapS = THREE.RepeatWrapping
    texture.wrapT = THREE.ClampToEdgeWrapping
    texture.colorSpace = THREE.SRGBColorSpace
    texture.anisotropy = 8
    texture.needsUpdate = true
    return texture
  }, [])

  useEffect(() => {
    return () => {
      tex.dispose()
    }
  }, [tex])

  return tex
}
