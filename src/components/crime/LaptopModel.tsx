/* Portable de l'analyste, modélisé avec Gemini : base (clavier, pavé, ports) et couvercle (l'écran reste dans Laptop). */
import { useEffect, useMemo, useRef } from "react"
import * as THREE from "three"

interface KeySpec {
  cx: number
  cz: number
  w: number
  d: number
  label: string
  subLabel?: string
  small?: boolean
  homing?: boolean
}

function createRoundedRectShape(
  width: number,
  height: number,
  radius: number,
  cx = 0,
  cy = 0,
  frontNotchDepth = 0,
  frontNotchHalfW = 0.046
): THREE.Shape {
  const s = new THREE.Shape()
  const x0 = cx - width / 2
  const x1 = cx + width / 2
  const y0 = cy - height / 2
  const y1 = cy + height / 2
  const r = Math.min(radius, width / 2, height / 2)

  s.moveTo(x0 + r, y0)
  if (frontNotchDepth > 0) {
    const nw = frontNotchHalfW
    const flatHalf = nw * 0.62
    s.lineTo(cx - nw, y0)
    s.bezierCurveTo(
      cx - nw * 0.82,
      y0,
      cx - nw * 0.78,
      y0 + frontNotchDepth,
      cx - flatHalf,
      y0 + frontNotchDepth
    )
    s.lineTo(cx + flatHalf, y0 + frontNotchDepth)
    s.bezierCurveTo(
      cx + nw * 0.78,
      y0 + frontNotchDepth,
      cx + nw * 0.82,
      y0,
      cx + nw,
      y0
    )
  }
  s.lineTo(x1 - r, y0)
  s.absarc(x1 - r, y0 + r, r, -Math.PI / 2, 0, false)
  s.lineTo(x1, y1 - r)
  s.absarc(x1 - r, y1 - r, r, 0, Math.PI / 2, false)
  s.lineTo(x0 + r, y1)
  s.absarc(x0 + r, y1 - r, r, Math.PI / 2, Math.PI, false)
  s.lineTo(x0, y0 + r)
  s.absarc(x0 + r, y0 + r, r, Math.PI, Math.PI * 1.5, false)
  s.closePath()
  return s
}

function createRoundedRectHole(
  width: number,
  height: number,
  radius: number,
  cx = 0,
  cy = 0
): THREE.Path {
  const p = new THREE.Path()
  const x0 = cx - width / 2
  const x1 = cx + width / 2
  const y0 = cy - height / 2
  const y1 = cy + height / 2
  const r = Math.min(radius, width / 2, height / 2)

  p.moveTo(x0 + r, y0)
  p.absarc(x0 + r, y0 + r, r, -Math.PI / 2, -Math.PI, true)
  p.lineTo(x0, y1 - r)
  p.absarc(x0 + r, y1 - r, r, Math.PI, Math.PI / 2, true)
  p.lineTo(x1 - r, y1)
  p.absarc(x1 - r, y1 - r, r, Math.PI / 2, 0, true)
  p.lineTo(x1, y0 + r)
  p.absarc(x1 - r, y0 + r, r, 0, -Math.PI / 2, true)
  p.closePath()
  return p
}

function createHollowFrameGeo(
  outerW: number,
  outerH: number,
  outerR: number,
  innerW: number,
  innerH: number,
  innerR: number,
  depth: number
): THREE.ExtrudeGeometry {
  const shape = createRoundedRectShape(outerW, outerH, outerR)
  shape.holes.push(createRoundedRectHole(innerW, innerH, innerR))
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: false,
    curveSegments: 12,
  })
  geo.rotateY(Math.PI / 2)
  return geo
}

function createTaperedKeycapGeo(): THREE.BufferGeometry {
  const tx = 0.47
  const tz = 0.43
  const b0: [number, number, number] = [-0.5, 0, 0.5]
  const b1: [number, number, number] = [0.5, 0, 0.5]
  const b2: [number, number, number] = [0.5, 0, -0.5]
  const b3: [number, number, number] = [-0.5, 0, -0.5]
  const t0: [number, number, number] = [-tx, 1, tz]
  const t1: [number, number, number] = [tx, 1, tz]
  const t2: [number, number, number] = [tx, 1, -tz]
  const t3: [number, number, number] = [-tx, 1, -tz]

  const pos: number[] = []
  const pushTri = (
    a: [number, number, number],
    b: [number, number, number],
    c: [number, number, number]
  ) => {
    pos.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2])
  }

  // Top (+Y)
  pushTri(t0, t1, t2)
  pushTri(t0, t2, t3)
  // Front (+Z)
  pushTri(b0, b1, t1)
  pushTri(b0, t1, t0)
  // Back (-Z)
  pushTri(b2, b3, t3)
  pushTri(b2, t3, t2)
  // Right (+X)
  pushTri(b1, b2, t2)
  pushTri(b1, t2, t1)
  // Left (-X)
  pushTri(b3, b0, t0)
  pushTri(b3, t0, t3)
  // Bottom (-Y)
  pushTri(b3, b2, b1)
  pushTri(b3, b1, b0)

  const geo = new THREE.BufferGeometry()
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3))
  geo.computeVertexNormals()
  return geo
}

function buildKeyboardLayout(): { keys: KeySpec[]; powerKey: KeySpec } {
  const keysLeft = -0.263
  const keysWidth = 0.526
  const unit = keysWidth / 15
  const gap = 0.003

  const keys: KeySpec[] = []
  const addRow = (
    cz: number,
    depth: number,
    items: Array<{ u: number; label: string; sub?: string; small?: boolean; homing?: boolean }>
  ) => {
    let cursor = keysLeft
    for (const item of items) {
      const span = item.u * unit
      keys.push({
        cx: cursor + span / 2,
        cz,
        w: span - gap,
        d: depth,
        label: item.label,
        subLabel: item.sub,
        small: item.small,
        homing: item.homing,
      })
      cursor += span
    }
  }

  // Row 0: Function row (last 1.0u reserved for dedicated Power key)
  addRow(-0.123, 0.021, [
    { u: 1.25, label: "esc", small: true },
    { u: 1, label: "F1", small: true },
    { u: 1, label: "F2", small: true },
    { u: 1, label: "F3", small: true },
    { u: 1, label: "F4", small: true },
    { u: 1, label: "F5", small: true },
    { u: 1, label: "F6", small: true },
    { u: 1, label: "F7", small: true },
    { u: 1, label: "F8", small: true },
    { u: 1, label: "F9", small: true },
    { u: 1, label: "F10", small: true },
    { u: 1, label: "F11", small: true },
    { u: 1, label: "F12", small: true },
    { u: 0.75, label: "ins", small: true },
  ])

  const powerKey: KeySpec = {
    cx: keysLeft + 14.5 * unit,
    cz: -0.123,
    w: unit - gap,
    d: 0.021,
    label: "",
  }

  // Row 1: Numbers
  addRow(-0.094, 0.029, [
    { u: 1, label: "`", sub: "~" },
    { u: 1, label: "1", sub: "!" },
    { u: 1, label: "2", sub: "@" },
    { u: 1, label: "3", sub: "#" },
    { u: 1, label: "4", sub: "$" },
    { u: 1, label: "5", sub: "%" },
    { u: 1, label: "6", sub: "^" },
    { u: 1, label: "7", sub: "&" },
    { u: 1, label: "8", sub: "*" },
    { u: 1, label: "9", sub: "(" },
    { u: 1, label: "0", sub: ")" },
    { u: 1, label: "-", sub: "_" },
    { u: 1, label: "=", sub: "+" },
    { u: 2, label: "delete", small: true },
  ])

  // Row 2: QWERTY
  addRow(-0.0615, 0.029, [
    { u: 1.5, label: "tab", small: true },
    { u: 1, label: "Q" },
    { u: 1, label: "W" },
    { u: 1, label: "E" },
    { u: 1, label: "R" },
    { u: 1, label: "T" },
    { u: 1, label: "Y" },
    { u: 1, label: "U" },
    { u: 1, label: "I" },
    { u: 1, label: "O" },
    { u: 1, label: "P" },
    { u: 1, label: "[", sub: "{" },
    { u: 1, label: "]", sub: "}" },
    { u: 1.5, label: "\\", sub: "|" },
  ])

  // Row 3: Home row
  addRow(-0.029, 0.029, [
    { u: 1.75, label: "caps", small: true },
    { u: 1, label: "A" },
    { u: 1, label: "S" },
    { u: 1, label: "D" },
    { u: 1, label: "F", homing: true },
    { u: 1, label: "G" },
    { u: 1, label: "H" },
    { u: 1, label: "J", homing: true },
    { u: 1, label: "K" },
    { u: 1, label: "L" },
    { u: 1, label: ";", sub: ":" },
    { u: 1, label: "'", sub: '"' },
    { u: 2.25, label: "return", small: true },
  ])

  // Row 4: Shift row
  addRow(0.0035, 0.029, [
    { u: 2.25, label: "shift", small: true },
    { u: 1, label: "Z" },
    { u: 1, label: "X" },
    { u: 1, label: "C" },
    { u: 1, label: "V" },
    { u: 1, label: "B" },
    { u: 1, label: "N" },
    { u: 1, label: "M" },
    { u: 1, label: ",", sub: "<" },
    { u: 1, label: ".", sub: ">" },
    { u: 1, label: "/", sub: "?" },
    { u: 2.75, label: "shift", small: true },
  ])

  // Row 5: Modifiers, spacebar, and inverted-T half-height arrows
  let cursor = keysLeft
  const bottomLeft: Array<{ u: number; label: string; small?: boolean }> = [
    { u: 1, label: "fn", small: true },
    { u: 1, label: "ctrl", small: true },
    { u: 1, label: "opt", small: true },
    { u: 1.25, label: "cmd", small: true },
    { u: 5.5, label: "" },
    { u: 1.25, label: "cmd", small: true },
    { u: 1, label: "opt", small: true },
  ]
  for (const item of bottomLeft) {
    const span = item.u * unit
    keys.push({
      cx: cursor + span / 2,
      cz: 0.036,
      w: span - gap,
      d: 0.029,
      label: item.label,
      small: item.small,
    })
    cursor += span
  }

  const arrowD = 0.0132
  const arrowTopZ = 0.0281
  const arrowBotZ = 0.0439
  keys.push(
    { cx: cursor + 0.5 * unit, cz: arrowBotZ, w: unit - gap, d: arrowD, label: "◀", small: true },
    { cx: cursor + 1.5 * unit, cz: arrowTopZ, w: unit - gap, d: arrowD, label: "▲", small: true },
    { cx: cursor + 1.5 * unit, cz: arrowBotZ, w: unit - gap, d: arrowD, label: "▼", small: true },
    { cx: cursor + 2.5 * unit, cz: arrowBotZ, w: unit - gap, d: arrowD, label: "▶", small: true }
  )

  return { keys, powerKey }
}

function createKeyboardLegendsTexture(
  keys: KeySpec[],
  planeW: number,
  planeH: number,
  centerZ: number
): THREE.CanvasTexture {
  const cw = 1024
  const ch = 384
  const canvas = document.createElement("canvas")
  canvas.width = cw
  canvas.height = ch
  const ctx = canvas.getContext("2d")
  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 4
  if (!ctx) return tex

  ctx.clearRect(0, 0, cw, ch)
  ctx.textAlign = "center"
  ctx.textBaseline = "middle"

  const zMin = centerZ - planeH / 2
  for (const k of keys) {
    const px = ((k.cx + planeW / 2) / planeW) * cw
    const py = ((k.cz - zMin) / planeH) * ch

    if (k.subLabel) {
      ctx.fillStyle = "#8a94a6"
      ctx.font = "600 11px ui-sans-serif, system-ui, sans-serif"
      ctx.fillText(k.subLabel, px, py - 8)
      ctx.fillStyle = "#b5bfd0"
      ctx.font = "600 13px ui-sans-serif, system-ui, sans-serif"
      ctx.fillText(k.label, px, py + 7)
    } else if (k.label) {
      ctx.fillStyle = k.small ? "#9aa4b6" : "#b8c2d2"
      ctx.font = k.small
        ? "600 12px ui-sans-serif, system-ui, sans-serif"
        : "600 16px ui-sans-serif, system-ui, sans-serif"
      ctx.fillText(k.label, px, py)
    }

    if (k.homing) {
      ctx.fillStyle = "#8f99ab"
      ctx.fillRect(px - 6, py + 13, 12, 2)
    }
  }

  tex.needsUpdate = true
  return tex
}

function createSpeakerGrilleTextures(): {
  map: THREE.CanvasTexture
  bumpMap: THREE.CanvasTexture
} {
  const cw = 128
  const ch = 1024
  const cMap = document.createElement("canvas")
  cMap.width = cw
  cMap.height = ch
  const ctxMap = cMap.getContext("2d")

  const cBump = document.createElement("canvas")
  cBump.width = cw
  cBump.height = ch
  const ctxBump = cBump.getContext("2d")

  const map = new THREE.CanvasTexture(cMap)
  map.colorSpace = THREE.SRGBColorSpace
  map.anisotropy = 4

  const bumpMap = new THREE.CanvasTexture(cBump)
  bumpMap.anisotropy = 4

  if (!ctxMap || !ctxBump) return { map, bumpMap }

  ctxMap.fillStyle = "#2b2e34"
  ctxMap.fillRect(0, 0, cw, ch)
  ctxBump.fillStyle = "#d0d0d0"
  ctxBump.fillRect(0, 0, cw, ch)

  const cols = 7
  const rows = 58
  const padX = 16
  const padY = 24
  const stepX = (cw - padX * 2) / (cols - 1)
  const stepY = (ch - padY * 2) / (rows - 1)

  for (let r = 0; r < rows; r++) {
    const offset = r % 2 === 1 ? stepX * 0.5 : 0
    const maxC = r % 2 === 1 ? cols - 1 : cols
    const y = padY + r * stepY
    for (let c = 0; c < maxC; c++) {
      const x = padX + c * stepX + offset
      ctxMap.fillStyle = "#090b0e"
      ctxMap.beginPath()
      ctxMap.arc(x, y, 3.2, 0, Math.PI * 2)
      ctxMap.fill()

      ctxBump.fillStyle = "#181818"
      ctxBump.beginPath()
      ctxBump.arc(x, y, 3.6, 0, Math.PI * 2)
      ctxBump.fill()
    }
  }

  map.needsUpdate = true
  bumpMap.needsUpdate = true
  return { map, bumpMap }
}

function createShieldShape(scale = 1): THREE.Shape {
  const s = new THREE.Shape()
  const w = 0.028 * scale
  const top = 0.033 * scale
  const shoulderY = 0.023 * scale
  const midY = -0.005 * scale
  const bot = -0.033 * scale

  s.moveTo(0, top)
  s.lineTo(w, shoulderY)
  s.quadraticCurveTo(w * 0.96, midY, 0, bot)
  s.quadraticCurveTo(-w * 0.96, midY, -w, shoulderY)
  s.closePath()
  return s
}

function createEvidenceStickerTexture(): THREE.CanvasTexture {
  const cw = 512
  const ch = 224
  const canvas = document.createElement("canvas")
  canvas.width = cw
  canvas.height = ch
  const ctx = canvas.getContext("2d")
  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 4
  if (!ctx) return tex

  // Aged matte thermal label paper
  ctx.fillStyle = "#e3dfd2"
  ctx.fillRect(0, 0, cw, ch)

  // Subtle grime vignette
  const grad = ctx.createRadialGradient(cw / 2, ch / 2, 40, cw / 2, ch / 2, 310)
  grad.addColorStop(0, "rgba(0,0,0,0)")
  grad.addColorStop(1, "rgba(25,22,18,0.18)")
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, cw, ch)

  // Border
  ctx.strokeStyle = "#1b1d22"
  ctx.lineWidth = 6
  ctx.strokeRect(8, 8, cw - 16, ch - 16)

  // Crimson DFIR header strip
  ctx.fillStyle = "#961e22"
  ctx.fillRect(11, 11, cw - 22, 44)
  ctx.fillStyle = "#f2efe6"
  ctx.font = "700 21px ui-monospace, SFMono-Regular, monospace"
  ctx.textAlign = "center"
  ctx.textBaseline = "middle"
  ctx.fillText("DIGITAL FORENSICS // CHAIN OF CUSTODY", cw / 2, 34)

  // Main workstation label
  ctx.fillStyle = "#121418"
  ctx.font = "800 31px ui-sans-serif, system-ui, sans-serif"
  ctx.fillText("EVIDENCE WORKSTATION 02", cw / 2, 92)

  // Sub details
  ctx.fillStyle = "#353942"
  ctx.font = "700 17px ui-monospace, SFMono-Regular, monospace"
  ctx.fillText("WRITE-BLOCKED  |  AIR-GAPPED  |  UNIT 02", cw / 2, 128)

  // Divider
  ctx.strokeStyle = "#2b2f38"
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.moveTo(22, 146)
  ctx.lineTo(cw - 22, 146)
  ctx.stroke()

  // Synthetic barcode
  const bars = [3, 1, 2, 1, 4, 2, 1, 3, 1, 1, 3, 2, 1, 4, 1, 2, 2, 1, 3, 1, 2, 3, 1, 1, 4, 2, 1, 2, 3, 1]
  let bx = 26
  ctx.fillStyle = "#14161a"
  for (let i = 0; i < bars.length; i++) {
    const bw = bars[i] * 3
    if (i % 2 === 0) {
      ctx.fillRect(bx, 156, bw, 44)
    }
    bx += bw + 2
  }

  ctx.textAlign = "right"
  ctx.fillStyle = "#1a1d24"
  ctx.font = "700 18px ui-monospace, SFMono-Regular, monospace"
  ctx.fillText("ASSET #DF-0402", cw - 26, 174)
  ctx.fillStyle = "#565b66"
  ctx.font = "600 14px ui-monospace, SFMono-Regular, monospace"
  ctx.fillText("LAB SEC-B // VERIFIED", cw - 26, 196)

  tex.needsUpdate = true
  return tex
}

function createHazardStickerTexture(): THREE.CanvasTexture {
  const cw = 384
  const ch = 256
  const canvas = document.createElement("canvas")
  canvas.width = cw
  canvas.height = ch
  const ctx = canvas.getContext("2d")
  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 4
  if (!ctx) return tex

  // Industrial amber-yellow base
  ctx.fillStyle = "#d9ad1c"
  ctx.fillRect(0, 0, cw, ch)

  // Top & bottom diagonal hazard stripes
  const drawStripes = (yStart: number, stripeH: number) => {
    ctx.save()
    ctx.beginPath()
    ctx.rect(0, yStart, cw, stripeH)
    ctx.clip()
    ctx.fillStyle = "#141518"
    for (let x = -stripeH; x < cw + stripeH; x += 36) {
      ctx.beginPath()
      ctx.moveTo(x, yStart + stripeH)
      ctx.lineTo(x + 18, yStart + stripeH)
      ctx.lineTo(x + 18 + stripeH, yStart)
      ctx.lineTo(x + stripeH, yStart)
      ctx.closePath()
      ctx.fill()
    }
    ctx.restore()
  }
  drawStripes(0, 32)
  drawStripes(ch - 32, 32)

  // Frame lines
  ctx.strokeStyle = "#141518"
  ctx.lineWidth = 5
  ctx.strokeRect(3, 3, cw - 6, ch - 6)

  // Warning triangle icon on left
  ctx.fillStyle = "#141518"
  ctx.beginPath()
  ctx.moveTo(80, 62)
  ctx.lineTo(132, 152)
  ctx.lineTo(28, 152)
  ctx.closePath()
  ctx.fill()

  ctx.fillStyle = "#d9ad1c"
  ctx.beginPath()
  ctx.moveTo(80, 79)
  ctx.lineTo(118, 143)
  ctx.lineTo(42, 143)
  ctx.closePath()
  ctx.fill()

  ctx.fillStyle = "#141518"
  ctx.fillRect(76, 98, 8, 25)
  ctx.fillRect(76, 129, 8, 8)

  // Warning copy
  ctx.textAlign = "left"
  ctx.textBaseline = "middle"
  ctx.fillStyle = "#141518"
  ctx.font = "900 36px ui-sans-serif, system-ui, sans-serif"
  ctx.fillText("CAUTION", 150, 90)
  ctx.font = "800 20px ui-monospace, SFMono-Regular, monospace"
  ctx.fillText("EVIDENCE MEDIA", 150, 126)
  ctx.font = "700 16px ui-monospace, SFMono-Regular, monospace"
  ctx.fillText("DO NOT POWER OFF", 150, 152)

  // Bottom notice bar
  ctx.fillStyle = "#141518"
  ctx.fillRect(22, 174, cw - 44, 34)
  ctx.fillStyle = "#e6be2e"
  ctx.textAlign = "center"
  ctx.font = "700 18px ui-monospace, SFMono-Regular, monospace"
  ctx.fillText("LIVE FORENSIC IMAGING", cw / 2, 192)

  // Noir wear scuff
  ctx.fillStyle = "rgba(18, 16, 12, 0.12)"
  ctx.fillRect(0, 0, cw, ch)

  tex.needsUpdate = true
  return tex
}

function createDfirStickerTexture(): THREE.CanvasTexture {
  const size = 320
  const canvas = document.createElement("canvas")
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext("2d")
  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 4
  if (!ctx) return tex

  ctx.clearRect(0, 0, size, size)
  const cx = size / 2
  const cy = size / 2

  const traceHex = (r: number) => {
    ctx.beginPath()
    for (let i = 0; i < 6; i++) {
      const a = (Math.PI / 3) * i - Math.PI / 2
      const x = cx + Math.cos(a) * r
      const y = cy + Math.sin(a) * r
      if (i === 0) ctx.moveTo(x, y)
      else ctx.lineTo(x, y)
    }
    ctx.closePath()
  }

  // Die-cut white vinyl rim
  traceHex(150)
  ctx.fillStyle = "#d5dae0"
  ctx.fill()

  // Matte noir charcoal interior
  traceHex(136)
  ctx.fillStyle = "#151922"
  ctx.fill()

  // Subtle cyan forensic inner hex border
  traceHex(122)
  ctx.strokeStyle = "#3a89a8"
  ctx.lineWidth = 4
  ctx.stroke()

  // Crimson accent band
  ctx.fillStyle = "#a3242b"
  ctx.fillRect(58, 188, size - 116, 26)

  // Crosshair / forensic reticle icon at top
  ctx.strokeStyle = "#5bb5d5"
  ctx.lineWidth = 3
  ctx.beginPath()
  ctx.arc(cx, 92, 16, 0, Math.PI * 2)
  ctx.stroke()
  ctx.beginPath()
  ctx.moveTo(cx - 24, 92)
  ctx.lineTo(cx + 24, 92)
  ctx.moveTo(cx, 68)
  ctx.lineTo(cx, 116)
  ctx.stroke()

  // Bold DFIR mark
  ctx.textAlign = "center"
  ctx.textBaseline = "middle"
  ctx.fillStyle = "#eef2f7"
  ctx.font = "900 66px ui-sans-serif, system-ui, sans-serif"
  ctx.fillText("DFIR", cx, 152)

  ctx.fillStyle = "#f2f4f8"
  ctx.font = "700 15px ui-monospace, SFMono-Regular, monospace"
  ctx.fillText("INCIDENT RESPONSE", cx, 202)

  ctx.fillStyle = "#8a99ad"
  ctx.font = "700 13px ui-monospace, SFMono-Regular, monospace"
  ctx.fillText("0x44464952", cx, 240)

  tex.needsUpdate = true
  return tex
}

export function LaptopBase() {
  const keysRef = useRef<THREE.InstancedMesh>(null)
  const feetRef = useRef<THREE.InstancedMesh>(null)
  const footRingsRef = useRef<THREE.InstancedMesh>(null)
  const ventsRef = useRef<THREE.InstancedMesh>(null)

  const layout = useMemo(() => buildKeyboardLayout(), [])

  const { geos, mats, texs } = useMemo(() => {
    const cornerR = 0.016

    // 1. Bottom tapered belly pan (y in [0.002, 0.0066] visible taper)
    const bottomBevel = 0.0045
    const bottomShape = createRoundedRectShape(
      0.62 - bottomBevel * 2,
      0.42 - bottomBevel * 2,
      cornerR - bottomBevel
    )
    const bottomPan = new THREE.ExtrudeGeometry(bottomShape, {
      depth: 0.0002,
      bevelEnabled: true,
      bevelThickness: bottomBevel,
      bevelSize: bottomBevel,
      bevelSegments: 4,
      curveSegments: 16,
    })
    bottomPan.rotateX(-Math.PI / 2)
    bottomPan.translate(0, 0.0065, 0)

    // 2. Lower mid-chassis (y in [0.0066, 0.0175], continuous front lip below thumb scoop)
    const lowerMidShape = createRoundedRectShape(0.62, 0.42, cornerR)
    const lowerMid = new THREE.ExtrudeGeometry(lowerMidShape, {
      depth: 0.0109,
      bevelEnabled: false,
      curveSegments: 16,
    })
    lowerMid.rotateX(-Math.PI / 2)
    lowerMid.translate(0, 0.0066, 0)

    // 3. Upper mid-chassis (y in [0.0175, 0.0232], carved front lip thumb notch)
    const upperMidShape = createRoundedRectShape(0.62, 0.42, cornerR, 0, 0, 0.0075, 0.046)
    const upperMid = new THREE.ExtrudeGeometry(upperMidShape, {
      depth: 0.0057,
      bevelEnabled: false,
      curveSegments: 16,
    })
    upperMid.rotateX(-Math.PI / 2)
    upperMid.translate(0, 0.0175, 0)

    // 4. Top deck with CNC chamfer, front thumb notch, and true recessed keyboard well hole
    // Note: under rotateX(-PI/2), y_2d = -z_world, so z in [-0.14, 0.06] -> y_2d in [-0.06, 0.14] (center +0.04)
    const deckBevel = 0.0007
    const topDeckShape = createRoundedRectShape(
      0.62 - deckBevel * 2,
      0.42 - deckBevel * 2,
      cornerR - deckBevel,
      0,
      0,
      0.0075 + deckBevel,
      0.046
    )
    topDeckShape.holes.push(
      createRoundedRectHole(
        0.54 + deckBevel * 2,
        0.2 + deckBevel * 2,
        0.0045,
        0,
        0.04
      )
    )
    const topDeck = new THREE.ExtrudeGeometry(topDeckShape, {
      depth: 0.0011,
      bevelEnabled: true,
      bevelThickness: deckBevel,
      bevelSize: deckBevel,
      bevelSegments: 2,
      curveSegments: 16,
    })
    topDeck.rotateX(-Math.PI / 2)
    topDeck.translate(0, 0.0232, 0)

    // Thumb notch recessed shelf accent
    const notchShelf = new THREE.BoxGeometry(0.072, 0.0005, 0.0068)

    // Keyboard well floor
    const keyboardTray = new THREE.BoxGeometry(0.538, 0.0005, 0.198)

    // Tapered unit keycap for InstancedMesh
    const keycap = createTaperedKeycapGeo()

    // Dedicated Power keycap + capacitive Touch-ID style bezel ring & pad
    const powerCap = new THREE.BoxGeometry(layout.powerKey.w, 0.0018, layout.powerKey.d)
    const powerRing = new THREE.TorusGeometry(0.0068, 0.0008, 10, 24)
    powerRing.rotateX(Math.PI / 2)
    const powerPad = new THREE.CylinderGeometry(0.0062, 0.0062, 0.0004, 24)

    // Keyboard legends overlay plane (aligned to exact layout math)
    const legendPlaneW = 0.532
    const legendPlaneH = 0.192
    const legendsPlane = new THREE.PlaneGeometry(legendPlaneW, legendPlaneH)
    legendsPlane.rotateX(-Math.PI / 2)

    // Speaker grilles (left & right of keyboard)
    const speakerGrille = new THREE.PlaneGeometry(0.02, 0.176)
    speakerGrille.rotateX(-Math.PI / 2)

    // Large glass trackpad centred at z = 0.13
    const tpFrameShape = createRoundedRectShape(0.218, 0.118, 0.008)
    const trackpadFrame = new THREE.ExtrudeGeometry(tpFrameShape, {
      depth: 0.0005,
      bevelEnabled: false,
      curveSegments: 12,
    })
    trackpadFrame.rotateX(-Math.PI / 2)

    const tpGlassShape = createRoundedRectShape(0.214, 0.114, 0.007)
    const trackpadGlass = new THREE.ExtrudeGeometry(tpGlassShape, {
      depth: 0.0005,
      bevelEnabled: false,
      curveSegments: 12,
    })
    trackpadGlass.rotateX(-Math.PI / 2)

    // Rubber feet & outer trim rings (InstancedMesh)
    const rubberFoot = new THREE.CylinderGeometry(0.013, 0.0145, 0.0024, 20)
    const footRing = new THREE.CylinderGeometry(0.016, 0.016, 0.0008, 20)

    // Hinge barrel along back edge (z = -0.205) + collars + rear exhaust vent
    const hingeBarrel = new THREE.CylinderGeometry(0.0075, 0.0075, 0.37, 20)
    hingeBarrel.rotateZ(Math.PI / 2)
    const hingeCollar = new THREE.CylinderGeometry(0.0082, 0.0082, 0.014, 20)
    hingeCollar.rotateZ(Math.PI / 2)
    const rearExhaust = new THREE.BoxGeometry(0.376, 0.0026, 0.015)
    const ventLouver = new THREE.BoxGeometry(0.0024, 0.0028, 0.012)

    // Side ports (+x: 2x USB-C, 1x USB-A; -x: headphone jack, SD card slot)
    const usbcFrame = createHollowFrameGeo(0.0155, 0.0056, 0.0026, 0.0132, 0.0036, 0.0017, 0.0008)
    const usbcCavity = new THREE.BoxGeometry(0.0004, 0.0038, 0.0134)
    const usbcTongue = new THREE.BoxGeometry(0.0005, 0.001, 0.0094)

    const usbaFrame = createHollowFrameGeo(0.022, 0.0086, 0.001, 0.0196, 0.0064, 0.0005, 0.0008)
    const usbaCavity = new THREE.BoxGeometry(0.0004, 0.0066, 0.0198)
    const usbaTongue = new THREE.BoxGeometry(0.0005, 0.0022, 0.0176)

    const jackBezel = new THREE.CylinderGeometry(0.0046, 0.0046, 0.0008, 20)
    jackBezel.rotateZ(Math.PI / 2)
    const jackBore = new THREE.CylinderGeometry(0.0029, 0.0029, 0.0009, 18)
    jackBore.rotateZ(Math.PI / 2)

    const sdFrame = createHollowFrameGeo(0.038, 0.0046, 0.0008, 0.0352, 0.0023, 0.0004, 0.0008)
    const sdCavity = new THREE.BoxGeometry(0.0004, 0.0025, 0.0354)

    // Front status LED
    const ledBezel = new THREE.CylinderGeometry(0.0021, 0.0021, 0.0005, 14)
    ledBezel.rotateX(Math.PI / 2)
    const ledLens = new THREE.CylinderGeometry(0.0012, 0.0012, 0.0006, 14)
    ledLens.rotateX(Math.PI / 2)

    // Procedural CanvasTextures
    const legendsTex = createKeyboardLegendsTexture(
      layout.keys,
      legendPlaneW,
      legendPlaneH,
      -0.04
    )
    const speakerTex = createSpeakerGrilleTextures()

    // Materials (meshStandardMaterial / meshPhysicalMaterial only)
    const chassis = new THREE.MeshStandardMaterial({
      color: "#2b2e34",
      metalness: 0.6,
      roughness: 0.35,
    })
    const darkAlum = new THREE.MeshStandardMaterial({
      color: "#1c1f24",
      metalness: 0.65,
      roughness: 0.38,
    })
    const keyTrayMat = new THREE.MeshStandardMaterial({
      color: "#0e1014",
      metalness: 0.2,
      roughness: 0.68,
    })
    const keycapMat = new THREE.MeshStandardMaterial({
      color: "#121418",
      metalness: 0.12,
      roughness: 0.52,
    })
    const powerRingMat = new THREE.MeshStandardMaterial({
      color: "#4a505c",
      metalness: 0.8,
      roughness: 0.25,
    })
    const powerPadMat = new THREE.MeshStandardMaterial({
      color: "#0d0f13",
      metalness: 0.15,
      roughness: 0.35,
    })
    const legendsMat = new THREE.MeshStandardMaterial({
      map: legendsTex,
      alphaTest: 0.35,
      roughness: 0.55,
      metalness: 0.05,
    })
    const speakerMat = new THREE.MeshStandardMaterial({
      map: speakerTex.map,
      bumpMap: speakerTex.bumpMap,
      bumpScale: 0.0012,
      metalness: 0.58,
      roughness: 0.36,
    })
    const trackpadFrameMat = new THREE.MeshStandardMaterial({
      color: "#15181d",
      metalness: 0.45,
      roughness: 0.5,
    })
    const trackpadGlassMat = new THREE.MeshPhysicalMaterial({
      color: "#24272d",
      metalness: 0.22,
      roughness: 0.16,
      clearcoat: 0.9,
      clearcoatRoughness: 0.12,
      reflectivity: 0.75,
    })
    const rubberMat = new THREE.MeshStandardMaterial({
      color: "#0c0e11",
      metalness: 0.05,
      roughness: 0.88,
    })
    const hingeMat = new THREE.MeshStandardMaterial({
      color: "#14161b",
      metalness: 0.45,
      roughness: 0.42,
    })
    const portMetalMat = new THREE.MeshStandardMaterial({
      color: "#1e2128",
      metalness: 0.75,
      roughness: 0.3,
    })
    const portCavityMat = new THREE.MeshStandardMaterial({
      color: "#050608",
      metalness: 0.05,
      roughness: 0.95,
    })
    const usbaTongueMat = new THREE.MeshStandardMaterial({
      color: "#1d4b82",
      metalness: 0.15,
      roughness: 0.45,
    })
    const usbcTongueMat = new THREE.MeshStandardMaterial({
      color: "#2e333c",
      metalness: 0.6,
      roughness: 0.35,
    })
    const ledMat = new THREE.MeshStandardMaterial({
      color: "#4ef2c2",
      emissive: "#4ef2c2",
      emissiveIntensity: 2.0,
      roughness: 0.2,
      metalness: 0.1,
      toneMapped: false,
    })

    return {
      geos: {
        bottomPan,
        lowerMid,
        upperMid,
        topDeck,
        notchShelf,
        keyboardTray,
        keycap,
        powerCap,
        powerRing,
        powerPad,
        legendsPlane,
        speakerGrille,
        trackpadFrame,
        trackpadGlass,
        rubberFoot,
        footRing,
        hingeBarrel,
        hingeCollar,
        rearExhaust,
        ventLouver,
        usbcFrame,
        usbcCavity,
        usbcTongue,
        usbaFrame,
        usbaCavity,
        usbaTongue,
        jackBezel,
        jackBore,
        sdFrame,
        sdCavity,
        ledBezel,
        ledLens,
      },
      mats: {
        chassis,
        darkAlum,
        keyTrayMat,
        keycapMat,
        powerRingMat,
        powerPadMat,
        legendsMat,
        speakerMat,
        trackpadFrameMat,
        trackpadGlassMat,
        rubberMat,
        hingeMat,
        portMetalMat,
        portCavityMat,
        usbaTongueMat,
        usbcTongueMat,
        ledMat,
      },
      texs: {
        legendsTex,
        speakerMap: speakerTex.map,
        speakerBump: speakerTex.bumpMap,
      },
    }
  }, [layout.keys, layout.powerKey.d, layout.powerKey.w])

  useEffect(() => {
    const dummy = new THREE.Object3D()

    if (keysRef.current) {
      layout.keys.forEach((k, idx) => {
        dummy.position.set(k.cx, 0.0234, k.cz)
        dummy.rotation.set(0, 0, 0)
        dummy.scale.set(k.w, 0.0021, k.d)
        dummy.updateMatrix()
        keysRef.current?.setMatrixAt(idx, dummy.matrix)
      })
      keysRef.current.instanceMatrix.needsUpdate = true
      keysRef.current.computeBoundingSphere()
    }

    const footCoords: Array<[number, number]> = [
      [-0.255, -0.162],
      [0.255, -0.162],
      [-0.255, 0.162],
      [0.255, 0.162],
    ]
    if (feetRef.current && footRingsRef.current) {
      footCoords.forEach(([fx, fz], idx) => {
        dummy.position.set(fx, 0.0012, fz)
        dummy.rotation.set(0, 0, 0)
        dummy.scale.set(1, 1, 1)
        dummy.updateMatrix()
        feetRef.current?.setMatrixAt(idx, dummy.matrix)

        dummy.position.set(fx, 0.0019, fz)
        dummy.updateMatrix()
        footRingsRef.current?.setMatrixAt(idx, dummy.matrix)
      })
      feetRef.current.instanceMatrix.needsUpdate = true
      feetRef.current.computeBoundingSphere()
      footRingsRef.current.instanceMatrix.needsUpdate = true
      footRingsRef.current.computeBoundingSphere()
    }

    if (ventsRef.current) {
      const ventCount = 18
      for (let i = 0; i < ventCount; i++) {
        const vx = -0.17 + (i / (ventCount - 1)) * 0.34
        dummy.position.set(vx, 0.0243, -0.193)
        dummy.rotation.set(0, 0, 0)
        dummy.scale.set(1, 1, 1)
        dummy.updateMatrix()
        ventsRef.current.setMatrixAt(i, dummy.matrix)
      }
      ventsRef.current.instanceMatrix.needsUpdate = true
      ventsRef.current.computeBoundingSphere()
    }
  }, [layout.keys])

  useEffect(() => {
    return () => {
      Object.values(geos).forEach((g) => g.dispose())
      Object.values(mats).forEach((m) => m.dispose())
      Object.values(texs).forEach((t) => t.dispose())
    }
  }, [geos, mats, texs])

  return (
    <group>
      {/* CNC Aluminium Unibody Chassis */}
      <mesh geometry={geos.bottomPan} material={mats.chassis} castShadow receiveShadow />
      <mesh geometry={geos.lowerMid} material={mats.chassis} castShadow receiveShadow />
      <mesh geometry={geos.upperMid} material={mats.chassis} castShadow receiveShadow />
      <mesh geometry={geos.topDeck} material={mats.chassis} castShadow receiveShadow />
      <mesh
        geometry={geos.notchShelf}
        material={mats.darkAlum}
        position={[0, 0.0176, 0.2055]}
        castShadow
        receiveShadow
      />

      {/* Rubber Feet & Recessed Trim Rings */}
      <instancedMesh
        ref={feetRef}
        args={[geos.rubberFoot, mats.rubberMat, 4]}
        castShadow
        receiveShadow
      />
      <instancedMesh
        ref={footRingsRef}
        args={[geos.footRing, mats.darkAlum, 4]}
        castShadow
        receiveShadow
      />

      {/* Recessed Keyboard Well, Instanced Keycaps, Legends & Power Key */}
      <mesh
        geometry={geos.keyboardTray}
        material={mats.keyTrayMat}
        position={[0, 0.0233, -0.04]}
        castShadow
        receiveShadow
      />
      <instancedMesh
        ref={keysRef}
        args={[geos.keycap, mats.keycapMat, layout.keys.length]}
        castShadow
        receiveShadow
      />
      <mesh
        geometry={geos.legendsPlane}
        material={mats.legendsMat}
        position={[0, 0.02556, -0.04]}
        castShadow
        receiveShadow
      />

      {/* Dedicated Power / Touch-ID Key */}
      <mesh
        geometry={geos.powerCap}
        material={mats.keycapMat}
        position={[layout.powerKey.cx, 0.0243, layout.powerKey.cz]}
        castShadow
        receiveShadow
      />
      <mesh
        geometry={geos.powerRing}
        material={mats.powerRingMat}
        position={[layout.powerKey.cx, 0.02522, layout.powerKey.cz]}
        castShadow
        receiveShadow
      />
      <mesh
        geometry={geos.powerPad}
        material={mats.powerPadMat}
        position={[layout.powerKey.cx, 0.02512, layout.powerKey.cz]}
        castShadow
        receiveShadow
      />

      {/* Laser-Drilled Speaker Grilles (Left & Right of Keyboard) */}
      <mesh
        geometry={geos.speakerGrille}
        material={mats.speakerMat}
        position={[-0.287, 0.02506, -0.04]}
        castShadow
        receiveShadow
      />
      <mesh
        geometry={geos.speakerGrille}
        material={mats.speakerMat}
        position={[0.287, 0.02506, -0.04]}
        castShadow
        receiveShadow
      />

      {/* Large Glass Trackpad Centred at z = 0.13 */}
      <mesh
        geometry={geos.trackpadFrame}
        material={mats.trackpadFrameMat}
        position={[0, 0.0246, 0.13]}
        castShadow
        receiveShadow
      />
      <mesh
        geometry={geos.trackpadGlass}
        material={mats.trackpadGlassMat}
        position={[0, 0.02472, 0.13]}
        castShadow
        receiveShadow
      />

      {/* Rear Hinge Barrel, Collars & Cooling Exhaust Louvers */}
      <mesh
        geometry={geos.hingeBarrel}
        material={mats.hingeMat}
        position={[0, 0.0235, -0.205]}
        castShadow
        receiveShadow
      />
      <mesh
        geometry={geos.hingeCollar}
        material={mats.darkAlum}
        position={[-0.192, 0.0235, -0.205]}
        castShadow
        receiveShadow
      />
      <mesh
        geometry={geos.hingeCollar}
        material={mats.darkAlum}
        position={[0.192, 0.0235, -0.205]}
        castShadow
        receiveShadow
      />
      <mesh
        geometry={geos.rearExhaust}
        material={mats.portCavityMat}
        position={[0, 0.0241, -0.193]}
        castShadow
        receiveShadow
      />
      <instancedMesh
        ref={ventsRef}
        args={[geos.ventLouver, mats.darkAlum, 18]}
        castShadow
        receiveShadow
      />

      {/* +X Side Ports: USB-C #1 (External Drive Cable at z=-0.12, y=0.012) */}
      <mesh
        geometry={geos.usbcFrame}
        material={mats.portMetalMat}
        position={[0.3098, 0.012, -0.12]}
        castShadow
        receiveShadow
      />
      <mesh
        geometry={geos.usbcCavity}
        material={mats.portCavityMat}
        position={[0.31015, 0.012, -0.12]}
        castShadow
        receiveShadow
      />
      <mesh
        geometry={geos.usbcTongue}
        material={mats.usbcTongueMat}
        position={[0.31032, 0.012, -0.12]}
        castShadow
        receiveShadow
      />

      {/* +X Side Ports: USB-C #2 (z=-0.094, y=0.012) */}
      <mesh
        geometry={geos.usbcFrame}
        material={mats.portMetalMat}
        position={[0.3098, 0.012, -0.094]}
        castShadow
        receiveShadow
      />
      <mesh
        geometry={geos.usbcCavity}
        material={mats.portCavityMat}
        position={[0.31015, 0.012, -0.094]}
        castShadow
        receiveShadow
      />
      <mesh
        geometry={geos.usbcTongue}
        material={mats.usbcTongueMat}
        position={[0.31032, 0.012, -0.094]}
        castShadow
        receiveShadow
      />

      {/* +X Side Ports: USB-A (z=-0.062, y=0.0125) */}
      <mesh
        geometry={geos.usbaFrame}
        material={mats.portMetalMat}
        position={[0.3098, 0.0125, -0.062]}
        castShadow
        receiveShadow
      />
      <mesh
        geometry={geos.usbaCavity}
        material={mats.portCavityMat}
        position={[0.31015, 0.0125, -0.062]}
        castShadow
        receiveShadow
      />
      <mesh
        geometry={geos.usbaTongue}
        material={mats.usbaTongueMat}
        position={[0.31032, 0.014, -0.062]}
        castShadow
        receiveShadow
      />

      {/* -X Side Ports: 3.5mm Headphone Jack */}
      <mesh
        geometry={geos.jackBezel}
        material={mats.portMetalMat}
        position={[-0.3102, 0.013, -0.075]}
        castShadow
        receiveShadow
      />
      <mesh
        geometry={geos.jackBore}
        material={mats.portCavityMat}
        position={[-0.31025, 0.013, -0.075]}
        castShadow
        receiveShadow
      />

      {/* -X Side Ports: SD Card Slot */}
      <mesh
        geometry={geos.sdFrame}
        material={mats.portMetalMat}
        position={[-0.3098, 0.013, -0.125]}
        rotation={[0, Math.PI, 0]}
        castShadow
        receiveShadow
      />
      <mesh
        geometry={geos.sdCavity}
        material={mats.portCavityMat}
        position={[-0.31015, 0.013, -0.125]}
        castShadow
        receiveShadow
      />

      {/* Front Edge Status LED */}
      <mesh
        geometry={geos.ledBezel}
        material={mats.darkAlum}
        position={[0.088, 0.0135, 0.2101]}
        castShadow
        receiveShadow
      />
      <mesh
        geometry={geos.ledLens}
        material={mats.ledMat}
        position={[0.088, 0.0135, 0.21022]}
        castShadow
        receiveShadow
      />
    </group>
  )
}

export function LaptopLid() {
  const { geos, mats, texs } = useMemo(() => {
    // 1. Main space grey aluminium lid shell: x in [-0.31, 0.31], y in [0.004, 0.4], z in [-0.0088, 0.0072]
    const lidBevel = 0.0022
    const lidShape = createRoundedRectShape(
      0.62 - lidBevel * 2,
      0.396 - lidBevel * 2,
      0.016 - lidBevel,
      0,
      0.202
    )
    const lidShell = new THREE.ExtrudeGeometry(lidShape, {
      depth: 0.0116,
      bevelEnabled: true,
      bevelThickness: lidBevel,
      bevelSize: lidBevel,
      bevelSegments: 4,
      curveSegments: 16,
    })
    lidShell.translate(0, 0, -0.0066)

    // 2. Matte-black recessed display backing plate behind screen plane (z = 0.0074, strictly < 0.0099)
    const screenBacking = new THREE.PlaneGeometry(0.576, 0.36)

    // 3. Slim black rubber perimeter gasket around bezel (z in [0.0070, 0.0097])
    const gasketShape = createRoundedRectShape(0.613, 0.39, 0.0135, 0, 0.203)
    gasketShape.holes.push(createRoundedRectHole(0.605, 0.382, 0.0105, 0, 0.203))
    const rubberGasket = new THREE.ExtrudeGeometry(gasketShape, {
      depth: 0.0027,
      bevelEnabled: false,
      curveSegments: 14,
    })
    rubberGasket.translate(0, 0, 0.007)

    // 4. Thin black glass bezel surrounding screen area (z in [0.0072, 0.0094], strictly < 0.0099)
    const bezelShape = createRoundedRectShape(0.6055, 0.383, 0.0105, 0, 0.203)
    bezelShape.holes.push(createRoundedRectHole(0.568, 0.353, 0.001, 0, 0.205))
    const glassBezel = new THREE.ExtrudeGeometry(bezelShape, {
      depth: 0.0022,
      bevelEnabled: false,
      curveSegments: 14,
    })
    glassBezel.translate(0, 0, 0.0072)

    // 5. Webcam assembly at top centre (y = 0.3915, z <= 0.0097)
    const camRing = new THREE.CylinderGeometry(0.0036, 0.0036, 0.0005, 18)
    camRing.rotateX(Math.PI / 2)
    const camLens = new THREE.CylinderGeometry(0.002, 0.002, 0.0006, 18)
    camLens.rotateX(Math.PI / 2)
    const camDot = new THREE.CylinderGeometry(0.001, 0.001, 0.0004, 12)
    camDot.rotateX(Math.PI / 2)
    const micDot = new THREE.CylinderGeometry(0.0007, 0.0007, 0.0004, 10)
    micDot.rotateX(Math.PI / 2)

    // 6. Hinge cover at bottom of lid (y in [0, 0.012], z in [-0.0085, 0.0085])
    const hingeCoverBarrel = new THREE.CylinderGeometry(0.0072, 0.0072, 0.374, 20)
    hingeCoverBarrel.rotateZ(Math.PI / 2)
    const hingeBridge = new THREE.BoxGeometry(0.374, 0.0085, 0.0148)
    const hingeEndCap = new THREE.CylinderGeometry(0.0076, 0.0076, 0.012, 18)
    hingeEndCap.rotateZ(Math.PI / 2)

    // 7. Raised/embossed generic shield emblem on back (-z face)
    const shieldOuter = new THREE.ExtrudeGeometry(createShieldShape(1.0), {
      depth: 0.0005,
      bevelEnabled: true,
      bevelThickness: 0.0003,
      bevelSize: 0.0004,
      bevelSegments: 2,
      curveSegments: 16,
    })
    shieldOuter.translate(0, 0, -0.0094)

    const shieldInner = new THREE.ExtrudeGeometry(createShieldShape(0.62), {
      depth: 0.0004,
      bevelEnabled: true,
      bevelThickness: 0.0002,
      bevelSize: 0.0003,
      bevelSegments: 2,
      curveSegments: 16,
    })
    shieldInner.translate(0, 0, -0.0097)

    // 8. Back forensic stickers (planes facing -z)
    const evidenceStickerGeo = new THREE.PlaneGeometry(0.158, 0.068)
    const hazardStickerGeo = new THREE.PlaneGeometry(0.118, 0.076)
    const dfirStickerGeo = new THREE.PlaneGeometry(0.088, 0.088)

    // Textures
    const evidenceTex = createEvidenceStickerTexture()
    const hazardTex = createHazardStickerTexture()
    const dfirTex = createDfirStickerTexture()

    // Materials (meshStandardMaterial / meshPhysicalMaterial only)
    const chassis = new THREE.MeshStandardMaterial({
      color: "#2b2e34",
      metalness: 0.6,
      roughness: 0.35,
    })
    const darkAlum = new THREE.MeshStandardMaterial({
      color: "#22252b",
      metalness: 0.65,
      roughness: 0.34,
    })
    const backingMat = new THREE.MeshStandardMaterial({
      color: "#050608",
      metalness: 0.05,
      roughness: 0.9,
    })
    const gasketMat = new THREE.MeshStandardMaterial({
      color: "#0d0f12",
      metalness: 0.05,
      roughness: 0.86,
    })
    const bezelGlassMat = new THREE.MeshPhysicalMaterial({
      color: "#07080b",
      metalness: 0.1,
      roughness: 0.08,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
      reflectivity: 0.9,
    })
    const camRingMat = new THREE.MeshStandardMaterial({
      color: "#1a1d24",
      metalness: 0.7,
      roughness: 0.3,
    })
    const camLensMat = new THREE.MeshPhysicalMaterial({
      color: "#10213d",
      metalness: 0.3,
      roughness: 0.05,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
    })
    const camLedMat = new THREE.MeshStandardMaterial({
      color: "#183e29",
      metalness: 0.2,
      roughness: 0.35,
    })
    const sensorMat = new THREE.MeshStandardMaterial({
      color: "#0c1018",
      metalness: 0.2,
      roughness: 0.4,
    })
    const hingeMat = new THREE.MeshStandardMaterial({
      color: "#14161b",
      metalness: 0.42,
      roughness: 0.44,
    })
    const emblemOuterMat = new THREE.MeshStandardMaterial({
      color: "#1f2228",
      metalness: 0.85,
      roughness: 0.22,
    })
    const emblemInnerMat = new THREE.MeshStandardMaterial({
      color: "#3d424d",
      metalness: 0.88,
      roughness: 0.2,
    })
    const evidenceStickerMat = new THREE.MeshStandardMaterial({
      map: evidenceTex,
      roughness: 0.52,
      metalness: 0.04,
    })
    const hazardStickerMat = new THREE.MeshStandardMaterial({
      map: hazardTex,
      roughness: 0.42,
      metalness: 0.05,
    })
    const dfirStickerMat = new THREE.MeshStandardMaterial({
      map: dfirTex,
      alphaTest: 0.5,
      roughness: 0.4,
      metalness: 0.05,
    })

    return {
      geos: {
        lidShell,
        screenBacking,
        rubberGasket,
        glassBezel,
        camRing,
        camLens,
        camDot,
        micDot,
        hingeCoverBarrel,
        hingeBridge,
        hingeEndCap,
        shieldOuter,
        shieldInner,
        evidenceStickerGeo,
        hazardStickerGeo,
        dfirStickerGeo,
      },
      mats: {
        chassis,
        darkAlum,
        backingMat,
        gasketMat,
        bezelGlassMat,
        camRingMat,
        camLensMat,
        camLedMat,
        sensorMat,
        hingeMat,
        emblemOuterMat,
        emblemInnerMat,
        evidenceStickerMat,
        hazardStickerMat,
        dfirStickerMat,
      },
      texs: {
        evidenceTex,
        hazardTex,
        dfirTex,
      },
    }
  }, [])

  useEffect(() => {
    return () => {
      Object.values(geos).forEach((g) => g.dispose())
      Object.values(mats).forEach((m) => m.dispose())
      Object.values(texs).forEach((t) => t.dispose())
    }
  }, [geos, mats, texs])

  return (
    <group>
      {/* Space Grey Aluminium Lid Shell */}
      <mesh geometry={geos.lidShell} material={mats.chassis} castShadow receiveShadow />

      {/* Matte Backing Behind Screen Plane (z = 0.0074 < 0.0099) */}
      <mesh
        geometry={geos.screenBacking}
        material={mats.backingMat}
        position={[0, 0.205, 0.0074]}
        castShadow
        receiveShadow
      />

      {/* Slim Rubber Perimeter Gasket & Thin Glossy Black Glass Bezel */}
      <mesh geometry={geos.rubberGasket} material={mats.gasketMat} castShadow receiveShadow />
      <mesh geometry={geos.glassBezel} material={mats.bezelGlassMat} castShadow receiveShadow />

      {/* Top-Centre Webcam, Lens, Indicator & Dual-Mic Pinholes */}
      <mesh
        geometry={geos.camRing}
        material={mats.camRingMat}
        position={[0, 0.3915, 0.0094]}
        castShadow
        receiveShadow
      />
      <mesh
        geometry={geos.camLens}
        material={mats.camLensMat}
        position={[0, 0.3915, 0.00945]}
        castShadow
        receiveShadow
      />
      <mesh
        geometry={geos.camDot}
        material={mats.camLedMat}
        position={[0.0085, 0.3915, 0.00942]}
        castShadow
        receiveShadow
      />
      <mesh
        geometry={geos.camDot}
        material={mats.sensorMat}
        position={[-0.0085, 0.3915, 0.00942]}
        castShadow
        receiveShadow
      />
      <mesh
        geometry={geos.micDot}
        material={mats.backingMat}
        position={[-0.019, 0.3915, 0.00942]}
        castShadow
        receiveShadow
      />
      <mesh
        geometry={geos.micDot}
        material={mats.backingMat}
        position={[0.019, 0.3915, 0.00942]}
        castShadow
        receiveShadow
      />

      {/* Bottom Hinge Clutch Cover & End Knuckles */}
      <mesh
        geometry={geos.hingeCoverBarrel}
        material={mats.hingeMat}
        position={[0, 0.0035, 0]}
        castShadow
        receiveShadow
      />
      <mesh
        geometry={geos.hingeBridge}
        material={mats.hingeMat}
        position={[0, 0.007, -0.0005]}
        castShadow
        receiveShadow
      />
      <mesh
        geometry={geos.hingeEndCap}
        material={mats.darkAlum}
        position={[-0.193, 0.004, 0]}
        castShadow
        receiveShadow
      />
      <mesh
        geometry={geos.hingeEndCap}
        material={mats.darkAlum}
        position={[0.193, 0.004, 0]}
        castShadow
        receiveShadow
      />

      {/* Back (-z) Raised Generic Shield Emblem */}
      <mesh
        geometry={geos.shieldOuter}
        material={mats.emblemOuterMat}
        position={[0, 0.215, 0]}
        castShadow
        receiveShadow
      />
      <mesh
        geometry={geos.shieldInner}
        material={mats.emblemInnerMat}
        position={[0, 0.215, 0]}
        castShadow
        receiveShadow
      />

      {/* Back (-z) Forensic Stickers */}
      <mesh
        geometry={geos.evidenceStickerGeo}
        material={mats.evidenceStickerMat}
        position={[0.162, 0.302, -0.00908]}
        rotation={[0, Math.PI, -0.045]}
        castShadow
        receiveShadow
      />
      <mesh
        geometry={geos.hazardStickerGeo}
        material={mats.hazardStickerMat}
        position={[-0.172, 0.108, -0.00912]}
        rotation={[0, Math.PI, 0.065]}
        castShadow
        receiveShadow
      />
      <mesh
        geometry={geos.dfirStickerGeo}
        material={mats.dfirStickerMat}
        position={[0.175, 0.115, -0.00916]}
        rotation={[0, Math.PI, -0.1]}
        castShadow
        receiveShadow
      />
    </group>
  )
}
