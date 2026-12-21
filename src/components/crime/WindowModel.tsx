/* Fenêtre (cadre bois, vitres, appui, store vénitien en partie cassé), modélisée avec Gemini. */
import React, { useEffect, useMemo } from "react"
import * as THREE from "three"

function makeRng(seed: number): () => number {
  let s = seed >>> 0
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0
    return s / 4294967296
  }
}

function createWoodPaintTexture(): THREE.CanvasTexture {
  const size = 512
  const canvas = document.createElement("canvas")
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext("2d")
  if (ctx) {
    const rnd = makeRng(4019)
    ctx.fillStyle = "#cfd3d8"
    ctx.fillRect(0, 0, size, size)

    // Subtle painted wood grain & vertical brushwork
    for (let i = 0; i < 420; i++) {
      const x = rnd() * size
      const w = 0.6 + rnd() * 2.4
      const alpha = 0.015 + rnd() * 0.035
      ctx.fillStyle = rnd() > 0.5 ? `rgba(255,255,255,${alpha})` : `rgba(110,118,128,${alpha})`
      ctx.fillRect(x, 0, w, size)
    }

    // Soft aged dust mottling
    for (let i = 0; i < 55; i++) {
      const x = rnd() * size
      const y = rnd() * size
      const r = 18 + rnd() * 54
      const g = ctx.createRadialGradient(x, y, 0, x, y, r)
      const a = 0.015 + rnd() * 0.025
      g.addColorStop(0, `rgba(92,90,84,${a})`)
      g.addColorStop(1, "rgba(92,90,84,0)")
      ctx.fillStyle = g
      ctx.fillRect(x - r, y - r, r * 2, r * 2)
    }

    // Fine micro-specks & hairline paint crazing
    for (let i = 0; i < 600; i++) {
      const x = rnd() * size
      const y = rnd() * size
      const a = 0.03 + rnd() * 0.05
      ctx.fillStyle = `rgba(95,98,104,${a})`
      ctx.fillRect(x, y, 1, 1 + rnd() * 3)
    }
  }
  const tex = new THREE.CanvasTexture(canvas)
  tex.wrapS = THREE.RepeatWrapping
  tex.wrapT = THREE.RepeatWrapping
  tex.repeat.set(1.2, 1.2)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.needsUpdate = true
  return tex
}

function createGlassGrimeTexture(): THREE.CanvasTexture {
  const size = 512
  const canvas = document.createElement("canvas")
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext("2d")
  if (ctx) {
    const rnd = makeRng(8821)
    ctx.clearRect(0, 0, size, size)

    // Dusty buildup around window edges, central mullion, and meeting rail
    const edgeGradTop = ctx.createLinearGradient(0, 0, 0, 75)
    edgeGradTop.addColorStop(0, "rgba(145,155,168,0.55)")
    edgeGradTop.addColorStop(1, "rgba(145,155,168,0)")
    ctx.fillStyle = edgeGradTop
    ctx.fillRect(0, 0, size, 75)

    const edgeGradBot = ctx.createLinearGradient(0, size, 0, size - 95)
    edgeGradBot.addColorStop(0, "rgba(130,138,148,0.65)")
    edgeGradBot.addColorStop(1, "rgba(130,138,148,0)")
    ctx.fillStyle = edgeGradBot
    ctx.fillRect(0, size - 95, size, 95)

    const edgeGradL = ctx.createLinearGradient(0, 0, 58, 0)
    edgeGradL.addColorStop(0, "rgba(140,148,160,0.48)")
    edgeGradL.addColorStop(1, "rgba(140,148,160,0)")
    ctx.fillStyle = edgeGradL
    ctx.fillRect(0, 0, 58, size)

    const edgeGradR = ctx.createLinearGradient(size, 0, size - 58, 0)
    edgeGradR.addColorStop(0, "rgba(140,148,160,0.48)")
    edgeGradR.addColorStop(1, "rgba(140,148,160,0)")
    ctx.fillStyle = edgeGradR
    ctx.fillRect(size - 58, 0, 58, size)

    // Grime along meeting rail & mullion seams
    const midH = ctx.createLinearGradient(0, size * 0.5 - 26, 0, size * 0.5 + 26)
    midH.addColorStop(0, "rgba(145,152,162,0)")
    midH.addColorStop(0.5, "rgba(145,152,162,0.38)")
    midH.addColorStop(1, "rgba(145,152,162,0)")
    ctx.fillStyle = midH
    ctx.fillRect(0, size * 0.5 - 26, size, 52)

    const midV = ctx.createLinearGradient(size * 0.5 - 22, 0, size * 0.5 + 22, 0)
    midV.addColorStop(0, "rgba(145,152,162,0)")
    midV.addColorStop(0.5, "rgba(145,152,162,0.34)")
    midV.addColorStop(1, "rgba(145,152,162,0)")
    ctx.fillStyle = midV
    ctx.fillRect(size * 0.5 - 22, 0, 44, size)

    // Soft smoky smudges
    for (let i = 0; i < 16; i++) {
      const x = 40 + rnd() * (size - 80)
      const y = 40 + rnd() * (size - 80)
      const r = 24 + rnd() * 58
      const g = ctx.createRadialGradient(x, y, 0, x, y, r)
      const a = 0.08 + rnd() * 0.14
      g.addColorStop(0, `rgba(182,194,208,${a})`)
      g.addColorStop(1, "rgba(182,194,208,0)")
      ctx.fillStyle = g
      ctx.beginPath()
      ctx.arc(x, y, r, 0, Math.PI * 2)
      ctx.fill()
    }

    // Vertical raindrop streaks
    for (let i = 0; i < 38; i++) {
      let x = 14 + rnd() * (size - 28)
      const y0 = rnd() < 0.65 ? rnd() * 140 : size * 0.48 + rnd() * 40
      const len = 70 + rnd() * 240
      const w = 0.8 + rnd() * 1.9
      ctx.beginPath()
      ctx.moveTo(x, y0)
      const steps = 14
      for (let s = 1; s <= steps; s++) {
        x += (rnd() - 0.5) * 3.4
        ctx.lineTo(x, y0 + (len * s) / steps)
      }
      ctx.strokeStyle = `rgba(195,210,228,${0.14 + rnd() * 0.22})`
      ctx.lineWidth = w
      ctx.lineCap = "round"
      ctx.stroke()

      // Bead droplet at end of streak
      const yEnd = y0 + len
      ctx.fillStyle = `rgba(215,228,242,${0.28 + rnd() * 0.25})`
      ctx.beginPath()
      ctx.ellipse(x, yEnd, w * 1.15, w * 1.65, 0, 0, Math.PI * 2)
      ctx.fill()
    }

    // Scattered fine rain droplets
    for (let i = 0; i < 190; i++) {
      const x = rnd() * size
      const y = rnd() * size
      const r = 0.7 + rnd() * 2.1
      ctx.fillStyle = `rgba(200,214,230,${0.14 + rnd() * 0.24})`
      ctx.beginPath()
      ctx.ellipse(x, y, r, r * (1.05 + rnd() * 0.45), 0, 0, Math.PI * 2)
      ctx.fill()
    }
  }
  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.needsUpdate = true
  return tex
}

function buildSlatShape(): THREE.Shape {
  const halfW = 0.0125 // 25 mm wide slat
  const camber = 0.0022
  const halfT = 0.0009
  const segs = 6
  const shape = new THREE.Shape()
  for (let i = 0; i <= segs; i++) {
    const u = -1 + (2 * i) / segs
    const x = u * halfW
    const y = camber * (1 - u * u) + halfT
    if (i === 0) shape.moveTo(x, y)
    else shape.lineTo(x, y)
  }
  for (let i = segs; i >= 0; i--) {
    const u = -1 + (2 * i) / segs
    const x = u * halfW
    const y = camber * (1 - u * u) - halfT
    shape.lineTo(x, y)
  }
  shape.closePath()
  return shape
}

function buildStraightSlatGeometry(length: number): THREE.ExtrudeGeometry {
  const shape = buildSlatShape()
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: length,
    steps: 1,
    bevelEnabled: false,
  })
  // Map extrusion Z -> +X, Shape X -> -Z, Shape Y -> +Y
  geo.rotateY(Math.PI / 2)
  geo.translate(-length / 2, 0, 0)
  geo.computeVertexNormals()
  return geo
}

function buildBentSlatGeometry(
  length: number,
  rightOverhang: number,
  kinkFromPivot: number,
  angleRight: number,
  extraBend: number,
  baseTilt: number
): THREE.ExtrudeGeometry {
  const shape = buildSlatShape()
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: length,
    steps: 44,
    bevelEnabled: false,
  })
  // Map extrusion Z in [0, length] -> X in [rightOverhang - length, rightOverhang]
  geo.rotateY(Math.PI / 2)
  geo.translate(rightOverhang - length, 0, 0)

  const pos = geo.attributes.position as THREE.BufferAttribute
  const xKink = -kinkFromPivot
  const bendRadius = 0.028
  const arcLen = bendRadius * extraBend
  const cosR = Math.cos(angleRight)
  const sinR = Math.sin(angleRight)
  const kinkX = xKink * cosR
  const kinkY = xKink * sinR
  const angleLeft = angleRight + extraBend
  const cosL = Math.cos(angleLeft)
  const sinL = Math.sin(angleLeft)

  // End of smooth crease arc
  const arcEndX = kinkX - bendRadius * (sinL - sinR)
  const arcEndY = kinkY + bendRadius * (cosL - cosR)

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i)
    const yLocal = pos.getY(i)
    const zLocal = pos.getZ(i)

    let px: number
    let py: number
    let pz = 0
    let ang: number
    let tilt = baseTilt

    if (x >= xKink) {
      ang = angleRight
      px = x * cosR
      py = x * sinR
    } else {
      const d = xKink - x
      if (d <= arcLen) {
        const da = d / bendRadius
        ang = angleRight + da
        px = kinkX - bendRadius * (Math.sin(ang) - sinR)
        py = kinkY + bendRadius * (Math.cos(ang) - cosR)
      } else {
        const rem = d - arcLen
        ang = angleLeft
        px = arcEndX - rem * cosL
        py = arcEndY - rem * sinL
      }
      const bendFrac = Math.min(1, d / 0.35)
      tilt = baseTilt + 0.34 * bendFrac
      pz = 0.014 * Math.min(1, d / 0.45)
    }

    const nx = -Math.sin(ang)
    const ny = Math.cos(ang)
    const ct = Math.cos(tilt)
    const st = Math.sin(tilt)
    const yt = yLocal * ct - zLocal * st
    const zt = yLocal * st + zLocal * ct

    pos.setXYZ(i, px + nx * yt, py + ny * yt, pz + zt)
  }

  pos.needsUpdate = true
  geo.computeVertexNormals()
  return geo
}

function buildCasingProfileShape(): THREE.Shape {
  // X_s: 0 at reveal edge -> 0.090 outer edge
  // Y_s: 0.015 back in wall -> 0.050 front face (backband)
  const s = new THREE.Shape()
  s.moveTo(0, 0.015)
  s.lineTo(0.09, 0.015)
  s.lineTo(0.09, 0.048)
  s.lineTo(0.084, 0.052)
  s.lineTo(0.070, 0.052)
  s.lineTo(0.065, 0.042)
  s.lineTo(0.020, 0.040)
  s.lineTo(0.014, 0.044)
  s.lineTo(0.004, 0.044)
  s.lineTo(0, 0.038)
  s.closePath()
  return s
}

function buildSillGeometry(): THREE.ExtrudeGeometry {
  // X_s = -z (front bullnose at z = +0.14 -> X_s = -0.14, back at z = -0.082 -> X_s = +0.082)
  // Y_s = y (top at -0.560, bottom at -0.594)
  const r = 0.017
  const s = new THREE.Shape()
  s.moveTo(0.082, -0.594)
  s.lineTo(0.082, -0.56)
  s.lineTo(-0.123, -0.56)
  s.absarc(-0.123, -0.577, r, Math.PI / 2, Math.PI * 1.5, false)
  s.lineTo(-0.095, -0.594)
  s.lineTo(-0.091, -0.591)
  s.lineTo(-0.085, -0.594)
  s.closePath()

  const width = 1.592
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: width,
    steps: 1,
    bevelEnabled: true,
    bevelThickness: 0.004,
    bevelSize: 0.003,
    bevelSegments: 2,
    curveSegments: 10,
  })
  geo.rotateY(Math.PI / 2)
  geo.translate(-width / 2, 0, 0)
  geo.computeVertexNormals()
  return geo
}

function buildApronGeometry(): THREE.ExtrudeGeometry {
  // X_s = -z (front at z = 0.050 -> X_s = -0.050, back at z = 0.015 -> X_s = -0.015)
  // Y_s = y (top at -0.594, bottom at -0.665)
  const s = new THREE.Shape()
  s.moveTo(-0.015, -0.665)
  s.lineTo(-0.015, -0.594)
  s.lineTo(-0.050, -0.594)
  s.lineTo(-0.050, -0.646)
  s.lineTo(-0.043, -0.654)
  s.lineTo(-0.045, -0.661)
  s.lineTo(-0.036, -0.665)
  s.closePath()

  const width = 1.514
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: width,
    steps: 1,
    bevelEnabled: true,
    bevelThickness: 0.003,
    bevelSize: 0.002,
    bevelSegments: 2,
  })
  geo.rotateY(Math.PI / 2)
  geo.translate(-width / 2, 0, 0)
  geo.computeVertexNormals()
  return geo
}

function buildCrownCapGeometry(): THREE.ExtrudeGeometry {
  // X_s = -z, Y_s = y (sits atop header y = 0.652..0.676, protruding to z = 0.064)
  const s = new THREE.Shape()
  s.moveTo(-0.015, 0.650)
  s.lineTo(-0.015, 0.676)
  s.lineTo(-0.064, 0.676)
  s.lineTo(-0.064, 0.667)
  s.lineTo(-0.056, 0.660)
  s.lineTo(-0.052, 0.650)
  s.closePath()

  const width = 1.606
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: width,
    steps: 1,
    bevelEnabled: true,
    bevelThickness: 0.003,
    bevelSize: 0.002,
    bevelSegments: 2,
  })
  geo.rotateY(Math.PI / 2)
  geo.translate(-width / 2, 0, 0)
  geo.computeVertexNormals()
  return geo
}

function buildHeadrailGeometry(): THREE.ExtrudeGeometry {
  // U-channel aluminium headrail: X_s = -z (z in [0.038, 0.070]), Y_s = y (height 0.034 centered at 0)
  const s = new THREE.Shape()
  s.moveTo(-0.038, -0.017)
  s.lineTo(-0.038, 0.017)
  s.lineTo(-0.070, 0.017)
  s.lineTo(-0.072, 0.014)
  s.lineTo(-0.072, 0.006)
  s.lineTo(-0.070, 0.004)
  s.lineTo(-0.070, -0.004)
  s.lineTo(-0.072, -0.006)
  s.lineTo(-0.072, -0.014)
  s.lineTo(-0.070, -0.017)
  s.closePath()

  const width = 1.42
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: width,
    steps: 1,
    bevelEnabled: false,
  })
  geo.rotateY(Math.PI / 2)
  geo.translate(-width / 2, 0, 0)
  geo.computeVertexNormals()
  return geo
}

function buildAcornTasselGeometry(): THREE.LatheGeometry {
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.0005, 0.0),
    new THREE.Vector2(0.0042, 0.0015),
    new THREE.Vector2(0.0076, 0.0065),
    new THREE.Vector2(0.0086, 0.013),
    new THREE.Vector2(0.0078, 0.019),
    new THREE.Vector2(0.0088, 0.0205),
    new THREE.Vector2(0.0065, 0.025),
    new THREE.Vector2(0.0026, 0.028),
    new THREE.Vector2(0.0005, 0.029),
  ]
  const geo = new THREE.LatheGeometry(pts, 14)
  geo.computeVertexNormals()
  return geo
}

function buildCordTube(points: [number, number, number][], radius: number, segments = 24): THREE.TubeGeometry {
  const curve = new THREE.CatmullRomCurve3(points.map(([x, y, z]) => new THREE.Vector3(x, y, z)))
  return new THREE.TubeGeometry(curve, segments, radius, 6, false)
}

interface SlatSpec {
  id: number
  y: number
  z: number
  fallen: boolean
  bent: boolean
  rotZ: number
  rotX: number
}

const SLAT_WIDTH = 1.34
const SLAT_PIVOT_X = 0.58
const SLAT_SPECS: readonly SlatSpec[] = [
  { id: 0, y: 0.5, z: 0.05, fallen: false, bent: false, rotZ: 0.002, rotX: 0.5 },
  { id: 1, y: 0.455, z: 0.05, fallen: false, bent: false, rotZ: -0.003, rotX: 0.52 },
  { id: 2, y: 0.41, z: 0.05, fallen: false, bent: false, rotZ: 0.001, rotX: 0.49 },
  { id: 3, y: 0.365, z: 0.05, fallen: false, bent: false, rotZ: -0.002, rotX: 0.51 },
  { id: 4, y: 0.32, z: 0.05, fallen: false, bent: false, rotZ: 0.004, rotX: 0.48 },
  { id: 5, y: 0.275, z: 0.05, fallen: false, bent: false, rotZ: -0.004, rotX: 0.5 },
  { id: 6, y: 0.23, z: 0.05, fallen: true, bent: false, rotZ: 0.1, rotX: 0.42 },
  { id: 7, y: 0.185, z: 0.05, fallen: true, bent: false, rotZ: 0.21, rotX: 0.34 },
  { id: 8, y: 0.14, z: 0.06, fallen: true, bent: true, rotZ: 0.28, rotX: 0.24 },
  { id: 9, y: 0.095, z: 0.05, fallen: true, bent: false, rotZ: 0.35, rotX: 0.24 },
  { id: 10, y: 0.05, z: 0.05, fallen: true, bent: false, rotZ: 0.45, rotX: 0.18 },
]

interface ChipSpec {
  pos: [number, number, number]
  rot: [number, number, number]
  scale: [number, number, number]
  flake?: boolean
}

const PAINT_CHIPS: readonly ChipSpec[] = [
  { pos: [-0.42, -0.5593, 0.114], rot: [0, 0.28, 0], scale: [0.036, 0.0014, 0.015] },
  { pos: [-0.402, -0.5586, 0.119], rot: [0.18, 0.35, -0.14], scale: [0.012, 0.0012, 0.007], flake: true },
  { pos: [0.27, -0.5593, 0.121], rot: [0, -0.22, 0], scale: [0.028, 0.0014, 0.012] },
  { pos: [0.54, -0.5593, 0.068], rot: [0, 0.45, 0], scale: [0.024, 0.0014, 0.014] },
  { pos: [-0.715, -0.31, 0.0412], rot: [0, 0, 0.18], scale: [0.016, 0.032, 0.0014] },
  { pos: [-0.22, 0.003, 0.0257], rot: [0, 0, -0.12], scale: [0.026, 0.011, 0.0014] },
  { pos: [0.678, -0.37, 0.0192], rot: [0, 0, 0.08], scale: [0.012, 0.026, 0.0014] },
]

export function WindowModel({
  glassL,
  glassR,
}: {
  glassL: React.Ref<THREE.MeshStandardMaterial>
  glassR: React.Ref<THREE.MeshStandardMaterial>
}) {
  const resources = useMemo(() => {
    const woodPaintTex = createWoodPaintTexture()
    const grimeTex = createGlassGrimeTexture()

    const paintMat = new THREE.MeshStandardMaterial({
      // peinture mate, légèrement cassée : un blanc pur brillant virait au plastique sous les gyrophares
      color: "#e4e0d6",
      map: woodPaintTex,
      // relief des coups de pinceau et du grain du bois sous la peinture
      bumpMap: woodPaintTex,
      bumpScale: 0.6,
      roughness: 0.78,
      metalness: 0,
    })

    const chipWoodMat = new THREE.MeshStandardMaterial({
      color: "#6e6256",
      roughness: 0.88,
      metalness: 0.02,
    })

    const chipFlakeMat = new THREE.MeshStandardMaterial({
      color: "#dde1e6",
      roughness: 0.52,
      metalness: 0.02,
    })

    const grimeMat = new THREE.MeshStandardMaterial({
      color: "#ffffff",
      map: grimeTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.16,
      roughness: 0.68,
      metalness: 0.0,
    })

    const brassMat = new THREE.MeshStandardMaterial({
      color: "#a8894a",
      roughness: 0.34,
      metalness: 0.78,
    })

    const headrailMat = new THREE.MeshStandardMaterial({
      color: "#babec4",
      roughness: 0.38,
      metalness: 0.46,
    })

    const bracketMat = new THREE.MeshStandardMaterial({
      color: "#9fa4ab",
      roughness: 0.42,
      metalness: 0.55,
    })

    const slatMat = new THREE.MeshStandardMaterial({
      color: "#c4c8cd",
      roughness: 0.45,
      metalness: 0.35,
    })

    const cordMat = new THREE.MeshStandardMaterial({
      color: "#e6e2d8",
      roughness: 0.85,
      metalness: 0.0,
    })

    const tasselMat = new THREE.MeshStandardMaterial({
      color: "#dcd8ce",
      roughness: 0.36,
      metalness: 0.04,
    })

    const wandMat = new THREE.MeshStandardMaterial({
      color: "#dde3ea",
      roughness: 0.22,
      metalness: 0.1,
      transparent: true,
      opacity: 0.78,
    })

    // Casing legs (extruded vertical architrave)
    const casingProfile = buildCasingProfileShape()
    const casingLegGeo = new THREE.ExtrudeGeometry(casingProfile, {
      depth: 1.125,
      steps: 1,
      bevelEnabled: false,
    })
    casingLegGeo.rotateX(Math.PI / 2)
    casingLegGeo.translate(0, 1.125 / 2, 0)
    casingLegGeo.computeVertexNormals()

    // Casing top header (extruded horizontal architrave)
    const casingHeaderGeo = new THREE.ExtrudeGeometry(casingProfile, {
      depth: 1.56,
      steps: 1,
      bevelEnabled: false,
    })
    casingHeaderGeo.rotateX(Math.PI / 2)
    casingHeaderGeo.rotateZ(Math.PI / 2)
    casingHeaderGeo.translate(-0.78, 0.565, 0)
    casingHeaderGeo.computeVertexNormals()

    const crownCapGeo = buildCrownCapGeometry()
    const sillGeo = buildSillGeometry()
    const apronGeo = buildApronGeometry()
    const bedMoldGeo = new THREE.BoxGeometry(1.5, 0.016, 0.022)

    // Glass & grime planes (clear opening x in [-0.69, 0.69], y in [-0.565, 0.565])
    const glassPaneGeo = new THREE.PlaneGeometry(0.69, 1.13)
    const grimePlaneGeo = new THREE.PlaneGeometry(1.38, 1.13)

    // Inner reveal jambs (going back to z = -0.08)
    const sideJambGeo = new THREE.BoxGeometry(0.026, 1.13, 0.118)
    const headJambGeo = new THREE.BoxGeometry(1.432, 0.026, 0.118)

    // Sash perimeter rails & stiles
    const sashTopRailGeo = new THREE.BoxGeometry(1.38, 0.024, 0.034)
    const sashBotRailGeo = new THREE.BoxGeometry(1.38, 0.032, 0.038)
    const sashStileGeo = new THREE.BoxGeometry(0.024, 1.09, 0.034)

    // Central mullion & meeting rail
    const mullionGeo = new THREE.BoxGeometry(0.03, 1.094, 0.034)
    const meetingRailGeo = new THREE.BoxGeometry(1.342, 0.034, 0.04)
    const meetingShelfGeo = new THREE.BoxGeometry(1.342, 0.008, 0.018)

    // Glazing beads framing the 4 quadrants cleanly around the glass
    const beadVertGeo = new THREE.BoxGeometry(0.009, 1.074, 0.01)
    const beadHorizGeo = new THREE.BoxGeometry(1.326, 0.009, 0.01)

    // Brass sash lock & lift handles
    const lockBaseGeo = new THREE.BoxGeometry(0.062, 0.005, 0.016)
    const lockKeeperGeo = new THREE.BoxGeometry(0.028, 0.01, 0.008)
    const lockBossGeo = new THREE.CylinderGeometry(0.007, 0.008, 0.009, 12)
    const lockLeverGeo = buildCordTube(
      [
        [0, 0.034, 0.019],
        [0.011, 0.035, 0.026],
        [0.024, 0.034, 0.029],
        [0.03, 0.033, 0.025],
      ],
      0.0028,
      12
    )
    const handlePlateGeo = new THREE.BoxGeometry(0.076, 0.017, 0.003)
    const handleArchGeo = buildCordTube(
      [
        [-0.029, 0, 0.001],
        [-0.023, 0, 0.012],
        [0, 0, 0.015],
        [0.023, 0, 0.012],
        [0.029, 0, 0.001],
      ],
      0.0032,
      16
    )

    // Paint chip base geometry
    const chipGeo = new THREE.BoxGeometry(1, 1, 1)

    // Venetian blind geometries
    const headrailGeo = buildHeadrailGeometry()
    const bracketGeo = new THREE.BoxGeometry(0.012, 0.038, 0.038)
    const straightSlatGeo = buildStraightSlatGeometry(SLAT_WIDTH)
    const bentSlatGeo = buildBentSlatGeometry(
      SLAT_WIDTH,
      SLAT_WIDTH / 2 - SLAT_PIVOT_X,
      0.62,
      0.28,
      0.46,
      0.24
    )

    // Ladder cords at x = ±0.45 (left snapped below upper slats; right front snapped & hanging)
    const leftLadderBackGeo = buildCordTube(
      [
        [-0.45, 0.528, 0.04],
        [-0.45, 0.4, 0.04],
        [-0.45, 0.275, 0.04],
        [-0.442, 0.2, 0.044],
        [-0.434, 0.135, 0.046],
      ],
      0.0018,
      20
    )
    const leftLadderFrontGeo = buildCordTube(
      [
        [-0.45, 0.528, 0.06],
        [-0.45, 0.4, 0.06],
        [-0.45, 0.275, 0.06],
        [-0.462, 0.19, 0.065],
        [-0.455, 0.12, 0.069],
        [-0.47, 0.065, 0.067],
      ],
      0.0018,
      24
    )
    const rightLadderIntactGeo = buildCordTube(
      [
        [0.45, 0.528, 0.04],
        [0.45, 0.35, 0.04],
        [0.45, 0.18, 0.041],
        [0.452, 0.05, 0.043],
        [0.454, -0.015, 0.044],
      ],
      0.0018,
      20
    )
    const rightLadderSnappedGeo = buildCordTube(
      [
        [0.45, 0.528, 0.06],
        [0.45, 0.36, 0.06],
        [0.45, 0.23, 0.061],
        [0.468, 0.11, 0.07],
        [0.444, -0.03, 0.074],
        [0.472, -0.14, 0.069],
        [0.46, -0.22, 0.072],
      ],
      0.0018,
      28
    )

    // Pull cords + equalizer bead + plastic acorn tassel (right side down to y ≈ -0.4)
    const pullCordAGeo = buildCordTube(
      [
        [0.584, 0.528, 0.057],
        [0.586, 0.25, 0.059],
        [0.589, -0.05, 0.062],
        [0.592, -0.26, 0.063],
        [0.594, -0.392, 0.064],
      ],
      0.0017,
      22
    )
    const pullCordBGeo = buildCordTube(
      [
        [0.6, 0.528, 0.057],
        [0.598, 0.25, 0.06],
        [0.595, -0.05, 0.063],
        [0.592, -0.26, 0.063],
      ],
      0.0017,
      18
    )
    const equalizerGeo = new THREE.CylinderGeometry(0.0045, 0.0045, 0.012, 10)
    const tasselGeo = buildAcornTasselGeometry()

    // Tilt wand on right side down to y ≈ -0.4
    const wandHookGeo = new THREE.CylinderGeometry(0.0055, 0.0048, 0.016, 10)
    const wandRodGeo = new THREE.CylinderGeometry(0.004, 0.004, 0.91, 6)
    const wandGripGeo = new THREE.CylinderGeometry(0.0052, 0.0046, 0.036, 8)

    const geos: THREE.BufferGeometry[] = [
      casingLegGeo,
      casingHeaderGeo,
      crownCapGeo,
      sillGeo,
      apronGeo,
      bedMoldGeo,
      glassPaneGeo,
      grimePlaneGeo,
      sideJambGeo,
      headJambGeo,
      sashTopRailGeo,
      sashBotRailGeo,
      sashStileGeo,
      mullionGeo,
      meetingRailGeo,
      meetingShelfGeo,
      beadVertGeo,
      beadHorizGeo,
      lockBaseGeo,
      lockKeeperGeo,
      lockBossGeo,
      lockLeverGeo,
      handlePlateGeo,
      handleArchGeo,
      chipGeo,
      headrailGeo,
      bracketGeo,
      straightSlatGeo,
      bentSlatGeo,
      leftLadderBackGeo,
      leftLadderFrontGeo,
      rightLadderIntactGeo,
      rightLadderSnappedGeo,
      pullCordAGeo,
      pullCordBGeo,
      equalizerGeo,
      tasselGeo,
      wandHookGeo,
      wandRodGeo,
      wandGripGeo,
    ]

    const mats: THREE.Material[] = [
      paintMat,
      chipWoodMat,
      chipFlakeMat,
      grimeMat,
      brassMat,
      headrailMat,
      bracketMat,
      slatMat,
      cordMat,
      tasselMat,
      wandMat,
    ]

    const texs: THREE.Texture[] = [woodPaintTex, grimeTex]

    return {
      geos,
      mats,
      texs,
      m: {
        paintMat,
        chipWoodMat,
        chipFlakeMat,
        grimeMat,
        brassMat,
        headrailMat,
        bracketMat,
        slatMat,
        cordMat,
        tasselMat,
        wandMat,
      },
      g: {
        casingLegGeo,
        casingHeaderGeo,
        crownCapGeo,
        sillGeo,
        apronGeo,
        bedMoldGeo,
        glassPaneGeo,
        grimePlaneGeo,
        sideJambGeo,
        headJambGeo,
        sashTopRailGeo,
        sashBotRailGeo,
        sashStileGeo,
        mullionGeo,
        meetingRailGeo,
        meetingShelfGeo,
        beadVertGeo,
        beadHorizGeo,
        lockBaseGeo,
        lockKeeperGeo,
        lockBossGeo,
        lockLeverGeo,
        handlePlateGeo,
        handleArchGeo,
        chipGeo,
        headrailGeo,
        bracketGeo,
        straightSlatGeo,
        bentSlatGeo,
        leftLadderBackGeo,
        leftLadderFrontGeo,
        rightLadderIntactGeo,
        rightLadderSnappedGeo,
        pullCordAGeo,
        pullCordBGeo,
        equalizerGeo,
        tasselGeo,
        wandHookGeo,
        wandRodGeo,
        wandGripGeo,
      },
    }
  }, [])

  useEffect(() => {
    return () => {
      resources.geos.forEach((g) => g.dispose())
      resources.mats.forEach((m) => m.dispose())
      resources.texs.forEach((t) => t.dispose())
    }
  }, [resources])

  const { g, m } = resources

  return (
    <group>
      {/* Two glass panes at z = 0 facing +z, clear opening x in [-0.69, 0.69], y in [-0.565, 0.565] */}
      <mesh geometry={g.glassPaneGeo} position={[-0.345, 0, 0]}>
        <meshStandardMaterial
          ref={glassL}
          color="#05070c"
          emissive="#2f5bff"
          emissiveIntensity={0.1}
          toneMapped={false}
          roughness={0.12}
          metalness={0.05}
        />
      </mesh>
      <mesh geometry={g.glassPaneGeo} position={[0.345, 0, 0]}>
        <meshStandardMaterial
          ref={glassR}
          color="#05070c"
          emissive="#3d6bff"
          emissiveIntensity={0.1}
          toneMapped={false}
          roughness={0.12}
          metalness={0.05}
        />
      </mesh>

      {/* Subtle glass grime & raindrop streaks overlay at z = 0.002 */}
      <mesh geometry={g.grimePlaneGeo} material={m.grimeMat} position={[0, 0, 0.002]} />

      {/* Inner reveal jambs going back to z = -0.08 (no castShadow to avoid grazing banding) */}
      <mesh geometry={g.sideJambGeo} material={m.paintMat} position={[-0.703, 0, -0.022]} receiveShadow />
      <mesh geometry={g.sideJambGeo} material={m.paintMat} position={[0.703, 0, -0.022]} receiveShadow />
      <mesh geometry={g.headJambGeo} material={m.paintMat} position={[0, 0.578, -0.022]} receiveShadow />

      {/* Outer casing / architrave & header crown (castShadow false) */}
      <mesh geometry={g.casingLegGeo} material={m.paintMat} position={[0.69, 0.0025, 0]} receiveShadow />
      <mesh
        geometry={g.casingLegGeo}
        material={m.paintMat}
        position={[-0.69, 0.0025, 0]}
        rotation={[0, 0, Math.PI]}
        receiveShadow
      />
      <mesh geometry={g.casingHeaderGeo} material={m.paintMat} receiveShadow />
      <mesh geometry={g.crownCapGeo} material={m.paintMat} receiveShadow />

      {/* Protruding bottom sill / stool, under-sill bed molding, and apron (castShadow false) */}
      <mesh geometry={g.sillGeo} material={m.paintMat} receiveShadow />
      <mesh geometry={g.bedMoldGeo} material={m.paintMat} position={[0, -0.602, 0.061]} receiveShadow />
      <mesh geometry={g.apronGeo} material={m.paintMat} receiveShadow />

      {/* Sash perimeter stiles & rails */}
      <mesh geometry={g.sashTopRailGeo} material={m.paintMat} position={[0, 0.553, 0.002]} castShadow receiveShadow />
      <mesh geometry={g.sashBotRailGeo} material={m.paintMat} position={[0, -0.549, 0.004]} castShadow receiveShadow />
      <mesh geometry={g.sashStileGeo} material={m.paintMat} position={[-0.678, 0.003, 0.002]} castShadow receiveShadow />
      <mesh geometry={g.sashStileGeo} material={m.paintMat} position={[0.678, 0.003, 0.002]} castShadow receiveShadow />

      {/* Central mullion & stepped meeting rail */}
      <mesh geometry={g.mullionGeo} material={m.paintMat} position={[0, 0.002, 0.003]} castShadow receiveShadow />
      <mesh geometry={g.meetingRailGeo} material={m.paintMat} position={[0, 0, 0.005]} castShadow receiveShadow />
      <mesh geometry={g.meetingShelfGeo} material={m.paintMat} position={[0, 0.021, 0.016]} castShadow receiveShadow />

      {/* Glazing beads around the four pane edges */}
      <mesh geometry={g.beadVertGeo} material={m.paintMat} position={[-0.662, 0.004, 0.007]} castShadow receiveShadow />
      <mesh geometry={g.beadVertGeo} material={m.paintMat} position={[0.662, 0.004, 0.007]} castShadow receiveShadow />
      <mesh geometry={g.beadVertGeo} material={m.paintMat} position={[-0.019, 0.004, 0.007]} castShadow receiveShadow />
      <mesh geometry={g.beadVertGeo} material={m.paintMat} position={[0.019, 0.004, 0.007]} castShadow receiveShadow />
      <mesh geometry={g.beadHorizGeo} material={m.paintMat} position={[0, 0.537, 0.007]} castShadow receiveShadow />
      <mesh geometry={g.beadHorizGeo} material={m.paintMat} position={[0, -0.529, 0.007]} castShadow receiveShadow />
      <mesh geometry={g.beadHorizGeo} material={m.paintMat} position={[0, 0.021, 0.007]} castShadow receiveShadow />
      <mesh geometry={g.beadHorizGeo} material={m.paintMat} position={[0, -0.021, 0.007]} castShadow receiveShadow />

      {/* Brass sash lock on the meeting rail */}
      <mesh geometry={g.lockBaseGeo} material={m.brassMat} position={[0, 0.0275, 0.018]} receiveShadow />
      <mesh geometry={g.lockKeeperGeo} material={m.brassMat} position={[0, 0.03, 0.011]} receiveShadow />
      <mesh geometry={g.lockBossGeo} material={m.brassMat} position={[0, 0.033, 0.019]} receiveShadow />
      <mesh geometry={g.lockLeverGeo} material={m.brassMat} receiveShadow />

      {/* Two brass lift handles on the meeting rail */}
      {[-0.345, 0.345].map((hx) => (
        <group key={hx} position={[hx, 0, 0.025]}>
          <mesh geometry={g.handlePlateGeo} material={m.brassMat} position={[0, 0, 0.0015]} receiveShadow />
          <mesh geometry={g.handleArchGeo} material={m.brassMat} receiveShadow />
        </group>
      ))}

      {/* Subtle paint chips & exposed primer/wood flecks */}
      {PAINT_CHIPS.map((c, idx) => (
        <mesh
          key={idx}
          geometry={g.chipGeo}
          material={c.flake ? m.chipFlakeMat : m.chipWoodMat}
          position={c.pos}
          rotation={c.rot}
          scale={c.scale}
          receiveShadow
        />
      ))}

      {/* Venetian blind: aluminium headrail + end mounting brackets */}
      <mesh geometry={g.headrailGeo} material={m.headrailMat} position={[0, 0.545, 0]} castShadow receiveShadow />
      <mesh geometry={g.bracketGeo} material={m.bracketMat} position={[-0.712, 0.545, 0.054]} receiveShadow />
      <mesh geometry={g.bracketGeo} material={m.bracketMat} position={[0.712, 0.545, 0.054]} receiveShadow />

      {/* 11 Venetian blind slats (upper 6 level & tilted open, lower 5 broken/fanned, one bent & dangling) */}
      {SLAT_SPECS.map((s) => {
        if (s.bent) {
          return (
            <mesh
              key={s.id}
              geometry={g.bentSlatGeo}
              material={m.slatMat}
              position={[SLAT_PIVOT_X, s.y, s.z]}
              castShadow
              receiveShadow
            />
          )
        }
        if (s.fallen) {
          return (
            <group key={s.id} position={[SLAT_PIVOT_X, s.y, s.z]} rotation={[0, 0, s.rotZ]}>
              <mesh
                geometry={g.straightSlatGeo}
                material={m.slatMat}
                position={[-SLAT_PIVOT_X, 0, 0]}
                rotation={[s.rotX, 0, 0]}
                castShadow
                receiveShadow
              />
            </group>
          )
        }
        return (
          <mesh
            key={s.id}
            geometry={g.straightSlatGeo}
            material={m.slatMat}
            position={[0, s.y, s.z]}
            rotation={[s.rotX, 0, s.rotZ]}
            castShadow
            receiveShadow
          />
        )
      })}

      {/* Ladder cords at x = ±0.45 (left torn below upper slats, right front cord snapped & hanging) */}
      <mesh geometry={g.leftLadderBackGeo} material={m.cordMat} castShadow />
      <mesh geometry={g.leftLadderFrontGeo} material={m.cordMat} castShadow />
      <mesh geometry={g.rightLadderIntactGeo} material={m.cordMat} castShadow />
      <mesh geometry={g.rightLadderSnappedGeo} material={m.cordMat} castShadow />

      {/* Pull cord + equalizer + plastic acorn tassel on the right side */}
      <mesh geometry={g.pullCordAGeo} material={m.cordMat} castShadow />
      <mesh geometry={g.pullCordBGeo} material={m.cordMat} castShadow />
      <mesh geometry={g.equalizerGeo} material={m.tasselMat} position={[0.592, -0.26, 0.063]} castShadow />
      <mesh geometry={g.tasselGeo} material={m.tasselMat} position={[0.594, -0.418, 0.064]} castShadow receiveShadow />

      {/* Tilt wand hanging on the right side down to y ≈ -0.4 */}
      <group position={[0.655, 0.526, 0.065]} rotation={[0.014, 0, -0.024]}>
        <mesh geometry={g.wandHookGeo} material={m.bracketMat} position={[0, -0.004, 0]} />
        <mesh geometry={g.wandRodGeo} material={m.wandMat} position={[0, -0.462, 0]} castShadow />
        <mesh geometry={g.wandGripGeo} material={m.tasselMat} position={[0, -0.922, 0]} castShadow />
      </group>
    </group>
  )
}
