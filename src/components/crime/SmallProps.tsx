/* Petits objets modélisés avec Gemini : cadenas à molettes du tiroir, canard, tasse, feuilles volantes. */
import { useEffect, useMemo } from "react"
import * as THREE from "three"

function createSeededRandom(seed: number): () => number {
  let state = (seed >>> 0) || 1
  return () => {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0
    return state / 0x100000000
  }
}

function mergeAndDispose(geos: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const nonIndexed: THREE.BufferGeometry[] = []
  let totalVerts = 0

  for (const g of geos) {
    if (!g.attributes.normal) {
      g.computeVertexNormals()
    }
    const ng = g.index ? g.toNonIndexed() : g
    nonIndexed.push(ng)
    totalVerts += ng.attributes.position.count
  }

  const positions = new Float32Array(totalVerts * 3)
  const normals = new Float32Array(totalVerts * 3)
  const uvs = new Float32Array(totalVerts * 2)

  let offset = 0
  for (let i = 0; i < nonIndexed.length; i += 1) {
    const ng = nonIndexed[i]
    const pos = ng.attributes.position
    const norm = ng.attributes.normal
    const uv = ng.attributes.uv
    const count = pos.count

    for (let v = 0; v < count; v += 1) {
      const i3 = (offset + v) * 3
      const i2 = (offset + v) * 2
      positions[i3] = pos.getX(v)
      positions[i3 + 1] = pos.getY(v)
      positions[i3 + 2] = pos.getZ(v)
      if (norm) {
        normals[i3] = norm.getX(v)
        normals[i3 + 1] = norm.getY(v)
        normals[i3 + 2] = norm.getZ(v)
      }
      if (uv) {
        uvs[i2] = uv.getX(v)
        uvs[i2 + 1] = uv.getY(v)
      }
    }

    offset += count
    ng.dispose()
    if (ng !== geos[i]) {
      geos[i].dispose()
    }
  }

  const merged = new THREE.BufferGeometry()
  merged.setAttribute("position", new THREE.BufferAttribute(positions, 3))
  merged.setAttribute("normal", new THREE.BufferAttribute(normals, 3))
  merged.setAttribute("uv", new THREE.BufferAttribute(uvs, 2))
  return merged
}

function createRoundedRectShape(w: number, h: number, r: number): THREE.Shape {
  const hw = w / 2
  const hh = h / 2
  const rad = Math.min(r, hw, hh)
  const s = new THREE.Shape()
  s.moveTo(-hw + rad, -hh)
  s.lineTo(hw - rad, -hh)
  s.quadraticCurveTo(hw, -hh, hw, -hh + rad)
  s.lineTo(hw, hh - rad)
  s.quadraticCurveTo(hw, hh, hw - rad, hh)
  s.lineTo(-hw + rad, hh)
  s.quadraticCurveTo(-hw, hh, -hw, hh - rad)
  s.lineTo(-hw, -hh + rad)
  s.quadraticCurveTo(-hw, -hh, -hw + rad, -hh)
  return s
}

function createRoundedRectPath(cx: number, cy: number, w: number, h: number, r: number): THREE.Path {
  const hw = w / 2
  const hh = h / 2
  const rad = Math.min(r, hw, hh)
  const p = new THREE.Path()
  p.moveTo(cx - hw + rad, cy - hh)
  p.lineTo(cx + hw - rad, cy - hh)
  p.quadraticCurveTo(cx + hw, cy - hh, cx + hw, cy - hh + rad)
  p.lineTo(cx + hw, cy + hh - rad)
  p.quadraticCurveTo(cx + hw, cy + hh, cx + hw - rad, cy + hh)
  p.lineTo(cx - hw + rad, cy + hh)
  p.quadraticCurveTo(cx - hw, cy + hh, cx - hw, cy + hh - rad)
  p.lineTo(cx - hw, cy - hh + rad)
  p.quadraticCurveTo(cx - hw, cy - hh, cx - hw + rad, cy - hh)
  return p
}

/* ═══════════════════════════ 1. LockHousing ═══════════════════════════ */

export function LockHousing() {
  const resources = useMemo(() => {
    const brassMat = new THREE.MeshStandardMaterial({
      color: "#c9a64a",
      metalness: 0.85,
      roughness: 0.3,
    })
    const agedBrassMat = new THREE.MeshStandardMaterial({
      color: "#ad8b38",
      metalness: 0.82,
      roughness: 0.36,
    })
    const darkWellMat = new THREE.MeshStandardMaterial({
      color: "#120e08",
      metalness: 0.35,
      roughness: 0.78,
    })
    const engravedMat = new THREE.MeshStandardMaterial({
      color: "#1a1208",
      metalness: 0.2,
      roughness: 0.75,
    })

    // Outer bevelled escutcheon plate: final outer 0.086 x 0.040, z in [0, 0.004], inner cutout >= 0.070 x 0.022
    const bevelThickness = 0.0008
    const bevelSize = 0.0009
    const plateShape = createRoundedRectShape(0.086 - bevelSize * 2, 0.04 - bevelSize * 2, 0.004)
    plateShape.holes.push(createRoundedRectPath(0, 0, 0.07 + bevelSize * 2, 0.022 + bevelSize * 2, 0.0014))
    const plateGeo = new THREE.ExtrudeGeometry(plateShape, {
      depth: 0.004 - bevelThickness * 2,
      bevelEnabled: true,
      bevelThickness,
      bevelSize,
      bevelSegments: 3,
      curveSegments: 10,
    })
    plateGeo.translate(0, 0, bevelThickness)

    // Subtle stepped inner bezel rim framing the window (strictly outside 0.070 x 0.022)
    const bezelShape = createRoundedRectShape(0.0736, 0.0256, 0.0018)
    bezelShape.holes.push(createRoundedRectPath(0, 0, 0.0704, 0.0224, 0.0012))
    const bezelGeo = new THREE.ExtrudeGeometry(bezelShape, {
      depth: 0.0007,
      bevelEnabled: true,
      bevelThickness: 0.0002,
      bevelSize: 0.0002,
      bevelSegments: 2,
      curveSegments: 8,
    })
    bezelGeo.translate(0, 0, 0.0038)

    // Dark recessed window backing (z in [0.0001, 0.0006]) with 4 wheel slots so nothing intersects cylinders at (xk, 0, 0.004)
    const wellShape = createRoundedRectShape(0.071, 0.023, 0.001)
    for (let k = 0; k < 4; k += 1) {
      const xk = (k - 1.5) * 0.016
      // At z = 0.0006, y = +/-0.0097 gives radial distance sqrt(0.0097^2 + 0.0034^2) = 0.01028 > 0.0101
      wellShape.holes.push(createRoundedRectPath(xk, 0, 0.0126, 0.0194, 0.0004))
    }
    const wellBack = new THREE.ExtrudeGeometry(wellShape, {
      depth: 0.0005,
      bevelEnabled: false,
      curveSegments: 6,
    })
    wellBack.translate(0, 0, 0.0001)

    // Dark inner lining walls along the 0.070 x 0.022 window perimeter (all strictly outside wheel cylinders)
    const topWall = new THREE.BoxGeometry(0.0706, 0.0006, 0.0034)
    topWall.translate(0, 0.0112, 0.0019)
    const botWall = new THREE.BoxGeometry(0.0706, 0.0006, 0.0034)
    botWall.translate(0, -0.0112, 0.0019)
    const leftWall = new THREE.BoxGeometry(0.0006, 0.0224, 0.0034)
    leftWall.translate(-0.0352, 0, 0.0019)
    const rightWall = new THREE.BoxGeometry(0.0006, 0.0224, 0.0034)
    rightWall.translate(0.0352, 0, 0.0019)
    const darkWellGeo = mergeAndDispose([wellBack, topWall, botWall, leftWall, rightWall])

    // Thin brass separator ribs in the 4 mm gaps between wheels (x = -0.016, 0, +0.016)
    const ribParts: THREE.BufferGeometry[] = []
    for (const rx of [-0.016, 0, 0.016]) {
      const ribBase = new THREE.BoxGeometry(0.0018, 0.0218, 0.004)
      ribBase.translate(rx, 0, 0.0025)
      const ribCap = new THREE.BoxGeometry(0.0012, 0.0216, 0.0008)
      ribCap.translate(rx, 0, 0.0047)
      ribParts.push(ribBase, ribCap)
    }
    const ribsGeo = mergeAndDispose(ribParts)

    // Two tiny countersunk slotted screws on left and right flanges (x = +/-0.0394, y = 0)
    const screwHeads: THREE.BufferGeometry[] = []
    const screwSlots: THREE.BufferGeometry[] = []
    const screwAngles = [0.42, -0.68]
    for (let i = 0; i < 2; i += 1) {
      const sx = i === 0 ? -0.0394 : 0.0394
      const head = new THREE.CylinderGeometry(0.0019, 0.0021, 0.0007, 16)
      head.rotateX(Math.PI / 2)
      head.translate(sx, 0, 0.00425)
      screwHeads.push(head)

      const slot = new THREE.BoxGeometry(0.0032, 0.00045, 0.0004)
      slot.rotateZ(screwAngles[i])
      slot.translate(sx, 0, 0.00452)
      screwSlots.push(slot)
    }
    const screwHeadsGeo = mergeAndDispose(screwHeads)

    // Engraved reading index arrow on right side (x in [0.0316, 0.0366], clearing Wheel 3 at x <= 0.030 and screw at x >= 0.0373)
    const arrowShape = new THREE.Shape()
    arrowShape.moveTo(0.0316, 0)
    arrowShape.lineTo(0.0346, 0.0017)
    arrowShape.lineTo(0.0346, -0.0017)
    arrowShape.closePath()
    const arrowGeo = new THREE.ExtrudeGeometry(arrowShape, {
      depth: 0.0005,
      bevelEnabled: false,
    })
    arrowGeo.translate(0, 0, 0.0042)

    const rightIndexLine = new THREE.BoxGeometry(0.0022, 0.00055, 0.00045)
    rightIndexLine.translate(0.0357, 0, 0.00442)

    // Subtle reading tick on the left bezel edge
    const leftIndexLine = new THREE.BoxGeometry(0.0024, 0.00055, 0.00045)
    leftIndexLine.translate(-0.0352, 0, 0.00442)

    const engravedGeo = mergeAndDispose([...screwSlots, arrowGeo, rightIndexLine, leftIndexLine])

    // Small raised brass pointer pad behind the right index arrow
    const pointerLug = new THREE.BoxGeometry(0.0048, 0.0042, 0.0012)
    pointerLug.translate(0.0342, 0, 0.0038)

    return {
      geos: { plateGeo, bezelGeo, darkWellGeo, ribsGeo, screwHeadsGeo, engravedGeo, pointerLug },
      mats: { brassMat, agedBrassMat, darkWellMat, engravedMat },
    }
  }, [])

  useEffect(() => {
    return () => {
      Object.values(resources.geos).forEach((g) => g.dispose())
      Object.values(resources.mats).forEach((m) => m.dispose())
    }
  }, [resources])

  const { geos, mats } = resources

  return (
    <group>
      <mesh geometry={geos.plateGeo} material={mats.brassMat} castShadow receiveShadow />
      <mesh geometry={geos.bezelGeo} material={mats.agedBrassMat} receiveShadow />
      <mesh geometry={geos.darkWellGeo} material={mats.darkWellMat} receiveShadow />
      <mesh geometry={geos.ribsGeo} material={mats.agedBrassMat} receiveShadow />
      <mesh geometry={geos.pointerLug} material={mats.brassMat} receiveShadow />
      <mesh geometry={geos.screwHeadsGeo} material={mats.brassMat} receiveShadow />
      <mesh geometry={geos.engravedGeo} material={mats.engravedMat} receiveShadow />
    </group>
  )
}

/* ═══════════════════════════ 2. LockWheel ═══════════════════════════ */

function createKnurledRimGeometry(xCenter: number): THREE.BufferGeometry {
  const baseRadius = 0.0099
  const thickness = 0.0008
  const radialSegs = 72
  const rim = new THREE.CylinderGeometry(baseRadius, baseRadius, thickness, radialSegs, 1, false)
  rim.rotateZ(Math.PI / 2)

  const pos = rim.attributes.position
  const teeth = 36
  const amp = 0.00018

  for (let i = 0; i < pos.count; i += 1) {
    const y = pos.getY(i)
    const z = pos.getZ(i)
    const r = Math.hypot(y, z)
    if (r > 0.005) {
      const ang = Math.atan2(z, y)
      const knurl = Math.cos(ang * teeth) * amp
      const scale = (r + knurl) / r
      pos.setY(i, y * scale)
      pos.setZ(i, z * scale)
    }
  }
  pos.needsUpdate = true
  const crisp = rim.toNonIndexed()
  rim.dispose()
  crisp.computeVertexNormals()
  crisp.translate(xCenter, 0, 0)
  return crisp
}

export function LockWheel({ map }: { map: THREE.Texture }) {
  const staticRes = useMemo(() => {
    const drumGeo = new THREE.CylinderGeometry(0.0095, 0.0095, 0.0104, 24, 1, true).rotateZ(Math.PI / 2)

    const leftRim = createKnurledRimGeometry(-0.0056)
    const rightRim = createKnurledRimGeometry(0.0056)
    const rimsGeo = mergeAndDispose([leftRim, rightRim])

    const leftAxle = new THREE.CylinderGeometry(0.0024, 0.0024, 0.0004, 14)
    leftAxle.rotateZ(Math.PI / 2)
    leftAxle.translate(-0.006, 0, 0)
    const rightAxle = new THREE.CylinderGeometry(0.0024, 0.0024, 0.0004, 14)
    rightAxle.rotateZ(Math.PI / 2)
    rightAxle.translate(0.006, 0, 0)
    const axleGeo = mergeAndDispose([leftAxle, rightAxle])

    const rimMat = new THREE.MeshStandardMaterial({
      color: "#c9a64a",
      metalness: 0.85,
      roughness: 0.28,
    })
    const axleMat = new THREE.MeshStandardMaterial({
      color: "#221b10",
      metalness: 0.6,
      roughness: 0.5,
    })

    return { drumGeo, rimsGeo, axleGeo, rimMat, axleMat }
  }, [])

  const drumMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        map,
        metalness: 0.6,
        roughness: 0.35,
      }),
    [map]
  )

  useEffect(() => {
    return () => {
      staticRes.drumGeo.dispose()
      staticRes.rimsGeo.dispose()
      staticRes.axleGeo.dispose()
      staticRes.rimMat.dispose()
      staticRes.axleMat.dispose()
    }
  }, [staticRes])

  useEffect(() => {
    return () => {
      drumMat.dispose()
    }
  }, [drumMat])

  return (
    <group>
      <mesh geometry={staticRes.drumGeo} material={drumMat} receiveShadow />
      <mesh geometry={staticRes.rimsGeo} material={staticRes.rimMat} receiveShadow />
      <mesh geometry={staticRes.axleGeo} material={staticRes.axleMat} receiveShadow />
    </group>
  )
}

/* ═══════════════════════════ 3. RubberDuck ═══════════════════════════ */

function createDuckBodyTexture(): THREE.CanvasTexture {
  const w = 512
  const h = 256
  const canvas = document.createElement("canvas")
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext("2d")

  if (ctx) {
    const rand = createSeededRandom(260314)
    ctx.fillStyle = "#f5c518"
    ctx.fillRect(0, 0, w, h)

    // Subtle warm shading near base for light desk wear
    const baseGrad = ctx.createLinearGradient(0, h * 0.72, 0, h)
    baseGrad.addColorStop(0, "rgba(120, 88, 12, 0)")
    baseGrad.addColorStop(1, "rgba(110, 82, 16, 0.22)")
    ctx.fillStyle = baseGrad
    ctx.fillRect(0, h * 0.72, w, h * 0.28)

    // Subtle vinyl micro-variation
    for (let i = 0; i < 420; i += 1) {
      const x = rand() * w
      const y = rand() * h
      const r = 1 + rand() * 3.5
      ctx.fillStyle =
        rand() > 0.5 ? "rgba(255, 240, 140, 0.045)" : "rgba(160, 118, 12, 0.04)"
      ctx.beginPath()
      ctx.arc(x, y, r, 0, Math.PI * 2)
      ctx.fill()
    }

    // Noticeable noir scuff mark along one flank
    ctx.save()
    ctx.translate(312, 134)
    ctx.rotate(-0.24)
    const scuffGrad = ctx.createRadialGradient(0, 0, 2, 0, 0, 34)
    scuffGrad.addColorStop(0, "rgba(68, 56, 38, 0.42)")
    scuffGrad.addColorStop(0.55, "rgba(82, 68, 44, 0.22)")
    scuffGrad.addColorStop(1, "rgba(82, 68, 44, 0)")
    ctx.fillStyle = scuffGrad
    ctx.scale(1.8, 0.65)
    ctx.beginPath()
    ctx.arc(0, 0, 34, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()

    // Fine rub scratches across the scuff
    ctx.strokeStyle = "rgba(56, 46, 32, 0.34)"
    ctx.lineWidth = 1.6
    for (let s = 0; s < 7; s += 1) {
      const ox = 278 + rand() * 42
      const oy = 122 + rand() * 24
      ctx.beginPath()
      ctx.moveTo(ox, oy)
      ctx.lineTo(ox + 14 + rand() * 22, oy - 4 + rand() * 8)
      ctx.stroke()
    }

    // Smaller secondary smudge on the opposite side
    ctx.fillStyle = "rgba(74, 60, 38, 0.16)"
    ctx.beginPath()
    ctx.ellipse(128, 162, 18, 8, 0.28, 0, Math.PI * 2)
    ctx.fill()
  }

  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 4
  return tex
}

function createDuckBodyGeometry(): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(1, 36, 26)
  const pos = geo.attributes.position

  for (let i = 0; i < pos.count; i += 1) {
    const ux = pos.getX(i)
    const uy = pos.getY(i)
    const uz = pos.getZ(i)

    let x = ux * 0.042
    let y = uy * 0.031 + 0.027
    let z = uz * 0.0335

    // Plump proud chest curving upward toward the neck
    const chest = Math.max(0, ux)
    x += chest * chest * 0.0055
    y += chest * Math.max(0, uy + 0.22) * 0.0095

    // Gentle saddle dip along the middle back
    const midX = Math.exp(-Math.pow((ux - 0.02) / 0.36, 2))
    y -= midX * Math.max(0, uy) * 0.0062

    // Smoothly raised and laterally tapered classic upturned tail
    const tailT = THREE.MathUtils.clamp((-ux - 0.24) / 0.76, 0, 1)
    const tailSmooth = tailT * tailT * (3 - 2 * tailT)
    x -= tailSmooth * 0.0095
    y += tailSmooth * (0.024 + Math.max(0, uy) * 0.009 + Math.max(0, -uy) * 0.011)
    z *= 1 - tailSmooth * 0.72

    // Flat bottom resting flush on y = 0 with rounded base fillet
    if (y <= 0) {
      y = 0
    } else if (y < 0.011) {
      const t = y / 0.011
      y = Math.pow(t, 1.4) * 0.011
    }

    pos.setXYZ(i, x + 0.001, y, z)
  }

  pos.needsUpdate = true
  geo.computeVertexNormals()
  return geo
}

function createDuckHeadGeometry(): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(1, 30, 22)
  const pos = geo.attributes.position

  for (let i = 0; i < pos.count; i += 1) {
    const ux = pos.getX(i)
    const uy = pos.getY(i)
    const uz = pos.getZ(i)

    let x = ux * 0.0242
    let y = uy * 0.0252
    let z = uz * 0.0242

    // Chubby rounded lower-front cheeks
    const cheekX = Math.exp(-Math.pow((ux - 0.28) / 0.52, 2))
    const cheekY = Math.exp(-Math.pow((uy + 0.2) / 0.42, 2))
    const cheekMask = cheekX * cheekY * Math.abs(uz)
    z += Math.sign(uz) * cheekMask * 0.0042
    x += cheekMask * 0.0022

    // Slightly domed cute forehead
    if (uy > 0.15) {
      const dome = Math.max(0, uy - 0.15) * Math.max(0, ux + 0.35)
      y += dome * 0.0032
    }

    // Tiny subtle crown tuft at the very top
    const crownDist = Math.hypot(ux + 0.05, uz)
    if (uy > 0.75 && crownDist < 0.45) {
      const tuft = Math.cos((crownDist / 0.45) * (Math.PI / 2))
      y += tuft * tuft * 0.0024
    }

    pos.setXYZ(i, x, y, z)
  }

  pos.needsUpdate = true
  geo.computeVertexNormals()
  return geo
}

function createDuckWingGeometry(side: 1 | -1): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(1, 20, 14)
  const pos = geo.attributes.position

  for (let i = 0; i < pos.count; i += 1) {
    const ux = pos.getX(i)
    const uy = pos.getY(i)
    const uz = pos.getZ(i)

    // Taper wing toward the rear-upward tip
    const rear = THREE.MathUtils.clamp(-ux, 0, 1)
    const x = ux * 0.024
    let y = uy * (0.0135 * (1 - rear * 0.48)) + rear * rear * 0.0055
    let z = uz * 0.0072

    // Slightly flatten inner face so wing hugs the plump body
    if (uz * side < 0) {
      z *= 0.45
    }
    // Gentle body-hugging curve
    z -= side * (ux * ux * 0.0042)
    y -= Math.abs(uz) * 0.0008

    pos.setXYZ(i, x, y, z)
  }

  pos.needsUpdate = true
  geo.computeVertexNormals()
  return geo
}

function createDuckBeakPart(upper: boolean): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(1, 22, 14)
  const pos = geo.attributes.position

  for (let i = 0; i < pos.count; i += 1) {
    const ux = pos.getX(i)
    const uy = pos.getY(i)
    const uz = pos.getZ(i)

    const rx = upper ? 0.0145 : 0.0118
    const ry = upper ? 0.0048 : 0.0036
    const rz = upper ? 0.0132 : 0.0108

    const x = ux * rx
    let y = uy * ry
    // Broaden slightly toward the rounded duck-bill spoon tip
    const spoon = 1 + Math.max(0, ux) * (upper ? 0.14 : 0.08)
    const z = uz * rz * spoon

    if (upper) {
      if (uy < 0) y *= 0.3
      // Classic upturned bill tip
      y += Math.max(0, ux) * Math.max(0, ux) * 0.003
    } else {
      if (uy > 0) y *= 0.25
      y += Math.max(0, ux) * Math.max(0, ux) * 0.0012
    }

    pos.setXYZ(i, x, y, z)
  }

  pos.needsUpdate = true
  geo.computeVertexNormals()
  return geo
}

export function RubberDuck() {
  const resources = useMemo(() => {
    const bodyTex = createDuckBodyTexture()
    const bodyMat = new THREE.MeshStandardMaterial({
      map: bodyTex,
      roughness: 0.35,
      metalness: 0.02,
    })
    const yellowMat = new THREE.MeshStandardMaterial({
      color: "#f5c518",
      roughness: 0.35,
      metalness: 0.02,
    })
    const beakMat = new THREE.MeshStandardMaterial({
      color: "#f08a1a",
      roughness: 0.38,
      metalness: 0.02,
    })
    const eyeMat = new THREE.MeshStandardMaterial({
      color: "#0b0c0e",
      roughness: 0.08,
      metalness: 0.1,
    })
    const glintMat = new THREE.MeshStandardMaterial({
      color: "#fafaf6",
      roughness: 0.18,
      metalness: 0.0,
    })

    const bodyGeo = createDuckBodyGeometry()
    const neckGeo = new THREE.CylinderGeometry(0.0148, 0.0195, 0.024, 24)
    const headGeo = createDuckHeadGeometry()
    const leftWingGeo = createDuckWingGeometry(-1)
    const rightWingGeo = createDuckWingGeometry(1)
    const upperBeakGeo = createDuckBeakPart(true)
    const lowerBeakGeo = createDuckBeakPart(false)

    // Merge both eyes and all 4 specular catchlight dots for clean low mesh count
    const eyeParts: THREE.BufferGeometry[] = []
    const glintParts: THREE.BufferGeometry[] = []
    for (const side of [-1, 1] as const) {
      const m = new THREE.Matrix4().compose(
        new THREE.Vector3(0.034, 0.0885, side * 0.0168),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(0, -side * 0.68, 0)),
        new THREE.Vector3(1, 1, 1)
      )

      const eye = new THREE.SphereGeometry(0.0046, 14, 12)
      eye.scale(0.68, 1, 1)
      eye.applyMatrix4(m)
      eyeParts.push(eye)

      const bigGlint = new THREE.SphereGeometry(0.00135, 10, 8)
      bigGlint.translate(0.00265, 0.00165, side * 0.001)
      bigGlint.applyMatrix4(m)
      glintParts.push(bigGlint)

      const smallGlint = new THREE.SphereGeometry(0.00065, 8, 6)
      smallGlint.translate(0.00285, -0.0013, -side * 0.00095)
      smallGlint.applyMatrix4(m)
      glintParts.push(smallGlint)
    }

    const eyesGeo = mergeAndDispose(eyeParts)
    const glintsGeo = mergeAndDispose(glintParts)

    return {
      bodyTex,
      geos: {
        bodyGeo,
        neckGeo,
        headGeo,
        leftWingGeo,
        rightWingGeo,
        upperBeakGeo,
        lowerBeakGeo,
        eyesGeo,
        glintsGeo,
      },
      mats: { bodyMat, yellowMat, beakMat, eyeMat, glintMat },
    }
  }, [])

  useEffect(() => {
    return () => {
      resources.bodyTex.dispose()
      Object.values(resources.geos).forEach((g) => g.dispose())
      Object.values(resources.mats).forEach((m) => m.dispose())
    }
  }, [resources])

  const { geos, mats } = resources

  return (
    <group>
      <mesh geometry={geos.bodyGeo} material={mats.bodyMat} castShadow receiveShadow />
      <mesh
        geometry={geos.neckGeo}
        material={mats.yellowMat}
        position={[0.017, 0.059, 0]}
        rotation={[0, 0, -0.08]}
        castShadow
        receiveShadow
      />
      <mesh
        geometry={geos.headGeo}
        material={mats.yellowMat}
        position={[0.019, 0.0825, 0]}
        castShadow
        receiveShadow
      />
      <mesh
        geometry={geos.leftWingGeo}
        material={mats.yellowMat}
        position={[-0.004, 0.032, -0.0295]}
        rotation={[0.14, 0.1, 0.06]}
        castShadow
        receiveShadow
      />
      <mesh
        geometry={geos.rightWingGeo}
        material={mats.yellowMat}
        position={[-0.004, 0.032, 0.0295]}
        rotation={[-0.14, -0.1, 0.06]}
        castShadow
        receiveShadow
      />
      <mesh
        geometry={geos.upperBeakGeo}
        material={mats.beakMat}
        position={[0.0395, 0.0792, 0]}
        rotation={[0, 0, 0.04]}
        castShadow
        receiveShadow
      />
      <mesh
        geometry={geos.lowerBeakGeo}
        material={mats.beakMat}
        position={[0.0382, 0.0748, 0]}
        rotation={[0, 0, -0.12]}
        castShadow
        receiveShadow
      />
      <mesh geometry={geos.eyesGeo} material={mats.eyeMat} receiveShadow />
      <mesh geometry={geos.glintsGeo} material={mats.glintMat} receiveShadow />
    </group>
  )
}

/* ═══════════════════════════ 4. CoffeeMug ═══════════════════════════ */

const MUG_CHIP_ANGLE = 0.48

function applyMugRimChip(geo: THREE.BufferGeometry): void {
  const pos = geo.attributes.position
  for (let i = 0; i < pos.count; i += 1) {
    const x = pos.getX(i)
    const y = pos.getY(i)
    const z = pos.getZ(i)
    if (y <= 0.102) continue

    const ang = Math.atan2(x, z)
    const dA = Math.atan2(Math.sin(ang - MUG_CHIP_ANGLE), Math.cos(ang - MUG_CHIP_ANGLE))
    const aFactor = Math.max(0, 1 - Math.abs(dA) / 0.15)
    if (aFactor <= 0) continue

    const hFactor = THREE.MathUtils.clamp((y - 0.102) / (0.11 - 0.102), 0, 1)
    const notch = aFactor * aFactor * hFactor * hFactor
    const newY = y - notch * 0.0033

    const r = Math.hypot(x, z)
    let newX = x
    let newZ = z
    if (r > 0.04) {
      const radialPull = notch * 0.0019 * THREE.MathUtils.clamp((r - 0.0395) / 0.0055, 0, 1)
      const scale = (r - radialPull) / r
      newX = x * scale
      newZ = z * scale
    }

    pos.setXYZ(i, newX, newY, newZ)
  }
  pos.needsUpdate = true
  geo.computeVertexNormals()
}

function remapLatheVerticalUVs(geo: THREE.BufferGeometry, maxHeight: number): void {
  const pos = geo.attributes.position
  const uv = geo.attributes.uv
  for (let i = 0; i < pos.count; i += 1) {
    const y = pos.getY(i)
    uv.setY(i, THREE.MathUtils.clamp(y / maxHeight, 0, 1))
  }
  uv.needsUpdate = true
}

function createMugOuterTexture(): THREE.CanvasTexture {
  const w = 1024
  const h = 512
  const canvas = document.createElement("canvas")
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext("2d")

  if (ctx) {
    const rand = createSeededRandom(260911)
    ctx.fillStyle = "#d8d4cc"
    ctx.fillRect(0, 0, w, h)

    // Subtle warm ceramic glaze gradient & micro-speckling
    const baseShade = ctx.createLinearGradient(0, h * 0.78, 0, h)
    baseShade.addColorStop(0, "rgba(110, 96, 78, 0)")
    baseShade.addColorStop(1, "rgba(104, 88, 68, 0.2)")
    ctx.fillStyle = baseShade
    ctx.fillRect(0, h * 0.78, w, h * 0.22)

    for (let i = 0; i < 900; i += 1) {
      const x = rand() * w
      const y = rand() * h
      const r = 0.6 + rand() * 1.4
      ctx.fillStyle =
        rand() > 0.5 ? "rgba(85, 76, 66, 0.045)" : "rgba(255, 252, 245, 0.05)"
      ctx.beginPath()
      ctx.arc(x, y, r, 0, Math.PI * 2)
      ctx.fill()
    }

    // Faded blue police-style crest + "26-MB" stencil centered at u = 0.5 (+z side, 90° from +x handle)
    const cx = w * 0.5
    const cy = h * 0.44
    ctx.save()
    ctx.globalAlpha = 0.74
    ctx.strokeStyle = "#2d4c73"
    ctx.fillStyle = "#2d4c73"

    // Outer shield silhouette
    ctx.lineWidth = 6
    ctx.beginPath()
    ctx.moveTo(cx, cy - 86)
    ctx.quadraticCurveTo(cx + 36, cy - 72, cx + 62, cy - 76)
    ctx.lineTo(cx + 58, cy - 8)
    ctx.quadraticCurveTo(cx + 54, cy + 48, cx, cy + 74)
    ctx.quadraticCurveTo(cx - 54, cy + 48, cx - 58, cy - 8)
    ctx.lineTo(cx - 62, cy - 76)
    ctx.quadraticCurveTo(cx - 36, cy - 72, cx, cy - 86)
    ctx.closePath()
    ctx.stroke()

    // Inner shield trim
    ctx.lineWidth = 2.5
    ctx.beginPath()
    ctx.moveTo(cx, cy - 74)
    ctx.quadraticCurveTo(cx + 30, cy - 62, cx + 50, cy - 65)
    ctx.lineTo(cx + 47, cy - 10)
    ctx.quadraticCurveTo(cx + 43, cy + 36, cx, cy + 60)
    ctx.quadraticCurveTo(cx - 43, cy + 36, cx - 47, cy - 10)
    ctx.lineTo(cx - 50, cy - 65)
    ctx.quadraticCurveTo(cx - 30, cy - 62, cx, cy - 74)
    ctx.closePath()
    ctx.stroke()

    // Horizontal badge divider bar inside shield
    ctx.fillRect(cx - 48, cy - 30, 96, 4)

    // 5-point institutional star in lower shield field
    ctx.beginPath()
    for (let p = 0; p < 10; p += 1) {
      const a = -Math.PI / 2 + (p * Math.PI) / 5
      const rad = p % 2 === 0 ? 23 : 10
      const px = cx + Math.cos(a) * rad
      const py = cy + 14 + Math.sin(a) * rad
      if (p === 0) ctx.moveTo(px, py)
      else ctx.lineTo(px, py)
    }
    ctx.closePath()
    ctx.fill()

    // Tiny decorative bars in top shield header
    ctx.font = '700 18px "IBM Plex Mono", ui-monospace, monospace'
    ctx.textAlign = "center"
    ctx.textBaseline = "middle"
    ctx.fillText("DFIR", cx, cy - 48)

    // Stencil "26-MB" underneath the crest
    ctx.font = '700 44px "IBM Plex Mono", ui-monospace, monospace'
    ctx.fillText("26-MB", cx, cy + 116)

    // Thin stencil underlines flanking the code
    ctx.fillRect(cx - 88, cy + 146, 176, 3)
    ctx.restore()

    // Dishwasher wear speckles fading the blue stencil slightly
    for (let i = 0; i < 240; i += 1) {
      const sx = cx - 95 + rand() * 190
      const sy = cy - 95 + rand() * 255
      const sr = 0.8 + rand() * 2.8
      ctx.fillStyle = `rgba(216, 212, 204, ${(0.22 + rand() * 0.42).toFixed(2)})`
      ctx.beginPath()
      ctx.arc(sx, sy, sr, 0, Math.PI * 2)
      ctx.fill()
    }

    // Exposed unglazed bisque stoneware spot at the chipped rim (u = 0.5 + MUG_CHIP_ANGLE / (2*PI))
    const chipU = 0.5 + MUG_CHIP_ANGLE / (Math.PI * 2)
    const chipX = chipU * w
    ctx.save()
    ctx.fillStyle = "#b0a08b"
    ctx.beginPath()
    ctx.ellipse(chipX, 11, 24, 15, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.strokeStyle = "rgba(92, 78, 62, 0.55)"
    ctx.lineWidth = 2
    ctx.stroke()
    ctx.restore()

    // Faint dried coffee smudge directly below the rim chip
    const smudgeGrad = ctx.createLinearGradient(chipX, 16, chipX, 95)
    smudgeGrad.addColorStop(0, "rgba(74, 42, 18, 0.34)")
    smudgeGrad.addColorStop(1, "rgba(74, 42, 18, 0)")
    ctx.fillStyle = smudgeGrad
    ctx.fillRect(chipX - 8, 16, 16, 79)
  }

  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 4
  return tex
}

function createMugInnerTexture(): THREE.CanvasTexture {
  const w = 512
  const h = 512
  const canvas = document.createElement("canvas")
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext("2d")

  if (ctx) {
    ctx.fillStyle = "#d5d0c7"
    ctx.fillRect(0, 0, w, h)

    // Subtle tea/coffee tannin darkening toward the bottom of the mug
    const lowerGrad = ctx.createLinearGradient(0, 48, 0, h)
    lowerGrad.addColorStop(0, "rgba(96, 58, 28, 0)")
    lowerGrad.addColorStop(0.18, "rgba(88, 52, 24, 0.22)")
    lowerGrad.addColorStop(1, "rgba(62, 34, 14, 0.45)")
    ctx.fillStyle = lowerGrad
    ctx.fillRect(0, 48, w, h - 48)

    // Faint dried coffee ring stain line just above the y = 0.098 coffee level (cy ~ 34..46)
    ctx.strokeStyle = "rgba(88, 50, 22, 0.42)"
    ctx.lineWidth = 5
    ctx.beginPath()
    for (let x = 0; x <= w; x += 8) {
      const a = (x / w) * Math.PI * 2
      const y = 41 + Math.sin(a * 2 + 0.6) * 3.5 + Math.cos(a * 5 - 0.3) * 1.5
      if (x === 0) ctx.moveTo(x, y)
      else ctx.lineTo(x, y)
    }
    ctx.stroke()

    // Secondary fainter upper tide line from an earlier fuller pour
    ctx.strokeStyle = "rgba(108, 66, 32, 0.22)"
    ctx.lineWidth = 3
    ctx.beginPath()
    for (let x = 0; x <= w; x += 8) {
      const a = (x / w) * Math.PI * 2
      const y = 27 + Math.sin(a * 3 - 0.8) * 2.5 + Math.cos(a * 2) * 2
      if (x === 0) ctx.moveTo(x, y)
      else ctx.lineTo(x, y)
    }
    ctx.stroke()
  }

  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 4
  return tex
}

function createCoffeeSurfaceTexture(): THREE.CanvasTexture {
  const size = 256
  const half = size / 2
  const canvas = document.createElement("canvas")
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext("2d")

  if (ctx) {
    const grad = ctx.createRadialGradient(half, half, half * 0.1, half, half, half)
    grad.addColorStop(0, "#211108")
    grad.addColorStop(0.76, "#2a160b")
    grad.addColorStop(0.93, "#3c2111")
    grad.addColorStop(1, "#52301a")
    ctx.fillStyle = grad
    ctx.fillRect(0, 0, size, size)

    // Faint cooled oily sheen swirl
    ctx.strokeStyle = "rgba(110, 74, 42, 0.14)"
    ctx.lineWidth = 6
    ctx.beginPath()
    ctx.arc(half - 8, half + 6, half * 0.56, 0.4, 2.7)
    ctx.stroke()
  }

  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

function createCoffeeDripGeometry(): THREE.BufferGeometry {
  const r = 0.0452
  const pts: THREE.Vector3[] = []
  const steps = 16
  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps
    const y = 0.1062 - t * 0.059
    const ang = MUG_CHIP_ANGLE + 0.015 * Math.sin(t * Math.PI * 2.2) - t * 0.025
    pts.push(new THREE.Vector3(Math.sin(ang) * r, y, Math.cos(ang) * r))
  }
  const curve = new THREE.CatmullRomCurve3(pts)
  const tube = new THREE.TubeGeometry(curve, 24, 0.00135, 8, false)

  // Flatten tube slightly against the cylinder wall so it hugs the glaze
  const pos = tube.attributes.position
  for (let i = 0; i < pos.count; i += 1) {
    const x = pos.getX(i)
    const z = pos.getZ(i)
    const dist = Math.hypot(x, z)
    if (dist > r) {
      const excess = (dist - r) * 0.45
      const scale = (r + excess) / dist
      pos.setX(i, x * scale)
      pos.setZ(i, z * scale)
    }
  }
  pos.needsUpdate = true
  tube.computeVertexNormals()

  // Small rounded teardrop bead at bottom end of drip
  const tip = pts[pts.length - 1]
  const tipAng = Math.atan2(tip.x, tip.z)
  const bead = new THREE.SphereGeometry(0.0021, 10, 8)
  bead.scale(0.95, 1.35, 0.45)
  bead.rotateY(tipAng)
  bead.translate(tip.x, tip.y - 0.0008, tip.z)

  return mergeAndDispose([tube, bead])
}

export function CoffeeMug() {
  const resources = useMemo(() => {
    const outerTex = createMugOuterTexture()
    const innerTex = createMugInnerTexture()
    const coffeeTex = createCoffeeSurfaceTexture()

    const outerMat = new THREE.MeshStandardMaterial({
      map: outerTex,
      roughness: 0.4,
      metalness: 0.04,
    })
    const innerMat = new THREE.MeshStandardMaterial({
      map: innerTex,
      roughness: 0.42,
      metalness: 0.03,
    })
    const handleMat = new THREE.MeshStandardMaterial({
      color: "#d8d4cc",
      roughness: 0.4,
      metalness: 0.04,
    })
    const coffeeMat = new THREE.MeshStandardMaterial({
      map: coffeeTex,
      roughness: 0.15,
      metalness: 0.06,
    })
    const dripMat = new THREE.MeshStandardMaterial({
      color: "#3a1e0e",
      roughness: 0.24,
      metalness: 0.04,
    })

    // Outer shell + foot ring + rounded top rim (ends at shared inner seam r=0.0392, y=0.106)
    const outerPts: THREE.Vector2[] = [
      new THREE.Vector2(0, 0.003),
      new THREE.Vector2(0.0355, 0.003),
      new THREE.Vector2(0.0372, 0.0),
      new THREE.Vector2(0.0412, 0.0),
      new THREE.Vector2(0.0438, 0.0035),
      new THREE.Vector2(0.045, 0.009),
      new THREE.Vector2(0.045, 0.035),
      new THREE.Vector2(0.045, 0.072),
      new THREE.Vector2(0.045, 0.1045),
      new THREE.Vector2(0.0445, 0.1088),
      new THREE.Vector2(0.0422, 0.11),
      new THREE.Vector2(0.0399, 0.1088),
      new THREE.Vector2(0.0392, 0.106),
    ]
    const outerGeo = new THREE.LatheGeometry(outerPts, 48, Math.PI, Math.PI * 2)
    remapLatheVerticalUVs(outerGeo, 0.11)
    applyMugRimChip(outerGeo)

    // Hollow inner wall + inner floor (starts at exact shared seam r=0.0392, y=0.106)
    const innerPts: THREE.Vector2[] = [
      new THREE.Vector2(0.0392, 0.106),
      new THREE.Vector2(0.0391, 0.098),
      new THREE.Vector2(0.0389, 0.06),
      new THREE.Vector2(0.0385, 0.016),
      new THREE.Vector2(0.0345, 0.011),
      new THREE.Vector2(0.02, 0.01),
      new THREE.Vector2(0, 0.01),
    ]
    const innerGeo = new THREE.LatheGeometry(innerPts, 48, Math.PI, Math.PI * 2)
    remapLatheVerticalUVs(innerGeo, 0.11)
    applyMugRimChip(innerGeo)

    // Sturdy ceramic C-handle on +x side with slightly flattened strap profile
    const handleCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.041, 0.088, 0),
      new THREE.Vector3(0.062, 0.089, 0),
      new THREE.Vector3(0.072, 0.074, 0),
      new THREE.Vector3(0.072, 0.044, 0),
      new THREE.Vector3(0.062, 0.028, 0),
      new THREE.Vector3(0.041, 0.029, 0),
    ])
    const handleTube = new THREE.TubeGeometry(handleCurve, 28, 0.0072, 12, false)
    handleTube.scale(1, 1, 0.72)

    const topWeld = new THREE.CylinderGeometry(0.0078, 0.0095, 0.008, 12)
    topWeld.rotateZ(Math.PI / 2)
    topWeld.scale(1, 1, 0.78)
    topWeld.translate(0.0445, 0.088, 0)

    const botWeld = new THREE.CylinderGeometry(0.0078, 0.0095, 0.008, 12)
    botWeld.rotateZ(Math.PI / 2)
    botWeld.scale(1, 1, 0.78)
    botWeld.translate(0.0445, 0.029, 0)

    const handleGeo = mergeAndDispose([handleTube, topWeld, botWeld])

    // Cold black coffee liquid disk at y = 0.098
    const coffeeGeo = new THREE.CircleGeometry(0.03915, 36)
    coffeeGeo.rotateX(-Math.PI / 2)
    coffeeGeo.translate(0, 0.098, 0)

    // Outside coffee drip
    const dripGeo = createCoffeeDripGeometry()

    return {
      texs: { outerTex, innerTex, coffeeTex },
      geos: { outerGeo, innerGeo, handleGeo, coffeeGeo, dripGeo },
      mats: { outerMat, innerMat, handleMat, coffeeMat, dripMat },
    }
  }, [])

  useEffect(() => {
    return () => {
      Object.values(resources.texs).forEach((t) => t.dispose())
      Object.values(resources.geos).forEach((g) => g.dispose())
      Object.values(resources.mats).forEach((m) => m.dispose())
    }
  }, [resources])

  const { geos, mats } = resources

  return (
    <group>
      <mesh geometry={geos.outerGeo} material={mats.outerMat} castShadow receiveShadow />
      <mesh geometry={geos.innerGeo} material={mats.innerMat} receiveShadow />
      <mesh geometry={geos.handleGeo} material={mats.handleMat} castShadow receiveShadow />
      <mesh geometry={geos.coffeeGeo} material={mats.coffeeMat} receiveShadow />
      <mesh geometry={geos.dripGeo} material={mats.dripMat} receiveShadow />
    </group>
  )
}

/* ═══════════════════════════ 5. PaperSheet ═══════════════════════════ */

const PAPER_VARIANT_COUNT = 6
const paperMaterialCache = new Map<number, THREE.MeshStandardMaterial>()

function drawPaperGrain(ctx: CanvasRenderingContext2D, w: number, h: number, rand: () => number): void {
  for (let i = 0; i < 650; i += 1) {
    const x = rand() * w
    const y = rand() * h
    const rw = 1 + rand() * 2.5
    const rh = 1 + rand() * 2
    ctx.fillStyle = rand() > 0.5 ? "rgba(65, 58, 48, 0.035)" : "rgba(255, 255, 250, 0.04)"
    ctx.fillRect(x, y, rw, rh)
  }
}

function drawTextBars(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  maxW: number,
  rows: number,
  lineStep: number,
  barH: number,
  color: string,
  rand: () => number
): void {
  ctx.fillStyle = color
  for (let r = 0; r < rows; r += 1) {
    const y = y0 + r * lineStep
    if (r % 6 === 5) continue
    let cx = x0
    const lineLimit = x0 + maxW * (r % 6 === 4 ? 0.45 + rand() * 0.35 : 0.84 + rand() * 0.16)
    while (cx < lineLimit - 14) {
      const segW = Math.min(lineLimit - cx, 18 + rand() * 58)
      ctx.fillRect(cx, y, segW, barH)
      cx += segW + 7 + rand() * 7
    }
  }
}

function drawScribbleLines(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  maxW: number,
  rows: number,
  lineStep: number,
  color: string,
  rand: () => number
): void {
  ctx.strokeStyle = color
  ctx.lineWidth = 2.4
  ctx.lineCap = "round"
  ctx.lineJoin = "round"
  for (let r = 0; r < rows; r += 1) {
    const baseY = y0 + r * lineStep
    const endX = x0 + maxW * (0.45 + rand() * 0.5)
    ctx.beginPath()
    let x = x0
    ctx.moveTo(x, baseY)
    while (x < endX) {
      const step = 8 + rand() * 12
      const nextX = Math.min(endX, x + step)
      const jitter = (rand() - 0.5) * 9
      ctx.quadraticCurveTo(x + step * 0.5, baseY + jitter, nextX, baseY + (rand() - 0.5) * 3)
      x = nextX
      if (rand() < 0.18 && x < endX - 18) {
        x += 10 + rand() * 10
        ctx.moveTo(x, baseY)
      }
    }
    ctx.stroke()
  }
}

function createPaperVariantMaterial(variant: number): THREE.MeshStandardMaterial {
  const cached = paperMaterialCache.get(variant)
  if (cached) return cached

  const w = 512
  const h = 724
  const canvas = document.createElement("canvas")
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext("2d")

  if (ctx) {
    const rand = createSeededRandom(104729 + variant * 7919)
    const isYellowPad = variant === 5
    ctx.fillStyle = isYellowPad ? "#f3e7a8" : "#ece8de"
    ctx.fillRect(0, 0, w, h)
    drawPaperGrain(ctx, w, h, rand)

    // Subtle edge aging vignette
    ctx.strokeStyle = "rgba(95, 84, 66, 0.14)"
    ctx.lineWidth = 10
    ctx.strokeRect(5, 5, w - 10, h - 10)

    if (variant === 0) {
      // Variant 0: Police report / statement ("PROCÈS-VERBAL")
      ctx.fillStyle = "#1f2226"
      ctx.font = '700 28px "IBM Plex Sans Condensed", Arial, sans-serif'
      ctx.fillText("PROCÈS-VERBAL", 44, 72)
      ctx.fillStyle = "#5c6066"
      ctx.font = '600 15px "IBM Plex Mono", ui-monospace, monospace'
      ctx.fillText("DOSSIER 26-MB  ·  DFIR", 44, 98)
      ctx.fillStyle = "#2b2f35"
      ctx.fillRect(44, 112, w - 88, 3)

      // Faint red stamp box top-right
      ctx.save()
      ctx.translate(382, 74)
      ctx.rotate(-0.12)
      ctx.strokeStyle = "rgba(168, 42, 36, 0.58)"
      ctx.lineWidth = 3
      ctx.strokeRect(-58, -18, 116, 36)
      ctx.fillStyle = "rgba(168, 42, 36, 0.62)"
      ctx.font = '700 15px "IBM Plex Mono", ui-monospace, monospace'
      ctx.textAlign = "center"
      ctx.textBaseline = "middle"
      ctx.fillText("PIÈCE N° 04", 0, 1)
      ctx.restore()

      drawTextBars(ctx, 44, 146, w - 88, 22, 21, 7, "rgba(44, 48, 54, 0.56)", rand)

      // Signature scribble at bottom right
      drawScribbleLines(ctx, 290, 646, 160, 1, 18, "rgba(30, 52, 110, 0.78)", rand)
    } else if (variant === 1) {
      // Variant 1: Server log printout ("LOG 03:14") with yellow marker highlight
      ctx.fillStyle = "#22262c"
      ctx.font = '700 24px "IBM Plex Mono", ui-monospace, monospace'
      ctx.fillText("LOG 03:14", 42, 66)
      ctx.fillStyle = "#626870"
      ctx.font = '500 14px "IBM Plex Mono", ui-monospace, monospace'
      ctx.fillText("SYS / AUDITD · NODE-04", 206, 65)
      ctx.fillStyle = "rgba(38, 42, 48, 0.45)"
      ctx.fillRect(42, 82, w - 84, 2)

      // Yellow highlighter strips behind two critical log lines
      ctx.fillStyle = "rgba(246, 224, 62, 0.72)"
      ctx.fillRect(38, 260, w - 92, 17)
      ctx.fillRect(38, 434, w - 126, 17)

      // Monospace timestamp column + log bar columns
      for (let r = 0; r < 27; r += 1) {
        const y = 104 + r * 20
        ctx.fillStyle = "rgba(72, 78, 86, 0.5)"
        ctx.fillRect(42, y, 52, 6)
        ctx.fillStyle = r === 8 || r === 17 ? "rgba(28, 30, 34, 0.85)" : "rgba(52, 56, 62, 0.52)"
        const barW = 140 + rand() * 210
        ctx.fillRect(108, y, barW, 6)
      }

      // Red margin check mark beside highlighted line
      ctx.strokeStyle = "rgba(182, 44, 38, 0.75)"
      ctx.lineWidth = 3
      ctx.beginPath()
      ctx.moveTo(436, 266)
      ctx.lineTo(446, 276)
      ctx.lineTo(466, 254)
      ctx.stroke()
    } else if (variant === 2) {
      // Variant 2: Photocopied photo ("PIÈCE N°") with greyscale grain
      ctx.fillStyle = "#202226"
      ctx.font = '700 24px "IBM Plex Mono", ui-monospace, monospace'
      ctx.fillText("PIÈCE N° 26-07", 44, 68)
      ctx.fillStyle = "rgba(40, 42, 46, 0.4)"
      ctx.fillRect(44, 82, w - 88, 2)

      // Photocopied dark photo rectangle
      const px = 56
      const py = 112
      const pw = w - 112
      const ph = 310
      ctx.fillStyle = "#2b2c2e"
      ctx.fillRect(px, py, pw, ph)

      // High-contrast photocopied noir interior shapes (doorway/window light)
      ctx.fillStyle = "#525458"
      ctx.fillRect(px + 26, py + 24, 150, 210)
      ctx.fillStyle = "#8a8b8e"
      ctx.fillRect(px + 48, py + 44, 106, 130)
      ctx.fillStyle = "#1b1c1e"
      ctx.fillRect(px + 96, py + 44, 10, 130)
      ctx.fillRect(px + 48, py + 104, 106, 10)
      ctx.fillStyle = "#3c3d40"
      ctx.beginPath()
      ctx.arc(px + 286, py + 152, 54, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = "#161719"
      ctx.fillRect(px, py + 230, pw, 80)

      // Heavy photocopy grain over the photo
      for (let i = 0; i < 1800; i += 1) {
        const gx = px + rand() * pw
        const gy = py + rand() * ph
        ctx.fillStyle = rand() > 0.5 ? "rgba(235, 232, 224, 0.14)" : "rgba(12, 12, 14, 0.24)"
        ctx.fillRect(gx, gy, 2 + rand() * 3, 2)
      }

      // Faint copier toner streak along left edge
      ctx.fillStyle = "rgba(35, 36, 38, 0.12)"
      ctx.fillRect(14, 0, 5, h)

      // Caption lines below the photo
      drawTextBars(ctx, 56, 452, w - 112, 9, 22, 7, "rgba(44, 48, 54, 0.55)", rand)
    } else if (variant === 3) {
      // Variant 3: Handwritten note (blue ink scribble lines on subtle ruled memo paper)
      ctx.strokeStyle = "rgba(110, 138, 178, 0.2)"
      ctx.lineWidth = 1.5
      for (let y = 96; y < h - 44; y += 34) {
        ctx.beginPath()
        ctx.moveTo(36, y)
        ctx.lineTo(w - 36, y)
        ctx.stroke()
      }
      ctx.fillStyle = "#223b78"
      ctx.font = 'italic 600 24px Georgia, serif'
      ctx.fillText("PIÈCE N° — 03:14", 48, 78)
      drawScribbleLines(ctx, 48, 122, w - 104, 15, 34, "rgba(34, 62, 132, 0.78)", rand)

      // Circled detail in blue pen
      ctx.strokeStyle = "rgba(34, 62, 132, 0.72)"
      ctx.lineWidth = 2.6
      ctx.beginPath()
      ctx.ellipse(164, 326, 76, 22, -0.06, 0, Math.PI * 2)
      ctx.stroke()
    } else if (variant === 4) {
      // Variant 4: Report sheet with a yellow sticky note stuck onto it
      ctx.fillStyle = "#202328"
      ctx.font = '700 26px "IBM Plex Sans Condensed", Arial, sans-serif'
      ctx.fillText("PROCÈS-VERBAL", 44, 70)
      ctx.fillStyle = "#2d3138"
      ctx.fillRect(44, 86, w - 88, 2.5)
      drawTextBars(ctx, 44, 114, w - 88, 24, 22, 7, "rgba(48, 52, 58, 0.5)", rand)

      // Crooked yellow sticky note with soft drop shadow
      ctx.save()
      ctx.translate(332, 236)
      ctx.rotate(0.09)
      ctx.fillStyle = "rgba(35, 30, 20, 0.22)"
      ctx.fillRect(-84, -80, 176, 176)
      ctx.fillStyle = "#f4df68"
      ctx.fillRect(-88, -88, 176, 176)
      // Slightly darker adhesive strip at top of sticky note
      ctx.fillStyle = "rgba(195, 168, 42, 0.24)"
      ctx.fillRect(-88, -88, 176, 28)
      drawScribbleLines(ctx, -70, -34, 134, 4, 28, "rgba(28, 54, 118, 0.82)", rand)
      ctx.restore()
    } else {
      // Variant 5: Yellow legal pad sheet (#f3e7a8) with ruled blue lines, red margin & scribbles
      ctx.strokeStyle = "rgba(68, 118, 176, 0.36)"
      ctx.lineWidth = 1.6
      for (let y = 92; y < h - 32; y += 30) {
        ctx.beginPath()
        ctx.moveTo(0, y)
        ctx.lineTo(w, y)
        ctx.stroke()
      }
      ctx.strokeStyle = "rgba(186, 62, 58, 0.42)"
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.moveTo(76, 0)
      ctx.lineTo(76, h)
      ctx.moveTo(82, 0)
      ctx.lineTo(82, h)
      ctx.stroke()

      ctx.fillStyle = "#21366a"
      ctx.font = '700 22px "IBM Plex Mono", ui-monospace, monospace'
      ctx.fillText("LOG 03:14  ·  PIÈCE N°", 96, 68)
      drawScribbleLines(ctx, 96, 114, w - 134, 17, 30, "rgba(28, 48, 98, 0.8)", rand)
    }
  }

  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 4

  const mat = new THREE.MeshStandardMaterial({
    map: tex,
    roughness: 0.95,
    metalness: 0.0,
    side: THREE.DoubleSide,
  })
  paperMaterialCache.set(variant, mat)
  return mat
}

function createDeformedPaperGeometry(seed: number, onDesk: boolean): THREE.BufferGeometry {
  const width = 0.21
  const height = 0.297
  const geo = new THREE.PlaneGeometry(width, height, 16, 22)
  geo.rotateX(-Math.PI / 2)

  const rand = createSeededRandom(Math.floor(Math.abs(seed) * 1000) + 17)
  const curlScale = onDesk ? 0.36 : 1.0

  const phaseA = rand() * Math.PI * 2
  const phaseB = rand() * Math.PI * 2
  const cornerSx = rand() > 0.5 ? 1 : -1
  const cornerSz = rand() > 0.5 ? 1 : -1
  const secondCornerSx = -cornerSx
  const secondCornerSz = rand() > 0.5 ? cornerSz : -cornerSz
  const useDogEar = rand() > 0.45
  const foldAngle = (rand() - 0.5) * 0.55
  const foldOffset = (rand() - 0.5) * 0.42
  const baseLift = 0.0009
  const maxHeight = 0.0195

  const pos = geo.attributes.position
  const hw = width / 2
  const hh = height / 2

  for (let i = 0; i < pos.count; i += 1) {
    let x = pos.getX(i)
    let z = pos.getZ(i)
    const nx = x / hw
    const nz = z / hh

    // Gentle non-flat sheet bow + subtle organic wave
    let y =
      baseLift +
      (0.0018 * (nx * nx * 0.7 + nz * nz * 0.3) +
        0.0012 * (1 + Math.sin(nx * 2.1 + phaseA) * Math.cos(nz * 1.9 + phaseB))) *
        curlScale

    // Subtle secondary corner lift
    const d2 = Math.hypot(nx - secondCornerSx, nz - secondCornerSz)
    const lift2 = Math.max(0, 1 - d2 / 0.95)
    y += Math.pow(lift2, 2.2) * 0.0048 * curlScale

    if (useDogEar) {
      // One crisp dog-eared corner lifted upward and slightly tucked in
      const cornerPast = nx * cornerSx + nz * cornerSz - 1.44
      if (cornerPast > 0) {
        const t = Math.min(1, cornerPast / 0.56)
        y += Math.pow(t, 1.35) * 0.0135 * curlScale
        x -= cornerSx * t * t * 0.0024 * curlScale
        z -= cornerSz * t * t * 0.0024 * curlScale
      }
    } else {
      // Soft fold crease across the sheet
      const dFold = Math.abs(nz * Math.cos(foldAngle) + nx * Math.sin(foldAngle) - foldOffset)
      const ridge = Math.exp(-dFold * 5.8) * 0.0092 * curlScale
      const curlEdge = Math.pow(Math.max(0, 1 - Math.hypot(nx - cornerSx, nz - cornerSz) / 0.85), 2.1) * 0.0065 * curlScale
      y += ridge + curlEdge
    }

    pos.setXYZ(i, x, THREE.MathUtils.clamp(y, baseLift, maxHeight), z)
  }

  pos.needsUpdate = true
  geo.computeVertexNormals()
  return geo
}

export function PaperSheet({ seed, onDesk = false }: { seed: number; onDesk?: boolean }) {
  const variant = useMemo(() => {
    const r = createSeededRandom(Math.floor(Math.abs(seed) * 1000) ^ 0x9e3779b9)
    return Math.floor(r() * PAPER_VARIANT_COUNT) % PAPER_VARIANT_COUNT
  }, [seed])

  const material = useMemo(() => createPaperVariantMaterial(variant), [variant])
  const geometry = useMemo(() => createDeformedPaperGeometry(seed, onDesk), [seed, onDesk])

  useEffect(() => {
    return () => {
      geometry.dispose()
    }
  }, [geometry])

  return <mesh geometry={geometry} material={material} receiveShadow />
}
