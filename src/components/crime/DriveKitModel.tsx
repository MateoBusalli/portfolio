/* Kit d'acquisition sur le bureau, modélisé avec Gemini : bloqueur d'écriture, disque scellé, câbles. */
import type React from "react"
import { useEffect, useMemo } from "react"
import * as THREE from "three"

/* ─── Procedural geometry & texture helpers ─────────────────────── */

function createRoundedRectShape(w: number, h: number, r: number): THREE.Shape {
  const hw = w * 0.5
  const hh = h * 0.5
  const cr = Math.min(r, hw, hh)
  const s = new THREE.Shape()
  s.moveTo(-hw + cr, -hh)
  s.lineTo(hw - cr, -hh)
  s.quadraticCurveTo(hw, -hh, hw, -hh + cr)
  s.lineTo(hw, hh - cr)
  s.quadraticCurveTo(hw, hh, hw - cr, hh)
  s.lineTo(-hw + cr, hh)
  s.quadraticCurveTo(-hw, hh, -hw, hh - cr)
  s.lineTo(-hw, -hh + cr)
  s.quadraticCurveTo(-hw, -hh, -hw + cr, -hh)
  return s
}

function createChamferedBoxGeometry(
  w: number,
  h: number,
  d: number,
  radius: number,
  bevel: number
): THREE.BufferGeometry {
  const innerW = Math.max(0.001, w - bevel * 2)
  const innerD = Math.max(0.001, d - bevel * 2)
  const innerH = Math.max(0.001, h - bevel * 2)
  const shape = createRoundedRectShape(innerW, innerD, Math.max(0.0005, radius - bevel))
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: innerH,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 2,
    curveSegments: 8,
  })
  geo.translate(0, 0, -innerH * 0.5)
  geo.rotateX(-Math.PI / 2)
  geo.computeVertexNormals()
  return geo
}

function createCornerBumperGeometry(
  arm: number,
  thick: number,
  height: number,
  bevel: number
): THREE.BufferGeometry {
  const r = 0.004
  const s = new THREE.Shape()
  s.moveTo(-arm, 0)
  s.lineTo(-r, 0)
  s.quadraticCurveTo(0, 0, 0, r)
  s.lineTo(0, arm)
  s.lineTo(-thick, arm)
  s.lineTo(-thick, thick)
  s.lineTo(-arm, thick)
  s.closePath()
  const innerH = Math.max(0.001, height - bevel * 2)
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: innerH,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 2,
    curveSegments: 6,
  })
  geo.translate(0, 0, bevel)
  geo.rotateX(-Math.PI / 2)
  geo.computeVertexNormals()
  return geo
}

function makeCanvasTexture(
  width: number,
  height: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void
): THREE.CanvasTexture {
  const canvas = document.createElement("canvas")
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext("2d")
  if (ctx) draw(ctx, width, height)
  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 4
  tex.needsUpdate = true
  return tex
}

function createFrontPanelTexture(): THREE.CanvasTexture {
  return makeCanvasTexture(512, 128, (ctx, w, h) => {
    ctx.fillStyle = "#1c2026"
    ctx.fillRect(0, 0, w, h)

    // Fine brushed metal grain
    for (let y = 0; y < h; y += 2) {
      const a = 0.025 + ((y * 17) % 7) * 0.005
      ctx.fillStyle = `rgba(210, 222, 238, ${a})`
      ctx.fillRect(0, y, w, 1)
    }

    // Outer technical hairline border
    ctx.strokeStyle = "#4d5561"
    ctx.lineWidth = 3
    ctx.strokeRect(4, 4, w - 8, h - 8)

    // Left red/amber forensic lock badge
    ctx.fillStyle = "#b82d24"
    ctx.fillRect(14, 16, 56, h - 32)
    ctx.strokeStyle = "#f0ede6"
    ctx.lineWidth = 4
    ctx.beginPath()
    ctx.arc(42, 48, 12, Math.PI, 0)
    ctx.stroke()
    ctx.fillStyle = "#f0ede6"
    ctx.fillRect(28, 50, 28, 24)
    ctx.fillStyle = "#b82d24"
    ctx.beginPath()
    ctx.arc(42, 60, 3.5, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillRect(40.5, 61, 3, 7)

    // Silk-screened "WRITE BLOCKED" / "READ ONLY" text
    ctx.fillStyle = "#f3efe6"
    ctx.font = "bold 28px monospace"
    ctx.textBaseline = "middle"
    ctx.textAlign = "left"
    ctx.fillText("WRITE BLOCKED", 84, 42)

    ctx.fillStyle = "#ffaa33"
    ctx.font = "bold 22px monospace"
    ctx.fillText("READ ONLY", 84, 78)

    ctx.fillStyle = "#8a94a3"
    ctx.font = "bold 12px monospace"
    ctx.fillText("FORENSIC BRIDGE // HW-LOCK", 84, 106)

    // Divider before LED windows
    ctx.strokeStyle = "#3c434e"
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.moveTo(348, 16)
    ctx.lineTo(348, h - 16)
    ctx.stroke()

    // LED captions aligned with 3D LED windows at u = 0.745, 0.845, 0.945
    const labels = [
      { text: "PWR", u: 0.745 },
      { text: "RO", u: 0.845 },
      { text: "ACT", u: 0.945 },
    ]
    ctx.fillStyle = "#cfd6e0"
    ctx.font = "bold 14px monospace"
    ctx.textAlign = "center"
    for (const item of labels) {
      const cx = item.u * w
      ctx.fillText(item.text, cx, 96)
    }
  })
}

function createTopBadgeTexture(): THREE.CanvasTexture {
  return makeCanvasTexture(256, 384, (ctx, w, h) => {
    ctx.fillStyle = "#2b3038"
    ctx.fillRect(0, 0, w, h)
    ctx.strokeStyle = "#6b7482"
    ctx.lineWidth = 4
    ctx.strokeRect(8, 8, w - 16, h - 16)

    ctx.fillStyle = "#c43528"
    ctx.fillRect(20, 22, w - 40, 36)
    ctx.fillStyle = "#f4f1ea"
    ctx.font = "bold 22px monospace"
    ctx.textAlign = "center"
    ctx.textBaseline = "middle"
    ctx.fillText("READ ONLY", w * 0.5, 40)

    ctx.fillStyle = "#d5dce6"
    ctx.font = "bold 24px monospace"
    ctx.fillText("DF-WB35", w * 0.5, 102)

    ctx.fillStyle = "#8c96a6"
    ctx.font = "bold 14px monospace"
    ctx.fillText("SATA / USB-C", w * 0.5, 136)
    ctx.fillText("FORENSIC UNIT", w * 0.5, 160)

    // Minimal barcode motif
    ctx.fillStyle = "#c8d0dc"
    let x = 34
    const widths = [6, 3, 9, 4, 2, 7, 5, 3, 8, 4, 6, 3, 5, 9, 3, 6]
    for (let i = 0; i < widths.length; i++) {
      if (i % 2 === 0) ctx.fillRect(x, 198, widths[i], 42)
      x += widths[i] + 5
    }

    ctx.fillStyle = "#7b8494"
    ctx.font = "bold 13px monospace"
    ctx.fillText("SN 07-8841-RO", w * 0.5, 266)
    ctx.fillStyle = "#35d472"
    ctx.fillText("ACT LED", w * 0.5, 344)
  })
}

function createHddCoverTexture(): THREE.CanvasTexture {
  return makeCanvasTexture(512, 512, (ctx, w, h) => {
    ctx.fillStyle = "#b0b7c1"
    ctx.fillRect(0, 0, w, h)

    // Fine brushed aluminium streaks
    for (let y = 0; y < h; y += 2) {
      const shade = 166 + ((y * 29) % 19)
      ctx.fillStyle = `rgba(${shade}, ${shade + 4}, ${shade + 10}, 0.25)`
      ctx.fillRect(0, y, w, 1)
    }

    // Subtle stamped cover seam inset
    ctx.strokeStyle = "rgba(45, 50, 58, 0.35)"
    ctx.lineWidth = 6
    ctx.strokeRect(22, 22, w - 44, h - 44)

    // Breather hole warning near front-right
    ctx.strokeStyle = "#353a42"
    ctx.lineWidth = 3
    ctx.beginPath()
    ctx.arc(386, 104, 14, 0, Math.PI * 2)
    ctx.stroke()
    ctx.fillStyle = "#181a1e"
    ctx.beginPath()
    ctx.arc(386, 104, 6, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = "#2b3038"
    ctx.font = "bold 12px monospace"
    ctx.textAlign = "center"
    ctx.fillText("DO NOT COVER", 386, 134)
  })
}

function createEsdBagTexture(): THREE.CanvasTexture {
  return makeCanvasTexture(512, 512, (ctx, w, h) => {
    ctx.fillStyle = "#8a919b"
    ctx.fillRect(0, 0, w, h)

    // Metallic Faraday shielding grid
    ctx.strokeStyle = "rgba(38, 43, 52, 0.28)"
    ctx.lineWidth = 2
    const step = 28
    for (let i = -h; i < w + h; i += step) {
      ctx.beginPath()
      ctx.moveTo(i, 0)
      ctx.lineTo(i + h, h)
      ctx.stroke()

      ctx.beginPath()
      ctx.moveTo(i + h, 0)
      ctx.lineTo(i, h)
      ctx.stroke()
    }

    // Subtle yellow/black ESD symbol in corner
    ctx.save()
    ctx.translate(390, 385)
    ctx.fillStyle = "rgba(218, 178, 46, 0.72)"
    ctx.beginPath()
    ctx.moveTo(0, -34)
    ctx.lineTo(32, 24)
    ctx.lineTo(-32, 24)
    ctx.closePath()
    ctx.fill()
    ctx.strokeStyle = "rgba(24, 26, 30, 0.85)"
    ctx.lineWidth = 4
    ctx.stroke()

    ctx.fillStyle = "rgba(24, 26, 30, 0.85)"
    ctx.font = "bold 15px monospace"
    ctx.textAlign = "center"
    ctx.fillText("ESD", 0, 14)
    ctx.font = "bold 13px monospace"
    ctx.fillText("STATIC SHIELD", 0, 44)
    ctx.restore()
  })
}

function createEvidenceTapeTexture(): THREE.CanvasTexture {
  return makeCanvasTexture(512, 128, (ctx, w, h) => {
    ctx.fillStyle = "#ba1721"
    ctx.fillRect(0, 0, w, h)

    // Subtle tamper-void chevron watermark
    ctx.strokeStyle = "rgba(130, 12, 20, 0.45)"
    ctx.lineWidth = 8
    for (let x = -h; x < w + h; x += 34) {
      ctx.beginPath()
      ctx.moveTo(x, 0)
      ctx.lineTo(x + h * 0.5, h)
      ctx.stroke()
    }

    // Top and bottom crisp white rules
    ctx.fillStyle = "#f6f2eb"
    ctx.fillRect(0, 8, w, 5)
    ctx.fillRect(0, h - 13, w, 5)

    // Bold repeating "EVIDENCE" banner
    ctx.fillStyle = "#f7f4ee"
    ctx.font = "bold 40px sans-serif"
    ctx.textAlign = "center"
    ctx.textBaseline = "middle"
    ctx.fillText("EVIDENCE  •  EVIDENCE", w * 0.5, h * 0.48)

    ctx.font = "bold 14px monospace"
    ctx.fillStyle = "#ffd9d9"
    ctx.fillText("TAMPER EVIDENT SEAL — DO NOT BREAK", w * 0.5, h * 0.81)
  })
}

function smoothstep01(t: number): number {
  const c = Math.max(0, Math.min(1, t))
  return c * c * (3 - 2 * c)
}

function crinkleWave(x: number, z: number, amp: number): number {
  const w1 = Math.sin(x * 78 + z * 43) * Math.cos(x * 37 - z * 91)
  const w2 = Math.sin(x * 131 - z * 67 + 1.4) * 0.5
  const w3 = Math.cos(x * 53 + z * 119 - 0.7) * 0.35
  return (w1 + w2 + w3) * amp
}

function bagTopHeight(x: number, z: number): number {
  const dx = Math.max(0, Math.abs(x) - 0.05) / 0.024
  const dz = Math.max(0, z - 0.0735) / 0.0385
  const s = smoothstep01(Math.min(1, Math.hypot(dx, dz)))
  const base = 0.0308 * (1 - s) + 0.0022 * s
  const crinkleAmp = 0.0005 + s * 0.0018
  const raw = base + crinkleWave(x, z, crinkleAmp)
  const overDrive = Math.abs(x) < 0.051 && z < 0.074
  return overDrive ? Math.max(0.0294, raw) : Math.max(0.0018, raw)
}

function createCrinkledBagBottomGeometry(): THREE.BufferGeometry {
  const geo = new THREE.PlaneGeometry(0.148, 0.214, 26, 36)
  geo.rotateX(-Math.PI / 2)
  geo.translate(0, 0, 0.005)
  const pos = geo.attributes.position
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i)
    const z = pos.getZ(i)
    const inFootprint = Math.abs(x) < 0.048 && z > -0.072 && z < 0.072
    const edgeDist = Math.max(
      Math.max(0, Math.abs(x) - 0.052) / 0.022,
      Math.max(0, Math.abs(z - 0.005) - 0.074) / 0.033
    )
    const curl = smoothstep01(edgeDist) * 0.0022
    const crinkle = crinkleWave(x + 0.11, z - 0.07, inFootprint ? 0.00025 : 0.0014)
    const y = Math.max(0.0008, 0.0012 + curl + crinkle)
    pos.setY(i, y)
  }
  geo.computeVertexNormals()
  return geo
}

function createCrinkledBagTopGeometry(): THREE.BufferGeometry {
  // Spans z = +0.024 .. +0.112 (rear pouch over drive, leaving -z & seal exposed)
  const length = 0.088
  const geo = new THREE.PlaneGeometry(0.148, length, 26, 18)
  geo.rotateX(-Math.PI / 2)
  geo.translate(0, 0, 0.024 + length * 0.5)
  const pos = geo.attributes.position
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i)
    const z = pos.getZ(i)
    pos.setY(i, bagTopHeight(x, z))
  }
  geo.computeVertexNormals()
  return geo
}

function createCrinkledBagFlapGeometry(): THREE.BufferGeometry {
  // Folded-back open lip curving from z = 0.024 back toward z = 0.068
  const length = 0.044
  const geo = new THREE.PlaneGeometry(0.136, length, 24, 12)
  geo.rotateX(-Math.PI / 2)
  geo.translate(0, 0, 0.024 + length * 0.5)
  const pos = geo.attributes.position
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i)
    const z = pos.getZ(i)
    const u = Math.max(0, Math.min(1, (z - 0.024) / length))
    const base = bagTopHeight(x, z)
    // Smooth fold arch at crease (u near 0..0.35), fluttering edges at corners
    const creaseLift = Math.sin(u * Math.PI) * 0.0032 + (1 - u) * 0.0012
    const edgeFlutter = smoothstep01(Math.max(0, Math.abs(x) - 0.044) / 0.024) * u * 0.0045
    const crinkle = crinkleWave(x * 1.3 + 0.3, z * 1.4, 0.0012 * (0.4 + u))
    pos.setY(i, base + 0.0014 + creaseLift + edgeFlutter + crinkle)
  }
  geo.computeVertexNormals()
  return geo
}

function createDrapedTapeGeometry(): THREE.BufferGeometry {
  const width = 0.15
  const band = 0.021
  const geo = new THREE.PlaneGeometry(width, band, 32, 6)
  geo.rotateX(-Math.PI / 2)
  const tilt = 0.1
  const cosT = Math.cos(tilt)
  const sinT = Math.sin(tilt)
  const centerZ = 0.052
  const pos = geo.attributes.position
  for (let i = 0; i < pos.count; i++) {
    const lx = pos.getX(i)
    const lz = pos.getZ(i)
    const wx = lx * cosT - lz * sinT
    const wz = lx * sinT + lz * cosT + centerZ
    const overFlap = wz >= 0.024 && wz <= 0.068 && Math.abs(wx) <= 0.068
    const u = Math.max(0, Math.min(1, (wz - 0.024) / 0.044))
    const flapBonus = overFlap
      ? 0.0016 + Math.sin(u * Math.PI) * 0.0032 + smoothstep01(Math.max(0, Math.abs(wx) - 0.044) / 0.024) * u * 0.0045
      : 0
    const y = bagTopHeight(wx, wz) + flapBonus + 0.0018 + crinkleWave(wx * 1.1, wz * 1.1, 0.0005)
    pos.setXYZ(i, wx, y, wz)
  }
  geo.computeVertexNormals()
  return geo
}

function createFlatRibbonGeometry(
  curve: THREE.CatmullRomCurve3,
  segments: number,
  width: number,
  thickness: number
): THREE.BufferGeometry {
  const hw = width * 0.5
  const ht = thickness * 0.5
  const worldUp = new THREE.Vector3(0, 1, 0)
  const positions: number[] = []
  const normals: number[] = []
  const indices: number[] = []

  const frames: Array<{
    pos: THREE.Vector3
    side: THREE.Vector3
    up: THREE.Vector3
    tan: THREE.Vector3
  }> = []

  for (let i = 0; i <= segments; i++) {
    const t = i / segments
    const pos = curve.getPointAt(t)
    const tan = curve.getTangentAt(t).normalize()
    const side = new THREE.Vector3().crossVectors(tan, worldUp)
    if (side.lengthSq() < 1e-6) side.set(1, 0, 0)
    else side.normalize()
    const up = new THREE.Vector3().crossVectors(side, tan).normalize()
    frames.push({ pos, side, up, tan })
  }

  const pushVertex = (v: THREE.Vector3, n: THREE.Vector3): number => {
    const idx = positions.length / 3
    positions.push(v.x, v.y, v.z)
    normals.push(n.x, n.y, n.z)
    return idx
  }

  const corner = (
    f: { pos: THREE.Vector3; side: THREE.Vector3; up: THREE.Vector3 },
    sx: number,
    sy: number
  ): THREE.Vector3 =>
    new THREE.Vector3()
      .copy(f.pos)
      .addScaledVector(f.side, sx * hw)
      .addScaledVector(f.up, sy * ht)

  // 4 ribbon faces: Top (+up), Right (+side), Bottom (-up), Left (-side)
  const faceDefs: Array<{
    a: [number, number]
    b: [number, number]
    normal: (f: { side: THREE.Vector3; up: THREE.Vector3 }) => THREE.Vector3
  }> = [
    { a: [-1, 1], b: [1, 1], normal: (f) => f.up.clone() },
    { a: [1, 1], b: [1, -1], normal: (f) => f.side.clone() },
    { a: [1, -1], b: [-1, -1], normal: (f) => f.up.clone().negate() },
    { a: [-1, -1], b: [-1, 1], normal: (f) => f.side.clone().negate() },
  ]

  for (const def of faceDefs) {
    const startIdx = positions.length / 3
    for (let i = 0; i <= segments; i++) {
      const f = frames[i]
      const n = def.normal(f)
      pushVertex(corner(f, def.a[0], def.a[1]), n)
      pushVertex(corner(f, def.b[0], def.b[1]), n)
    }
    for (let i = 0; i < segments; i++) {
      const a0 = startIdx + i * 2
      const b0 = a0 + 1
      const a1 = a0 + 2
      const b1 = a0 + 3
      indices.push(a0, b0, b1, a0, b1, a1)
    }
  }

  // Start cap (-tan)
  const f0 = frames[0]
  const n0 = f0.tan.clone().negate()
  const sTL = pushVertex(corner(f0, -1, 1), n0)
  const sTR = pushVertex(corner(f0, 1, 1), n0)
  const sBR = pushVertex(corner(f0, 1, -1), n0)
  const sBL = pushVertex(corner(f0, -1, -1), n0)
  indices.push(sTL, sBL, sBR, sTL, sBR, sTR)

  // End cap (+tan)
  const f1 = frames[segments]
  const n1 = f1.tan.clone()
  const eTL = pushVertex(corner(f1, -1, 1), n1)
  const eTR = pushVertex(corner(f1, 1, 1), n1)
  const eBR = pushVertex(corner(f1, 1, -1), n1)
  const eBL = pushVertex(corner(f1, -1, -1), n1)
  indices.push(eTL, eTR, eBR, eTL, eBR, eBL)

  const geo = new THREE.BufferGeometry()
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3))
  geo.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3))
  geo.setIndex(indices)
  return geo
}

function frameQuaternionFromTangent(tan: THREE.Vector3): THREE.Quaternion {
  const t = tan.clone().normalize()
  const worldUp = new THREE.Vector3(0, 1, 0)
  const side = new THREE.Vector3().crossVectors(t, worldUp)
  if (side.lengthSq() < 1e-6) side.set(1, 0, 0)
  else side.normalize()
  const up = new THREE.Vector3().crossVectors(side, t).normalize()
  const m = new THREE.Matrix4().makeBasis(side, up, t)
  return new THREE.Quaternion().setFromRotationMatrix(m)
}

/* ─── Component 1: Hardware Forensic Write-Blocker ──────────────── */

export function WriteBlocker({ ledRef }: { ledRef: React.Ref<THREE.MeshStandardMaterial> }) {
  const textures = useMemo(
    () => ({
      front: createFrontPanelTexture(),
      topBadge: createTopBadgeTexture(),
    }),
    []
  )

  const geos = useMemo(
    () => ({
      body: createChamferedBoxGeometry(0.158, 0.034, 0.116, 0.006, 0.002),
      lowerPan: createChamferedBoxGeometry(0.152, 0.01, 0.11, 0.005, 0.0015),
      topBed: new THREE.BoxGeometry(0.146, 0.002, 0.104),
      fin: createChamferedBoxGeometry(0.098, 0.0055, 0.0052, 0.0012, 0.0006),
      bumper: createCornerBumperGeometry(0.02, 0.0055, 0.049, 0.0012),
      foot: new THREE.CylinderGeometry(0.009, 0.0095, 0.003, 12),
      screw: new THREE.CylinderGeometry(0.0022, 0.0022, 0.0012, 6),
      frontFrame: new THREE.BoxGeometry(0.114, 0.03, 0.0025),
      frontPlate: new THREE.PlaneGeometry(0.11, 0.027),
      topIsland: createChamferedBoxGeometry(0.036, 0.003, 0.094, 0.002, 0.0006),
      topBadge: new THREE.PlaneGeometry(0.03, 0.056),
      ledTurret: new THREE.CylinderGeometry(0.0078, 0.0088, 0.005, 16),
      mainLed: new THREE.SphereGeometry(0.0052, 14, 12),
      statusBezel: new THREE.BoxGeometry(0.0068, 0.0052, 0.0024),
      statusLens: new THREE.BoxGeometry(0.0046, 0.0032, 0.0018),
      sidePlate: new THREE.BoxGeometry(0.0022, 0.024, 0.052),
      usbcShell: new THREE.BoxGeometry(0.0032, 0.0056, 0.0124),
      usbcCavity: new THREE.BoxGeometry(0.0016, 0.0036, 0.0098),
      usbcTongue: new THREE.BoxGeometry(0.0018, 0.001, 0.0074),
      sataHousing: new THREE.BoxGeometry(0.0036, 0.0085, 0.0165),
      sataCavity: new THREE.BoxGeometry(0.002, 0.0052, 0.0135),
      sataPins: new THREE.BoxGeometry(0.0022, 0.0014, 0.0115),
      rearPlate: new THREE.BoxGeometry(0.11, 0.024, 0.002),
      rearVent: new THREE.BoxGeometry(0.005, 0.014, 0.0024),
      dcJack: new THREE.CylinderGeometry(0.0048, 0.0048, 0.003, 12),
    }),
    []
  )

  const mats = useMemo(
    () => ({
      anodised: new THREE.MeshStandardMaterial({
        color: "#5a6069",
        metalness: 0.68,
        roughness: 0.36,
      }),
      anodisedDark: new THREE.MeshStandardMaterial({
        color: "#363b43",
        metalness: 0.62,
        roughness: 0.42,
      }),
      finMetal: new THREE.MeshStandardMaterial({
        color: "#4d535c",
        metalness: 0.72,
        roughness: 0.32,
      }),
      rubber: new THREE.MeshStandardMaterial({
        color: "#1a1d22",
        metalness: 0.06,
        roughness: 0.86,
      }),
      chrome: new THREE.MeshStandardMaterial({
        color: "#9aa2ae",
        metalness: 0.88,
        roughness: 0.22,
      }),
      gold: new THREE.MeshStandardMaterial({
        color: "#c89e3c",
        metalness: 0.85,
        roughness: 0.28,
      }),
      cavity: new THREE.MeshStandardMaterial({
        color: "#090b0f",
        metalness: 0.15,
        roughness: 0.9,
      }),
      frontFace: new THREE.MeshStandardMaterial({
        map: textures.front,
        metalness: 0.32,
        roughness: 0.46,
      }),
      topBadge: new THREE.MeshStandardMaterial({
        map: textures.topBadge,
        metalness: 0.35,
        roughness: 0.45,
      }),
      ledPwr: new THREE.MeshStandardMaterial({
        color: "#22e560",
        emissive: "#22e560",
        emissiveIntensity: 2.2,
        toneMapped: false,
        roughness: 0.25,
      }),
      ledRo: new THREE.MeshStandardMaterial({
        color: "#ff4c24",
        emissive: "#ff4c24",
        emissiveIntensity: 2.6,
        toneMapped: false,
        roughness: 0.25,
      }),
      ledAct: new THREE.MeshStandardMaterial({
        color: "#34b8ff",
        emissive: "#34b8ff",
        emissiveIntensity: 1.8,
        toneMapped: false,
        roughness: 0.25,
      }),
    }),
    [textures]
  )

  useEffect(() => {
    return () => {
      Object.values(geos).forEach((g) => g.dispose())
      Object.values(mats).forEach((m) => m.dispose())
      Object.values(textures).forEach((t) => t.dispose())
    }
  }, [geos, mats, textures])

  const finZs = [-0.044, -0.0314, -0.0189, -0.0063, 0.0063, 0.0189, 0.0314, 0.044]
  const corners: Array<{ pos: [number, number, number]; rotY: number }> = [
    { pos: [0.081, 0.001, 0.06], rotY: 0 },
    { pos: [0.081, 0.001, -0.06], rotY: Math.PI / 2 },
    { pos: [-0.081, 0.001, -0.06], rotY: Math.PI },
    { pos: [-0.081, 0.001, 0.06], rotY: -Math.PI / 2 },
  ]
  const feet: Array<[number, number, number]> = [
    [-0.056, 0.0015, -0.038],
    [0.056, 0.0015, -0.038],
    [-0.056, 0.0015, 0.038],
    [0.056, 0.0015, 0.038],
  ]
  const rearVentXs = [-0.038, -0.028, -0.018, -0.008, 0.002]

  return (
    <group>
      {/* Rubber feet sitting on y = 0 */}
      {feet.map((pos, idx) => (
        <mesh key={idx} geometry={geos.foot} material={mats.rubber} position={pos} castShadow receiveShadow />
      ))}

      {/* Lower recessed base pan & main anodised aluminium housing */}
      <mesh geometry={geos.lowerPan} material={mats.anodisedDark} position={[0, 0.0075, 0]} castShadow receiveShadow />
      <mesh geometry={geos.body} material={mats.anodised} position={[0, 0.0275, 0]} castShadow receiveShadow />
      <mesh geometry={geos.topBed} material={mats.anodisedDark} position={[0, 0.0445, 0]} castShadow receiveShadow />

      {/* Ribbed heat-sink fins across left/center top */}
      {finZs.map((z, idx) => (
        <mesh
          key={idx}
          geometry={geos.fin}
          material={mats.finMetal}
          position={[-0.021, 0.0472, z]}
          castShadow
          receiveShadow
        />
      ))}

      {/* Right top status island, technical badge, and main activity LED */}
      <mesh geometry={geos.topIsland} material={mats.anodisedDark} position={[0.051, 0.046, 0]} castShadow receiveShadow />
      <mesh
        geometry={geos.topBadge}
        material={mats.topBadge}
        position={[0.051, 0.0477, -0.014]}
        rotation={[-Math.PI / 2, 0, 0]}
        castShadow
        receiveShadow
      />
      <mesh geometry={geos.ledTurret} material={mats.rubber} position={[0.05, 0.0485, 0.04]} castShadow receiveShadow />
      <mesh geometry={geos.mainLed} position={[0.05, 0.052, 0.04]} castShadow receiveShadow>
        <meshStandardMaterial
          ref={ledRef}
          color="#22ff66"
          emissive="#22ff66"
          emissiveIntensity={4}
          toneMapped={false}
          roughness={0.2}
          metalness={0.05}
        />
      </mesh>

      {/* Four rugged rubber corner bumpers */}
      {corners.map((c, idx) => (
        <mesh
          key={idx}
          geometry={geos.bumper}
          material={mats.rubber}
          position={c.pos}
          rotation={[0, c.rotY, 0]}
          castShadow
          receiveShadow
        />
      ))}

      {/* Front panel (+z face): silkscreen label plate & 3 status LED windows */}
      <mesh geometry={geos.frontFrame} material={mats.anodisedDark} position={[0, 0.027, 0.0575]} castShadow receiveShadow />
      <mesh geometry={geos.frontPlate} material={mats.frontFace} position={[0, 0.027, 0.0592]} castShadow receiveShadow />

      {/* 3 recessed status LED windows (PWR, RO, ACT) */}
      <mesh geometry={geos.statusBezel} material={mats.rubber} position={[0.027, 0.0305, 0.0594]} castShadow receiveShadow />
      <mesh geometry={geos.statusLens} material={mats.ledPwr} position={[0.027, 0.0305, 0.0601]} castShadow receiveShadow />

      <mesh geometry={geos.statusBezel} material={mats.rubber} position={[0.038, 0.0305, 0.0594]} castShadow receiveShadow />
      <mesh geometry={geos.statusLens} material={mats.ledRo} position={[0.038, 0.0305, 0.0601]} castShadow receiveShadow />

      <mesh geometry={geos.statusBezel} material={mats.rubber} position={[0.049, 0.0305, 0.0594]} castShadow receiveShadow />
      <mesh geometry={geos.statusLens} material={mats.ledAct} position={[0.049, 0.0305, 0.0601]} castShadow receiveShadow />

      {/* Front panel hex screws */}
      <mesh
        geometry={geos.screw}
        material={mats.chrome}
        position={[-0.054, 0.037, 0.0592]}
        rotation={[Math.PI / 2, 0, 0]}
        castShadow
        receiveShadow
      />
      <mesh
        geometry={geos.screw}
        material={mats.chrome}
        position={[-0.054, 0.017, 0.0592]}
        rotation={[Math.PI / 2, 0, 0]}
        castShadow
        receiveShadow
      />

      {/* -x side: Host USB-C port centred at (-0.08, 0.02, 0) */}
      <mesh geometry={geos.sidePlate} material={mats.anodisedDark} position={[-0.079, 0.021, 0]} castShadow receiveShadow />
      <mesh geometry={geos.usbcShell} material={mats.chrome} position={[-0.08, 0.02, 0]} castShadow receiveShadow />
      <mesh geometry={geos.usbcCavity} material={mats.cavity} position={[-0.081, 0.02, 0]} castShadow receiveShadow />
      <mesh geometry={geos.usbcTongue} material={mats.anodised} position={[-0.0812, 0.02, 0]} castShadow receiveShadow />

      {/* +x side: Target SATA + power ports centred around (0.08, 0.02, 0) */}
      <mesh geometry={geos.sidePlate} material={mats.anodisedDark} position={[0.079, 0.021, 0]} castShadow receiveShadow />
      <mesh geometry={geos.sataHousing} material={mats.rubber} position={[0.08, 0.02, 0.01]} castShadow receiveShadow />
      <mesh geometry={geos.sataCavity} material={mats.cavity} position={[0.0812, 0.02, 0.01]} castShadow receiveShadow />
      <mesh geometry={geos.sataPins} material={mats.gold} position={[0.0814, 0.02, 0.01]} castShadow receiveShadow />

      <mesh geometry={geos.sataHousing} material={mats.rubber} position={[0.08, 0.02, -0.01]} castShadow receiveShadow />
      <mesh geometry={geos.sataCavity} material={mats.cavity} position={[0.0812, 0.02, -0.01]} castShadow receiveShadow />
      <mesh geometry={geos.sataPins} material={mats.gold} position={[0.0814, 0.02, -0.01]} castShadow receiveShadow />

      {/* Rear (-z) vent panel & DC barrel port */}
      <mesh geometry={geos.rearPlate} material={mats.anodisedDark} position={[0, 0.026, -0.0582]} castShadow receiveShadow />
      {rearVentXs.map((x, idx) => (
        <mesh key={idx} geometry={geos.rearVent} material={mats.cavity} position={[x, 0.026, -0.0586]} castShadow receiveShadow />
      ))}
      <mesh
        geometry={geos.dcJack}
        material={mats.chrome}
        position={[0.036, 0.024, -0.059]}
        rotation={[Math.PI / 2, 0, 0]}
        castShadow
        receiveShadow
      />
    </group>
  )
}

/* ─── Component 2: Sealed 3.5" Evidence Drive in Open ESD Bag ───── */

export function EvidenceDrive({ sealTex }: { sealTex: THREE.Texture }) {
  const textures = useMemo(
    () => ({
      cover: createHddCoverTexture(),
      bag: createEsdBagTexture(),
      tape: createEvidenceTapeTexture(),
    }),
    []
  )

  const geos = useMemo(
    () => ({
      chassis: createChamferedBoxGeometry(0.1, 0.021, 0.147, 0.003, 0.0012),
      topCover: createChamferedBoxGeometry(0.095, 0.004, 0.141, 0.003, 0.0008),
      spindleRing: new THREE.CylinderGeometry(0.016, 0.017, 0.0014, 24),
      spindleHub: new THREE.CylinderGeometry(0.006, 0.006, 0.0018, 12),
      actuatorBoss: new THREE.CylinderGeometry(0.0075, 0.008, 0.0015, 16),
      torxScrew: new THREE.CylinderGeometry(0.0021, 0.0021, 0.0012, 6),
      sideHole: new THREE.CylinderGeometry(0.0024, 0.0024, 0.0015, 10),
      pcb: new THREE.BoxGeometry(0.088, 0.0024, 0.106),
      icChip: new THREE.BoxGeometry(0.016, 0.0018, 0.016),
      sataBay: new THREE.BoxGeometry(0.084, 0.011, 0.005),
      sataPowerBlade: new THREE.BoxGeometry(0.024, 0.0034, 0.0045),
      sataPowerPins: new THREE.BoxGeometry(0.021, 0.0012, 0.0048),
      sataDataBlade: new THREE.BoxGeometry(0.013, 0.0034, 0.0045),
      sataDataPins: new THREE.BoxGeometry(0.011, 0.0012, 0.0048),
      jumperBlock: new THREE.BoxGeometry(0.009, 0.0042, 0.004),
      sealPlane: new THREE.PlaneGeometry(0.1, 0.05),
      bagBottom: createCrinkledBagBottomGeometry(),
      bagTop: createCrinkledBagTopGeometry(),
      bagFlap: createCrinkledBagFlapGeometry(),
      tamperTape: createDrapedTapeGeometry(),
    }),
    []
  )

  const mats = useMemo(
    () => ({
      chassis: new THREE.MeshStandardMaterial({
        color: "#1e2127",
        metalness: 0.62,
        roughness: 0.44,
      }),
      cover: new THREE.MeshStandardMaterial({
        map: textures.cover,
        metalness: 0.78,
        roughness: 0.28,
      }),
      steel: new THREE.MeshStandardMaterial({
        color: "#8e96a2",
        metalness: 0.88,
        roughness: 0.22,
      }),
      darkHub: new THREE.MeshStandardMaterial({
        color: "#2b3038",
        metalness: 0.7,
        roughness: 0.34,
      }),
      pcb: new THREE.MeshStandardMaterial({
        color: "#121a18",
        metalness: 0.22,
        roughness: 0.56,
      }),
      ic: new THREE.MeshStandardMaterial({
        color: "#15171b",
        metalness: 0.12,
        roughness: 0.45,
      }),
      connector: new THREE.MeshStandardMaterial({
        color: "#121418",
        metalness: 0.15,
        roughness: 0.7,
      }),
      gold: new THREE.MeshStandardMaterial({
        color: "#cfa43c",
        metalness: 0.88,
        roughness: 0.24,
      }),
      esdBag: new THREE.MeshPhysicalMaterial({
        map: textures.bag,
        color: "#9ca4af",
        metalness: 0.42,
        roughness: 0.22,
        clearcoat: 0.72,
        clearcoatRoughness: 0.18,
        iridescence: 0.24,
        transparent: true,
        opacity: 0.55,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
      tape: new THREE.MeshStandardMaterial({
        map: textures.tape,
        roughness: 0.44,
        metalness: 0.06,
        side: THREE.DoubleSide,
      }),
    }),
    [textures]
  )

  const sealMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        map: sealTex,
        roughness: 0.86,
        metalness: 0.04,
      }),
    [sealTex]
  )

  useEffect(() => {
    return () => {
      Object.values(geos).forEach((g) => g.dispose())
      Object.values(mats).forEach((m) => m.dispose())
      Object.values(textures).forEach((t) => t.dispose())
    }
  }, [geos, mats, textures])

  useEffect(() => {
    return () => {
      sealMat.dispose()
    }
  }, [sealMat])

  const coverScrews: Array<[number, number, number]> = [
    [-0.042, 0.0281, -0.064],
    [0.042, 0.0281, -0.064],
    [-0.042, 0.0281, -0.039],
    [0.042, 0.0281, -0.039],
    [-0.042, 0.0281, 0.064],
    [0.042, 0.0281, 0.064],
  ]
  const sideHoles: Array<[number, number, number]> = [
    [-0.05, 0.013, -0.044],
    [-0.05, 0.013, 0.0],
    [-0.05, 0.013, 0.044],
    [0.05, 0.013, -0.044],
    [0.05, 0.013, 0.0],
    [0.05, 0.013, 0.044],
  ]

  return (
    <group>
      {/* 3.5" SATA Hard Drive (0.10 x 0.026 x 0.147) resting on bag bottom */}
      <mesh geometry={geos.chassis} material={mats.chassis} position={[0, 0.0145, 0]} castShadow receiveShadow />
      <mesh geometry={geos.topCover} material={mats.cover} position={[0, 0.026, 0]} castShadow receiveShadow />

      {/* Stamped spindle motor hub, actuator pivot, and Torx cover screws */}
      <mesh geometry={geos.spindleRing} material={mats.steel} position={[0, 0.0278, 0.028]} castShadow receiveShadow />
      <mesh geometry={geos.spindleHub} material={mats.darkHub} position={[0, 0.0281, 0.028]} castShadow receiveShadow />
      <mesh geometry={geos.actuatorBoss} material={mats.steel} position={[-0.024, 0.0279, -0.052]} castShadow receiveShadow />

      {coverScrews.map((pos, idx) => (
        <mesh key={idx} geometry={geos.torxScrew} material={mats.steel} position={pos} castShadow receiveShadow />
      ))}

      {/* Side mounting screw holes */}
      {sideHoles.map((pos, idx) => (
        <mesh
          key={idx}
          geometry={geos.sideHole}
          material={mats.connector}
          position={pos}
          rotation={[0, 0, Math.PI / 2]}
          castShadow
          receiveShadow
        />
      ))}

      {/* Black PCB underside & controller ICs */}
      <mesh geometry={geos.pcb} material={mats.pcb} position={[0, 0.0032, -0.012]} castShadow receiveShadow />
      <mesh geometry={geos.icChip} material={mats.ic} position={[-0.012, 0.0026, -0.024]} castShadow receiveShadow />
      <mesh geometry={geos.icChip} material={mats.ic} position={[0.016, 0.0026, -0.008]} castShadow receiveShadow />

      {/* SATA power + data connectors on the -z end facing the write-blocker */}
      <mesh geometry={geos.sataBay} material={mats.connector} position={[0, 0.0075, -0.0715]} castShadow receiveShadow />
      <mesh geometry={geos.sataPowerBlade} material={mats.connector} position={[-0.016, 0.0072, -0.0732]} castShadow receiveShadow />
      <mesh geometry={geos.sataPowerPins} material={mats.gold} position={[-0.016, 0.0086, -0.0733]} castShadow receiveShadow />
      <mesh geometry={geos.sataDataBlade} material={mats.connector} position={[0.013, 0.0072, -0.0732]} castShadow receiveShadow />
      <mesh geometry={geos.sataDataPins} material={mats.gold} position={[0.013, 0.0086, -0.0733]} castShadow receiveShadow />
      <mesh geometry={geos.jumperBlock} material={mats.gold} position={[0.031, 0.0072, -0.073]} castShadow receiveShadow />

      {/* Red/white evidence seal label plane (0.10 x 0.05) flat on top surface */}
      <mesh
        geometry={geos.sealPlane}
        material={sealMat}
        position={[0, 0.0287, -0.01]}
        rotation={[-Math.PI / 2, 0, 0]}
        castShadow
        receiveShadow
      />

      {/* Crinkled semi-transparent metallised anti-static bag (open at -z, partly folded back) */}
      <mesh geometry={geos.bagBottom} material={mats.esdBag} receiveShadow />
      <mesh geometry={geos.bagTop} material={mats.esdBag} receiveShadow />
      <mesh geometry={geos.bagFlap} material={mats.esdBag} receiveShadow />

      {/* Red "EVIDENCE" tamper tape strip draped across the bag */}
      <mesh geometry={geos.tamperTape} material={mats.tape} castShadow receiveShadow />
    </group>
  )
}

/* ─── Component 3: World-Space Forensic Kit Cables ──────────────── */

export function KitCables() {
  const { geos, mats, transforms } = useMemo(() => {
    // Cable A: USB-C cable from laptop (0.455, 0.81, -2.305) to write-blocker (1.12, 0.815, -2.2)
    // Desk top y = 0.79; cable radius 0.004 -> resting centerline y = 0.794
    const usbCurve = new THREE.CatmullRomCurve3(
      [
        new THREE.Vector3(0.49, 0.81, -2.305),
        new THREE.Vector3(0.532, 0.802, -2.3),
        new THREE.Vector3(0.605, 0.794, -2.265),
        new THREE.Vector3(0.7, 0.794, -2.195),
        new THREE.Vector3(0.785, 0.794, -2.145), // crossover lower strand
        new THREE.Vector3(0.85, 0.794, -2.105),
        new THREE.Vector3(0.84, 0.794, -2.045),
        new THREE.Vector3(0.77, 0.794, -2.04),
        new THREE.Vector3(0.73, 0.794, -2.095),
        new THREE.Vector3(0.785, 0.803, -2.145), // crossover upper strand
        new THREE.Vector3(0.875, 0.794, -2.185),
        new THREE.Vector3(0.975, 0.794, -2.202),
        new THREE.Vector3(1.045, 0.804, -2.2),
        new THREE.Vector3(1.085, 0.815, -2.2),
      ],
      false,
      "catmullrom",
      0.45
    )

    // Cable B: Short flat red SATA cable from (1.33, 0.81, -2.17) to (1.38, 0.80, -2.06)
    const sataCurve = new THREE.CatmullRomCurve3(
      [
        new THREE.Vector3(1.33, 0.81, -2.17),
        new THREE.Vector3(1.366, 0.804, -2.148),
        new THREE.Vector3(1.39, 0.794, -2.11),
        new THREE.Vector3(1.385, 0.797, -2.08),
        new THREE.Vector3(1.38, 0.8, -2.06),
      ],
      false,
      "catmullrom",
      0.5
    )

    // Thin black power lead going off the back of the desk to (1.5, 0.79, -2.5)
    const powerCurve = new THREE.CatmullRomCurve3(
      [
        new THREE.Vector3(1.32, 0.808, -2.192),
        new THREE.Vector3(1.365, 0.796, -2.225),
        new THREE.Vector3(1.425, 0.7925, -2.305),
        new THREE.Vector3(1.475, 0.7925, -2.415),
        new THREE.Vector3(1.5, 0.79, -2.5),
      ],
      false,
      "catmullrom",
      0.5
    )

    const ferritePos = usbCurve.getPointAt(0.86)
    const ferriteQuat = frameQuaternionFromTangent(usbCurve.getTangentAt(0.86))

    const sataStartQuat = frameQuaternionFromTangent(sataCurve.getTangentAt(0))
    const sataEndQuat = frameQuaternionFromTangent(sataCurve.getTangentAt(1))
    const powerStartQuat = frameQuaternionFromTangent(powerCurve.getTangentAt(0))

    const builtGeos = {
      usbTube: new THREE.TubeGeometry(usbCurve, 128, 0.004, 10, false),
      sataRibbon: createFlatRibbonGeometry(sataCurve, 44, 0.011, 0.0022),
      powerTube: new THREE.TubeGeometry(powerCurve, 48, 0.0024, 8, false),
      usbcTip: new THREE.BoxGeometry(0.008, 0.0034, 0.0086),
      usbcPlug: createChamferedBoxGeometry(0.022, 0.0076, 0.0124, 0.0025, 0.001),
      strainA: new THREE.CylinderGeometry(0.0054, 0.0058, 0.005, 12),
      strainB: new THREE.CylinderGeometry(0.0048, 0.0052, 0.005, 12),
      strainC: new THREE.CylinderGeometry(0.0044, 0.0047, 0.0055, 12),
      ferrite: new THREE.CylinderGeometry(0.0072, 0.0072, 0.024, 14),
      sataPlug: createChamferedBoxGeometry(0.0145, 0.0075, 0.019, 0.0014, 0.0007),
      sataLatch: new THREE.BoxGeometry(0.0055, 0.0012, 0.011),
      powerPlug: new THREE.CylinderGeometry(0.0048, 0.0048, 0.016, 12),
      powerBoot: new THREE.CylinderGeometry(0.0034, 0.0044, 0.009, 10),
    }

    const builtMats = {
      blackMatte: new THREE.MeshStandardMaterial({
        color: "#15171b",
        metalness: 0.08,
        roughness: 0.78,
      }),
      plugBlack: new THREE.MeshStandardMaterial({
        color: "#1d2026",
        metalness: 0.14,
        roughness: 0.56,
      }),
      sataRed: new THREE.MeshStandardMaterial({
        color: "#c81e24",
        metalness: 0.08,
        roughness: 0.42,
      }),
      metal: new THREE.MeshStandardMaterial({
        color: "#9aa2ae",
        metalness: 0.88,
        roughness: 0.22,
      }),
    }

    return {
      geos: builtGeos,
      mats: builtMats,
      transforms: {
        ferritePos: [ferritePos.x, ferritePos.y, ferritePos.z] as [number, number, number],
        ferriteQuat,
        sataStartQuat,
        sataEndQuat,
        powerStartQuat,
      },
    }
  }, [])

  useEffect(() => {
    return () => {
      Object.values(geos).forEach((g) => g.dispose())
      Object.values(mats).forEach((m) => m.dispose())
    }
  }, [geos, mats])

  return (
    <group>
      {/* Cable A: Black matte USB-C cable with slack loop */}
      <mesh geometry={geos.usbTube} material={mats.blackMatte} castShadow receiveShadow />

      {/* Ferrite choke cylinder near write-blocker end */}
      <group position={transforms.ferritePos} quaternion={transforms.ferriteQuat}>
        <mesh
          geometry={geos.ferrite}
          material={mats.plugBlack}
          rotation={[Math.PI / 2, 0, 0]}
          castShadow
          receiveShadow
        />
      </group>

      {/* Laptop-end USB-C moulded plug & strain relief (points along -x into port at 0.455, 0.81, -2.305) */}
      <group position={[0.455, 0.81, -2.305]}>
        <mesh geometry={geos.usbcTip} material={mats.metal} position={[-0.002, 0, 0]} castShadow receiveShadow />
        <mesh geometry={geos.usbcPlug} material={mats.plugBlack} position={[0.012, 0, 0]} castShadow receiveShadow />
        <mesh
          geometry={geos.strainA}
          material={mats.blackMatte}
          position={[0.025, 0, 0]}
          rotation={[0, 0, Math.PI / 2]}
          castShadow
          receiveShadow
        />
        <mesh
          geometry={geos.strainB}
          material={mats.blackMatte}
          position={[0.0305, 0, 0]}
          rotation={[0, 0, Math.PI / 2]}
          castShadow
          receiveShadow
        />
        <mesh
          geometry={geos.strainC}
          material={mats.blackMatte}
          position={[0.036, 0, 0]}
          rotation={[0, 0, Math.PI / 2]}
          castShadow
          receiveShadow
        />
      </group>

      {/* Write-blocker-end USB-C moulded plug & strain relief (points along +x into port at 1.12, 0.815, -2.2) */}
      <group position={[1.12, 0.815, -2.2]}>
        <mesh geometry={geos.usbcTip} material={mats.metal} position={[0.002, 0, 0]} castShadow receiveShadow />
        <mesh geometry={geos.usbcPlug} material={mats.plugBlack} position={[-0.012, 0, 0]} castShadow receiveShadow />
        <mesh
          geometry={geos.strainA}
          material={mats.blackMatte}
          position={[-0.025, 0, 0]}
          rotation={[0, 0, -Math.PI / 2]}
          castShadow
          receiveShadow
        />
        <mesh
          geometry={geos.strainB}
          material={mats.blackMatte}
          position={[-0.0305, 0, 0]}
          rotation={[0, 0, -Math.PI / 2]}
          castShadow
          receiveShadow
        />
        <mesh
          geometry={geos.strainC}
          material={mats.blackMatte}
          position={[-0.036, 0, 0]}
          rotation={[0, 0, -Math.PI / 2]}
          castShadow
          receiveShadow
        />
      </group>

      {/* Cable B: Short flat red SATA ribbon + moulded locking SATA connectors */}
      <mesh geometry={geos.sataRibbon} material={mats.sataRed} castShadow receiveShadow />

      <group position={[1.33, 0.81, -2.17]} quaternion={transforms.sataStartQuat}>
        <mesh geometry={geos.sataPlug} material={mats.plugBlack} position={[0, 0, 0.004]} castShadow receiveShadow />
        <mesh geometry={geos.sataLatch} material={mats.metal} position={[0, 0.0042, 0.003]} castShadow receiveShadow />
      </group>

      <group position={[1.38, 0.8, -2.06]} quaternion={transforms.sataEndQuat}>
        <mesh geometry={geos.sataPlug} material={mats.plugBlack} position={[0, 0, -0.004]} castShadow receiveShadow />
        <mesh geometry={geos.sataLatch} material={mats.metal} position={[0, 0.0042, -0.003]} castShadow receiveShadow />
      </group>

      {/* Thin black power lead going off the back of the desk to (1.5, 0.79, -2.5) */}
      <mesh geometry={geos.powerTube} material={mats.blackMatte} castShadow receiveShadow />
      <group position={[1.32, 0.808, -2.192]} quaternion={transforms.powerStartQuat}>
        <mesh
          geometry={geos.powerPlug}
          material={mats.plugBlack}
          position={[0, 0, 0.002]}
          rotation={[Math.PI / 2, 0, 0]}
          castShadow
          receiveShadow
        />
        <mesh
          geometry={geos.powerBoot}
          material={mats.blackMatte}
          position={[0, 0, 0.013]}
          rotation={[Math.PI / 2, 0, 0]}
          castShadow
          receiveShadow
        />
      </group>
    </group>
  )
}
