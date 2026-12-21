/* Porte-bloc du registre (planchette, pince, feuilles, stylo), modélisé avec Gemini. */
import { useEffect, useMemo } from "react"
import { useI18n } from "@/context/i18n"
import * as THREE from "three"

function createRng(seed: number): () => number {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let t = Math.imul(state ^ (state >>> 15), 1 | state)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function roundedRectShape(w: number, h: number, r: number): THREE.Shape {
  const hw = w / 2
  const hh = h / 2
  const shape = new THREE.Shape()
  shape.moveTo(-hw + r, -hh)
  shape.lineTo(hw - r, -hh)
  shape.absarc(hw - r, -hh + r, r, -Math.PI / 2, 0, false)
  shape.lineTo(hw, hh - r)
  shape.absarc(hw - r, hh - r, r, 0, Math.PI / 2, false)
  shape.lineTo(-hw + r, hh)
  shape.absarc(-hw + r, hh - r, r, Math.PI / 2, Math.PI, false)
  shape.lineTo(-hw, -hh + r)
  shape.absarc(-hw + r, -hh + r, r, Math.PI, (3 * Math.PI) / 2, false)
  shape.closePath()
  return shape
}

function createHardboardTextures(): {
  colorMap: THREE.CanvasTexture
  bumpMap: THREE.CanvasTexture
} {
  const size = 512
  const colorCanvas = document.createElement("canvas")
  colorCanvas.width = size
  colorCanvas.height = size
  const ctx = colorCanvas.getContext("2d")

  const bumpSize = 256
  const bumpCanvas = document.createElement("canvas")
  bumpCanvas.width = bumpSize
  bumpCanvas.height = bumpSize
  const bCtx = bumpCanvas.getContext("2d")

  const rand = createRng(260314)

  if (ctx) {
    ctx.fillStyle = "#6b4a2e"
    ctx.fillRect(0, 0, size, size)

    // Subtle pressed-masonite mottled variation
    for (let i = 0; i < 65; i++) {
      const x = rand() * size
      const y = rand() * size
      const rad = 28 + rand() * 84
      const grad = ctx.createRadialGradient(x, y, 2, x, y, rad)
      const light = rand() > 0.48
      grad.addColorStop(0, light ? "rgba(132, 95, 62, 0.11)" : "rgba(68, 43, 24, 0.13)")
      grad.addColorStop(1, "rgba(107, 74, 46, 0)")
      ctx.fillStyle = grad
      ctx.fillRect(x - rad, y - rad, rad * 2, rad * 2)
    }

    // Fine pressed wood-pulp fibres
    for (let i = 0; i < 4200; i++) {
      const x = rand() * size
      const y = rand() * size
      const len = 3 + rand() * 14
      const angle = (rand() - 0.5) * Math.PI
      const tone = rand()
      ctx.strokeStyle =
        tone > 0.65
          ? `rgba(146, 108, 72, ${(0.08 + rand() * 0.11).toFixed(3)})`
          : tone > 0.25
            ? `rgba(74, 48, 28, ${(0.08 + rand() * 0.12).toFixed(3)})`
            : `rgba(54, 34, 18, ${(0.1 + rand() * 0.12).toFixed(3)})`
      ctx.lineWidth = 0.6 + rand() * 1.1
      ctx.beginPath()
      ctx.moveTo(x, y)
      ctx.lineTo(x + Math.cos(angle) * len, y + Math.sin(angle) * len)
      ctx.stroke()
    }

    // Subtle mineral flecks typical of brown hardboard
    for (let i = 0; i < 900; i++) {
      const x = rand() * size
      const y = rand() * size
      const r = 0.5 + rand() * 1.1
      ctx.fillStyle =
        rand() > 0.5 ? "rgba(164, 124, 84, 0.14)" : "rgba(42, 26, 14, 0.16)"
      ctx.fillRect(x, y, r, r)
    }

    // Gentle worn darkening along outer perimeter
    const edgeGrad = ctx.createRadialGradient(
      size * 0.5,
      size * 0.5,
      size * 0.34,
      size * 0.5,
      size * 0.5,
      size * 0.72,
    )
    edgeGrad.addColorStop(0, "rgba(0, 0, 0, 0)")
    edgeGrad.addColorStop(1, "rgba(32, 18, 9, 0.28)")
    ctx.fillStyle = edgeGrad
    ctx.fillRect(0, 0, size, size)
  }

  if (bCtx) {
    bCtx.fillStyle = "#808080"
    bCtx.fillRect(0, 0, bumpSize, bumpSize)
    for (let i = 0; i < 2400; i++) {
      const x = rand() * bumpSize
      const y = rand() * bumpSize
      const len = 2 + rand() * 8
      const angle = (rand() - 0.5) * Math.PI
      const v = Math.floor(96 + rand() * 64)
      bCtx.strokeStyle = `rgba(${v}, ${v}, ${v}, 0.35)`
      bCtx.lineWidth = 0.8 + rand() * 0.8
      bCtx.beginPath()
      bCtx.moveTo(x, y)
      bCtx.lineTo(x + Math.cos(angle) * len, y + Math.sin(angle) * len)
      bCtx.stroke()
    }
  }

  const colorMap = new THREE.CanvasTexture(colorCanvas)
  colorMap.colorSpace = THREE.SRGBColorSpace
  colorMap.anisotropy = 4

  const bumpMap = new THREE.CanvasTexture(bumpCanvas)
  bumpMap.anisotropy = 4

  return { colorMap, bumpMap }
}

function createCarbonSheetTexture(): THREE.CanvasTexture {
  const w = 256
  const h = 360
  const canvas = document.createElement("canvas")
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext("2d")
  const rand = createRng(99104)

  if (ctx) {
    ctx.fillStyle = "#e8d585"
    ctx.fillRect(0, 0, w, h)

    // Subtle paper grain
    for (let i = 0; i < 900; i++) {
      const x = rand() * w
      const y = rand() * h
      ctx.fillStyle =
        rand() > 0.5 ? "rgba(255, 248, 210, 0.22)" : "rgba(168, 146, 78, 0.16)"
      ctx.fillRect(x, y, 1.5, 1.5)
    }

    // Faint carbon-form horizontal lines near bottom margin
    ctx.strokeStyle = "rgba(92, 88, 72, 0.22)"
    ctx.lineWidth = 1
    for (let y = 40; y < h - 10; y += 22) {
      ctx.beginPath()
      ctx.moveTo(16, y)
      ctx.lineTo(w - 16, y)
      ctx.stroke()
    }

    // Slight carbon-copy handling smudge along bottom edge
    const bottomGrad = ctx.createLinearGradient(0, h - 26, 0, h)
    bottomGrad.addColorStop(0, "rgba(70, 62, 42, 0)")
    bottomGrad.addColorStop(1, "rgba(70, 62, 42, 0.18)")
    ctx.fillStyle = bottomGrad
    ctx.fillRect(0, h - 26, w, 26)
  }

  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 4
  return tex
}

function createEdgeOverlayTexture(): THREE.CanvasTexture {
  const w = 256
  const h = 360
  const canvas = document.createElement("canvas")
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext("2d")

  if (ctx) {
    ctx.clearRect(0, 0, w, h)

    // Very slight edge darkening strictly along the outer ~4% border (never touching text)
    const borderX = 11
    const borderY = 14

    const leftGrad = ctx.createLinearGradient(0, 0, borderX, 0)
    leftGrad.addColorStop(0, "rgba(44, 30, 18, 0.16)")
    leftGrad.addColorStop(1, "rgba(44, 30, 18, 0)")
    ctx.fillStyle = leftGrad
    ctx.fillRect(0, 0, borderX, h)

    const rightGrad = ctx.createLinearGradient(w, 0, w - borderX, 0)
    rightGrad.addColorStop(0, "rgba(44, 30, 18, 0.16)")
    rightGrad.addColorStop(1, "rgba(44, 30, 18, 0)")
    ctx.fillStyle = rightGrad
    ctx.fillRect(w - borderX, 0, borderX, h)

    const bottomGrad = ctx.createLinearGradient(0, h, 0, h - borderY)
    bottomGrad.addColorStop(0, "rgba(44, 30, 18, 0.17)")
    bottomGrad.addColorStop(1, "rgba(44, 30, 18, 0)")
    ctx.fillStyle = bottomGrad
    ctx.fillRect(0, h - borderY, w, borderY)

    // Subtle shadow right beneath the metal clip at the very top margin (above header)
    const clipShadow = ctx.createLinearGradient(0, 0, 0, 24)
    clipShadow.addColorStop(0, "rgba(22, 16, 12, 0.26)")
    clipShadow.addColorStop(0.55, "rgba(22, 16, 12, 0.08)")
    clipShadow.addColorStop(1, "rgba(22, 16, 12, 0)")
    ctx.fillStyle = clipShadow
    ctx.fillRect(w * 0.24, 0, w * 0.52, 24)
  }

  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 4
  return tex
}

function createEvidenceTapeTexture(label: string): THREE.CanvasTexture {
  const w = 512
  const h = 128
  const canvas = document.createElement("canvas")
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext("2d")
  const rand = createRng(77412)

  if (ctx) {
    // Deep crime-scene crimson evidence tape
    ctx.fillStyle = "#b5231e"
    ctx.fillRect(0, 0, w, h)

    // Subtle vinyl tape sheen & surface grain
    for (let i = 0; i < 320; i++) {
      const x = rand() * w
      const y = rand() * h
      ctx.fillStyle =
        rand() > 0.5 ? "rgba(255, 190, 180, 0.07)" : "rgba(80, 10, 8, 0.09)"
      ctx.fillRect(x, y, 8 + rand() * 24, 1.5)
    }

    // White border stripes
    ctx.fillStyle = "rgba(248, 244, 236, 0.9)"
    ctx.fillRect(0, 9, w, 5)
    ctx.fillRect(0, h - 14, w, 5)

    // Tamper-evident side ticks
    ctx.fillStyle = "rgba(248, 244, 236, 0.55)"
    for (let x = 18; x < 126; x += 22) {
      ctx.fillRect(x, 24, 9, h - 48)
      ctx.fillRect(w - x - 9, 24, 9, h - 48)
    }

    // Bold "SCELLÉ" centred cleanly inside the visible front span
    ctx.fillStyle = "#f9f6ef"
    ctx.font = "900 54px system-ui, -apple-system, 'Segoe UI', sans-serif"
    ctx.textAlign = "center"
    ctx.textBaseline = "middle"
    ctx.fillText(label, w * 0.5, h * 0.52)

    // Slight adhesive edge darkening
    const topEdge = ctx.createLinearGradient(0, 0, 0, 8)
    topEdge.addColorStop(0, "rgba(40, 4, 4, 0.28)")
    topEdge.addColorStop(1, "rgba(40, 4, 4, 0)")
    ctx.fillStyle = topEdge
    ctx.fillRect(0, 0, w, 8)

    const botEdge = ctx.createLinearGradient(0, h, 0, h - 8)
    botEdge.addColorStop(0, "rgba(40, 4, 4, 0.28)")
    botEdge.addColorStop(1, "rgba(40, 4, 4, 0)")
    ctx.fillStyle = botEdge
    ctx.fillRect(0, h - 8, w, 8)
  }

  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 4
  return tex
}

function createEvidenceTapeGeometry(): THREE.BufferGeometry {
  // Diagonal tape strip across the bottom-right corner (x in [0.1227, 0.165], y in [-0.235, -0.1927]),
  // wrapping cleanly around the straight bottom (y = -0.235) and right (x = +0.165) edges of the board.
  const zFront = 0.0049
  const zBack = -0.0042
  const xEdge = 0.1653
  const yEdge = -0.2353

  const p0: [number, number] = [0.1227, -0.235]
  const p1: [number, number] = [0.1433, -0.235]
  const p2: [number, number] = [0.165, -0.2133]
  const p3: [number, number] = [0.165, -0.1927]

  const cx = 0.149
  const cy = -0.219
  const invSqrt2 = Math.SQRT1_2
  const tapeLen = 0.06
  const tapeWid = 0.0146

  const frontUv = (x: number, y: number): [number, number] => {
    const s = (x - cx + (y - cy)) * invSqrt2
    const t = (-(x - cx) + (y - cy)) * invSqrt2
    return [0.5 + s / tapeLen, 0.5 + t / tapeWid]
  }

  const positions: number[] = []
  const normals: number[] = []
  const uvs: number[] = []

  const pushTri = (
    a: [number, number, number],
    b: [number, number, number],
    c: [number, number, number],
    n: [number, number, number],
    ua: [number, number],
    ub: [number, number],
    uc: [number, number],
  ) => {
    positions.push(...a, ...b, ...c)
    normals.push(...n, ...n, ...n)
    uvs.push(...ua, ...ub, ...uc)
  }

  // Front face (+z)
  const uv0 = frontUv(p0[0], p0[1])
  const uv1 = frontUv(p1[0], p1[1])
  const uv2 = frontUv(p2[0], p2[1])
  const uv3 = frontUv(p3[0], p3[1])
  pushTri(
    [p0[0], p0[1], zFront],
    [p1[0], p1[1], zFront],
    [p2[0], p2[1], zFront],
    [0, 0, 1],
    uv0,
    uv1,
    uv2,
  )
  pushTri(
    [p0[0], p0[1], zFront],
    [p2[0], p2[1], zFront],
    [p3[0], p3[1], zFront],
    [0, 0, 1],
    uv0,
    uv2,
    uv3,
  )

  // Bottom wrapped flap (-y)
  const b0: [number, number, number] = [p0[0], yEdge, zFront]
  const b1: [number, number, number] = [p1[0], yEdge, zFront]
  const b2: [number, number, number] = [p1[0], yEdge, zBack]
  const b3: [number, number, number] = [p0[0], yEdge, zBack]
  pushTri(b0, b3, b2, [0, -1, 0], [0.06, 0.85], [0.06, 0.15], [0.22, 0.15])
  pushTri(b0, b2, b1, [0, -1, 0], [0.06, 0.85], [0.22, 0.15], [0.22, 0.85])

  // Right wrapped flap (+x)
  const r0: [number, number, number] = [xEdge, p2[1], zFront]
  const r1: [number, number, number] = [xEdge, p3[1], zFront]
  const r2: [number, number, number] = [xEdge, p3[1], zBack]
  const r3: [number, number, number] = [xEdge, p2[1], zBack]
  pushTri(r0, r3, r2, [1, 0, 0], [0.78, 0.15], [0.94, 0.15], [0.94, 0.85])
  pushTri(r0, r2, r1, [1, 0, 0], [0.78, 0.15], [0.94, 0.85], [0.78, 0.85])

  const geo = new THREE.BufferGeometry()
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3))
  geo.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3))
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2))
  return geo
}

export function ClipboardModel({ sheet }: { sheet: THREE.Texture }) {
  const { lang } = useI18n()
  const resources = useMemo(() => {
    const geometries: THREE.BufferGeometry[] = []
    const materials: THREE.Material[] = []
    const textures: THREE.Texture[] = []

    const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
      geometries.push(g)
      return g
    }
    const trackMat = <T extends THREE.Material>(m: T): T => {
      materials.push(m)
      return m
    }
    const trackTex = <T extends THREE.Texture>(t: T): T => {
      textures.push(t)
      return t
    }

    // --- Textures ---
    const { colorMap: boardColorMap, bumpMap: boardBumpMap } = createHardboardTextures()
    trackTex(boardColorMap)
    trackTex(boardBumpMap)
    const carbonMap = trackTex(createCarbonSheetTexture())
    const edgeOverlayMap = trackTex(createEdgeOverlayTexture())
    const tapeMap = trackTex(createEvidenceTapeTexture(lang === "en" ? "SEALED" : "SCELLÉ"))

    // --- Materials (MeshStandardMaterial only) ---
    const boardMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: boardColorMap,
        bumpMap: boardBumpMap,
        bumpScale: 0.00055,
        roughness: 0.75,
        metalness: 0.02,
      }),
    )
    const carbonMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: carbonMap,
        roughness: 0.93,
      }),
    )
    const sheet3Mat = trackMat(
      new THREE.MeshStandardMaterial({
        color: "#e2dbc9",
        roughness: 0.94,
      }),
    )
    const dogEarMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: "#d6ceb9",
        roughness: 0.94,
      }),
    )
    const sheet2Mat = trackMat(
      new THREE.MeshStandardMaterial({
        color: "#e6e0d0",
        roughness: 0.93,
      }),
    )
    const sheet1Mat = trackMat(
      new THREE.MeshStandardMaterial({
        color: "#ece7d9",
        roughness: 0.93,
      }),
    )
    const edgeOverlayMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: edgeOverlayMap,
        transparent: true,
        depthWrite: false,
        roughness: 1,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      }),
    )
    const chromeMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: "#b9bec6",
        metalness: 0.85,
        roughness: 0.3,
      }),
    )
    const springSteelMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: "#868d96",
        metalness: 0.85,
        roughness: 0.36,
      }),
    )
    const gripMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: "#26282c",
        roughness: 0.9,
        metalness: 0.05,
      }),
    )
    const penBodyMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: "#1d3a8a",
        roughness: 0.36,
        metalness: 0.08,
      }),
    )
    const penCapMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: "#1d3a8a",
        roughness: 0.28,
        metalness: 0.08,
      }),
    )
    const penTrimMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: "#c6cbd2",
        metalness: 0.85,
        roughness: 0.25,
      }),
    )
    const tapeMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: tapeMap,
        roughness: 0.42,
        metalness: 0.04,
      }),
    )

    // --- 1. Hardboard Clipboard Base (exact 0.33 x 0.47 x 0.008, r = 0.015, hanging hole) ---
    const boardBevel = 0.0008
    const boardShape = roundedRectShape(
      0.33 - 2 * boardBevel,
      0.47 - 2 * boardBevel,
      0.015 - boardBevel,
    )
    const boardHole = new THREE.Path()
    boardHole.absarc(0, 0.22, 0.0055 + boardBevel, 0, Math.PI * 2, true)
    boardShape.holes.push(boardHole)

    const boardGeo = trackGeo(
      new THREE.ExtrudeGeometry(boardShape, {
        depth: 0.008 - 2 * boardBevel,
        bevelEnabled: true,
        bevelSize: boardBevel,
        bevelThickness: boardBevel,
        bevelSegments: 2,
        curveSegments: 16,
      }),
    )
    boardGeo.translate(0, 0, -(0.008 - 2 * boardBevel) / 2)
    const bPos = boardGeo.attributes.position
    const bUv = boardGeo.attributes.uv
    for (let i = 0; i < bPos.count; i++) {
      bUv.setXY(i, (bPos.getX(i) + 0.165) / 0.33, (bPos.getY(i) + 0.235) / 0.47)
    }
    bUv.needsUpdate = true

    // --- 2. Paper Stack Geometries ---
    const topSheetGeo = trackGeo(new THREE.PlaneGeometry(0.3, 0.42))
    const carbonSheetGeo = trackGeo(new THREE.PlaneGeometry(0.296, 0.423))
    const sheet2Geo = trackGeo(new THREE.PlaneGeometry(0.299, 0.419))
    const sheet1Geo = trackGeo(new THREE.PlaneGeometry(0.301, 0.42))

    // Underlying sheet 3 with clipped bottom-left dog-ear corner
    const s3w = 0.302
    const s3h = 0.42
    const cutX = 0.022
    const cutY = 0.028
    const s3Shape = new THREE.Shape()
    s3Shape.moveTo(-s3w / 2 + cutX, -s3h / 2)
    s3Shape.lineTo(s3w / 2, -s3h / 2)
    s3Shape.lineTo(s3w / 2, s3h / 2)
    s3Shape.lineTo(-s3w / 2, s3h / 2)
    s3Shape.lineTo(-s3w / 2, -s3h / 2 + cutY)
    s3Shape.closePath()
    const sheet3Geo = trackGeo(new THREE.ShapeGeometry(s3Shape))

    // Folded dog-ear triangular flap (stays strictly inside z in [0.0040, 0.0044])
    const ax = -s3w / 2
    const ay = -s3h / 2 + cutY
    const bx = -s3w / 2 + cutX
    const by = -s3h / 2
    const px = -s3w / 2
    const py = -s3h / 2
    const abx = bx - ax
    const aby = by - ay
    const tProj = ((px - ax) * abx + (py - ay) * aby) / (abx * abx + aby * aby)
    const fx = ax + tProj * abx
    const fy = ay + tProj * aby
    const rx = 2 * fx - px
    const ry = 2 * fy - py

    const dogEarGeo = trackGeo(new THREE.BufferGeometry())
    dogEarGeo.setAttribute(
      "position",
      new THREE.Float32BufferAttribute(
        [ax, ay, 0.00003, bx, by, 0.00003, rx, ry, 0.00017],
        3,
      ),
    )
    dogEarGeo.computeVertexNormals()

    // --- 3. Metal Spring Clip Geometries ---
    // Base mounting plate (with aligned circular hole for board hanging hole)
    const basePlateShape = roundedRectShape(0.118, 0.03, 0.004)
    const basePlateHole = new THREE.Path()
    basePlateHole.absarc(0, 0.002, 0.006, 0, Math.PI * 2, true)
    basePlateShape.holes.push(basePlateHole)
    const clipBaseGeo = trackGeo(
      new THREE.ExtrudeGeometry(basePlateShape, {
        depth: 0.0018,
        bevelEnabled: true,
        bevelSize: 0.0003,
        bevelThickness: 0.0003,
        bevelSegments: 1,
        curveSegments: 14,
      }),
    )

    // Domed rivets
    const rivetGeo = trackGeo(
      new THREE.SphereGeometry(0.0038, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2),
    )
    rivetGeo.rotateX(Math.PI / 2)
    rivetGeo.scale(1, 1, 0.55)

    // Side hinge cheek brackets (authored in (z_world, y_world), rotatedY(-PI/2))
    const earShape = new THREE.Shape()
    earShape.moveTo(0.0055, 0.222)
    earShape.lineTo(0.0155, 0.2285)
    earShape.lineTo(0.0176, 0.234)
    earShape.lineTo(0.0135, 0.2386)
    earShape.lineTo(0.0055, 0.234)
    earShape.closePath()
    const clipEarGeo = trackGeo(
      new THREE.ExtrudeGeometry(earShape, {
        depth: 0.002,
        bevelEnabled: true,
        bevelSize: 0.0002,
        bevelThickness: 0.0002,
        bevelSegments: 1,
      }),
    )
    clipEarGeo.translate(0, 0, -0.001)
    clipEarGeo.rotateY(-Math.PI / 2)

    // Rolled spring tube and inner torsion axle (axis along X)
    const springTubeGeo = trackGeo(new THREE.CylinderGeometry(0.005, 0.005, 0.114, 18))
    springTubeGeo.rotateZ(Math.PI / 2)

    const springAxleGeo = trackGeo(new THREE.CylinderGeometry(0.0026, 0.0026, 0.123, 12))
    springAxleGeo.rotateZ(Math.PI / 2)

    // Contoured clamping jaw / lever plate (0.12 wide, presses down to y ~ 0.195, z up to 0.020)
    const jawShape = new THREE.Shape()
    jawShape.moveTo(0.0068, 0.191)
    jawShape.lineTo(0.0084, 0.1916)
    jawShape.lineTo(0.007, 0.1952)
    jawShape.lineTo(0.0098, 0.2035)
    jawShape.lineTo(0.0145, 0.2135)
    jawShape.lineTo(0.0188, 0.2245)
    jawShape.lineTo(0.0199, 0.2322)
    jawShape.lineTo(0.0188, 0.2362)
    jawShape.lineTo(0.017, 0.236)
    jawShape.lineTo(0.0181, 0.232)
    jawShape.lineTo(0.0168, 0.2245)
    jawShape.lineTo(0.0126, 0.2138)
    jawShape.lineTo(0.0079, 0.204)
    jawShape.lineTo(0.0052, 0.1952)
    jawShape.closePath()
    const clipJawGeo = trackGeo(
      new THREE.ExtrudeGeometry(jawShape, {
        depth: 0.1194,
        bevelEnabled: true,
        bevelSize: 0.0003,
        bevelThickness: 0.0003,
        bevelSegments: 1,
      }),
    )
    clipJawGeo.translate(0, 0, -0.0597)
    clipJawGeo.rotateY(-Math.PI / 2)

    // Embossed central thumb-lever ridge on the clip plate
    const leverTabShape = roundedRectShape(0.044, 0.017, 0.003)
    const clipLeverTabGeo = trackGeo(
      new THREE.ExtrudeGeometry(leverTabShape, {
        depth: 0.0012,
        bevelEnabled: true,
        bevelSize: 0.0004,
        bevelThickness: 0.0004,
        bevelSegments: 1,
        curveSegments: 10,
      }),
    )
    clipLeverTabGeo.translate(0, 0, -0.0006)

    // Rubberized grip strip beneath the jaw contact lip
    const clipGripGeo = trackGeo(new THREE.BoxGeometry(0.114, 0.0044, 0.0012))

    // Chrome hanging tab with punched ring hole at top centre of clip
    const hangTabShape = new THREE.Shape()
    hangTabShape.moveTo(-0.0105, 0.229)
    hangTabShape.lineTo(0.0105, 0.229)
    hangTabShape.lineTo(0.0105, 0.2395)
    hangTabShape.absarc(0, 0.2395, 0.0105, 0, Math.PI, false)
    hangTabShape.closePath()
    const hangHole = new THREE.Path()
    hangHole.absarc(0, 0.2395, 0.0052, 0, Math.PI * 2, true)
    hangTabShape.holes.push(hangHole)
    const clipHangTabGeo = trackGeo(
      new THREE.ExtrudeGeometry(hangTabShape, {
        depth: 0.0014,
        bevelEnabled: true,
        bevelSize: 0.00025,
        bevelThickness: 0.00025,
        bevelSegments: 1,
        curveSegments: 18,
      }),
    )
    clipHangTabGeo.translate(0, 0, -0.0007)

    // --- 4. Ballpoint Pen Geometries ---
    const penBarrelGeo = trackGeo(new THREE.CylinderGeometry(0.0056, 0.0054, 0.118, 10))
    const penCollarGeo = trackGeo(new THREE.CylinderGeometry(0.0064, 0.0059, 0.0046, 16))

    const penConeGeo = trackGeo(
      new THREE.LatheGeometry(
        [
          new THREE.Vector2(0.0001, -0.0985),
          new THREE.Vector2(0.0008, -0.098),
          new THREE.Vector2(0.001, -0.0955),
          new THREE.Vector2(0.0018, -0.0935),
          new THREE.Vector2(0.0054, -0.077),
          new THREE.Vector2(0.0054, -0.076),
        ],
        16,
      ),
    )

    const penCapGeo = trackGeo(
      new THREE.LatheGeometry(
        [
          new THREE.Vector2(0.0055, 0.043),
          new THREE.Vector2(0.0065, 0.0442),
          new THREE.Vector2(0.0064, 0.085),
          new THREE.Vector2(0.0055, 0.0895),
          new THREE.Vector2(0.0035, 0.0916),
          new THREE.Vector2(0.0001, 0.0924),
        ],
        16,
      ),
    )

    // Pocket clip reaching across the right board edge onto the front hardboard margin
    const penClipShape = new THREE.Shape()
    penClipShape.moveTo(-0.005, 0.0845)
    penClipShape.lineTo(-0.0128, 0.0835)
    penClipShape.lineTo(-0.0132, 0.0815)
    penClipShape.lineTo(-0.0124, 0.0365)
    penClipShape.lineTo(-0.0112, 0.0345)
    penClipShape.lineTo(-0.0098, 0.0365)
    penClipShape.lineTo(-0.0106, 0.0795)
    penClipShape.lineTo(-0.005, 0.0802)
    penClipShape.closePath()
    const penClipGeo = trackGeo(
      new THREE.ExtrudeGeometry(penClipShape, {
        depth: 0.0026,
        bevelEnabled: true,
        bevelSize: 0.00025,
        bevelThickness: 0.00025,
        bevelSegments: 1,
      }),
    )
    penClipGeo.translate(0, 0, -0.0013)

    // --- 5. Red Evidence Tape "SCELLÉ" ---
    const tapeGeo = trackGeo(createEvidenceTapeGeometry())

    return {
      geometries,
      materials,
      textures,
      boardGeo,
      boardMat,
      topSheetGeo,
      carbonSheetGeo,
      carbonMat,
      sheet3Geo,
      sheet3Mat,
      dogEarGeo,
      dogEarMat,
      sheet2Geo,
      sheet2Mat,
      sheet1Geo,
      sheet1Mat,
      edgeOverlayMat,
      clipBaseGeo,
      rivetGeo,
      clipEarGeo,
      springTubeGeo,
      springAxleGeo,
      clipJawGeo,
      clipLeverTabGeo,
      clipGripGeo,
      clipHangTabGeo,
      chromeMat,
      springSteelMat,
      gripMat,
      penBarrelGeo,
      penCollarGeo,
      penConeGeo,
      penCapGeo,
      penClipGeo,
      penBodyMat,
      penCapMat,
      penTrimMat,
      tapeGeo,
      tapeMat,
    }
  }, [lang])

  const topSheetMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        map: sheet,
        roughness: 0.92,
      }),
    [sheet],
  )

  useEffect(() => {
    return () => {
      resources.geometries.forEach((g) => g.dispose())
      resources.materials.forEach((m) => m.dispose())
      resources.textures.forEach((t) => t.dispose())
    }
  }, [resources])

  useEffect(() => {
    return () => {
      topSheetMat.dispose()
    }
  }, [topSheetMat])

  return (
    <group>
      {/* Brown hardboard base (0.33 x 0.47 x 0.008, r = 0.015, top-centre hanging hole) */}
      <mesh
        geometry={resources.boardGeo}
        material={resources.boardMat}
        castShadow
        receiveShadow
      />

      {/* Underlying paper stack (all strictly between z = 0.0040 and z = 0.0044) */}
      <mesh
        geometry={resources.carbonSheetGeo}
        material={resources.carbonMat}
        position={[0.003, -0.0175, 0.0041]}
        rotation={[0, 0, -0.015]}
        receiveShadow
      />

      <group position={[-0.0055, -0.0155, 0.0042]} rotation={[0, 0, -0.02]}>
        <mesh
          geometry={resources.sheet3Geo}
          material={resources.sheet3Mat}
          receiveShadow
        />
        <mesh
          geometry={resources.dogEarGeo}
          material={resources.dogEarMat}
          receiveShadow
        />
      </group>

      <mesh
        geometry={resources.sheet2Geo}
        material={resources.sheet2Mat}
        position={[0.003, -0.009, 0.0043]}
        rotation={[0, 0, 0.018]}
        receiveShadow
      />

      <mesh
        geometry={resources.sheet1Geo}
        material={resources.sheet1Mat}
        position={[-0.002, -0.011, 0.00438]}
        rotation={[0, 0, -0.011]}
        receiveShadow
      />

      {/* Top printed sheet: exact 0.30 x 0.42 centred at (0, -0.01, 0.0045) */}
      <mesh
        geometry={resources.topSheetGeo}
        material={topSheetMat}
        position={[0, -0.01, 0.0045]}
        receiveShadow
      />

      {/* Subtle outer edge & under-clip shadow overlay (z >= 0.0046, clear of text & rows) */}
      <mesh
        geometry={resources.topSheetGeo}
        material={resources.edgeOverlayMat}
        position={[0, -0.01, 0.0047]}
        receiveShadow
      />

      {/* Chrome lever spring clip at top centre */}
      <group>
        <mesh
          geometry={resources.clipBaseGeo}
          material={resources.chromeMat}
          position={[0, 0.218, 0.0043]}
          castShadow
          receiveShadow
        />
        <mesh
          geometry={resources.rivetGeo}
          material={resources.chromeMat}
          position={[-0.044, 0.218, 0.0063]}
          castShadow
          receiveShadow
        />
        <mesh
          geometry={resources.rivetGeo}
          material={resources.chromeMat}
          position={[0.044, 0.218, 0.0063]}
          castShadow
          receiveShadow
        />
        <mesh
          geometry={resources.clipEarGeo}
          material={resources.chromeMat}
          position={[-0.058, 0, 0]}
          castShadow
          receiveShadow
        />
        <mesh
          geometry={resources.clipEarGeo}
          material={resources.chromeMat}
          position={[0.058, 0, 0]}
          castShadow
          receiveShadow
        />
        <mesh
          geometry={resources.springTubeGeo}
          material={resources.chromeMat}
          position={[0, 0.234, 0.0135]}
          castShadow
          receiveShadow
        />
        <mesh
          geometry={resources.springAxleGeo}
          material={resources.springSteelMat}
          position={[0, 0.234, 0.0135]}
          castShadow
          receiveShadow
        />
        <mesh
          geometry={resources.clipJawGeo}
          material={resources.chromeMat}
          castShadow
          receiveShadow
        />
        <mesh
          geometry={resources.clipLeverTabGeo}
          material={resources.chromeMat}
          position={[0, 0.214, 0.0147]}
          rotation={[-0.41, 0, 0]}
          castShadow
          receiveShadow
        />
        <mesh
          geometry={resources.clipGripGeo}
          material={resources.gripMat}
          position={[0, 0.1955, 0.005]}
          castShadow
          receiveShadow
        />
        <mesh
          geometry={resources.clipHangTabGeo}
          material={resources.chromeMat}
          position={[0, 0, 0.0074]}
          castShadow
          receiveShadow
        />
      </group>

      {/* Blue ballpoint pen clipped onto the right side of the board */}
      <group position={[0.1712, 0.068, 0.0042]}>
        <mesh
          geometry={resources.penBarrelGeo}
          material={resources.penBodyMat}
          position={[0, -0.018, 0]}
          castShadow
          receiveShadow
        />
        <mesh
          geometry={resources.penConeGeo}
          material={resources.penTrimMat}
          receiveShadow
        />
        <mesh
          geometry={resources.penCollarGeo}
          material={resources.penTrimMat}
          position={[0, 0.042, 0]}
          receiveShadow
        />
        <mesh
          geometry={resources.penCapGeo}
          material={resources.penCapMat}
          castShadow
          receiveShadow
        />
        <mesh
          geometry={resources.penClipGeo}
          material={resources.penTrimMat}
          position={[0, 0, 0.0015]}
          castShadow
          receiveShadow
        />
      </group>

      {/* Red evidence tape "SCELLÉ" wrapped across the bottom-right corner */}
      <mesh
        geometry={resources.tapeGeo}
        material={resources.tapeMat}
        receiveShadow
      />
    </group>
  )
}
