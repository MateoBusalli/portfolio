/* Poteau de rubalise (base lestée, mât rayé, porte-rouleau), modélisé avec Gemini. */
import { useMemo } from "react"
import * as THREE from "three"

const POST_RADIUS = 0.0195
const POST_BOTTOM_Y = 0.024
const HEAD_ROTATION_Y = Math.PI * 0.55

interface SharedResources {
  baseGeo: THREE.BufferGeometry
  socketGeo: THREE.BufferGeometry
  stickerGeo: THREE.BufferGeometry
  lowerCollarGeo: THREE.BufferGeometry
  upperCollarGeo: THREE.BufferGeometry
  tapeRollGeo: THREE.BufferGeometry
  tapeClipGeo: THREE.BufferGeometry
  tapeTailGeo: THREE.BufferGeometry
  hardwareGeo: THREE.BufferGeometry
  topCapGeo: THREE.BufferGeometry
  rubberBaseMat: THREE.MeshStandardMaterial
  socketMat: THREE.MeshStandardMaterial
  hazardPostMat: THREE.MeshStandardMaterial
  stickerMat: THREE.MeshStandardMaterial
  reflectiveMat: THREE.MeshStandardMaterial
  tapeRollMat: THREE.MeshStandardMaterial
  tapeTailMat: THREE.MeshStandardMaterial
  blackPlasticMat: THREE.MeshStandardMaterial
  hardwareMat: THREE.MeshStandardMaterial
}

interface HeightResources {
  postGeo: THREE.BufferGeometry
}

let sharedCache: SharedResources | null = null
const heightCache = new Map<number, HeightResources>()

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
  merged.computeBoundingBox()
  merged.computeBoundingSphere()
  return merged
}

function createRubberBaseTextures(): {
  map: THREE.CanvasTexture
  roughnessMap: THREE.CanvasTexture
} {
  const size = 512
  const colorCanvas = document.createElement("canvas")
  colorCanvas.width = size
  colorCanvas.height = size
  const cCtx = colorCanvas.getContext("2d")

  const roughCanvas = document.createElement("canvas")
  roughCanvas.width = size
  roughCanvas.height = size
  const rCtx = roughCanvas.getContext("2d")

  const rand = createSeededRandom(260319)

  if (cCtx && rCtx) {
    cCtx.fillStyle = "#141518"
    cCtx.fillRect(0, 0, size, size)

    rCtx.fillStyle = "rgb(236, 236, 236)"
    rCtx.fillRect(0, 0, size, size)

    // Recycled crumb-rubber granular texture
    for (let i = 0; i < 4200; i += 1) {
      const x = rand() * size
      const y = rand() * size
      const rad = 0.7 + rand() * 2.2
      const v = Math.floor(12 + rand() * 26)
      cCtx.fillStyle = `rgb(${v}, ${v + 1}, ${v + 3})`
      cCtx.fillRect(x, y, rad, rad)

      const rv = Math.floor(215 + rand() * 38)
      rCtx.fillStyle = `rgb(${rv}, ${rv}, ${rv})`
      rCtx.fillRect(x, y, rad + 0.5, rad + 0.5)
    }

    // Subtle radial moulding shadow around the recessed center socket
    const center = size * 0.5
    const wellGrad = cCtx.createRadialGradient(center, center, 34, center, center, 118)
    wellGrad.addColorStop(0, "rgba(5, 6, 8, 0.55)")
    wellGrad.addColorStop(0.55, "rgba(10, 11, 14, 0.22)")
    wellGrad.addColorStop(1, "rgba(10, 11, 14, 0)")
    cCtx.fillStyle = wellGrad
    cCtx.fillRect(0, 0, size, size)

    // Dusty concrete & boot scuffs along the outer shoulder and octagonal rim
    for (let i = 0; i < 28; i += 1) {
      const angle = rand() * Math.PI * 2
      const dist = 148 + rand() * 88
      const sx = center + Math.cos(angle) * dist
      const sy = center + Math.sin(angle) * dist
      const rx = 10 + rand() * 26
      const ry = 4 + rand() * 11
      const rot = angle + (rand() - 0.5) * 1.1

      cCtx.save()
      cCtx.translate(sx, sy)
      cCtx.rotate(rot)
      const scuffAlpha = 0.08 + rand() * 0.14
      cCtx.fillStyle = `rgba(116, 114, 108, ${scuffAlpha.toFixed(3)})`
      cCtx.beginPath()
      cCtx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2)
      cCtx.fill()
      cCtx.restore()

      rCtx.save()
      rCtx.translate(sx, sy)
      rCtx.rotate(rot)
      rCtx.fillStyle = "rgba(182, 182, 182, 0.35)"
      rCtx.beginPath()
      rCtx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2)
      rCtx.fill()
      rCtx.restore()
    }

    // Fine directional drag scratches across the outer rubber bumper
    for (let i = 0; i < 55; i += 1) {
      const angle = rand() * Math.PI * 2
      const dist = 135 + rand() * 100
      const x0 = center + Math.cos(angle) * dist
      const y0 = center + Math.sin(angle) * dist
      const len = 10 + rand() * 28
      const dir = angle + Math.PI * 0.5 + (rand() - 0.5) * 0.9
      const x1 = x0 + Math.cos(dir) * len
      const y1 = y0 + Math.sin(dir) * len

      cCtx.strokeStyle = `rgba(130, 128, 122, ${(0.08 + rand() * 0.14).toFixed(3)})`
      cCtx.lineWidth = 0.8 + rand() * 1.4
      cCtx.beginPath()
      cCtx.moveTo(x0, y0)
      cCtx.lineTo(x1, y1)
      cCtx.stroke()

      rCtx.strokeStyle = "rgba(170, 170, 170, 0.3)"
      rCtx.lineWidth = 1.4
      rCtx.beginPath()
      rCtx.moveTo(x0, y0)
      rCtx.lineTo(x1, y1)
      rCtx.stroke()
    }
  }

  const map = new THREE.CanvasTexture(colorCanvas)
  map.colorSpace = THREE.SRGBColorSpace
  map.anisotropy = 4

  const roughnessMap = new THREE.CanvasTexture(roughCanvas)
  roughnessMap.colorSpace = THREE.NoColorSpace
  roughnessMap.anisotropy = 4

  return { map, roughnessMap }
}

function createHazardPostTexture(): THREE.CanvasTexture {
  const w = 256
  const h = 1024
  const canvas = document.createElement("canvas")
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext("2d")

  if (ctx) {
    const rand = createSeededRandom(260417)

    // Base safety yellow
    ctx.fillStyle = "#e8b400"
    ctx.fillRect(0, 0, w, h)

    // Seamless diagonal black hazard bands (1 wrap per pitch, 7 cycles vertically)
    const cycles = 7
    const stepH = h / cycles
    const bandH = stepH * 0.48
    ctx.fillStyle = "#16171a"
    for (let n = -2; n <= cycles + 2; n += 1) {
      const yLeft = n * stepH
      const yRight = (n + 1) * stepH
      ctx.beginPath()
      ctx.moveTo(0, yLeft)
      ctx.lineTo(w, yRight)
      ctx.lineTo(w, yRight + bandH)
      ctx.lineTo(0, yLeft + bandH)
      ctx.closePath()
      ctx.fill()
    }

    // Subtle extruded PVC/enamel vertical micro-grain
    for (let i = 0; i < 320; i += 1) {
      const x = rand() * w
      const y = rand() * h
      const len = 30 + rand() * 110
      ctx.fillStyle =
        rand() > 0.5 ? "rgba(255, 246, 210, 0.035)" : "rgba(12, 14, 18, 0.045)"
      ctx.fillRect(x, y, 1.2, len)
    }

    // Light noir handling scuffs and rub marks
    for (let i = 0; i < 48; i += 1) {
      const x = rand() * w
      const y = rand() * h
      const rx = 3 + rand() * 14
      const ry = 2 + rand() * 10
      ctx.fillStyle =
        rand() > 0.35
          ? `rgba(28, 28, 30, ${(0.06 + rand() * 0.1).toFixed(3)})`
          : `rgba(170, 165, 152, ${(0.05 + rand() * 0.08).toFixed(3)})`
      ctx.beginPath()
      ctx.ellipse(x, y, rx, ry, (rand() - 0.5) * 1.4, 0, Math.PI * 2)
      ctx.fill()
    }

    // Fine floor-splash grime near the bottom of the post
    const bottomGrime = ctx.createLinearGradient(0, h * 0.84, 0, h)
    bottomGrime.addColorStop(0, "rgba(18, 17, 15, 0)")
    bottomGrime.addColorStop(1, "rgba(18, 17, 15, 0.42)")
    ctx.fillStyle = bottomGrime
    ctx.fillRect(0, h * 0.84, w, h * 0.16)
  }

  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.wrapS = THREE.RepeatWrapping
  tex.wrapT = THREE.ClampToEdgeWrapping
  tex.anisotropy = 4
  return tex
}

function createReflectiveCollarTexture(): THREE.CanvasTexture {
  const w = 256
  const h = 64
  const canvas = document.createElement("canvas")
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext("2d")

  if (ctx) {
    ctx.fillStyle = "#d9dde2"
    ctx.fillRect(0, 0, w, h)

    // Micro-prismatic retro-reflective diamond sheeting grid
    const cell = 8
    for (let y = 0; y < h; y += cell) {
      for (let x = 0; x < w; x += cell) {
        const alt = ((x / cell + y / cell) & 1) === 0
        ctx.fillStyle = alt ? "rgba(250, 252, 255, 0.28)" : "rgba(154, 162, 172, 0.24)"
        ctx.beginPath()
        ctx.moveTo(x + cell * 0.5, y)
        ctx.lineTo(x + cell, y + cell * 0.5)
        ctx.lineTo(x + cell * 0.5, y + cell)
        ctx.lineTo(x, y + cell * 0.5)
        ctx.closePath()
        ctx.fill()
      }
    }

    // Subtle reflective seal lines
    ctx.strokeStyle = "rgba(130, 138, 148, 0.35)"
    ctx.lineWidth = 1
    for (let x = 0; x < w; x += 32) {
      ctx.beginPath()
      ctx.moveTo(x, 0)
      ctx.lineTo(x + 16, h)
      ctx.stroke()
    }

    // Dark hairline tape border at top and bottom edges
    ctx.fillStyle = "rgba(65, 70, 78, 0.45)"
    ctx.fillRect(0, 0, w, 2)
    ctx.fillRect(0, h - 2, w, 2)
  }

  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.wrapS = THREE.RepeatWrapping
  tex.wrapT = THREE.ClampToEdgeWrapping
  tex.anisotropy = 4
  return tex
}

function createPoliceStickerTexture(): THREE.CanvasTexture {
  const w = 1024
  const h = 192
  const canvas = document.createElement("canvas")
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext("2d")

  if (ctx) {
    const rand = createSeededRandom(260521)

    // French Police Nationale blue vinyl sticker ground
    ctx.fillStyle = "#123b7a"
    ctx.fillRect(0, 0, w, h)

    // Subtle print grain & light horizontal banding
    for (let i = 0; i < 600; i += 1) {
      const x = rand() * w
      const y = rand() * h
      ctx.fillStyle =
        rand() > 0.5 ? "rgba(255, 255, 255, 0.03)" : "rgba(6, 16, 36, 0.05)"
      ctx.fillRect(x, y, 2 + rand() * 8, 1.5)
    }

    // Crisp white upper and lower framing rules
    ctx.fillStyle = "rgba(244, 247, 252, 0.9)"
    ctx.fillRect(0, 12, w, 5)
    ctx.fillRect(0, h - 17, w, 5)

    // Slim French tricolor accent stripe below top rule
    ctx.fillStyle = "#0a2a66"
    ctx.fillRect(0, 21, w / 3, 7)
    ctx.fillStyle = "#f2f5fa"
    ctx.fillRect(w / 3, 21, w / 3, 7)
    ctx.fillStyle = "#c92a2a"
    ctx.fillRect((w * 2) / 3, 21, w / 3, 7)

    // Two identical opposite panels (u = 0.25 and u = 0.75) so text reads cleanly from either side
    ctx.textAlign = "center"
    ctx.textBaseline = "middle"
    for (const cx of [w * 0.25, w * 0.75]) {
      ctx.fillStyle = "#f5f7fb"
      ctx.font = '700 32px "Arial Narrow", "Helvetica Neue", Arial, sans-serif'
      ctx.fillText("POLICE NATIONALE · PÉRIMÈTRE", cx, 94, 462)

      ctx.fillStyle = "rgba(222, 232, 248, 0.82)"
      ctx.font = '600 16px "Courier New", monospace'
      ctx.fillText("ZONE PROTÉGÉE · NE PAS FRANCHIR", cx, 140, 440)
    }

    // Subtle vertical divider ticks between the two printed faces
    ctx.fillStyle = "rgba(240, 245, 255, 0.35)"
    ctx.fillRect(w * 0.5 - 1, 36, 2, h - 62)

    // Light sticker wear: faint edge rubs & tiny corner scuffs
    for (let i = 0; i < 22; i += 1) {
      const x = rand() * w
      const y = rand() < 0.65 ? (rand() < 0.5 ? rand() * 26 : h - rand() * 26) : rand() * h
      ctx.fillStyle = `rgba(218, 224, 232, ${(0.08 + rand() * 0.14).toFixed(3)})`
      ctx.beginPath()
      ctx.ellipse(x, y, 4 + rand() * 14, 1.5 + rand() * 4, (rand() - 0.5) * 0.6, 0, Math.PI * 2)
      ctx.fill()
    }

    // Subtle overlap seam line at u = 0
    ctx.fillStyle = "rgba(5, 14, 34, 0.45)"
    ctx.fillRect(0, 0, 4, h)
  }

  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.wrapS = THREE.RepeatWrapping
  tex.wrapT = THREE.ClampToEdgeWrapping
  tex.anisotropy = 4
  return tex
}

function createYellowTapeTexture(): THREE.CanvasTexture {
  const w = 512
  const h = 128
  const canvas = document.createElement("canvas")
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext("2d")

  if (ctx) {
    const rand = createSeededRandom(260611)

    ctx.fillStyle = "#f2c400"
    ctx.fillRect(0, 0, w, h)

    // Subtle wound polyethylene film creases and shading
    for (let i = 0; i < 36; i += 1) {
      const y = rand() * h
      ctx.fillStyle =
        rand() > 0.5 ? "rgba(255, 238, 128, 0.14)" : "rgba(155, 118, 0, 0.12)"
      ctx.fillRect(0, y, w, 1 + rand() * 2.5)
    }

    // Top and bottom black caution stripes
    ctx.fillStyle = "#17181b"
    ctx.fillRect(0, 8, w, 9)
    ctx.fillRect(0, h - 17, w, 9)

    // Bold black police barricade lettering
    ctx.fillStyle = "#17181b"
    ctx.font = '800 38px "Arial Narrow", "Helvetica Neue", Arial, sans-serif'
    ctx.textAlign = "center"
    ctx.textBaseline = "middle"
    ctx.fillText("NE PAS FRANCHIR · POLICE", w * 0.5, h * 0.52, w - 32)
  }

  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.wrapS = THREE.RepeatWrapping
  tex.wrapT = THREE.ClampToEdgeWrapping
  tex.anisotropy = 4
  return tex
}

function createRubberBaseGeometry(): THREE.BufferGeometry {
  // Weighted octagonal recycled-rubber base: radius ~0.10, height 0.030, recessed socket well
  const profile: [number, number][] = [
    [0.001, 0.0],
    [0.101, 0.0],
    [0.105, 0.003],
    [0.105, 0.014],
    [0.10, 0.018],
    [0.056, 0.0292],
    [0.052, 0.03],
    [0.037, 0.03],
    [0.0355, 0.0285],
    [0.0335, 0.016],
    [0.018, 0.016],
  ]

  const lathe = new THREE.LatheGeometry(
    profile.map(([r, y]) => new THREE.Vector2(r, y)),
    8,
  )
  lathe.rotateY(Math.PI / 8)
  const crispBody = lathe.toNonIndexed()
  lathe.dispose()
  crispBody.computeVertexNormals()

  const parts: THREE.BufferGeometry[] = [crispBody]

  // 8 primary moulded structural ribs along the flat-face slopes
  const flatSlopeAngle = Math.atan2(0.0292 - 0.018, (0.1 - 0.056) * Math.cos(Math.PI / 8))
  for (let i = 0; i < 8; i += 1) {
    const a = (i * Math.PI) / 4
    const rib = new THREE.BoxGeometry(0.0082, 0.0048, 0.039)
    rib.rotateX(flatSlopeAngle)
    rib.translate(0, 0.0242, 0.0725)
    rib.rotateY(a)
    parts.push(rib)
  }

  // 8 secondary traction ribs aligned with the octagonal corners
  const cornerSlopeAngle = Math.atan2(0.0292 - 0.018, 0.1 - 0.056)
  for (let i = 0; i < 8; i += 1) {
    const a = (i * Math.PI) / 4 + Math.PI / 8
    const rib = new THREE.BoxGeometry(0.0046, 0.0036, 0.041)
    rib.rotateX(cornerSlopeAngle)
    rib.translate(0, 0.024, 0.077)
    rib.rotateY(a)
    parts.push(rib)
  }

  // Subtle moulded concentric anti-scuff lip around the socket rim
  const rimRing = new THREE.CylinderGeometry(0.049, 0.053, 0.0022, 8, 1, false)
  rimRing.rotateY(Math.PI / 8)
  rimRing.translate(0, 0.0301, 0)
  const crispRim = rimRing.toNonIndexed()
  rimRing.dispose()
  crispRim.computeVertexNormals()
  parts.push(crispRim)

  const merged = mergeAndDispose(parts)

  // Planar top-down UVs so crumb texture and outer perimeter scuffs map cleanly across body & ribs
  const pos = merged.attributes.position
  const uv = merged.attributes.uv
  for (let i = 0; i < pos.count; i += 1) {
    const u = THREE.MathUtils.clamp(pos.getX(i) / 0.22 + 0.5, 0, 1)
    const v = THREE.MathUtils.clamp(pos.getZ(i) / 0.22 + 0.5, 0, 1)
    uv.setXY(i, u, v)
  }
  uv.needsUpdate = true

  return merged
}

function createSocketCollarGeometry(): THREE.BufferGeometry {
  const pts: [number, number][] = [
    [0.032, 0.016],
    [0.032, 0.0265],
    [0.0285, 0.0315],
    [0.0262, 0.0385],
    [0.0226, 0.0435],
    [0.0206, 0.046],
    [0.0192, 0.046],
  ]

  const sleeve = new THREE.LatheGeometry(
    pts.map(([r, y]) => new THREE.Vector2(r, y)),
    24,
  )

  const parts: THREE.BufferGeometry[] = [sleeve]

  // Four moulded key-lugs seating the socket collar inside the recessed well
  for (let i = 0; i < 4; i += 1) {
    const lug = new THREE.BoxGeometry(0.0055, 0.013, 0.008)
    lug.translate(0, 0.0235, 0.03)
    lug.rotateY((i * Math.PI) / 2)
    parts.push(lug)
  }

  return mergeAndDispose(parts)
}

function createReflectiveCollarGeometry(height: number): THREE.BufferGeometry {
  const hh = height * 0.5
  const rInner = POST_RADIUS + 0.0001
  const rOuter = 0.0203 // strictly <= 0.021
  const pts: [number, number][] = [
    [rInner, -hh],
    [rOuter, -hh + 0.0012],
    [rOuter, hh - 0.0012],
    [rInner, hh],
  ]

  const geo = new THREE.LatheGeometry(
    pts.map(([r, y]) => new THREE.Vector2(r, y)),
    28,
  )

  const pos = geo.attributes.position
  const uv = geo.attributes.uv
  for (let i = 0; i < pos.count; i += 1) {
    uv.setY(i, THREE.MathUtils.clamp((pos.getY(i) + hh) / height, 0, 1))
  }
  uv.needsUpdate = true
  return geo
}

function createTapeRollGeometry(): THREE.BufferGeometry {
  // Partly unrolled yellow tape wrapped around the post: height 0.05, outer radius 0.0242 (<= 0.026)
  const pts: [number, number][] = [
    [POST_RADIUS + 0.0001, -0.025],
    [0.0237, -0.025],
    [0.0242, -0.0234],
    [0.024, -0.011],
    [0.0243, 0.0],
    [0.0241, 0.012],
    [0.0242, 0.0234],
    [0.0237, 0.025],
    [POST_RADIUS + 0.0001, 0.025],
  ]

  const geo = new THREE.LatheGeometry(
    pts.map(([r, y]) => new THREE.Vector2(r, y)),
    28,
  )

  const pos = geo.attributes.position
  const uv = geo.attributes.uv
  for (let i = 0; i < pos.count; i += 1) {
    uv.setY(i, THREE.MathUtils.clamp((pos.getY(i) + 0.025) / 0.05, 0, 1))
  }
  uv.needsUpdate = true
  return geo
}

function createTapeClipGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = []

  // Bottom retaining flange collar (outer radius 0.0256 <= 0.026)
  const botFlange = new THREE.LatheGeometry(
    [
      [POST_RADIUS + 0.0001, -0.0302],
      [0.0205, -0.0302],
      [0.0254, -0.0282],
      [0.0256, -0.025],
      [POST_RADIUS + 0.0001, -0.025],
    ].map(([r, y]) => new THREE.Vector2(r, y)),
    24,
  )
  parts.push(botFlange)

  // Top retaining flange collar (ends at y = h + 0.0302 = 0.7802, clearing the string loop at 0.79)
  const topFlange = new THREE.LatheGeometry(
    [
      [POST_RADIUS + 0.0001, 0.025],
      [0.0256, 0.025],
      [0.0254, 0.0282],
      [0.0205, 0.0302],
      [POST_RADIUS + 0.0001, 0.0302],
    ].map(([r, y]) => new THREE.Vector2(r, y)),
    24,
  )
  parts.push(topFlange)

  // Slotted tape-exit jaw on the +x side (leaves a clean vertical slot for the loose tape tail)
  const backJaw = new THREE.BoxGeometry(0.0036, 0.056, 0.0042)
  backJaw.translate(0.0235, 0, -0.0044)
  parts.push(backJaw)

  const frontGuide = new THREE.BoxGeometry(0.0016, 0.056, 0.0038)
  frontGuide.translate(0.0248, 0, 0.0016)
  parts.push(frontGuide)

  // Top & bottom bridge clips uniting the front guide bar with the retaining flanges
  for (const sy of [-0.0272, 0.0272]) {
    const bridge = new THREE.BoxGeometry(0.0044, 0.0042, 0.0085)
    bridge.translate(0.0234, sy, -0.001)
    parts.push(bridge)
  }

  // Opposite-side vertical clip spine / secondary perimeter-tape slot
  const oppSpine = new THREE.BoxGeometry(0.004, 0.056, 0.0072)
  oppSpine.translate(-0.0238, 0, 0)
  parts.push(oppSpine)

  const merged = mergeAndDispose(parts)
  merged.rotateY(HEAD_ROTATION_Y)
  return merged
}

function createHardwareGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = []

  // Two tiny brushed-steel pin fasteners on the black clip spine
  for (const sy of [-0.0272, 0.0272]) {
    const pin = new THREE.CylinderGeometry(0.0014, 0.0014, 0.0012, 10)
    pin.rotateZ(Math.PI / 2)
    pin.translate(-0.0258, sy, 0)
    parts.push(pin)
  }

  const merged = mergeAndDispose(parts)
  merged.rotateY(HEAD_ROTATION_Y)
  return merged
}

function createTapeTailGeometry(): THREE.BufferGeometry {
  // Short loose tail of yellow tape (~0.06 long x 0.03 wide) peeling from the slot and draping downward
  const segLen = 16
  const segWid = 4
  const ribbonWidth = 0.03

  const centerAt = (s: number): THREE.Vector3 =>
    new THREE.Vector3(
      0.0242 + 0.0175 * Math.pow(s, 1.2) + 0.0038 * Math.sin(s * Math.PI),
      -0.046 * Math.pow(s, 1.7),
      0.028 * Math.sin(s * 1.35) + 0.0055 * s,
    )

  const positions: number[] = []
  const uvs: number[] = []
  const indices: number[] = []

  const refStart = new THREE.Vector3(0, 1, 0)
  const refEnd = new THREE.Vector3(0.85, 0.1, -0.52).normalize()
  const tangent = new THREE.Vector3()
  const refW = new THREE.Vector3()
  const widthDir = new THREE.Vector3()
  const normalDir = new THREE.Vector3()
  const pt = new THREE.Vector3()

  for (let i = 0; i <= segLen; i += 1) {
    const s = i / segLen
    const c = centerAt(s)
    const cPrev = centerAt(Math.max(0, s - 0.01))
    const cNext = centerAt(Math.min(1, s + 0.01))
    tangent.subVectors(cNext, cPrev).normalize()

    const smoothS = s * s * (3 - 2 * s)
    refW.lerpVectors(refStart, refEnd, smoothS).normalize()
    widthDir.copy(refW).addScaledVector(tangent, -refW.dot(tangent)).normalize()
    normalDir.crossVectors(tangent, widthDir).normalize()

    for (let j = 0; j <= segWid; j += 1) {
      const v = j / segWid
      const t = v - 0.5
      const cup = (4 * t * t - 0.5) * 0.0014 * s
      const slantTip = t * 0.0035 * s * s

      pt.copy(c)
        .addScaledVector(widthDir, t * ribbonWidth)
        .addScaledVector(normalDir, cup)
        .addScaledVector(tangent, slantTip)

      positions.push(pt.x, pt.y, pt.z)
      uvs.push(s * 0.45, v)
    }
  }

  const stride = segWid + 1
  for (let i = 0; i < segLen; i += 1) {
    for (let j = 0; j < segWid; j += 1) {
      const a = i * stride + j
      const b = (i + 1) * stride + j
      const c = i * stride + (j + 1)
      const d = (i + 1) * stride + (j + 1)
      indices.push(a, b, d, a, d, c)
    }
  }

  const geo = new THREE.BufferGeometry()
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3))
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2))
  geo.setIndex(indices)
  geo.rotateY(HEAD_ROTATION_Y)
  geo.computeVertexNormals()
  geo.computeBoundingBox()
  geo.computeBoundingSphere()
  return geo
}

function createTopCapGeometry(): THREE.BufferGeometry {
  // Rounded black cap spanning local y = 0..0.022 (world y = h + 0.078..h + 0.100), radius <= 0.0209
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(POST_RADIUS, 0.0),
    new THREE.Vector2(0.0206, 0.0012),
    new THREE.Vector2(0.0209, 0.0065),
    new THREE.Vector2(0.0202, 0.0075),
    new THREE.Vector2(0.0202, 0.009),
    new THREE.Vector2(0.0208, 0.0102),
  ]

  const domeSteps = 10
  for (let i = 1; i <= domeSteps; i += 1) {
    const theta = (i / domeSteps) * (Math.PI * 0.5)
    const r = Math.cos(theta) * 0.0208
    const y = 0.0102 + Math.sin(theta) * 0.0118
    pts.push(new THREE.Vector2(Math.max(0, r), y))
  }

  return new THREE.LatheGeometry(pts, 28)
}

function getSharedResources(): SharedResources {
  if (sharedCache) return sharedCache

  const rubberTex = createRubberBaseTextures()
  const hazardTex = createHazardPostTexture()
  const reflectiveTex = createReflectiveCollarTexture()
  const stickerTex = createPoliceStickerTexture()
  const tapeTex = createYellowTapeTexture()

  const baseGeo = createRubberBaseGeometry()
  const socketGeo = createSocketCollarGeometry()
  const stickerGeo = new THREE.CylinderGeometry(0.0201, 0.0201, 0.044, 28, 1, true)
  const lowerCollarGeo = createReflectiveCollarGeometry(0.036)
  const upperCollarGeo = createReflectiveCollarGeometry(0.028)
  const tapeRollGeo = createTapeRollGeometry()
  const tapeClipGeo = createTapeClipGeometry()
  const tapeTailGeo = createTapeTailGeometry()
  const hardwareGeo = createHardwareGeometry()
  const topCapGeo = createTopCapGeometry()

  const rubberBaseMat = new THREE.MeshStandardMaterial({
    color: "#ffffff",
    map: rubberTex.map,
    roughnessMap: rubberTex.roughnessMap,
    bumpMap: rubberTex.roughnessMap,
    bumpScale: 0.0012,
    roughness: 0.9,
    metalness: 0.04,
  })

  const socketMat = new THREE.MeshStandardMaterial({
    color: "#1e2026",
    roughness: 0.68,
    metalness: 0.18,
  })

  const hazardPostMat = new THREE.MeshStandardMaterial({
    color: "#ffffff",
    map: hazardTex,
    roughness: 0.44,
    metalness: 0.12,
  })

  const stickerMat = new THREE.MeshStandardMaterial({
    color: "#ffffff",
    map: stickerTex,
    roughness: 0.52,
    metalness: 0.06,
  })

  const reflectiveMat = new THREE.MeshStandardMaterial({
    color: "#d9dde2",
    map: reflectiveTex,
    bumpMap: reflectiveTex,
    bumpScale: 0.0005,
    metalness: 0.6,
    roughness: 0.24,
  })

  const tapeRollMat = new THREE.MeshStandardMaterial({
    color: "#ffffff",
    map: tapeTex,
    roughness: 0.48,
    metalness: 0.02,
  })

  const tapeTailMat = new THREE.MeshStandardMaterial({
    color: "#ffffff",
    map: tapeTex,
    roughness: 0.46,
    metalness: 0.02,
    side: THREE.DoubleSide,
  })

  const blackPlasticMat = new THREE.MeshStandardMaterial({
    color: "#16171a",
    roughness: 0.44,
    metalness: 0.14,
  })

  const hardwareMat = new THREE.MeshStandardMaterial({
    color: "#8f96a0",
    roughness: 0.3,
    metalness: 0.8,
  })

  sharedCache = {
    baseGeo,
    socketGeo,
    stickerGeo,
    lowerCollarGeo,
    upperCollarGeo,
    tapeRollGeo,
    tapeClipGeo,
    tapeTailGeo,
    hardwareGeo,
    topCapGeo,
    rubberBaseMat,
    socketMat,
    hazardPostMat,
    stickerMat,
    reflectiveMat,
    tapeRollMat,
    tapeTailMat,
    blackPlasticMat,
    hardwareMat,
  }

  return sharedCache
}

function getHeightResources(h: number): HeightResources {
  const key = Math.round(h * 1000)
  const existing = heightCache.get(key)
  if (existing) return existing

  const postTopY = h + 0.082
  const postHeight = Math.max(0.1, postTopY - POST_BOTTOM_Y)
  const postGeo = new THREE.CylinderGeometry(POST_RADIUS, POST_RADIUS, postHeight, 24, 1, true)
  postGeo.translate(0, POST_BOTTOM_Y + postHeight * 0.5, 0)

  const res: HeightResources = { postGeo }
  heightCache.set(key, res)
  return res
}

export function TapePost({ h }: { h: number }) {
  const shared = useMemo(() => getSharedResources(), [])
  const sized = useMemo(() => getHeightResources(h), [h])

  const stickerY = Math.min(0.45, Math.max(0.18, h * 0.6))
  const lowerCollarY = h - 0.075
  const upperCollarY = h + 0.052
  const capY = h + 0.078

  return (
    <group>
      {/* Weighted octagonal recycled-rubber base with ribbed top and recessed socket */}
      <mesh
        geometry={shared.baseGeo}
        material={shared.rubberBaseMat}
        castShadow
        receiveShadow
      />

      {/* Moulded socket retention collar seated inside the recessed well */}
      <mesh
        geometry={shared.socketGeo}
        material={shared.socketMat}
        castShadow
        receiveShadow
      />

      {/* Main tubular post with seamless diagonal yellow/black hazard bands */}
      <mesh
        geometry={sized.postGeo}
        material={shared.hazardPostMat}
        castShadow
        receiveShadow
      />

      {/* Wrapped "POLICE NATIONALE · PÉRIMÈTRE" sticker band */}
      <mesh
        geometry={shared.stickerGeo}
        material={shared.stickerMat}
        position={[0, stickerY, 0]}
        rotation={[0, -Math.PI * 0.25, 0]}
        receiveShadow
      />

      {/* Two silver retro-reflective collars near the top */}
      <mesh
        geometry={shared.lowerCollarGeo}
        material={shared.reflectiveMat}
        position={[0, lowerCollarY, 0]}
        castShadow
        receiveShadow
      />
      <mesh
        geometry={shared.upperCollarGeo}
        material={shared.reflectiveMat}
        position={[0, upperCollarY, 0]}
        castShadow
        receiveShadow
      />

      {/* Tape holder assembly at height h: wound yellow tape roll, black clip/slot head, pins, and loose tail */}
      <group position={[0, h, 0]}>
        <mesh
          geometry={shared.tapeRollGeo}
          material={shared.tapeRollMat}
          castShadow
          receiveShadow
        />
        <mesh
          geometry={shared.tapeClipGeo}
          material={shared.blackPlasticMat}
          castShadow
          receiveShadow
        />
        <mesh
          geometry={shared.hardwareGeo}
          material={shared.hardwareMat}
          receiveShadow
        />
        <mesh
          geometry={shared.tapeTailGeo}
          material={shared.tapeTailMat}
          castShadow
          receiveShadow
        />
      </group>

      {/* Rounded black top cap reaching exact total height h + 0.1 */}
      <mesh
        geometry={shared.topCapGeo}
        material={shared.blackPlasticMat}
        position={[0, capY, 0]}
        castShadow
        receiveShadow
      />
    </group>
  )
}
