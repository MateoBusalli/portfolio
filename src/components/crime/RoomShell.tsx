/* Parquet (lames séparées pour l'intro) et murs (plâtre, plinthes, corniche), modélisés avec Gemini. */
import { useEffect, useMemo } from "react"
import * as THREE from "three"

function makeRng(seed: number): () => number {
  let s = seed >>> 0
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0
    return s / 4294967296
  }
}

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v
}

function makeNoiseTile(size: number, seed: number, lo: number, hi: number): HTMLCanvasElement {
  const canvas = document.createElement("canvas")
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext("2d")
  if (ctx) {
    const img = ctx.createImageData(size, size)
    const data = img.data
    const rnd = makeRng(seed)
    const span = hi - lo
    for (let i = 0; i < data.length; i += 4) {
      const v = Math.round(lo + rnd() * span)
      data[i] = v
      data[i + 1] = v
      data[i + 2] = v
      data[i + 3] = 255
    }
    ctx.putImageData(img, 0, 0)
  }
  return canvas
}

/* ─── Floor Boards ────────────────────────────────────────── */

interface PlankSpec {
  row: number
  z0: number
  z1: number
  x: number
  z: number
}

// 8 rows along Z, split into 2 or 3 staggered planks (20 boards total)
const ROW_CUTS: readonly (readonly number[])[] = [
  [-1.15, 1.35],
  [0.35],
  [-1.65, 0.95],
  [-0.45],
  [-1.3, 1.5],
  [0.15],
  [-1.75, 0.85],
  [-0.65],
]

const FLOOR_TOP_Y = 0.001
const FLOOR_BOT_Y = -0.014
const ROW_WIDTH = 0.75
const PLANK_GAP = 0.0012
const CHAMFER_X = 0.002
const CHAMFER_Z = 0.0014

function buildPlankSpecs(): PlankSpec[] {
  const specs: PlankSpec[] = []
  for (let row = 0; row < 8; row++) {
    const cuts = ROW_CUTS[row]
    const stops = [-3, ...cuts, 3]
    const x = -2.625 + ROW_WIDTH * row
    for (let s = 0; s < stops.length - 1; s++) {
      const z0 = stops[s]
      const z1 = stops[s + 1]
      specs.push({ row, z0, z1, x, z: (z0 + z1) * 0.5 })
    }
  }
  return specs
}

function buildBeveledPlankGeometry(
  spec: PlankSpec,
  heightDrop: number,
  crown: number
): THREE.BufferGeometry {
  const hw = (ROW_WIDTH - PLANK_GAP) * 0.5
  const hl = (spec.z1 - spec.z0 - PLANK_GAP) * 0.5
  const innerHw = hw - CHAMFER_X
  const innerHl = hl - CHAMFER_Z

  const yTop = FLOOR_TOP_Y - heightDrop
  const yShoulder = yTop - crown
  const yEdge = yShoulder - CHAMFER_X

  const xs = [-hw, -innerHw, -innerHw * 0.48, 0, innerHw * 0.48, innerHw, hw]
  const yInnerZ = xs.map((x, idx) => {
    if (idx === 0 || idx === 6) return yEdge
    const t = x / innerHw
    return yTop - crown * t * t
  })
  const yOuterZ = xs.map((x, idx) => {
    if (idx === 0 || idx === 6) return yEdge
    const t = x / innerHw
    return yTop - crown * t * t - CHAMFER_Z
  })

  const uMin = spec.row / 8 + 0.0005
  const uMax = (spec.row + 1) / 8 - 0.0005
  const vMin = 1 - (spec.z1 + 3) / 6 + 0.0004
  const vMax = 1 - (spec.z0 + 3) / 6 - 0.0004

  const uvOf = (lx: number, lz: number): [number, number] => {
    const u = clamp((spec.row + 0.5 + lx / ROW_WIDTH) / 8, uMin, uMax)
    const v = clamp(1 - (spec.z + lz + 3) / 6, vMin, vMax)
    return [u, v]
  }

  const positions: number[] = []
  const normals: number[] = []
  const uvs: number[] = []
  const indices: number[] = []

  const pushVert = (
    x: number,
    y: number,
    z: number,
    nx: number,
    ny: number,
    nz: number,
    u: number,
    v: number
  ): number => {
    const idx = positions.length / 3
    positions.push(x, y, z)
    normals.push(nx, ny, nz)
    uvs.push(u, v)
    return idx
  }

  const pushFlatQuad = (
    p0: [number, number, number],
    p1: [number, number, number],
    p2: [number, number, number],
    p3: [number, number, number],
    uv0: [number, number],
    uv1: [number, number],
    uv2: [number, number],
    uv3: [number, number]
  ) => {
    const ax = p1[0] - p0[0]
    const ay = p1[1] - p0[1]
    const az = p1[2] - p0[2]
    const bx = p2[0] - p0[0]
    const by = p2[1] - p0[1]
    const bz = p2[2] - p0[2]
    let nx = ay * bz - az * by
    let ny = az * bx - ax * bz
    let nz = ax * by - ay * bx
    const len = Math.hypot(nx, ny, nz) || 1
    nx /= len
    ny /= len
    nz /= len

    const i0 = pushVert(p0[0], p0[1], p0[2], nx, ny, nz, uv0[0], uv0[1])
    const i1 = pushVert(p1[0], p1[1], p1[2], nx, ny, nz, uv1[0], uv1[1])
    const i2 = pushVert(p2[0], p2[1], p2[2], nx, ny, nz, uv2[0], uv2[1])
    const i3 = pushVert(p3[0], p3[1], p3[2], nx, ny, nz, uv3[0], uv3[1])
    indices.push(i0, i1, i2, i0, i2, i3)
  }

  // Smoothly crowned top face across k = 1..5
  const topBackIdx: number[] = []
  const topFrontIdx: number[] = []
  for (let k = 1; k <= 5; k++) {
    const x = xs[k]
    const y = yInnerZ[k]
    const slope = (-2 * crown * x) / (innerHw * innerHw)
    const invLen = 1 / Math.hypot(-slope, 1)
    const nx = -slope * invLen
    const ny = invLen
    const [uB, vB] = uvOf(x, -innerHl)
    const [uF, vF] = uvOf(x, innerHl)
    topBackIdx.push(pushVert(x, y, -innerHl, nx, ny, 0, uB, vB))
    topFrontIdx.push(pushVert(x, y, innerHl, nx, ny, 0, uF, vF))
  }
  for (let s = 0; s < 4; s++) {
    const i0 = topBackIdx[s]
    const i1 = topFrontIdx[s]
    const i2 = topFrontIdx[s + 1]
    const i3 = topBackIdx[s + 1]
    indices.push(i0, i1, i2, i0, i2, i3)
  }

  // Left and right 2 mm chamfer bevels
  for (const k of [0, 5]) {
    const x0 = xs[k]
    const x1 = xs[k + 1]
    const y0 = yInnerZ[k]
    const y1 = yInnerZ[k + 1]
    pushFlatQuad(
      [x0, y0, -innerHl],
      [x0, y0, innerHl],
      [x1, y1, innerHl],
      [x1, y1, -innerHl],
      uvOf(x0, -innerHl),
      uvOf(x0, innerHl),
      uvOf(x1, innerHl),
      uvOf(x1, -innerHl)
    )
  }

  // Front (+Z) and back (-Z) end bevels
  for (let k = 0; k < 6; k++) {
    const x0 = xs[k]
    const x1 = xs[k + 1]
    // Front (+Z) bevel
    pushFlatQuad(
      [x0, yInnerZ[k], innerHl],
      [x0, yOuterZ[k], hl],
      [x1, yOuterZ[k + 1], hl],
      [x1, yInnerZ[k + 1], innerHl],
      uvOf(x0, innerHl),
      uvOf(x0, hl),
      uvOf(x1, hl),
      uvOf(x1, innerHl)
    )
    // Back (-Z) bevel
    pushFlatQuad(
      [x0, yOuterZ[k], -hl],
      [x0, yInnerZ[k], -innerHl],
      [x1, yInnerZ[k + 1], -innerHl],
      [x1, yOuterZ[k + 1], -hl],
      uvOf(x0, -hl),
      uvOf(x0, -innerHl),
      uvOf(x1, -innerHl),
      uvOf(x1, -hl)
    )
  }

  // Left (-X) vertical side
  pushFlatQuad(
    [-hw, FLOOR_BOT_Y, -hl],
    [-hw, FLOOR_BOT_Y, hl],
    [-hw, yEdge, hl],
    [-hw, yEdge, -hl],
    uvOf(-hw, -hl),
    uvOf(-hw, hl),
    uvOf(-hw, hl),
    uvOf(-hw, -hl)
  )

  // Right (+X) vertical side
  pushFlatQuad(
    [hw, FLOOR_BOT_Y, hl],
    [hw, FLOOR_BOT_Y, -hl],
    [hw, yEdge, -hl],
    [hw, yEdge, hl],
    uvOf(hw, hl),
    uvOf(hw, -hl),
    uvOf(hw, -hl),
    uvOf(hw, hl)
  )

  // Front (+Z) and back (-Z) vertical ends
  for (let k = 0; k < 6; k++) {
    const x0 = xs[k]
    const x1 = xs[k + 1]
    pushFlatQuad(
      [x0, FLOOR_BOT_Y, hl],
      [x1, FLOOR_BOT_Y, hl],
      [x1, yOuterZ[k + 1], hl],
      [x0, yOuterZ[k], hl],
      uvOf(x0, hl),
      uvOf(x1, hl),
      uvOf(x1, hl),
      uvOf(x0, hl)
    )
    pushFlatQuad(
      [x1, FLOOR_BOT_Y, -hl],
      [x0, FLOOR_BOT_Y, -hl],
      [x0, yOuterZ[k], -hl],
      [x1, yOuterZ[k + 1], -hl],
      uvOf(x1, -hl),
      uvOf(x0, -hl),
      uvOf(x0, -hl),
      uvOf(x1, -hl)
    )
  }

  // Underside (-Y)
  pushFlatQuad(
    [-hw, FLOOR_BOT_Y, hl],
    [-hw, FLOOR_BOT_Y, -hl],
    [hw, FLOOR_BOT_Y, -hl],
    [hw, FLOOR_BOT_Y, hl],
    uvOf(-hw, hl),
    uvOf(-hw, -hl),
    uvOf(hw, -hl),
    uvOf(hw, hl)
  )

  const geo = new THREE.BufferGeometry()
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3))
  geo.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3))
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2))
  geo.setIndex(indices)
  geo.computeBoundingSphere()
  return geo
}

function createFloorTextures(specs: PlankSpec[]): {
  colorTex: THREE.CanvasTexture
  roughTex: THREE.CanvasTexture
} {
  const SIZE = 2048
  const STRIP_W = SIZE / 8

  const colorCanvas = document.createElement("canvas")
  colorCanvas.width = SIZE
  colorCanvas.height = SIZE
  const cCtx = colorCanvas.getContext("2d")

  const roughCanvas = document.createElement("canvas")
  roughCanvas.width = SIZE
  roughCanvas.height = SIZE
  const rCtx = roughCanvas.getContext("2d")

  if (cCtx && rCtx) {
    const rnd = makeRng(2607)
    const grainNoise = makeNoiseTile(128, 709, 90, 165)

    cCtx.fillStyle = "#261a12"
    cCtx.fillRect(0, 0, SIZE, SIZE)
    rCtx.fillStyle = "rgb(185,185,185)"
    rCtx.fillRect(0, 0, SIZE, SIZE)

    for (let idx = 0; idx < specs.length; idx++) {
      const sp = specs[idx]
      const px0 = sp.row * STRIP_W
      const py0 = Math.round(((sp.z0 + 3) / 6) * SIZE)
      const py1 = Math.round(((sp.z1 + 3) / 6) * SIZE)
      const ph = py1 - py0

      const hue = 22 + rnd() * 6
      const sat = 28 + rnd() * 10
      const baseL = 17.5 + rnd() * 7.5
      const baseRough = Math.round(162 + rnd() * 34)

      cCtx.save()
      cCtx.beginPath()
      cCtx.rect(px0, py0, STRIP_W, ph)
      cCtx.clip()

      rCtx.save()
      rCtx.beginPath()
      rCtx.rect(px0, py0, STRIP_W, ph)
      rCtx.clip()

      // Base plank tone with subtle heartwood/sapwood horizontal gradient
      const hGrad = cCtx.createLinearGradient(px0, py0, px0 + STRIP_W, py0)
      const shiftL = (rnd() - 0.5) * 4.2
      hGrad.addColorStop(0, `hsl(${hue}, ${sat}%, ${baseL - shiftL * 0.5}%)`)
      hGrad.addColorStop(0.45, `hsl(${hue + 1}, ${sat + 3}%, ${baseL + shiftL * 0.4}%)`)
      hGrad.addColorStop(1, `hsl(${hue - 1}, ${sat - 2}%, ${baseL - 1.2 + shiftL * 0.5}%)`)
      cCtx.fillStyle = hGrad
      cCtx.fillRect(px0, py0, STRIP_W, ph)

      // Subtle lengthwise tonal drift
      const vGrad = cCtx.createLinearGradient(px0, py0, px0, py1)
      vGrad.addColorStop(0, "rgba(18, 10, 5, 0.14)")
      vGrad.addColorStop(0.5, "rgba(80, 50, 28, 0.05)")
      vGrad.addColorStop(1, "rgba(15, 8, 4, 0.16)")
      cCtx.fillStyle = vGrad
      cCtx.fillRect(px0, py0, STRIP_W, ph)

      rCtx.fillStyle = `rgb(${baseRough},${baseRough},${baseRough})`
      rCtx.fillRect(px0, py0, STRIP_W, ph)

      // Cathedral grain arches (flat-sawn walnut figure)
      const arches = 1 + Math.floor(rnd() * 2)
      for (let a = 0; a < arches; a++) {
        const ax = px0 + STRIP_W * (0.18 + rnd() * 0.64)
        const ay = py0 + ph * (0.15 + rnd() * 0.7)
        const rings = 7 + Math.floor(rnd() * 7)
        for (let rg = 1; rg <= rings; rg++) {
          const rx = rg * (9 + rnd() * 5)
          const ry = rx * (3.6 + rnd() * 1.4)
          cCtx.strokeStyle = `hsla(${hue - 2}, ${sat + 4}%, ${baseL - 6.5}%, ${0.18 + rnd() * 0.16})`
          cCtx.lineWidth = 1.1 + rnd() * 2.1
          cCtx.beginPath()
          cCtx.ellipse(ax, ay, rx, ry, (rnd() - 0.5) * 0.05, 0, Math.PI * 2)
          cCtx.stroke()
        }
      }

      // Flowing longitudinal walnut grain lines
      const grainCount = 58 + Math.floor(rnd() * 20)
      for (let g = 0; g < grainCount; g++) {
        const gx = px0 + (g / grainCount) * STRIP_W + (rnd() - 0.5) * 5
        const isDark = rnd() < 0.72
        const lLine = isDark ? baseL - 5 - rnd() * 5.5 : baseL + 3.5 + rnd() * 4.5
        const alpha = isDark ? 0.22 + rnd() * 0.34 : 0.1 + rnd() * 0.18
        const lw = 0.7 + rnd() * 2.4

        const c1x = gx + (rnd() - 0.5) * 18
        const c2x = gx + (rnd() - 0.5) * 18
        const endX = gx + (rnd() - 0.5) * 8

        cCtx.strokeStyle = `hsla(${hue - 1}, ${sat + (isDark ? 3 : -2)}%, ${Math.max(4, lLine)}%, ${alpha})`
        cCtx.lineWidth = lw
        cCtx.beginPath()
        cCtx.moveTo(gx, py0)
        cCtx.bezierCurveTo(c1x, py0 + ph * 0.33, c2x, py0 + ph * 0.67, endX, py1)
        cCtx.stroke()

        // Grain pores slightly rougher on varnish
        if (isDark && g % 2 === 0) {
          const rv = Math.min(248, baseRough + 28 + Math.round(rnd() * 24))
          rCtx.strokeStyle = `rgba(${rv},${rv},${rv},0.35)`
          rCtx.lineWidth = lw * 0.9
          rCtx.beginPath()
          rCtx.moveTo(gx, py0)
          rCtx.bezierCurveTo(c1x, py0 + ph * 0.33, c2x, py0 + ph * 0.67, endX, py1)
          rCtx.stroke()
        }
      }

      // Fine dark walnut open pores
      const poreCount = Math.round(ph * 0.22)
      cCtx.fillStyle = "rgba(12, 7, 4, 0.32)"
      for (let p = 0; p < poreCount; p++) {
        const px = px0 + rnd() * STRIP_W
        const py = py0 + rnd() * ph
        const plen = 5 + rnd() * 14
        cCtx.fillRect(px, py, 1.1, plen)
      }

      // Natural walnut knots (0 to 2 per board)
      // nœuds retirés : vus de loin, ils faisaient des points noirs sur le parquet
      const knotCount = 0
      for (let k = 0; k < knotCount; k++) {
        const kx = px0 + 34 + rnd() * (STRIP_W - 68)
        const ky = py0 + 55 + rnd() * Math.max(40, ph - 110)
        const krx = 7 + rnd() * 9
        const kry = krx * (1.45 + rnd() * 0.7)

        // Outer halo around knot
        const kh = cCtx.createRadialGradient(kx, ky, krx * 0.4, kx, ky, kry * 1.9)
        kh.addColorStop(0, "rgba(18, 10, 5, 0.75)")
        kh.addColorStop(0.55, "rgba(32, 18, 9, 0.35)")
        kh.addColorStop(1, "rgba(32, 18, 9, 0)")
        cCtx.fillStyle = kh
        cCtx.beginPath()
        cCtx.ellipse(kx, ky, krx * 2.1, kry * 1.9, 0, 0, Math.PI * 2)
        cCtx.fill()

        // Knot concentric rings & dark core
        for (let r = 3; r >= 1; r--) {
          cCtx.strokeStyle = `rgba(14, 8, 4, ${0.42 + (3 - r) * 0.14})`
          cCtx.lineWidth = 1.5
          cCtx.beginPath()
          cCtx.ellipse(kx, ky, krx * (r * 0.38), kry * (r * 0.38), 0, 0, Math.PI * 2)
          cCtx.stroke()
        }
        cCtx.fillStyle = "rgba(12, 7, 4, 0.88)"
        cCtx.beginPath()
        cCtx.ellipse(kx, ky, krx * 0.42, kry * 0.42, 0, 0, Math.PI * 2)
        cCtx.fill()

        // Subtle dry check inside knot
        cCtx.strokeStyle = "rgba(6, 3, 2, 0.8)"
        cCtx.lineWidth = 1.1
        cCtx.beginPath()
        cCtx.moveTo(kx - krx * 0.35, ky - kry * 0.2)
        cCtx.lineTo(kx + krx * 0.32, ky + kry * 0.25)
        cCtx.stroke()

        // Resinous knot center slightly glossier, check rough
        const rk = rCtx.createRadialGradient(kx, ky, 1, kx, ky, kry * 1.4)
        rk.addColorStop(0, "rgba(130, 130, 130, 0.65)")
        rk.addColorStop(1, "rgba(185, 185, 185, 0)")
        rCtx.fillStyle = rk
        rCtx.beginPath()
        rCtx.ellipse(kx, ky, krx * 1.5, kry * 1.4, 0, 0, Math.PI * 2)
        rCtx.fill()
      }

      // Subtle mottled varnish variation per board
      for (let m = 0; m < 6; m++) {
        const mx = px0 + rnd() * STRIP_W
        const my = py0 + rnd() * ph
        const mr = 45 + rnd() * 90
        const worn = rnd() > 0.42
        const rv = worn ? 232 : 142
        const rg = rCtx.createRadialGradient(mx, my, 4, mx, my, mr)
        rg.addColorStop(0, `rgba(${rv},${rv},${rv},${0.22 + rnd() * 0.2})`)
        rg.addColorStop(1, `rgba(${rv},${rv},${rv},0)`)
        rCtx.fillStyle = rg
        rCtx.fillRect(mx - mr, my - mr, mr * 2, mr * 2)
      }

      // Edge bevel patina & dark groove shading
      const edgeL = cCtx.createLinearGradient(px0, 0, px0 + 14, 0)
      edgeL.addColorStop(0, "rgba(5, 3, 2, 0.72)")
      edgeL.addColorStop(0.35, "rgba(10, 6, 3, 0.32)")
      edgeL.addColorStop(1, "rgba(10, 6, 3, 0)")
      cCtx.fillStyle = edgeL
      cCtx.fillRect(px0, py0, 14, ph)

      const edgeR = cCtx.createLinearGradient(px0 + STRIP_W, 0, px0 + STRIP_W - 14, 0)
      edgeR.addColorStop(0, "rgba(5, 3, 2, 0.72)")
      edgeR.addColorStop(0.35, "rgba(10, 6, 3, 0.32)")
      edgeR.addColorStop(1, "rgba(10, 6, 3, 0)")
      cCtx.fillStyle = edgeR
      cCtx.fillRect(px0 + STRIP_W - 14, py0, 14, ph)

      const edgeT = cCtx.createLinearGradient(0, py0, 0, py0 + 10)
      edgeT.addColorStop(0, "rgba(6, 3, 2, 0.65)")
      edgeT.addColorStop(1, "rgba(6, 3, 2, 0)")
      cCtx.fillStyle = edgeT
      cCtx.fillRect(px0, py0, STRIP_W, 10)

      const edgeB = cCtx.createLinearGradient(0, py1, 0, py1 - 10)
      edgeB.addColorStop(0, "rgba(6, 3, 2, 0.65)")
      edgeB.addColorStop(1, "rgba(6, 3, 2, 0)")
      cCtx.fillStyle = edgeB
      cCtx.fillRect(px0, py1 - 10, STRIP_W, 10)

      // Matte grooves on roughness map
      rCtx.fillStyle = "rgba(246, 246, 246, 0.85)"
      rCtx.fillRect(px0, py0, 5, ph)
      rCtx.fillRect(px0 + STRIP_W - 5, py0, 5, ph)
      rCtx.fillRect(px0, py0, STRIP_W, 4)
      rCtx.fillRect(px0, py1 - 4, STRIP_W, 4)

      cCtx.restore()
      rCtx.restore()
    }

    // Room-wide traffic wear & subtle scuffed satin varnish zones (around desk chair & center walkway)
    const wearZones: [number, number, number, number][] = [
      [1150, 720, 420, 0.42], // overturned chair / desk work zone
      [920, 1280, 460, 0.32], // central room walkway
      [480, 960, 290, 0.25],  // filing cabinet foot traffic
      [1520, 1480, 320, 0.24], // forensic case area
    ]
    for (const [wx, wy, wr, strength] of wearZones) {
      const wg = rCtx.createRadialGradient(wx, wy, wr * 0.12, wx, wy, wr)
      wg.addColorStop(0, `rgba(245, 245, 245, ${strength})`)
      wg.addColorStop(0.65, `rgba(232, 232, 232, ${strength * 0.55})`)
      wg.addColorStop(1, "rgba(232, 232, 232, 0)")
      rCtx.fillStyle = wg
      rCtx.fillRect(wx - wr, wy - wr, wr * 2, wr * 2)

      const cg = cCtx.createRadialGradient(wx, wy, wr * 0.1, wx, wy, wr)
      cg.addColorStop(0, `rgba(110, 84, 62, ${strength * 0.14})`)
      cg.addColorStop(1, "rgba(110, 84, 62, 0)")
      cCtx.fillStyle = cg
      cCtx.fillRect(wx - wr, wy - wr, wr * 2, wr * 2)
    }

    // Scuff streaks, heel marks & fine varnish scratches across planks
    for (let s = 0; s < 140; s++) {
      const sx = rnd() * SIZE
      const sy = rnd() * SIZE
      const ang = rnd() * Math.PI * 2
      const len = 18 + rnd() * 75
      const curve = (rnd() - 0.5) * 26
      const ex = sx + Math.cos(ang) * len
      const ey = sy + Math.sin(ang) * len
      const mx = (sx + ex) * 0.5 - Math.sin(ang) * curve
      const my = (sy + ey) * 0.5 + Math.cos(ang) * curve
      const w = 1 + rnd() * 3.4

      // Pale dulled varnish scratch or dark rubber heel scuff
      const isHeel = rnd() < 0.34
      cCtx.strokeStyle = isHeel
        ? `rgba(12, 9, 7, ${0.14 + rnd() * 0.18})`
        : `rgba(138, 108, 82, ${0.06 + rnd() * 0.1})`
      cCtx.lineWidth = w
      cCtx.lineCap = "round"
      cCtx.beginPath()
      cCtx.moveTo(sx, sy)
      cCtx.quadraticCurveTo(mx, my, ex, ey)
      cCtx.stroke()

      rCtx.strokeStyle = `rgba(250, 250, 250, ${0.28 + rnd() * 0.36})`
      rCtx.lineWidth = w * 1.4
      rCtx.lineCap = "round"
      rCtx.beginPath()
      rCtx.moveTo(sx, sy)
      rCtx.quadraticCurveTo(mx, my, ex, ey)
      rCtx.stroke()
    }

    // Subtle micro-grain overlay on roughness so highlights break up organically
    rCtx.save()
    rCtx.globalAlpha = 0.08
    for (let ty = 0; ty < SIZE; ty += 256) {
      for (let tx = 0; tx < SIZE; tx += 256) {
        rCtx.drawImage(grainNoise, tx, ty, 256, 256)
      }
    }
    rCtx.restore()
  }

  const colorTex = new THREE.CanvasTexture(colorCanvas)
  colorTex.colorSpace = THREE.SRGBColorSpace
  colorTex.anisotropy = 4
  colorTex.needsUpdate = true

  const roughTex = new THREE.CanvasTexture(roughCanvas)
  roughTex.colorSpace = THREE.NoColorSpace
  roughTex.anisotropy = 4
  roughTex.needsUpdate = true

  return { colorTex, roughTex }
}

export function buildFloorBoards(): {
  boards: { geometry: THREE.BufferGeometry; x: number; z: number }[]
  material: THREE.MeshStandardMaterial
  dispose: () => void
} {
  const specs = buildPlankSpecs()
  const { colorTex, roughTex } = createFloorTextures(specs)
  const rnd = makeRng(912)

  const boards = specs.map((sp) => {
    const heightDrop = rnd() * 0.00028 // <= 0.28 mm random height variation
    const crown = 0.0001 + rnd() * 0.00006 // <= 0.16 mm crown (total <= 0.44 mm < 0.5 mm)
    return {
      geometry: buildBeveledPlankGeometry(sp, heightDrop, crown),
      x: sp.x,
      z: sp.z,
    }
  })

  const material = new THREE.MeshStandardMaterial({
    map: colorTex,
    roughnessMap: roughTex,
    roughness: 0.7,
    metalness: 0.04,
  })

  const dispose = () => {
    for (const b of boards) b.geometry.dispose()
    material.dispose()
    colorTex.dispose()
    roughTex.dispose()
  }

  return { boards, material, dispose }
}

/* ─── Shared Wall Architecture Helpers ────────────────────── */

function buildMouldingGeometry(
  profile: readonly [number, number][],
  length: number
): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape()
  profile.forEach(([zOut, y], i) => {
    if (i === 0) shape.moveTo(zOut, y)
    else shape.lineTo(zOut, y)
  })
  shape.closePath()
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: length,
    steps: 1,
    bevelEnabled: false,
  })
  // Rotate so X_shape (zOut) -> +Z, Y_shape -> +Y, Z_extrude [0..length] -> X [-length/2..length/2]
  geo.rotateY(-Math.PI / 2)
  geo.translate(length * 0.5, 0, 0)
  geo.computeVertexNormals()
  return geo
}

function buildSkirtingGeometry(length: number, protrusion = 0.02): THREE.ExtrudeGeometry {
  const p = protrusion
  const profile: [number, number][] = [
    [0, 0],
    [p, 0],
    [p, 0.011],
    [p * 0.94, 0.015],
    [p * 0.94, 0.078],
    [p * 0.82, 0.085],
    [p * 0.68, 0.094],
    [p * 0.76, 0.103],
    [p * 0.62, 0.112],
    [p * 0.18, 0.12],
    [0, 0.12],
  ]
  return buildMouldingGeometry(profile, length)
}

function buildCrownGeometry(length: number, protrusion = 0.026): THREE.ExtrudeGeometry {
  const p = protrusion
  const profile: [number, number][] = [
    [0, 3.136],
    [p * 0.24, 3.136],
    [p * 0.34, 3.144],
    [p * 0.44, 3.154],
    [p * 0.64, 3.168],
    [p * 0.88, 3.182],
    [p, 3.186],
    [p, 3.2],
    [0, 3.2],
  ]
  return buildMouldingGeometry(profile, length)
}

interface PlasterOptions {
  hue: number
  seed: number
  variant: "back" | "left"
}

function drawCrack(
  ctx: CanvasRenderingContext2D,
  rCtx: CanvasRenderingContext2D,
  pts: [number, number][],
  baseWidth: number,
  alpha: number
) {
  // fissures désactivées : de loin, elles se lisaient comme de longs traits sombres
  if (pts.length >= 0) return

  const trace = (c: CanvasRenderingContext2D, ox: number, oy: number) => {
    c.beginPath()
    pts.forEach(([x, y], i) => {
      if (i === 0) c.moveTo(x + ox, y + oy)
      else c.lineTo(x + ox, y + oy)
    })
  }
  ctx.lineCap = "round"
  ctx.lineJoin = "round"

  // Subtle grazed plaster lip highlight
  ctx.strokeStyle = `rgba(175, 192, 212, ${alpha * 0.24})`
  ctx.lineWidth = baseWidth * 0.9
  trace(ctx, 1.3, 0.7)
  ctx.stroke()

  // Dark hairline fissure
  ctx.strokeStyle = `rgba(9, 11, 15, ${alpha})`
  ctx.lineWidth = baseWidth
  trace(ctx, 0, 0)
  ctx.stroke()

  // Roughness crease (scaled 0.5x to roughness canvas)
  rCtx.save()
  rCtx.scale(0.5, 0.5)
  rCtx.strokeStyle = "rgba(250, 250, 250, 0.75)"
  rCtx.lineWidth = baseWidth * 2.2
  trace(rCtx, 0, 0)
  rCtx.stroke()
  rCtx.restore()
}

function createWallPlasterTextures({ hue, seed, variant }: PlasterOptions): {
  colorTex: THREE.CanvasTexture
  roughTex: THREE.CanvasTexture
} {
  const W = 2048
  const H = 1024
  const RW = 1024
  const RH = 512

  const colorCanvas = document.createElement("canvas")
  colorCanvas.width = W
  colorCanvas.height = H
  const ctx = colorCanvas.getContext("2d")

  const roughCanvas = document.createElement("canvas")
  roughCanvas.width = RW
  roughCanvas.height = RH
  const rCtx = roughCanvas.getContext("2d")

  if (ctx && rCtx) {
    const rnd = makeRng(seed)
    const microNoise = makeNoiseTile(256, seed + 131, 95, 160)

    const toX = (coord: number) =>
      variant === "back" ? ((coord + 3) / 6) * W : ((3 - coord) / 6) * W
    const toY = (wy: number) => (1 - wy / 3.2) * H

    // Window exclusion rect in LeftWall canvas coords: z in [-0.2, 1.4], y in [0.95, 2.35]
    const winX0 = variant === "left" ? toX(1.4) : -1
    const winX1 = variant === "left" ? toX(-0.2) : -1
    const winY0 = variant === "left" ? toY(2.35) : -1
    const winY1 = variant === "left" ? toY(0.95) : -1
    const inWindow = (cx: number, cy: number, pad = 28) =>
      variant === "left" &&
      cx >= winX0 - pad &&
      cx <= winX1 + pad &&
      cy >= winY0 - pad &&
      cy <= winY1 + pad

    // Base dark desaturated blue-grey painted plaster
    ctx.fillStyle = `hsl(${hue}, 12%, 22%)`
    ctx.fillRect(0, 0, W, H)

    rCtx.fillStyle = "rgb(228,228,228)"
    rCtx.fillRect(0, 0, RW, RH)

    // Large-scale soft plaster mottling
    for (let i = 0; i < 42; i++) {
      const mx = rnd() * W
      const my = rnd() * H
      const mr = 90 + rnd() * 240
      const lighter = rnd() > 0.52
      const lum = lighter ? 26 + rnd() * 4 : 15 + rnd() * 4
      const alpha = 0.045 + rnd() * 0.055
      const g = ctx.createRadialGradient(mx, my, 0, mx, my, mr)
      g.addColorStop(0, `hsla(${hue}, 11%, ${lum}%, ${alpha})`)
      g.addColorStop(1, `hsla(${hue}, 11%, ${lum}%, 0)`)
      ctx.fillStyle = g
      ctx.fillRect(mx - mr, my - mr, mr * 2, mr * 2)

      const rv = lighter ? 214 : 244
      const rg = rCtx.createRadialGradient(mx * 0.5, my * 0.5, 0, mx * 0.5, my * 0.5, mr * 0.5)
      rg.addColorStop(0, `rgba(${rv},${rv},${rv},0.28)`)
      rg.addColorStop(1, `rgba(${rv},${rv},${rv},0)`)
      rCtx.fillStyle = rg
      rCtx.fillRect((mx - mr) * 0.5, (my - mr) * 0.5, mr, mr)
    }

    // Subtle curved trowel sweeps
    for (let i = 0; i < 260; i++) {
      const tx = rnd() * W
      const ty = rnd() * H
      const rad = 55 + rnd() * 145
      const a0 = rnd() * Math.PI * 2
      const a1 = a0 + 0.55 + rnd() * 0.9
      const light = rnd() > 0.5
      ctx.strokeStyle = `hsla(${hue}, 10%, ${light ? 27 : 16}%, ${0.025 + rnd() * 0.035})`
      ctx.lineWidth = 10 + rnd() * 24
      ctx.lineCap = "round"
      ctx.beginPath()
      ctx.arc(tx, ty, rad, a0, a1)
      ctx.stroke()

      if (i % 2 === 0) {
        const rv = light ? 216 : 242
        rCtx.strokeStyle = `rgba(${rv},${rv},${rv},0.16)`
        rCtx.lineWidth = 6 + rnd() * 12
        rCtx.lineCap = "round"
        rCtx.beginPath()
        rCtx.arc(tx * 0.5, ty * 0.5, rad * 0.5, a0, a1)
        rCtx.stroke()
      }
    }

    // Fine plaster stipple & micro-grit
    ctx.save()
    ctx.globalAlpha = 0.075
    for (let y = 0; y < H; y += 256) {
      for (let x = 0; x < W; x += 256) {
        ctx.drawImage(microNoise, x, y, 256, 256)
      }
    }
    ctx.restore()

    rCtx.save()
    rCtx.globalAlpha = 0.14
    for (let y = 0; y < RH; y += 128) {
      for (let x = 0; x < RW; x += 128) {
        rCtx.drawImage(microNoise, x, y, 128, 128)
      }
    }
    rCtx.restore()

    // Slight floor grime & baseboard dust band rising from y = 0..0.62 m
    const grimeTopY = toY(0.62)
    const grimeGrad = ctx.createLinearGradient(0, H, 0, grimeTopY)
    grimeGrad.addColorStop(0, "rgba(10, 11, 13, 0.42)")
    grimeGrad.addColorStop(0.28, "rgba(14, 15, 18, 0.24)")
    grimeGrad.addColorStop(0.65, "rgba(18, 19, 22, 0.08)")
    grimeGrad.addColorStop(1, "rgba(18, 19, 22, 0)")
    ctx.fillStyle = grimeGrad
    ctx.fillRect(0, grimeTopY, W, H - grimeTopY)

    for (let i = 0; i < 34; i++) {
      const gx = rnd() * W
      const gy = toY(0.12 + rnd() * 0.28)
      const gr = 26 + rnd() * 72
      const g = ctx.createRadialGradient(gx, gy, 0, gx, gy, gr)
      g.addColorStop(0, `rgba(14, 13, 12, ${0.06 + rnd() * 0.08})`)
      g.addColorStop(1, "rgba(14, 13, 12, 0)")
      ctx.fillStyle = g
      ctx.fillRect(gx - gr, gy - gr, gr * 2, gr * 2)
    }

    const rGrimeGrad = rCtx.createLinearGradient(0, RH, 0, grimeTopY * 0.5)
    rGrimeGrad.addColorStop(0, "rgba(252, 252, 252, 0.55)")
    rGrimeGrad.addColorStop(1, "rgba(252, 252, 252, 0)")
    rCtx.fillStyle = rGrimeGrad
    rCtx.fillRect(0, grimeTopY * 0.5, RW, RH - grimeTopY * 0.5)

    // Soft ambient shadow just beneath crown moulding
    const topShadow = ctx.createLinearGradient(0, 0, 0, toY(2.96))
    topShadow.addColorStop(0, "rgba(8, 10, 14, 0.34)")
    topShadow.addColorStop(1, "rgba(8, 10, 14, 0)")
    ctx.fillStyle = topShadow
    ctx.fillRect(0, 0, W, toY(2.96))

    if (variant === "back") {
      // 1. Faint water stain near top right (around x = 2.55, y = 2.86, clear of clock at x = 2.1, y = 2.45)
      const stX = toX(2.58)
      const stY = toY(2.86)
      const lobes: [number, number, number, number][] = [
        [0, 0, 138, 92],
        [-72, 16, 86, 60],
        [68, -10, 96, 68],
        [24, 58, 72, 52],
        [-28, -36, 92, 48],
      ]
      for (const [dx, dy, rx, ry] of lobes) {
        const sg = ctx.createRadialGradient(stX + dx, stY + dy, rx * 0.15, stX + dx, stY + dy, rx)
        sg.addColorStop(0, "rgba(26, 28, 28, 0.2)")
        sg.addColorStop(0.72, "rgba(42, 39, 32, 0.14)")
        sg.addColorStop(0.92, "rgba(68, 56, 40, 0.22)")
        sg.addColorStop(1, "rgba(68, 56, 40, 0)")
        ctx.save()
        ctx.translate(stX + dx, stY + dy)
        ctx.scale(1, ry / rx)
        ctx.fillStyle = sg
        ctx.beginPath()
        ctx.arc(0, 0, rx, 0, Math.PI * 2)
        ctx.fill()
        ctx.restore()
      }
      // Subtle mineral tide-mark outline
      ctx.strokeStyle = "rgba(74, 62, 46, 0.22)"
      ctx.lineWidth = 4
      ctx.beginPath()
      ctx.moveTo(stX - 145, stY - 24)
      ctx.bezierCurveTo(stX - 125, stY + 72, stX - 25, stY + 98, stX + 36, stY + 102)
      ctx.bezierCurveTo(stX + 98, stY + 95, stX + 148, stY + 46, stX + 152, stY - 38)
      ctx.stroke()

      // Faint vertical damp streaks descending from crown
      for (const [sxOff, sLen] of [
        [-42, 135],
        [18, 165],
        [74, 118],
      ] as const) {
        const dx = stX + sxOff
        const y0 = toY(3.13)
        const dg = ctx.createLinearGradient(dx, y0, dx, y0 + sLen)
        dg.addColorStop(0, "rgba(24, 24, 22, 0.26)")
        dg.addColorStop(0.65, "rgba(44, 39, 32, 0.12)")
        dg.addColorStop(1, "rgba(44, 39, 32, 0)")
        ctx.strokeStyle = dg
        ctx.lineWidth = 3.5
        ctx.beginPath()
        ctx.moveTo(dx, y0)
        ctx.quadraticCurveTo(dx + (sxOff > 0 ? 4 : -3), y0 + sLen * 0.5, dx + 1, y0 + sLen)
        ctx.stroke()
      }

      // Slightly smoother damp sheen in stain center on roughness map
      const rStain = rCtx.createRadialGradient(stX * 0.5, stY * 0.5, 8, stX * 0.5, stY * 0.5, 80)
      rStain.addColorStop(0, "rgba(182, 182, 182, 0.45)")
      rStain.addColorStop(0.8, "rgba(242, 242, 242, 0.3)")
      rStain.addColorStop(1, "rgba(228, 228, 228, 0)")
      rCtx.fillStyle = rStain
      rCtx.fillRect(stX * 0.5 - 85, stY * 0.5 - 85, 170, 170)

      // 2. Hairline plaster crack between board and clock (x ~ 1.24 -> 0.92, y ~ 3.08 -> 1.54)
      const mainCrack: [number, number][] = []
      let cx = toX(1.26)
      let cy = toY(3.08)
      const crackEndY = toY(1.52)
      const steps = 28
      for (let i = 0; i <= steps; i++) {
        mainCrack.push([cx, cy])
        cx += -3.8 + (rnd() - 0.46) * 11
        cy += (crackEndY - toY(3.08)) / steps + (rnd() - 0.5) * 4
      }
      drawCrack(ctx, rCtx, mainCrack, 1.75, 0.62)

      // Branching hairline fork
      const forkStart = mainCrack[10]
      const forkA: [number, number][] = [forkStart]
      let fx = forkStart[0]
      let fy = forkStart[1]
      for (let i = 0; i < 8; i++) {
        fx += 6 + rnd() * 8
        fy += 11 + rnd() * 9
        forkA.push([fx, fy])
      }
      drawCrack(ctx, rCtx, forkA, 1.05, 0.44)

      const forkStartB = mainCrack[18]
      const forkB: [number, number][] = [forkStartB]
      fx = forkStartB[0]
      fy = forkStartB[1]
      for (let i = 0; i < 6; i++) {
        fx -= 6 + rnd() * 7
        fy += 9 + rnd() * 8
        forkB.push([fx, fy])
      }
      drawCrack(ctx, rCtx, forkB, 0.95, 0.38)

      // Subtle hand-smudge halo around light switch at (2.75, 1.1)
      const swX = toX(2.75)
      const swY = toY(1.1)
      const swG = ctx.createRadialGradient(swX - 6, swY + 4, 10, swX - 6, swY + 4, 58)
      swG.addColorStop(0, "rgba(12, 13, 16, 0.22)")
      swG.addColorStop(1, "rgba(12, 13, 16, 0)")
      ctx.fillStyle = swG
      ctx.fillRect(swX - 66, swY - 54, 120, 116)
    } else {
      // LeftWall: keep window area (z in [-0.2, 1.4], y in [0.95, 2.35]) plain clean plaster;
      // place one delicate hairline crack well away from window near z = -2.15
      const startX = toX(-2.15)
      const startY = toY(2.96)
      const pts: [number, number][] = []
      let cx = startX
      let cy = startY
      for (let i = 0; i <= 18; i++) {
        if (!inWindow(cx, cy, 40)) pts.push([cx, cy])
        cx += 2.2 + (rnd() - 0.5) * 9
        cy += 16 + rnd() * 8
      }
      if (pts.length > 2) drawCrack(ctx, rCtx, pts, 1.35, 0.45)
    }
  }

  const colorTex = new THREE.CanvasTexture(colorCanvas)
  colorTex.colorSpace = THREE.SRGBColorSpace
  colorTex.anisotropy = 4
  colorTex.needsUpdate = true

  const roughTex = new THREE.CanvasTexture(roughCanvas)
  roughTex.colorSpace = THREE.NoColorSpace
  roughTex.anisotropy = 4
  roughTex.needsUpdate = true

  return { colorTex, roughTex }
}

interface OutletAssets {
  plateGeo: THREE.BoxGeometry
  bevelGeo: THREE.BoxGeometry
  wellRimGeo: THREE.CylinderGeometry
  wellFloorGeo: THREE.CircleGeometry
  pinHoleGeo: THREE.CylinderGeometry
  earthPinGeo: THREE.CylinderGeometry
  screwGeo: THREE.CylinderGeometry
  plasticMat: THREE.MeshStandardMaterial
  plasticTrimMat: THREE.MeshStandardMaterial
  darkRecessMat: THREE.MeshStandardMaterial
  brassMat: THREE.MeshStandardMaterial
  dispose: () => void
}

function createOutletAssets(): OutletAssets {
  const plateGeo = new THREE.BoxGeometry(0.082, 0.082, 0.008)
  const bevelGeo = new THREE.BoxGeometry(0.086, 0.086, 0.003)
  const wellRimGeo = new THREE.CylinderGeometry(0.023, 0.024, 0.004, 18)
  const wellFloorGeo = new THREE.CircleGeometry(0.0195, 18)
  const pinHoleGeo = new THREE.CylinderGeometry(0.0026, 0.0026, 0.002, 10)
  const earthPinGeo = new THREE.CylinderGeometry(0.0022, 0.0022, 0.012, 10)
  const screwGeo = new THREE.CylinderGeometry(0.0018, 0.0018, 0.002, 8)

  const plasticMat = new THREE.MeshStandardMaterial({
    color: "#c6c1b4",
    roughness: 0.46,
    metalness: 0.04,
  })
  const plasticTrimMat = new THREE.MeshStandardMaterial({
    color: "#9d988c",
    roughness: 0.56,
    metalness: 0.04,
  })
  const darkRecessMat = new THREE.MeshStandardMaterial({
    color: "#16181c",
    roughness: 0.88,
    metalness: 0.08,
  })
  const brassMat = new THREE.MeshStandardMaterial({
    color: "#b89c5e",
    roughness: 0.34,
    metalness: 0.82,
  })

  return {
    plateGeo,
    bevelGeo,
    wellRimGeo,
    wellFloorGeo,
    pinHoleGeo,
    earthPinGeo,
    screwGeo,
    plasticMat,
    plasticTrimMat,
    darkRecessMat,
    brassMat,
    dispose: () => {
      plateGeo.dispose()
      bevelGeo.dispose()
      wellRimGeo.dispose()
      wellFloorGeo.dispose()
      pinHoleGeo.dispose()
      earthPinGeo.dispose()
      screwGeo.dispose()
      plasticMat.dispose()
      plasticTrimMat.dispose()
      darkRecessMat.dispose()
      brassMat.dispose()
    },
  }
}

function WallOutlet({
  assets,
  position,
  rotation,
  castShadow,
}: {
  assets: OutletAssets
  position: [number, number, number]
  rotation?: [number, number, number]
  castShadow: boolean
}) {
  return (
    <group position={position} rotation={rotation}>
      <mesh
        geometry={assets.bevelGeo}
        material={assets.plasticTrimMat}
        position={[0, 0, 0.0015]}
        castShadow={castShadow}
        receiveShadow
      />
      <mesh
        geometry={assets.plateGeo}
        material={assets.plasticMat}
        position={[0, 0, 0.005]}
        castShadow={castShadow}
        receiveShadow
      />
      <mesh
        geometry={assets.wellRimGeo}
        material={assets.plasticTrimMat}
        position={[0, 0, 0.0085]}
        rotation={[Math.PI / 2, 0, 0]}
        receiveShadow
      />
      <mesh
        geometry={assets.wellFloorGeo}
        material={assets.darkRecessMat}
        position={[0, 0, 0.0106]}
        receiveShadow
      />
      <mesh
        geometry={assets.pinHoleGeo}
        material={assets.darkRecessMat}
        position={[-0.0095, 0, 0.0108]}
        rotation={[Math.PI / 2, 0, 0]}
      />
      <mesh
        geometry={assets.pinHoleGeo}
        material={assets.darkRecessMat}
        position={[0.0095, 0, 0.0108]}
        rotation={[Math.PI / 2, 0, 0]}
      />
      {/* French Type-E grounding pin */}
      <mesh
        geometry={assets.earthPinGeo}
        material={assets.brassMat}
        position={[0, 0.0105, 0.0125]}
        rotation={[Math.PI / 2, 0, 0]}
      />
      <mesh
        geometry={assets.screwGeo}
        material={assets.brassMat}
        position={[0, -0.029, 0.009]}
        rotation={[Math.PI / 2, 0, 0]}
      />
      <mesh
        geometry={assets.screwGeo}
        material={assets.brassMat}
        position={[0, 0.029, 0.009]}
        rotation={[Math.PI / 2, 0, 0]}
      />
    </group>
  )
}

/* ─── BackWall ────────────────────────────────────────────── */

export function BackWall() {
  const res = useMemo(() => {
    const { colorTex, roughTex } = createWallPlasterTextures({
      hue: 215,
      seed: 1121,
      variant: "back",
    })
    const outlet = createOutletAssets()

    const wallGeo = new THREE.BoxGeometry(6, 3.2, 0.12)
    const skirtingGeo = buildSkirtingGeometry(6, 0.02)
    const crownGeo = buildCrownGeometry(6, 0.026)

    // Light switch geometries (x = 2.75, y = 1.1)
    const swBaseGeo = new THREE.BoxGeometry(0.086, 0.086, 0.003)
    const swPlateGeo = new THREE.BoxGeometry(0.082, 0.082, 0.008)
    const swRecessGeo = new THREE.BoxGeometry(0.052, 0.052, 0.003)
    const swRockerGeo = new THREE.BoxGeometry(0.046, 0.046, 0.009)

    // Picture nail & tiny hook at (0.4, 2.1)
    const holeGeo = new THREE.CircleGeometry(0.0042, 12)
    const nailShaftGeo = new THREE.CylinderGeometry(0.0012, 0.001, 0.015, 8)
    const nailHeadGeo = new THREE.CylinderGeometry(0.003, 0.003, 0.0015, 10)
    const hookBodyGeo = new THREE.BoxGeometry(0.006, 0.014, 0.002)

    const frontMat = new THREE.MeshStandardMaterial({
      map: colorTex,
      roughnessMap: roughTex,
      roughness: 0.92,
      metalness: 0.02,
    })
    const edgeMat = new THREE.MeshStandardMaterial({
      color: "#1a1f28",
      roughness: 0.92,
      metalness: 0.02,
    })
    const wallMats: THREE.MeshStandardMaterial[] = [
      edgeMat,
      edgeMat,
      edgeMat,
      edgeMat,
      frontMat,
      edgeMat,
    ]
    const skirtingMat = new THREE.MeshStandardMaterial({
      color: "#0e0f12",
      roughness: 0.56,
      metalness: 0.06,
    })
    const crownMat = new THREE.MeshStandardMaterial({
      color: "#151922",
      roughness: 0.64,
      metalness: 0.04,
    })
    const holeMat = new THREE.MeshStandardMaterial({
      color: "#0b0c10",
      roughness: 0.96,
      metalness: 0.0,
    })
    const nailMat = new THREE.MeshStandardMaterial({
      color: "#8f856e",
      roughness: 0.42,
      metalness: 0.78,
    })

    const dispose = () => {
      wallGeo.dispose()
      skirtingGeo.dispose()
      crownGeo.dispose()
      swBaseGeo.dispose()
      swPlateGeo.dispose()
      swRecessGeo.dispose()
      swRockerGeo.dispose()
      holeGeo.dispose()
      nailShaftGeo.dispose()
      nailHeadGeo.dispose()
      hookBodyGeo.dispose()
      frontMat.dispose()
      edgeMat.dispose()
      skirtingMat.dispose()
      crownMat.dispose()
      holeMat.dispose()
      nailMat.dispose()
      colorTex.dispose()
      roughTex.dispose()
      outlet.dispose()
    }

    return {
      wallGeo,
      skirtingGeo,
      crownGeo,
      swBaseGeo,
      swPlateGeo,
      swRecessGeo,
      swRockerGeo,
      holeGeo,
      nailShaftGeo,
      nailHeadGeo,
      hookBodyGeo,
      wallMats,
      skirtingMat,
      crownMat,
      holeMat,
      nailMat,
      outlet,
      dispose,
    }
  }, [])

  useEffect(() => () => res.dispose(), [res])

  return (
    <group>
      {/* Main plaster wall slab: inner face z = 0, thickness to z = -0.12 */}
      <mesh
        geometry={res.wallGeo}
        material={res.wallMats}
        position={[0, 1.6, -0.06]}
        castShadow
        receiveShadow
      />

      {/* Profiled wooden skirting board (0.12 high, #0e0f12, protruding to z = 0.02) */}
      <mesh
        geometry={res.skirtingGeo}
        material={res.skirtingMat}
        castShadow
        receiveShadow
      />

      {/* Thin crown moulding along top (protruding to z = 0.026 <= 0.03) */}
      <mesh
        geometry={res.crownGeo}
        material={res.crownMat}
        castShadow
        receiveShadow
      />

      {/* Electrical outlet at x = 0.2, y = 0.3 */}
      <WallOutlet assets={res.outlet} position={[0.2, 0.3, 0]} castShadow />

      {/* Light switch at x = 2.75, y = 1.1 */}
      <group position={[2.75, 1.1, 0]}>
        <mesh
          geometry={res.swBaseGeo}
          material={res.outlet.plasticTrimMat}
          position={[0, 0, 0.0015]}
          castShadow
          receiveShadow
        />
        <mesh
          geometry={res.swPlateGeo}
          material={res.outlet.plasticMat}
          position={[0, 0, 0.005]}
          castShadow
          receiveShadow
        />
        <mesh
          geometry={res.swRecessGeo}
          material={res.outlet.darkRecessMat}
          position={[0, 0, 0.0082]}
          receiveShadow
        />
        <mesh
          geometry={res.swRockerGeo}
          material={res.outlet.plasticMat}
          position={[0, 0, 0.0115]}
          rotation={[0.16, 0, 0]}
          castShadow
          receiveShadow
        />
      </group>

    </group>
  )
}

/* ─── LeftWall ────────────────────────────────────────────── */

/* Mur de la fenêtre percé à l'endroit de la vitre (on voit la rue au travers) :
   quatre blocs autour de l'ouverture, textures placées comme sur le mur plein.
   Repère du mur : centré en y (posé à 1,6 m), z de -3 à 3. */
const WIN_OPENING = { z0: -0.09, z1: 1.29, y0: 1.085 - 1.6, y1: 2.215 - 1.6 }
function buildHoledWall(): THREE.BufferGeometry[] {
  const T = 0.12
  const H = 3.2
  const W = 6
  // correspondance position → uv de chaque face du mur plein, reprise sur les blocs
  const full = new THREE.BoxGeometry(T, H, W)
  const fit = (axis: "y" | "z", comp: 0 | 1, face: number) => {
    const g = full.groups[face]
    const pos = full.attributes.position
    const uv = full.attributes.uv
    const idx = full.index!
    const a = idx.getX(g.start)
    const b = idx.getX(g.start + 1)
    const pa = axis === "y" ? pos.getY(a) : pos.getZ(a)
    const pb = axis === "y" ? pos.getY(b) : pos.getZ(b)
    const ua = comp === 0 ? uv.getX(a) : uv.getY(a)
    const ub = comp === 0 ? uv.getX(b) : uv.getY(b)
    if (Math.abs(pb - pa) < 1e-6) return null
    const k = (ub - ua) / (pb - pa)
    return (v: number) => ua + (v - pa) * k
  }
  const maps = [0, 1].map((face) => ({
    u: fit("z", 0, face) ?? fit("y", 0, face)!,
    uAxis: fit("z", 0, face) ? ("z" as const) : ("y" as const),
    v: fit("y", 1, face) ?? fit("z", 1, face)!,
    vAxis: fit("y", 1, face) ? ("y" as const) : ("z" as const),
  }))
  full.dispose()
  const { z0, z1, y0, y1 } = WIN_OPENING
  const blocks: [number, number, number, number][] = [
    [-W / 2, z0, -H / 2, H / 2], // à gauche de la fenêtre (vu de la pièce : z négatifs)
    [z1, W / 2, -H / 2, H / 2],
    [z0, z1, -H / 2, y0], // allège
    [z0, z1, y1, H / 2], // linteau
  ]
  return blocks.map(([za, zb, ya, yb]) => {
    const g = new THREE.BoxGeometry(T, yb - ya, zb - za).translate(0, (ya + yb) / 2, (za + zb) / 2)
    const pos = g.attributes.position
    const uv = g.attributes.uv
    // faces intérieure (+x) et extérieure (-x) : même placement que le mur plein
    for (let f = 0; f < 2; f++) {
      const grp = g.groups[f]
      const m = maps[f]
      for (let i = grp.start; i < grp.start + grp.count; i++) {
        const vi = g.index!.getX(i)
        const pu = m.uAxis === "z" ? pos.getZ(vi) : pos.getY(vi)
        const pv = m.vAxis === "y" ? pos.getY(vi) : pos.getZ(vi)
        uv.setXY(vi, m.u(pu), m.v(pv))
      }
    }
    uv.needsUpdate = true
    return g
  })
}

export function LeftWall() {
  const res = useMemo(() => {
    const { colorTex, roughTex } = createWallPlasterTextures({
      hue: 205,
      seed: 2059,
      variant: "left",
    })
    const outlet = createOutletAssets()

    const wallGeos = buildHoledWall()
    // Offset by 0.2 mm vs BackWall trim to prevent corner z-fighting at (-3, y, -3)
    const skirtingGeo = buildSkirtingGeometry(6, 0.0198)
    const crownGeo = buildCrownGeometry(6, 0.0258)

    const frontMat = new THREE.MeshStandardMaterial({
      map: colorTex,
      roughnessMap: roughTex,
      roughness: 0.92,
      metalness: 0.02,
    })
    const edgeMat = new THREE.MeshStandardMaterial({
      color: "#181e26",
      roughness: 0.92,
      metalness: 0.02,
    })
    // Material index 0 is the +X face (room-facing inner surface of LeftWall)
    const wallMats: THREE.MeshStandardMaterial[] = [
      frontMat,
      edgeMat,
      edgeMat,
      edgeMat,
      edgeMat,
      edgeMat,
    ]
    const skirtingMat = new THREE.MeshStandardMaterial({
      color: "#0e0f12",
      roughness: 0.56,
      metalness: 0.06,
    })
    const crownMat = new THREE.MeshStandardMaterial({
      color: "#141921",
      roughness: 0.64,
      metalness: 0.04,
    })

    const dispose = () => {
      wallGeos.forEach((g) => g.dispose())
      skirtingGeo.dispose()
      crownGeo.dispose()
      frontMat.dispose()
      edgeMat.dispose()
      skirtingMat.dispose()
      crownMat.dispose()
      colorTex.dispose()
      roughTex.dispose()
      outlet.dispose()
    }

    return {
      wallGeos,
      skirtingGeo,
      crownGeo,
      wallMats,
      skirtingMat,
      crownMat,
      outlet,
      dispose,
    }
  }, [])

  useEffect(() => () => res.dispose(), [res])

  return (
    <group>
      {/* Main plaster wall slab: inner face x = 0, thickness to x = -0.12, castShadow FALSE */}
      {res.wallGeos.map((g, i) => (
        <mesh key={i} geometry={g} material={res.wallMats} position={[-0.06, 1.6, 0]} castShadow={false} receiveShadow />
      ))}

      {/* Profiled wooden skirting board along bottom (protruding to x ~ 0.02) */}
      <mesh
        geometry={res.skirtingGeo}
        material={res.skirtingMat}
        rotation={[0, Math.PI / 2, 0]}
        castShadow={false}
        receiveShadow
      />

      {/* Thin crown moulding along top (protruding to x ~ 0.026 <= 0.03) */}
      <mesh
        geometry={res.crownGeo}
        material={res.crownMat}
        rotation={[0, Math.PI / 2, 0]}
        castShadow={false}
        receiveShadow
      />

      {/* Electrical outlet at z = -2.4, y = 0.3 (clear of window & furniture) */}
      <WallOutlet
        assets={res.outlet}
        position={[0, 0.3, -2.4]}
        rotation={[0, Math.PI / 2, 0]}
        castShadow={false}
      />
    </group>
  )
}
