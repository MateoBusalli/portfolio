/* Trench d'inspecteur (modèle Gemini, proportions d'un vrai trench croisé taille M/L). */
/* Classic double-breasted men's trench coat (size M/L on a slim mannequin, metres).
 * Real-world proportions used:
 *   Length (back neck to hem): 105 cm (COAT_LEN = 1.05)
 *   Shoulder width: ~49 cm outer (38.6 cm body seam-to-seam + set-in sleeve caps), ~20° shoulder slope
 *   Chest: ~103 cm circ (38.4 × 20.2 cm) | Cinched natural waist: ~87 cm at y = -0.485
 *   Hem sweep: ~48.4 cm wide (gentle A-line flare + drape folds)
 *   Set-in sleeves: 63.4 cm shoulder-to-cuff, hanging slightly forward with 2.6 cm cuff straps & buckles
 *   Neckline: ~40.5 cm circ, front 5.0 cm lower than back (origin at back neck hanger loop)
 *   Shirt-style turn-down collar: 3.0 cm stand (max y = +0.030), 6.0 cm fall, points resting on chest
 *   Wide notched lapels: ~9.5 cm at peak with clean ~2.3 cm V-notch, running to top button row
 *   Double-breasted front: 2×4 horn buttons (11 cm column spacing), left-over-right placket
 *   Gun flap (right chest): ~15 × 20 cm | Back storm flap/yoke: ~25 cm drop
 *   Epaulettes: 4.0 × 10.6 cm, 3.0 mm thick, flat on shoulders with pointed inner tips
 *   Belt: 4.6 cm wide at y = -0.485 with 4 loops, rectangular buckle & hanging free ends
 *   Slanted welt hip pockets with flaps: ~13.5 cm wide, 17° slant around y = -0.70, plus 40 cm back vent
 */
import * as THREE from "three"

export const COAT_LEN = 1.05

const UPV = new THREE.Vector3(0, 1, 0)
const BEIGE = "#bca374"
const BEIGE_L = "#cbb486"
const BEIGE_D = "#9a8256"
const LINING = "#5c4a35"
const BROWN = "#3e2b1a"

// [s, ySide, a (half-width z), f (front +x), k (back -x), cx, sq (squircle fullness)]
const BODY_STATIONS: readonly [number, number, number, number, number, number, number][] = [
  [0.0, -0.012, 0.072, 0.056, 0.052, 0.044, 0.02],
  [0.015, -0.024, 0.106, 0.068, 0.06, 0.044, 0.06],
  [0.03, -0.037, 0.144, 0.079, 0.068, 0.043, 0.09],
  [0.045, -0.052, 0.18, 0.088, 0.074, 0.043, 0.11],
  [0.068, -0.074, 0.193, 0.098, 0.08, 0.043, 0.11],
  [0.12, -0.124, 0.194, 0.107, 0.086, 0.043, 0.11],
  [0.2, -0.2, 0.191, 0.112, 0.09, 0.042, 0.1],
  [0.295, -0.295, 0.183, 0.109, 0.087, 0.042, 0.09],
  [0.395, -0.395, 0.171, 0.101, 0.082, 0.041, 0.07],
  [0.455, -0.455, 0.163, 0.096, 0.078, 0.04, 0.06],
  [0.485, -0.485, 0.157, 0.092, 0.075, 0.04, 0.06],
  [0.525, -0.525, 0.167, 0.098, 0.079, 0.04, 0.06],
  [0.605, -0.605, 0.183, 0.105, 0.086, 0.039, 0.05],
  [0.7, -0.7, 0.197, 0.112, 0.093, 0.038, 0.04],
  [0.82, -0.82, 0.214, 0.119, 0.1, 0.037, 0.04],
  [0.935, -0.935, 0.229, 0.125, 0.106, 0.036, 0.03],
  [COAT_LEN, -COAT_LEN, 0.242, 0.13, 0.112, 0.035, 0.03],
]

// [y, cx, cz, rx, rz]
const SLEEVE_RINGS: readonly [number, number, number, number, number][] = [
  [-0.056, 0.042, 0.15, 0.04, 0.024],
  [-0.072, 0.043, 0.184, 0.052, 0.036],
  [-0.105, 0.044, 0.206, 0.058, 0.042],
  [-0.165, 0.046, 0.214, 0.058, 0.043],
  [-0.255, 0.05, 0.215, 0.055, 0.041],
  [-0.36, 0.057, 0.213, 0.052, 0.039],
  [-0.47, 0.066, 0.213, 0.05, 0.037],
  [-0.575, 0.074, 0.218, 0.048, 0.036],
  [-0.625, 0.078, 0.221, 0.044, 0.033],
  [-0.665, 0.08, 0.223, 0.047, 0.035],
  [-0.69, 0.081, 0.224, 0.048, 0.035],
]

// [s, thIn, thOut, lift] — rows 0..1 form the collar-to-lapel gorge & V-notch, row 2 is the ~9.5 cm peak
const LAPEL_K: readonly [number, number, number, number][] = [
  [0.036, 0.25, 0.36, 0.0005],
  [0.074, 0.23, 0.34, 0.0015],
  [0.112, 0.2, 0.72, 0.005],
  [0.172, 0.14, 0.62, 0.0045],
  [0.232, 0.07, 0.47, 0.0035],
  [0.288, 0.01, 0.34, 0.0025],
  [0.325, -0.05, 0.24, 0.0015],
]

function stationAt(s: number): [number, number, number, number, number, number] {
  if (s <= BODY_STATIONS[0][0]) {
    const r = BODY_STATIONS[0]
    return [r[1], r[2], r[3], r[4], r[5], r[6]]
  }
  for (let i = 0; i < BODY_STATIONS.length - 1; i++) {
    const r0 = BODY_STATIONS[i]
    const r1 = BODY_STATIONS[i + 1]
    if (s >= r0[0] && s <= r1[0]) {
      const t = (s - r0[0]) / (r1[0] - r0[0])
      return [
        r0[1] + (r1[1] - r0[1]) * t,
        r0[2] + (r1[2] - r0[2]) * t,
        r0[3] + (r1[3] - r0[3]) * t,
        r0[4] + (r1[4] - r0[4]) * t,
        r0[5] + (r1[5] - r0[5]) * t,
        r0[6] + (r1[6] - r0[6]) * t,
      ]
    }
  }
  const l = BODY_STATIONS[BODY_STATIONS.length - 1]
  return [l[1], l[2], l[3], l[4], l[5], l[6]]
}

function foldAt(s: number, th: number): number {
  const waistGather = 0.0038 * Math.exp(-Math.pow((s - 0.485) / 0.09, 2))
  const sk = Math.max(0, (s - 0.48) / (COAT_LEN - 0.48))
  const skirtAmp = 0.013 * sk * sk
  const frontCalm = 1 - 0.45 * Math.pow(Math.max(0, Math.cos(th)), 3)
  const wave =
    0.5 * Math.cos(5 * th + 0.4) +
    0.3 * Math.sin(7 * th - 0.6) +
    0.2 * Math.cos(9 * th + 1.1)
  return (waistGather + skirtAmp) * frontCalm * wave
}

function rawPt(s: number, th: number): THREE.Vector3 {
  const [ySide, a, f, k, cx, sq] = stationAt(s)
  const ct = Math.cos(th)
  const st = Math.sin(th)
  const s2 = Math.sin(2 * th)
  const squircle = 1 + sq * s2 * s2
  const dr = foldAt(s, th)
  const b = ct >= 0 ? f : k
  const neckFade = s < 0.15 ? Math.pow(1 - s / 0.15, 1.35) : 0
  const backLift = 0.01 * Math.pow(Math.max(0, -ct), 1.4)
  const frontDrop = 0.04 * Math.pow(Math.max(0, ct), 1.6)
  const py = ySide + neckFade * (backLift - frontDrop)
  return new THREE.Vector3(
    cx + ct * (b * squircle + dr),
    py,
    st * (a * squircle + dr)
  )
}

function surf(s: number, th: number, off = 0): { p: THREE.Vector3; n: THREE.Vector3 } {
  const ds = 0.004
  const dth = 0.008
  const s0 = Math.max(0, s - ds)
  const s1 = Math.min(COAT_LEN, s + ds)
  const p = rawPt(s, th)
  const dT = rawPt(s, th + dth).sub(rawPt(s, th - dth))
  const dS = rawPt(s1, th).sub(rawPt(s0, th))
  const n = new THREE.Vector3().crossVectors(dT, dS).normalize()
  return { p: p.addScaledVector(n, off), n }
}

function mkGeo(pos: number[], idx: number[]): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry()
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3))
  g.setIndex(idx)
  g.computeVertexNormals()
  return g
}

function merge(geos: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const pos: number[] = []
  const idx: number[] = []
  let off = 0
  for (const g of geos) {
    const p = g.attributes.position as THREE.BufferAttribute
    for (let i = 0; i < p.count; i++) pos.push(p.getX(i), p.getY(i), p.getZ(i))
    const gi = g.index
    if (gi) {
      for (let i = 0; i < gi.count; i++) idx.push(gi.getX(i) + off)
    } else {
      for (let i = 0; i < p.count; i++) idx.push(i + off)
    }
    off += p.count
    g.dispose()
  }
  return mkGeo(pos, idx)
}

function ringLoft(rings: THREE.Vector3[][], closed = true): THREE.BufferGeometry {
  const pos: number[] = []
  const idx: number[] = []
  const n = rings[0].length
  for (const ring of rings) {
    for (const v of ring) pos.push(v.x, v.y, v.z)
  }
  const segs = closed ? n : n - 1
  for (let r = 0; r < rings.length - 1; r++) {
    for (let i = 0; i < segs; i++) {
      const i1 = (i + 1) % n
      const p = r * n + i
      const p1 = r * n + i1
      idx.push(p, p1, p + n, p1, p1 + n, p + n)
    }
  }
  return mkGeo(pos, idx)
}

function gridPatch(
  rows: number,
  cols: number,
  fn: (u: number, v: number) => { p: THREE.Vector3; n: THREE.Vector3 },
  thick = 0
): THREE.BufferGeometry {
  const pos: number[] = []
  const idx: number[] = []
  const R = rows + 1
  const C = cols + 1
  const pts: { p: THREE.Vector3; n: THREE.Vector3 }[] = []
  for (let r = 0; r < R; r++) {
    for (let c = 0; c < C; c++) {
      const s = fn(r / rows, c / cols)
      pts.push(s)
      pos.push(s.p.x, s.p.y, s.p.z)
    }
  }
  if (thick > 0) {
    for (const { p, n } of pts) {
      pos.push(p.x + n.x * thick, p.y + n.y * thick, p.z + n.z * thick)
    }
    const O = R * C
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const a = r * C + c
        const b = a + 1
        const d = a + C
        const e = d + 1
        idx.push(O + a, O + b, O + d, O + b, O + e, O + d, a, d, b, b, d, e)
      }
    }
    for (let c = 0; c < cols; c++) {
      const t = c
      const bt = rows * C + c
      idx.push(
        t, t + 1, O + t,
        t + 1, O + t + 1, O + t,
        bt, O + bt, bt + 1,
        bt + 1, O + bt, O + bt + 1
      )
    }
    for (let r = 0; r < rows; r++) {
      const l = r * C
      const rt = l + cols
      idx.push(
        l, O + l, l + C,
        l + C, O + l, O + l + C,
        rt, rt + C, O + rt,
        rt + C, O + rt + C, O + rt
      )
    }
  } else {
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const a = r * C + c
        const b = a + 1
        const d = a + C
        const e = d + 1
        idx.push(a, b, d, b, e, d)
      }
    }
  }
  return mkGeo(pos, idx)
}

function bodyGeometry(seg = 36): THREE.BufferGeometry {
  const rings = BODY_STATIONS.map(([s]) => {
    const vt = Math.max(0, (s - 0.65) / (COAT_LEN - 0.65))
    const ring: THREE.Vector3[] = []
    for (let i = 0; i <= seg; i++) {
      const th =
        -Math.PI +
        (i / seg) * Math.PI * 2 +
        (i === 0 ? 0.042 : i === seg ? -0.042 : 0) * vt
      const off = (i === 0 ? 0.0045 : i === seg ? -0.004 : 0) * vt
      ring.push(surf(s, th, off).p)
    }
    return ring
  })
  return ringLoft(rings, false)
}

function collarGeos(seg = 24): {
  stand: THREE.BufferGeometry
  standLin: THREE.BufferGeometry
  fall: THREE.BufferGeometry
} {
  const gap = 0.34
  const st0: THREE.Vector3[] = []
  const st1: THREE.Vector3[] = []
  const li0: THREE.Vector3[] = []
  const li1: THREE.Vector3[] = []
  const fCrest: THREE.Vector3[] = []
  const fMid: THREE.Vector3[] = []
  const fBot: THREE.Vector3[] = []
  const fRim: THREE.Vector3[] = []

  for (let i = 0; i <= seg; i++) {
    const th = gap + (i / seg) * (Math.PI * 2 - gap * 2)
    const back = (1 - Math.cos(th)) * 0.5
    const front = Math.max(0, Math.cos(th))
    const tip = Math.pow(front, 2.2)
    const sgn = th < Math.PI ? 1 : -1

    const pNeck = rawPt(0, th)
    const dT = rawPt(0, th + 0.008).sub(rawPt(0, th - 0.008))
    const horizN = new THREE.Vector3(-dT.z, 0, dT.x).normalize()

    const standH = 0.022 + 0.008 * back
    const pSt0 = pNeck.clone().addScaledVector(horizN, -0.002).add(new THREE.Vector3(0, -0.005, 0))
    const pSt1 = pNeck.clone().addScaledVector(horizN, -0.002).add(new THREE.Vector3(0, standH, 0))
    st0.push(pSt0)
    st1.push(pSt1)
    li0.push(pSt0.clone().addScaledVector(horizN, -0.002))
    li1.push(pSt1.clone().addScaledVector(horizN, -0.002))

    const pCrest = pNeck.clone().addScaledVector(horizN, 0.005).add(new THREE.Vector3(0, standH + 0.002, 0))
    const sFall = 0.021 + 0.01 * back * back + 0.044 * tip
    const thFall = th + sgn * 0.14 * tip
    const tipLift = 0.004 * tip
    const botS = surf(sFall, thFall, 0.0085 + tipLift)
    const rimS = surf(sFall, thFall, 0.0052 + tipLift)
    const midS = surf(sFall * 0.5, (th + thFall) * 0.5, 0.01)
    const pMid = pCrest.clone().lerp(botS.p, 0.48).addScaledVector(midS.n, 0.005)

    fCrest.push(pCrest)
    fMid.push(pMid)
    fBot.push(botS.p)
    fRim.push(rimS.p)
  }

  const fallMain = ringLoft([st1, fCrest, fMid, fBot, fRim], false)
  const capPos: number[] = []
  const capIdx: number[] = []
  for (const endIdx of [0, seg]) {
    const base = capPos.length / 3
    for (const v of [fCrest[endIdx], fMid[endIdx], fBot[endIdx], fRim[endIdx]]) {
      capPos.push(v.x, v.y, v.z)
    }
    capIdx.push(base, base + 1, base + 3, base + 1, base + 2, base + 3)
  }
  return {
    stand: ringLoft([st0, st1], false),
    standLin: ringLoft([li0, li1], false),
    fall: merge([fallMain, mkGeo(capPos, capIdx)]),
  }
}

function buckleGeo(s: number, th: number, off: number): THREE.BufferGeometry {
  const { p, n } = surf(s, th, off)
  const right = new THREE.Vector3().crossVectors(UPV, n).normalize()
  const up = new THREE.Vector3().crossVectors(n, right).normalize()
  const m = new THREE.Matrix4().makeBasis(right, up, n)
  const parts: [[number, number, number], [number, number, number]][] = [
    [[0.044, 0.0065, 0.007], [0, 0.024, 0]],
    [[0.044, 0.0065, 0.007], [0, -0.024, 0]],
    [[0.0065, 0.054, 0.007], [-0.0188, 0, 0]],
    [[0.0065, 0.054, 0.007], [0.0188, 0, 0]],
    [[0.021, 0.0045, 0.0055], [0.005, 0, 0.0015]],
  ]
  return merge(
    parts.map(([sz, tr]) => {
      const g = new THREE.BoxGeometry(sz[0], sz[1], sz[2])
      g.translate(tr[0], tr[1], tr[2])
      g.applyMatrix4(m)
      g.translate(p.x, p.y, p.z)
      return g
    })
  )
}

function sleeveGeos(side: 1 | -1, seg = 12): {
  sleeve: THREE.BufferGeometry
  lining: THREE.BufferGeometry
  cuff: THREE.BufferGeometry
  tab: THREE.BufferGeometry
  buckle: THREE.BufferGeometry
} {
  const ringPts = (y: number, cx: number, cz: number, rx: number, rz: number, crease: number) =>
    Array.from({ length: seg }, (_, i) => {
      const a = (i / seg) * Math.PI * 2
      const c = crease * Math.sin(3 * a + side * 0.8)
      return new THREE.Vector3(
        cx + Math.cos(a) * (rx + c),
        y,
        side * cz + Math.sin(a) * (rz + c)
      )
    })

  const sleeve = ringLoft(
    SLEEVE_RINGS.map(([y, cx, cz, rx, rz], r) =>
      ringPts(y, cx, cz, rx, rz, r >= 4 ? 0.002 : 0)
    )
  )

  const hem = SLEEVE_RINGS[SLEEVE_RINGS.length - 1]
  const lining = ringLoft([
    ringPts(hem[0], hem[1], hem[2], hem[3] * 0.92, hem[4] * 0.92, 0),
    ringPts(hem[0] + 0.028, hem[1], hem[2], hem[3] * 0.82, hem[4] * 0.82, 0),
    ringPts(hem[0] + 0.052, hem[1], hem[2], 0.004, 0.004, 0),
  ])

  const [cy, cx, cz, rx, rz] = SLEEVE_RINGS[8]
  const cuff = ringLoft([
    ringPts(cy - 0.013, cx, cz, rx + 0.001, rz + 0.001, 0),
    ringPts(cy - 0.013, cx, cz, rx + 0.0055, rz + 0.0055, 0),
    ringPts(cy + 0.013, cx, cz, rx + 0.0055, rz + 0.0055, 0),
    ringPts(cy + 0.013, cx, cz, rx + 0.001, rz + 0.001, 0),
  ])

  const tab = gridPatch(
    1,
    3,
    (u, v) => {
      const ang = 0.65 - v * 0.55
      const taper = v > 0.7 ? 1 - (v - 0.7) / 0.36 : 1
      const py = cy + (u - 0.5) * 0.022 * taper
      const px = cx + Math.cos(ang) * (rx + 0.0062)
      const pz = side * (cz + Math.sin(ang) * (rz + 0.0062))
      const n = new THREE.Vector3(Math.cos(ang) / rx, 0, (side * Math.sin(ang)) / rz).normalize()
      return { p: new THREE.Vector3(px, py, pz), n }
    },
    0.0025
  )

  const bAng = 0.65
  const bn = new THREE.Vector3(Math.cos(bAng) / rx, 0, (side * Math.sin(bAng)) / rz).normalize()
  const bp = new THREE.Vector3(
    cx + Math.cos(bAng) * (rx + 0.0075),
    cy,
    side * (cz + Math.sin(bAng) * (rz + 0.0075))
  )
  const bRight = new THREE.Vector3().crossVectors(UPV, bn).normalize()
  const bm = new THREE.Matrix4().makeBasis(bRight, UPV, bn)
  const bParts: [[number, number, number], [number, number, number]][] = [
    [[0.016, 0.004, 0.005], [0, 0.012, 0]],
    [[0.016, 0.004, 0.005], [0, -0.012, 0]],
    [[0.004, 0.028, 0.005], [-0.006, 0, 0]],
    [[0.004, 0.028, 0.005], [0.006, 0, 0]],
  ]
  const buckle = merge(
    bParts.map(([sz, tr]) => {
      const g = new THREE.BoxGeometry(sz[0], sz[1], sz[2])
      g.translate(tr[0], tr[1], tr[2])
      g.applyMatrix4(bm)
      g.translate(bp.x, bp.y, bp.z)
      return g
    })
  )

  return { sleeve, lining, cuff, tab, buckle }
}

export function notePocket(): { p: THREE.Vector3; n: THREE.Vector3 } {
  const t = 0.42
  const s = 0.68 + 0.042 * t
  const th = -(0.37 + 0.76 * t)
  return surf(s, th, 0.0055)
}

export function coatParts(): { geo: THREE.BufferGeometry; color: string }[] {
  const bodyB: THREE.BufferGeometry[] = []
  const lightB: THREE.BufferGeometry[] = []
  const darkB: THREE.BufferGeometry[] = []
  const linB: THREE.BufferGeometry[] = []
  const hwB: THREE.BufferGeometry[] = []

  const btn = (s: number, th: number, off: number, r = 0.0115, h = 0.005) => {
    const g = new THREE.CylinderGeometry(r, r, h, 8)
    const { p, n } = surf(s, th, off)
    g.applyMatrix4(
      new THREE.Matrix4().makeRotationFromQuaternion(
        new THREE.Quaternion().setFromUnitVectors(UPV, n)
      )
    )
    g.translate(p.x, p.y, p.z)
    hwB.push(g)
  }

  // Main coat shell
  bodyB.push(bodyGeometry())

  // Shirt-style turn-down collar
  const col = collarGeos()
  darkB.push(col.stand)
  linB.push(col.standLin)
  lightB.push(col.fall)

  // Interior linings: neck bowl, hem facing, back vent underlap
  linB.push(
    ringLoft([
      Array.from({ length: 20 }, (_, i) => surf(0, (i / 20) * Math.PI * 2, -0.004).p),
      Array.from({ length: 20 }, (_, i) => surf(0.032, (i / 20) * Math.PI * 2, -0.015).p),
      Array.from({ length: 20 }, () => new THREE.Vector3(0.044, -0.068, 0)),
    ]),
    ringLoft([
      Array.from({ length: 36 }, (_, i) => surf(COAT_LEN, (i / 36) * Math.PI * 2, -0.003).p),
      Array.from({ length: 36 }, (_, i) => surf(COAT_LEN - 0.045, (i / 36) * Math.PI * 2, -0.016).p),
    ]),
    gridPatch(4, 2, (u, v) =>
      surf(0.64 + u * (COAT_LEN - 0.645), Math.PI - 0.14 + v * 0.28, -0.007)
    )
  )

  // Wide notched lapels (~9.5 cm at peak)
  for (const side of [1, -1] as const) {
    lightB.push(
      gridPatch(
        LAPEL_K.length - 1,
        3,
        (u, v) => {
          const kIdx = Math.min(LAPEL_K.length - 1, Math.round(u * (LAPEL_K.length - 1)))
          const [s, thIn, thOut, lift] = LAPEL_K[kIdx]
          const t = side === 1 ? v : 1 - v
          const crossLift = side === -1 ? Math.max(0, (u - 0.55) / 0.45) * 0.0035 : 0
          return surf(s, side * (thIn + (thOut - thIn) * t), 0.006 + crossLift + lift * t)
        },
        0.003
      )
    )
  }

  // Double-breasted front overlap panel & vertical edge seam
  bodyB.push(
    gridPatch(
      10,
      3,
      (u, v) => surf(0.3 + u * (COAT_LEN - 0.3), -0.3 + v * 0.64, 0.002 + 0.0006 * v),
      0.0032
    )
  )
  darkB.push(
    gridPatch(10, 1, (u, v) => surf(0.3 + u * (COAT_LEN - 0.3), 0.335 + v * 0.025, 0.0025))
  )

  // Gun flap (right shoulder / upper chest) + button
  darkB.push(
    gridPatch(
      4,
      4,
      (u, v) => {
        const sTop = 0.042 + 0.02 * v
        const sBot = 0.265 - 0.05 * v
        const th = 0.46 - 0.02 * u + v * 0.85
        return surf(sTop + (sBot - sTop) * u, th, 0.0025 + 0.002 * u)
      },
      0.003
    )
  )
  btn(0.235, 0.56, 0.009, 0.0095)

  // Back storm flap / yoke
  darkB.push(
    gridPatch(
      3,
      8,
      (u, v) => {
        const c = Math.sin(v * Math.PI)
        const sTop = 0.062 - 0.036 * c
        const sBot = 0.22 + 0.055 * c
        return surf(sTop + (sBot - sTop) * u, Math.PI - 1.15 + v * 2.3, 0.0025 + 0.0035 * u)
      },
      0.003
    )
  )

  // Waist belt (y = -0.485), 4 belt loops, buckle, and two hanging free ends
  const beltSeg = 36
  darkB.push(
    ringLoft([
      Array.from({ length: beltSeg }, (_, i) => surf(0.508, (i / beltSeg) * Math.PI * 2, 0.0025).p),
      Array.from({ length: beltSeg }, (_, i) => surf(0.508, (i / beltSeg) * Math.PI * 2, 0.0085).p),
      Array.from({ length: beltSeg }, (_, i) => surf(0.462, (i / beltSeg) * Math.PI * 2, 0.0085).p),
      Array.from({ length: beltSeg }, (_, i) => surf(0.462, (i / beltSeg) * Math.PI * 2, 0.0025).p),
    ])
  )
  for (const th of [-1.45, 1.45, Math.PI - 0.42, Math.PI + 0.42]) {
    darkB.push(
      gridPatch(
        1,
        1,
        (u, v) => surf(0.456 + u * 0.058, th + (v - 0.5) * 0.08, 0.0092),
        0.0028
      )
    )
  }
  hwB.push(buckleGeo(0.485, 0.18, 0.011))

  // Long hanging belt end (drapes cleanly inward of +z pocket)
  darkB.push(
    gridPatch(
      7,
      2,
      (u, v) => {
        const s = 0.495 + u * 0.285
        const [, a] = stationAt(s)
        const taper = u > 0.84 ? 1 - (u - 0.84) / 0.18 : 1
        const halfTh = (0.022 * taper) / a
        const thC = 0.245 + 0.065 * u + 0.016 * Math.sin(u * Math.PI * 1.4)
        return surf(s, thC + (v - 0.5) * 2 * halfTh, 0.0095 + 0.004 * u)
      },
      0.0045
    )
  )
  // Short hanging belt tail (drapes cleanly inward of -z pocket)
  darkB.push(
    gridPatch(
      5,
      2,
      (u, v) => {
        const s = 0.5 + u * 0.165
        const [, a] = stationAt(s)
        const taper = u > 0.8 ? 1 - (u - 0.8) / 0.22 : 1
        const halfTh = (0.021 * taper) / a
        const thC = -0.04 - 0.075 * u
        return surf(s, thC + (v - 0.5) * 2 * halfTh, 0.009 + 0.003 * u)
      },
      0.004
    )
  )

  // 2×4 double-breasted front buttons + back vent button
  for (const s of [0.31, 0.41, 0.57, 0.69]) {
    btn(s, -0.28, 0.0085)
    btn(s, 0.28, 0.0085)
  }
  btn(0.72, Math.PI - 0.02, 0.0065, 0.009, 0.0045)

  // Two slanted welt hip pockets with flaps & buttons (~y = -0.70)
  for (const side of [-1, 1] as const) {
    // Dark recessed pocket mouth
    linB.push(
      gridPatch(
        1,
        3,
        (u, v) => {
          const t = side === 1 ? v : 1 - v
          return surf(0.68 + 0.042 * t + 0.015 * u, side * (0.37 + 0.76 * t), 0.0015)
        },
        0.0015
      )
    )
    // Slanted upper welt lip
    darkB.push(
      gridPatch(
        1,
        4,
        (u, v) => {
          const t = side === 1 ? v : 1 - v
          return surf(0.666 + 0.042 * t + 0.018 * u, side * (0.35 + 0.8 * t), 0.0028)
        },
        0.0028
      )
    )
    // Slanted pocket flap (leaves ~4 mm gap behind flap for tucked paper note)
    darkB.push(
      gridPatch(
        2,
        4,
        (u, v) => {
          const t = side === 1 ? v : 1 - v
          return surf(0.684 + 0.042 * t + 0.046 * u, side * (0.36 + 0.78 * t), 0.0072 + 0.0015 * u)
        },
        0.0032
      )
    )
    btn(0.724, side * 0.75, 0.0115, 0.0075, 0.004)
  }

  // Epaulettes lying flat on shoulders (3 mm thick) & set-in sleeves with cuff straps
  for (const side of [1, -1] as const) {
    darkB.push(
      gridPatch(
        4,
        2,
        (u, v) => {
          const s = 0.01 + u * 0.054
          const [, , f, k] = stationAt(s)
          const taper = u < 0.22 ? 0.14 + (u / 0.22) * 0.86 : 1
          const halfTh = (0.02 * taper) / ((f + k) * 0.5)
          return surf(s, side * 1.5 + (v - 0.5) * 2 * halfTh, 0.0018)
        },
        0.003
      )
    )
    btn(0.024, side * 1.5, 0.0065, 0.007, 0.004)

    const sl = sleeveGeos(side)
    bodyB.push(sl.sleeve)
    darkB.push(sl.cuff, sl.tab)
    linB.push(sl.lining)
    hwB.push(sl.buckle)
  }

  return [
    { geo: merge(bodyB), color: BEIGE },
    { geo: merge(lightB), color: BEIGE_L },
    { geo: merge(darkB), color: BEIGE_D },
    { geo: merge(linB), color: LINING },
    { geo: merge(hwB), color: BROWN },
  ]
}
