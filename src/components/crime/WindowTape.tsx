/* Rubalise en X collée sur le cadre de la fenêtre (point d'entrée), modélisée avec Gemini. */
import { useEffect, useMemo } from "react"
import * as THREE from "three"

const TAPE_WIDTH = 0.09
const TAPE_HALF_W = TAPE_WIDTH / 2
const TAPE_ASPECT = 16
const UV_REPEAT_LEN = TAPE_WIDTH * TAPE_ASPECT

const CASING_Z = 0.0535
const EDGE_BEND_X = 0.778
const EDGE_BEND_R = 0.004
const EDGE_BEND_ARC = (Math.PI / 2) * EDGE_BEND_R
const WRAP_TAIL = 0.0295
const X_WRAP = EDGE_BEND_X + EDGE_BEND_ARC + WRAP_TAIL

const OPEN_HALF_X = 0.686
const FLAT_INNER_X = 0.724
const OPEN_BASE_Z = 0.0795
const BOW_AMP = 0.013

interface TapeSpec {
  yLeft: number
  yRight: number
  isOver: boolean
  creaseX: number
  seed: number
}

interface AnchorSpec {
  tapeIdx: 0 | 1
  centerX: number
  yOffset: number
  angle: number
  seed: number
}

const TAPE_SPECS: readonly [TapeSpec, TapeSpec] = [
  { yLeft: 0.485, yRight: -0.47, isOver: false, creaseX: -0.57, seed: 1031 },
  { yLeft: -0.475, yRight: 0.48, isOver: true, creaseX: 0.56, seed: 2089 },
]

const ANCHOR_SPECS: readonly AnchorSpec[] = [
  { tapeIdx: 0, centerX: -0.756, yOffset: 0.015, angle: 0.23, seed: 411 },
  { tapeIdx: 0, centerX: 0.756, yOffset: -0.012, angle: 0.18, seed: 617 },
  { tapeIdx: 1, centerX: -0.756, yOffset: 0.016, angle: -0.21, seed: 823 },
  { tapeIdx: 1, centerX: 0.756, yOffset: 0.014, angle: -0.25, seed: 997 },
]

function makeRng(seed: number): () => number {
  let s = seed >>> 0
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0
    return s / 0x100000000
  }
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)))
  return t * t * (3 - 2 * t)
}

function tapeFrontZ(xU: number, isOver: boolean): number {
  const absX = Math.abs(xU)
  const openBlend = smoothstep(FLAT_INNER_X, OPEN_HALF_X, absX)
  const uSpan = Math.min(1, absX / OPEN_HALF_X)
  const bow = Math.pow(Math.cos(uSpan * Math.PI * 0.5), 1.35)
  const dxCross = xU - 0.004
  const crossBump = isOver
    ? 0.0042 * Math.exp(-(dxCross * dxCross) / (0.135 * 0.135)) +
      0.0012 * Math.exp(-(dxCross * dxCross) / (0.052 * 0.052))
    : 0
  return CASING_Z + openBlend * (OPEN_BASE_Z - CASING_Z + BOW_AMP * bow) + crossBump
}

function foldOntoCasingEdge(
  xU: number,
  yU: number,
  zFront: number,
  normalOffset: number,
  outPos: THREE.Vector3
): void {
  const absX = Math.abs(xU)
  if (absX <= EDGE_BEND_X) {
    outPos.set(xU, yU, zFront + normalOffset)
    return
  }
  const sign = xU < 0 ? -1 : 1
  if (absX <= EDGE_BEND_X + EDGE_BEND_ARC) {
    const phi = (absX - EDGE_BEND_X) / EDGE_BEND_R
    const r = EDGE_BEND_R + normalOffset
    outPos.set(
      sign * (EDGE_BEND_X + r * Math.sin(phi)),
      yU,
      zFront - EDGE_BEND_R + r * Math.cos(phi)
    )
    return
  }
  const rem = absX - (EDGE_BEND_X + EDGE_BEND_ARC)
  outPos.set(
    sign * (EDGE_BEND_X + EDGE_BEND_R + normalOffset),
    yU,
    zFront - EDGE_BEND_R - rem
  )
}

function buildXStations(): number[] {
  const rightHalf: number[] = [
    0.0,
    0.04,
    0.08,
    0.13,
    0.19,
    0.26,
    0.34,
    0.42,
    0.5,
    0.56,
    0.61,
    0.65,
    OPEN_HALF_X,
    0.698,
    0.71,
    FLAT_INNER_X,
    0.75,
    EDGE_BEND_X,
    EDGE_BEND_X + EDGE_BEND_ARC * (1 / 3),
    EDGE_BEND_X + EDGE_BEND_ARC * (2 / 3),
    EDGE_BEND_X + EDGE_BEND_ARC,
    EDGE_BEND_X + EDGE_BEND_ARC + 0.014,
    X_WRAP,
  ]
  const stations: number[] = []
  for (let i = rightHalf.length - 1; i >= 1; i -= 1) {
    stations.push(-rightHalf[i])
  }
  for (let i = 0; i < rightHalf.length; i += 1) {
    stations.push(rightHalf[i])
  }
  return stations
}

function buildTapeGeometry(spec: TapeSpec): THREE.BufferGeometry {
  const xStations = buildXStations()
  const lenVerts = xStations.length
  const widthSegs = 8
  const widVerts = widthSegs + 1

  const yMid = (spec.yLeft + spec.yRight) * 0.5
  const slope = (spec.yRight - spec.yLeft) / (2 * 0.78)
  const theta = Math.atan(slope)
  const cosT = Math.cos(theta)
  const sinT = Math.sin(theta)
  const sRef = (-X_WRAP - TAPE_HALF_W * Math.abs(sinT)) / cosT

  const rnd = makeRng(spec.seed)
  const leftEndJitter = Array.from({ length: widVerts }, () => (rnd() - 0.5) * 0.004)
  const rightEndJitter = Array.from({ length: widVerts }, () => (rnd() - 0.5) * 0.004)

  const vertCount = lenVerts * widVerts
  const positions = new Float32Array(vertCount * 3)
  const uvs = new Float32Array(vertCount * 2)
  const indices: number[] = []
  const tmp = new THREE.Vector3()

  for (let i = 0; i < lenVerts; i += 1) {
    const baseXU = xStations[i]
    for (let j = 0; j < widVerts; j += 1) {
      const vFrac = j / widthSegs
      const v = (vFrac - 0.5) * TAPE_WIDTH
      let xU = baseXU
      if (i === 0) xU += leftEndJitter[j]
      else if (i === lenVerts - 1) xU += rightEndJitter[j]

      const absX = Math.abs(xU)
      const s = (xU + v * sinT) / cosT
      const yBase = yMid + xU * slope + v / cosT

      const openBlend = smoothstep(FLAT_INNER_X, OPEN_HALF_X, absX)
      const spanEnv = smoothstep(0.7, 0.52, absX)
      const uSpan = Math.min(1, absX / OPEN_HALF_X)

      const twistSign = spec.isOver ? -1 : 1
      const twistRad =
        spanEnv *
        twistSign *
        (0.11 * Math.sin((xU / OPEN_HALF_X) * Math.PI) +
          0.018 * Math.cos((xU / OPEN_HALF_X) * Math.PI * 0.5))

      const dxTwist = v * (Math.cos(twistRad) - 1) * -sinT
      const dyTwist = v * (Math.cos(twistRad) - 1) * cosT
      const dzTwist = v * Math.sin(twistRad)

      const cupZ = -0.0014 * spanEnv * Math.pow(v / TAPE_HALF_W, 2)
      const sagY = -0.0055 * openBlend * Math.cos(uSpan * Math.PI * 0.5)

      const dCreaseX = xU - spec.creaseX
      const creaseEnv = Math.exp(-(dCreaseX * dCreaseX) / (0.065 * 0.065))
      const creaseCoord = dCreaseX * 0.82 + v * (spec.isOver ? -0.57 : 0.57)
      const creaseZ =
        creaseEnv *
        (0.0032 * Math.exp(-(creaseCoord * creaseCoord) / (0.018 * 0.018)) -
          0.0015 * Math.exp(-Math.pow((creaseCoord - 0.022) / 0.024, 2)))

      const zFront = tapeFrontZ(xU, spec.isOver) + dzTwist + cupZ + creaseZ
      const xPreFold = xU + dxTwist
      const yPreFold = yBase + dyTwist + sagY

      foldOntoCasingEdge(xPreFold, yPreFold, zFront, 0, tmp)

      const idx = i * widVerts + j
      positions[idx * 3] = tmp.x
      positions[idx * 3 + 1] = tmp.y
      positions[idx * 3 + 2] = tmp.z

      uvs[idx * 2] = (s - sRef) / UV_REPEAT_LEN
      uvs[idx * 2 + 1] = vFrac
    }
  }

  for (let i = 0; i < lenVerts - 1; i += 1) {
    for (let j = 0; j < widthSegs; j += 1) {
      const a = i * widVerts + j
      const b = (i + 1) * widVerts + j
      const c = (i + 1) * widVerts + (j + 1)
      const d = i * widVerts + (j + 1)
      indices.push(a, b, c, a, c, d)
    }
  }

  const geo = new THREE.BufferGeometry()
  geo.setAttribute("position", new THREE.BufferAttribute(positions, 3))
  geo.setAttribute("uv", new THREE.BufferAttribute(uvs, 2))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  return geo
}

function buildGafferPatchGeometry(anchor: AnchorSpec): THREE.BufferGeometry {
  const tape = TAPE_SPECS[anchor.tapeIdx]
  const yMid = (tape.yLeft + tape.yRight) * 0.5
  const slope = (tape.yRight - tape.yLeft) / (2 * 0.78)
  const centerY = yMid + anchor.centerX * slope + anchor.yOffset

  const width = 0.06
  const length = 0.07
  const nx = 10
  const ny = 10
  const cols = nx + 1
  const rows = ny + 1
  const gridCount = cols * rows

  const rnd = makeRng(anchor.seed)
  const tearBot = Array.from(
    { length: cols },
    (_, i) => (rnd() - 0.5) * 0.0075 + (i % 2 === 0 ? -0.0018 : 0.0018)
  )
  const tearTop = Array.from(
    { length: cols },
    (_, i) => (rnd() - 0.5) * 0.0075 + (i % 2 === 0 ? 0.0018 : -0.0018)
  )

  const cosA = Math.cos(anchor.angle)
  const sinA = Math.sin(anchor.angle)
  const thetaTape = Math.atan(slope)
  const cosT = Math.cos(thetaTape)
  const sinT = Math.sin(thetaTape)

  const positions = new Float32Array(gridCount * 2 * 3)
  const uvs = new Float32Array(gridCount * 2 * 2)
  const indices: number[] = []
  const tmp = new THREE.Vector3()

  for (let j = 0; j < rows; j += 1) {
    const vFrac = j / ny
    for (let i = 0; i < cols; i += 1) {
      const uFrac = i / nx
      const lx = (uFrac - 0.5) * width
      const lyMin = -length * 0.5 + tearBot[i]
      const lyMax = length * 0.5 + tearTop[i]
      const ly = lyMin + vFrac * (lyMax - lyMin)

      const gxU = anchor.centerX + lx * cosA - ly * sinA
      const gyU = centerY + lx * sinA + ly * cosA

      // Distance across the yellow tape to subtly step down where duct tape hugs casing wood
      const perpDist = Math.abs(-gxU * sinT + (gyU - yMid) * cosT)
      const onTape = 1 - smoothstep(TAPE_HALF_W - 0.005, TAPE_HALF_W + 0.006, perpDist)
      const wrinkle =
        0.00035 * Math.sin(uFrac * Math.PI * 3.1 + anchor.seed) * Math.sin(vFrac * Math.PI * 2.3)

      const zSurface = tapeFrontZ(gxU, tape.isOver)
      const frontOffset = 0.001 + onTape * 0.0006 + wrinkle
      const backOffset = 0.0004 + onTape * 0.0003

      const frontIdx = j * cols + i
      const backIdx = gridCount + frontIdx

      foldOntoCasingEdge(gxU, gyU, zSurface, frontOffset, tmp)
      positions[frontIdx * 3] = tmp.x
      positions[frontIdx * 3 + 1] = tmp.y
      positions[frontIdx * 3 + 2] = tmp.z
      uvs[frontIdx * 2] = uFrac
      uvs[frontIdx * 2 + 1] = vFrac

      foldOntoCasingEdge(gxU, gyU, zSurface, backOffset, tmp)
      positions[backIdx * 3] = tmp.x
      positions[backIdx * 3 + 1] = tmp.y
      positions[backIdx * 3 + 2] = tmp.z
      uvs[backIdx * 2] = uFrac
      uvs[backIdx * 2 + 1] = vFrac
    }
  }

  // Front and back faces
  for (let j = 0; j < ny; j += 1) {
    for (let i = 0; i < nx; i += 1) {
      const a = j * cols + i
      const b = a + 1
      const c = a + cols + 1
      const d = a + cols
      indices.push(a, b, c, a, c, d)

      const a2 = gridCount + a
      const b2 = gridCount + b
      const c2 = gridCount + c
      const d2 = gridCount + d
      indices.push(a2, c2, b2, a2, d2, c2)
    }
  }

  // Perimeter rim walls for physical tape edge thickness
  for (let i = 0; i < nx; i += 1) {
    const a = i
    const b = i + 1
    indices.push(a, gridCount + a, gridCount + b, a, gridCount + b, b)

    const d = ny * cols + i
    const c = d + 1
    indices.push(d, c, gridCount + c, d, gridCount + c, gridCount + d)
  }
  for (let j = 0; j < ny; j += 1) {
    const a = j * cols
    const d = (j + 1) * cols
    indices.push(a, d, gridCount + d, a, gridCount + d, gridCount + a)

    const b = j * cols + nx
    const c = (j + 1) * cols + nx
    indices.push(b, gridCount + b, gridCount + c, b, gridCount + c, c)
  }

  const geo = new THREE.BufferGeometry()
  geo.setAttribute("position", new THREE.BufferAttribute(positions, 3))
  geo.setAttribute("uv", new THREE.BufferAttribute(uvs, 2))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  return geo
}

function mergeAndDispose(geos: THREE.BufferGeometry[]): THREE.BufferGeometry {
  let totalVerts = 0
  let totalIndices = 0
  for (const g of geos) {
    totalVerts += g.attributes.position.count
    totalIndices += g.index ? g.index.count : g.attributes.position.count
  }

  const positions = new Float32Array(totalVerts * 3)
  const normals = new Float32Array(totalVerts * 3)
  const uvs = new Float32Array(totalVerts * 2)
  const indices = new Uint32Array(totalIndices)

  let vOffset = 0
  let iOffset = 0
  for (const g of geos) {
    const pos = g.attributes.position as THREE.BufferAttribute
    const norm = g.attributes.normal as THREE.BufferAttribute
    const uv = g.attributes.uv as THREE.BufferAttribute
    const count = pos.count

    positions.set(pos.array as Float32Array, vOffset * 3)
    normals.set(norm.array as Float32Array, vOffset * 3)
    uvs.set(uv.array as Float32Array, vOffset * 2)

    if (g.index) {
      const idxArr = g.index.array
      for (let k = 0; k < idxArr.length; k += 1) {
        indices[iOffset + k] = idxArr[k] + vOffset
      }
      iOffset += idxArr.length
    } else {
      for (let k = 0; k < count; k += 1) {
        indices[iOffset + k] = vOffset + k
      }
      iOffset += count
    }

    vOffset += count
    g.dispose()
  }

  const merged = new THREE.BufferGeometry()
  merged.setAttribute("position", new THREE.BufferAttribute(positions, 3))
  merged.setAttribute("normal", new THREE.BufferAttribute(normals, 3))
  merged.setAttribute("uv", new THREE.BufferAttribute(uvs, 2))
  merged.setIndex(new THREE.BufferAttribute(indices, 1))
  return merged
}

function createGafferBumpTexture(): THREE.CanvasTexture | null {
  if (typeof document === "undefined") return null
  const size = 128
  const canvas = document.createElement("canvas")
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext("2d")
  if (ctx) {
    const rnd = makeRng(7331)
    ctx.fillStyle = "#808080"
    ctx.fillRect(0, 0, size, size)
    for (let y = 0; y < size; y += 3) {
      ctx.fillStyle = y % 6 === 0 ? "rgba(255,255,255,0.22)" : "rgba(0,0,0,0.16)"
      ctx.fillRect(0, y, size, 1)
    }
    for (let x = 0; x < size; x += 3) {
      ctx.fillStyle = x % 6 === 0 ? "rgba(255,255,255,0.18)" : "rgba(0,0,0,0.14)"
      ctx.fillRect(x, 0, 1, size)
    }
    for (let i = 0; i < 400; i += 1) {
      const v = Math.floor(110 + rnd() * 36)
      ctx.fillStyle = `rgb(${v},${v},${v})`
      ctx.fillRect(rnd() * size, rnd() * size, 2, 2)
    }
  }
  const tex = new THREE.CanvasTexture(canvas)
  tex.wrapS = THREE.RepeatWrapping
  tex.wrapT = THREE.RepeatWrapping
  tex.repeat.set(2, 2.3)
  tex.needsUpdate = true
  return tex
}

export function WindowTapeX({ textures }: { textures: [THREE.Texture, THREE.Texture] }) {
  const [tex0, tex1] = textures

  const staticRes = useMemo(() => {
    const tapeGeo0 = buildTapeGeometry(TAPE_SPECS[0])
    const tapeGeo1 = buildTapeGeometry(TAPE_SPECS[1])
    const gafferGeo = mergeAndDispose(ANCHOR_SPECS.map((a) => buildGafferPatchGeometry(a)))
    const gafferBump = createGafferBumpTexture()
    const gafferMat = new THREE.MeshStandardMaterial({
      color: "#6e6f73",
      roughness: 0.8,
      metalness: 0,
      bumpMap: gafferBump,
      bumpScale: 0.0008,
    })
    return { tapeGeo0, tapeGeo1, gafferGeo, gafferBump, gafferMat }
  }, [])

  const tapeMats = useMemo(() => {
    const mat0 = new THREE.MeshStandardMaterial({
      map: tex0,
      side: THREE.DoubleSide,
      roughness: 0.55,
      metalness: 0,
    })
    const mat1 = new THREE.MeshStandardMaterial({
      map: tex1,
      side: THREE.DoubleSide,
      roughness: 0.55,
      metalness: 0,
    })
    return [mat0, mat1] as const
  }, [tex0, tex1])

  useEffect(() => {
    return () => {
      staticRes.tapeGeo0.dispose()
      staticRes.tapeGeo1.dispose()
      staticRes.gafferGeo.dispose()
      staticRes.gafferMat.dispose()
      staticRes.gafferBump?.dispose()
    }
  }, [staticRes])

  useEffect(() => {
    return () => {
      tapeMats[0].dispose()
      tapeMats[1].dispose()
    }
  }, [tapeMats])

  return (
    <group>
      <mesh
        geometry={staticRes.tapeGeo0}
        material={tapeMats[0]}
        castShadow
        receiveShadow
      />
      <mesh
        geometry={staticRes.tapeGeo1}
        material={tapeMats[1]}
        castShadow
        receiveShadow
      />
      <mesh
        geometry={staticRes.gafferGeo}
        material={staticRes.gafferMat}
        castShadow
        receiveShadow
      />
    </group>
  )
}
