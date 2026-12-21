/* Voiture de police banalisée : gyrophare tournant, stroboscopes de pare-brise et de calandre (modèle conçu avec Gemini) */
import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { ThreeElements } from "@react-three/fiber";

const X_FRONT = 1.41;
const X_REAR = -1.38;
const TYRE_R = 0.334;
const RIM_R = 0.228;
const TYRE_W = 0.235;
const WHEEL_Y = TYRE_R;
const TRACK_HALF = 0.798;
const ARCH_RX = 0.398;
const ARCH_TOP_Y = 0.715;

const BELT_PTS: readonly (readonly [number, number])[] = [
  [-2.375, 0.48],
  [-2.34, 0.68],
  [-2.24, 0.905],
  [-1.92, 0.99],
  [-1.00, 0.985],
  [0.00, 0.96],
  [0.98, 0.935],
  [1.56, 0.875],
  [2.04, 0.775],
  [2.26, 0.65],
  [2.345, 0.53],
  [2.375, 0.41],
];

const SILL_PTS: readonly (readonly [number, number])[] = [
  [-2.375, 0.33],
  [-2.30, 0.245],
  [-2.14, 0.205],
  [-1.80, 0.185],
  [-0.95, 0.175],
  [0.95, 0.175],
  [1.84, 0.185],
  [2.18, 0.205],
  [2.32, 0.255],
  [2.375, 0.33],
];

const WIDTH_PTS: readonly (readonly [number, number])[] = [
  [-2.375, 0.12],
  [-2.362, 0.34],
  [-2.325, 0.58],
  [-2.24, 0.785],
  [-2.08, 0.88],
  [-1.84, 0.916],
  [-1.38, 0.93],
  [-0.65, 0.915],
  [0.00, 0.912],
  [0.85, 0.918],
  [1.41, 0.928],
  [1.92, 0.885],
  [2.16, 0.80],
  [2.28, 0.665],
  [2.345, 0.47],
  [2.368, 0.26],
  [2.375, 0.11],
];

const GREENHOUSE_Y_PTS: readonly (readonly [number, number])[] = [
  [-1.92, 0.99],
  [-1.48, 1.225],
  [-0.96, 1.404],
  [-0.50, 1.414],
  [-0.12, 1.412],
  [0.36, 1.388],
  [0.68, 1.18],
  [0.98, 0.935],
];

const GREENHOUSE_Z_PTS: readonly (readonly [number, number])[] = [
  [-1.92, 0.81],
  [-1.48, 0.705],
  [-0.96, 0.60],
  [-0.12, 0.615],
  [0.36, 0.595],
  [0.68, 0.70],
  [0.98, 0.81],
];

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function evalCurve(x: number, pts: readonly (readonly [number, number])[]): number {
  const n = pts.length;
  if (x <= pts[0][0]) return pts[0][1];
  if (x >= pts[n - 1][0]) return pts[n - 1][1];
  let i = 0;
  while (i < n - 2 && x > pts[i + 1][0]) i++;
  const [x0, y0] = pts[i];
  const [x1, y1] = pts[i + 1];
  const h = x1 - x0;

  const slopeAt = (idx: number): number => {
    if (idx === 0) return (pts[1][1] - pts[0][1]) / (pts[1][0] - pts[0][0]);
    if (idx === n - 1) {
      return (pts[n - 1][1] - pts[n - 2][1]) / (pts[n - 1][0] - pts[n - 2][0]);
    }
    const dPrev = (pts[idx][1] - pts[idx - 1][1]) / (pts[idx][0] - pts[idx - 1][0]);
    const dNext = (pts[idx + 1][1] - pts[idx][1]) / (pts[idx + 1][0] - pts[idx][0]);
    if (dPrev * dNext <= 0) return 0;
    return (2 * dPrev * dNext) / (dPrev + dNext);
  };

  const m0 = slopeAt(i);
  const m1 = slopeAt(i + 1);
  const t = (x - x0) / h;
  const t2 = t * t;
  const t3 = t2 * t;
  return (
    (2 * t3 - 3 * t2 + 1) * y0 +
    (t3 - 2 * t2 + t) * h * m0 +
    (-2 * t3 + 3 * t2) * y1 +
    (t3 - t2) * h * m1
  );
}

function sideBottomY(x: number): number {
  const baseY = evalCurve(x, SILL_PTS);
  let y = baseY;
  const dF = Math.abs(x - X_FRONT);
  if (dF < ARCH_RX) {
    const u = 1 - (dF / ARCH_RX) * (dF / ARCH_RX);
    y = Math.max(y, baseY + (ARCH_TOP_Y - baseY) * Math.pow(Math.max(0, u), 0.48));
  }
  const dR = Math.abs(x - X_REAR);
  if (dR < ARCH_RX) {
    const u = 1 - (dR / ARCH_RX) * (dR / ARCH_RX);
    y = Math.max(y, baseY + (ARCH_TOP_Y - baseY) * Math.pow(Math.max(0, u), 0.48));
  }
  return y;
}

function bodyHalfWidthAt(x: number, vGlobal: number): number {
  const wPlan = evalCurve(x, WIDTH_PTS);
  const flareF = Math.exp(-Math.pow((x - X_FRONT) / 0.44, 2)) * 0.014;
  const flareR = Math.exp(-Math.pow((x - X_REAR) / 0.46, 2)) * 0.017;
  const endRound = smoothstep(-2.375, -2.12, x) * (1 - smoothstep(2.12, 2.375, x));
  const wMax = wPlan + (flareF + flareR) * (0.35 + 0.65 * Math.sin(vGlobal * Math.PI));

  // Executive saloon side profile: lower rocker tuck, taut door surface, sharp shoulder character line
  let profile: number;
  if (vGlobal < 0.20) {
    const t = vGlobal / 0.20;
    profile = 0.875 + 0.085 * Math.sin(t * Math.PI * 0.5);
  } else if (vGlobal < 0.68) {
    const t = (vGlobal - 0.20) / 0.48;
    profile = 0.96 + 0.04 * Math.sin(t * Math.PI * 0.68);
  } else if (vGlobal < 0.82) {
    // Crisp horizontal shoulder crease running straight from front fender to rear quarter
    const t = (vGlobal - 0.68) / 0.14;
    profile = 0.996 - 0.012 * t + 0.008 * Math.sin(t * Math.PI);
  } else {
    const t = (vGlobal - 0.82) / 0.18;
    profile = 0.984 - 0.078 * (t * t);
  }

  const roundedEndProfile = 1 - 0.14 * Math.pow(2 * vGlobal - 1, 2);
  const blended = profile * endRound + roundedEndProfile * (1 - endRound);
  return wMax * blended;
}

function bodyHalfWidthAtXY(x: number, y: number): number {
  const ySill = evalCurve(x, SILL_PTS);
  const yBelt = evalCurve(x, BELT_PTS);
  const vGlobal = clamp((y - ySill) / Math.max(0.05, yBelt - ySill), 0, 1);
  return bodyHalfWidthAt(x, vGlobal);
}

function frontSurfaceX(y: number, absZ: number): number {
  let lo = 1.85;
  let hi = 2.375;
  for (let i = 0; i < 14; i++) {
    const mid = 0.5 * (lo + hi);
    if (bodyHalfWidthAtXY(mid, y) > absZ) {
      lo = mid;
    } else {
      hi = mid;
    }
  }
  return 0.5 * (lo + hi);
}

function rearSurfaceX(y: number, absZ: number): number {
  let lo = -2.375;
  let hi = -1.85;
  for (let i = 0; i < 14; i++) {
    const mid = 0.5 * (lo + hi);
    if (bodyHalfWidthAtXY(mid, y) > absZ) {
      hi = mid;
    } else {
      lo = mid;
    }
  }
  return 0.5 * (lo + hi);
}

function topDeckCrown(x: number, zFrac: number): number {
  const absZ = Math.abs(zFrac);
  const baseCrown = 0.036 * (1 - absZ * absZ);
  // Subtle sculpted bonnet power-domes
  const bonnetMask = smoothstep(0.98, 1.28, x) * (1 - smoothstep(2.02, 2.26, x));
  const ridge = Math.exp(-Math.pow((absZ - 0.44) / 0.16, 2)) * 0.013 * bonnetMask;
  const bootMask = smoothstep(-2.30, -2.14, x) * (1 - smoothstep(-2.00, -1.88, x));
  const ducktail = 0.011 * bootMask * (1 - 0.35 * absZ * absZ);
  const endFade = smoothstep(-2.375, -2.18, x) * (1 - smoothstep(2.18, 2.375, x));
  return (baseCrown + ridge + ducktail) * endFade;
}

function roofSurfaceY(x: number, z: number): number {
  const halfZ = Math.max(0.01, evalCurve(x, GREENHOUSE_Z_PTS));
  const zFrac = clamp(z / halfZ, -1, 1);
  return evalCurve(x, GREENHOUSE_Y_PTS) + 0.036 * (1 - zFrac * zFrac);
}

function windscreenPoint(t: number, zFrac: number): THREE.Vector3 {
  const xBase = 0.36 + (0.98 - 0.36) * t;
  const yBase = evalCurve(xBase, GREENHOUSE_Y_PTS);
  const halfZ = evalCurve(xBase, GREENHOUSE_Z_PTS) * 0.972;
  const bow = Math.sin(t * Math.PI);
  const crown = 1 - zFrac * zFrac;
  const x = xBase + 0.042 * crown * bow - 0.010;
  const y = yBase + 0.030 * crown - 0.010;
  return new THREE.Vector3(x, y, halfZ * zFrac);
}

function prepareForMerge(geo: THREE.BufferGeometry): THREE.BufferGeometry {
  const g = geo.index ? geo.toNonIndexed() : geo.clone();
  if (!g.getAttribute("normal")) {
    g.computeVertexNormals();
  }
  const posAttr = g.getAttribute("position");
  if (!g.getAttribute("uv")) {
    g.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(posAttr.count * 2), 2));
  }
  for (const key of Object.keys(g.attributes)) {
    if (key !== "position" && key !== "normal" && key !== "uv") {
      g.deleteAttribute(key);
    }
  }
  return g;
}

function mergeList(geos: THREE.BufferGeometry[]): THREE.BufferGeometry {
  if (geos.length === 0) return new THREE.BufferGeometry();
  const prepared = geos.map((g) => {
    const p = prepareForMerge(g);
    g.dispose();
    return p;
  });
  const merged = mergeGeometries(prepared, false);
  for (const p of prepared) p.dispose();
  return merged ?? new THREE.BufferGeometry();
}

function buildLoft(
  rings: THREE.Vector3[][],
  closedRing: boolean,
  capStart: boolean,
  capEnd: boolean,
  skipQuad?: (i: number, j: number) => boolean
): THREE.BufferGeometry {
  const numRings = rings.length;
  const ringLen = rings[0].length;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i < numRings; i++) {
    const u = i / Math.max(1, numRings - 1);
    for (let j = 0; j < ringLen; j++) {
      const p = rings[i][j];
      positions.push(p.x, p.y, p.z);
      uvs.push(u, j / Math.max(1, ringLen - 1));
    }
  }

  const segCount = closedRing ? ringLen : ringLen - 1;
  for (let i = 0; i < numRings - 1; i++) {
    for (let j = 0; j < segCount; j++) {
      if (skipQuad && skipQuad(i, j)) continue;
      const jNext = (j + 1) % ringLen;
      const a = i * ringLen + j;
      const b = (i + 1) * ringLen + j;
      const c = (i + 1) * ringLen + jNext;
      const d = i * ringLen + jNext;
      indices.push(a, b, c, a, c, d);
    }
  }

  if (capStart && closedRing) {
    const center = new THREE.Vector3();
    for (let j = 0; j < ringLen; j++) center.add(rings[0][j]);
    center.divideScalar(ringLen);
    const cIdx = positions.length / 3;
    positions.push(center.x, center.y, center.z);
    uvs.push(0.5, 0.5);
    for (let j = 0; j < ringLen; j++) {
      const jNext = (j + 1) % ringLen;
      indices.push(cIdx, j, jNext);
    }
  }

  if (capEnd && closedRing) {
    const lastOffset = (numRings - 1) * ringLen;
    const center = new THREE.Vector3();
    for (let j = 0; j < ringLen; j++) center.add(rings[numRings - 1][j]);
    center.divideScalar(ringLen);
    const cIdx = positions.length / 3;
    positions.push(center.x, center.y, center.z);
    uvs.push(0.5, 0.5);
    for (let j = 0; j < ringLen; j++) {
      const jNext = (j + 1) % ringLen;
      indices.push(cIdx, lastOffset + jNext, lastOffset + j);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function buildSweepBeam(
  centers: THREE.Vector3[],
  radiiY: number[],
  radiiZ: number[],
  radialSegs = 8
): THREE.BufferGeometry {
  const rings: THREE.Vector3[][] = [];
  for (let i = 0; i < centers.length; i++) {
    const c = centers[i];
    const prev = centers[Math.max(0, i - 1)];
    const next = centers[Math.min(centers.length - 1, i + 1)];
    const tangent = new THREE.Vector3().subVectors(next, prev).normalize();
    const side = new THREE.Vector3(0, 0, 1);
    const up = new THREE.Vector3().crossVectors(side, tangent).normalize();
    const ry = radiiY[i];
    const rz = radiiZ[i];
    const ring: THREE.Vector3[] = [];
    for (let k = 0; k < radialSegs; k++) {
      const a = (k / radialSegs) * Math.PI * 2;
      // Slightly squared chamfered cross-section for crisp automotive pillars
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const sqC = Math.sign(ca) * Math.pow(Math.abs(ca), 0.78);
      const sqS = Math.sign(sa) * Math.pow(Math.abs(sa), 0.78);
      ring.push(c.clone().addScaledVector(side, sqC * rz).addScaledVector(up, sqS * ry));
    }
    rings.push(ring);
  }
  return buildLoft(rings, true, true, true);
}

function buildSurfaceRibbon(
  pts: THREE.Vector3[],
  normals: THREE.Vector3[],
  halfWidth: number,
  outset = 0.0024
): THREE.BufferGeometry {
  const rings: THREE.Vector3[][] = [];
  for (let i = 0; i < pts.length; i++) {
    const prev = pts[Math.max(0, i - 1)];
    const next = pts[Math.min(pts.length - 1, i + 1)];
    const tangent = new THREE.Vector3().subVectors(next, prev).normalize();
    const n = normals[i].clone().normalize();
    const side = new THREE.Vector3().crossVectors(n, tangent).normalize();
    const base = pts[i].clone().addScaledVector(n, outset);
    rings.push([
      base.clone().addScaledVector(side, -halfWidth),
      base.clone().addScaledVector(side, halfWidth),
    ]);
  }
  return buildLoft(rings, false, false, false);
}

function buildCurvedFasciaStrip(
  end: "front" | "rear",
  zMin: number,
  zMax: number,
  yMin: number,
  yMax: number,
  depth: number,
  outset: number,
  stepsZ = 10,
  yOffsetFn?: (u: number) => number,
  hScaleFn?: (u: number) => number
): THREE.BufferGeometry {
  const rings: THREE.Vector3[][] = [];
  for (let i = 0; i <= stepsZ; i++) {
    const u = i / stepsZ;
    const z = zMin + (zMax - zMin) * u;
    const absZ = Math.abs(z);
    const yMid = 0.5 * (yMin + yMax) + (yOffsetFn ? yOffsetFn(u) : 0);
    const halfH = 0.5 * (yMax - yMin) * (hScaleFn ? hScaleFn(u) : 1);
    const y0 = yMid - halfH;
    const y1 = yMid + halfH;
    const surfX = end === "front" ? frontSurfaceX(yMid, absZ) : rearSurfaceX(yMid, absZ);
    const xLow = end === "front" ? surfX + outset - depth : surfX - outset;
    const xHigh = end === "front" ? surfX + outset : surfX - outset + depth;
    rings.push([
      new THREE.Vector3(xLow, y0, z),
      new THREE.Vector3(xLow, y1, z),
      new THREE.Vector3(xHigh, y1, z),
      new THREE.Vector3(xHigh, y0, z),
    ]);
  }
  return buildLoft(rings, true, true, true);
}

function buildLowerBodyGeometry(): THREE.BufferGeometry {
  const rawXs: number[] = [
    -2.375, -2.368, -2.352, -2.325, -2.285, -2.23, -2.16, -2.06, -1.96, -1.92, -1.84,
    X_REAR - 0.398, X_REAR - 0.386, X_REAR - 0.358, X_REAR - 0.305, X_REAR - 0.225, X_REAR - 0.12,
    X_REAR,
    X_REAR + 0.12, X_REAR + 0.225, X_REAR + 0.305, X_REAR + 0.358, X_REAR + 0.386, X_REAR + 0.398,
    -0.84, -0.52, -0.20, 0.16, 0.52, 0.86, 0.98,
    X_FRONT - 0.398, X_FRONT - 0.386, X_FRONT - 0.358, X_FRONT - 0.305, X_FRONT - 0.225, X_FRONT - 0.12,
    X_FRONT,
    X_FRONT + 0.12, X_FRONT + 0.225, X_FRONT + 0.305, X_FRONT + 0.358, X_FRONT + 0.386, X_FRONT + 0.398,
    1.90, 2.02, 2.13, 2.22, 2.285, 2.33, 2.356, 2.370, 2.375,
  ];
  const xs = Array.from(new Set(rawXs)).sort((a, b) => a - b);

  const sideU = [0.0, 0.14, 0.32, 0.52, 0.72, 0.84, 0.93, 1.0];
  const topZFracs = [0.84, 0.58, 0.30, 0.0, -0.30, -0.58, -0.84];
  const botZFracs = [-0.62, 0.0, 0.62];

  const rings: THREE.Vector3[][] = [];
  for (const x of xs) {
    const yCut = sideBottomY(x);
    const ySill = evalCurve(x, SILL_PTS);
    const yTop = evalCurve(x, BELT_PTS);
    const wShoulder = bodyHalfWidthAt(x, 1.0);
    const wBottom = bodyHalfWidthAtXY(x, yCut);
    const ring: THREE.Vector3[] = [];

    // Right side: bottom/arch -> beltline (width sampled at global height to prevent crease warp)
    for (const u of sideU) {
      const y = yCut + (yTop - yCut) * u;
      ring.push(new THREE.Vector3(x, y, bodyHalfWidthAtXY(x, y)));
    }
    // Top deck: +Z -> -Z
    for (const zf of topZFracs) {
      ring.push(new THREE.Vector3(x, yTop + topDeckCrown(x, zf), wShoulder * zf));
    }
    // Left side: beltline -> bottom/arch
    for (let k = sideU.length - 1; k >= 0; k--) {
      const u = sideU[k];
      const y = yCut + (yTop - yCut) * u;
      ring.push(new THREE.Vector3(x, y, -bodyHalfWidthAtXY(x, y)));
    }
    // Underbody bottom closing strip: -Z -> +Z
    const yUnder = Math.min(yCut, ySill + 0.06);
    for (const zf of botZFracs) {
      ring.push(new THREE.Vector3(x, yUnder, wBottom * zf));
    }
    rings.push(ring);
  }

  const topStartIdx = sideU.length;
  const innerTopMin = topStartIdx;
  const innerTopMax = topStartIdx + topZFracs.length - 2;

  return buildLoft(rings, true, true, true, (i, j) => {
    const xMid = 0.5 * (xs[i] + xs[i + 1]);
    return xMid > -1.86 && xMid < 0.92 && j >= innerTopMin && j <= innerTopMax;
  });
}

function buildRoofPanelGeometry(): THREE.BufferGeometry {
  const stepsX = 16;
  const stepsZ = 12;
  const rings: THREE.Vector3[][] = [];
  for (let i = 0; i <= stepsX; i++) {
    const x = -0.96 + (1.32 * i) / stepsX;
    const halfZ = evalCurve(x, GREENHOUSE_Z_PTS);
    const ring: THREE.Vector3[] = [];
    for (let k = 0; k <= stepsZ; k++) {
      const zf = 1 - (2 * k) / stepsZ;
      const z = halfZ * zf;
      ring.push(new THREE.Vector3(x, roofSurfaceY(x, z), z));
    }
    rings.push(ring);
  }
  return buildLoft(rings, false, false, false);
}

function buildCPillarSail(sign: 1 | -1): THREE.BufferGeometry {
  const stepsU = 5;
  const stepsV = 8;
  const rings: THREE.Vector3[][] = [];
  for (let i = 0; i <= stepsU; i++) {
    const u = i / stepsU;
    const ring: THREE.Vector3[] = [];
    for (let k = 0; k <= stepsV; k++) {
      const v = sign === 1 ? k / stepsV : 1 - k / stepsV;
      const xRear = -1.92 + (-0.96 - -1.92) * v;
      const xFront = -1.56 + (-0.88 - -1.56) * Math.pow(v, 0.86);
      const x = xRear + (xFront - xRear) * u;
      const yBot = evalCurve(x, BELT_PTS) - 0.008;
      const yTop = evalCurve(x, GREENHOUSE_Y_PTS);
      // Rear edge sits directly on greenhouse curve; front edge spans beltline to roof rail
      const yAtFront = yBot + (yTop - yBot) * v;
      const y = yTop * (1 - u) + yAtFront * u;
      const zBelt = bodyHalfWidthAt(x, 1.0) - 0.004;
      const zGreen = evalCurve(x, GREENHOUSE_Z_PTS);
      const zAtFront = zBelt + (zGreen - zBelt) * v + 0.017 * Math.sin(v * Math.PI);
      const z = (zGreen * (1 - u) + zAtFront * u + 0.006 * Math.sin(u * Math.PI)) * sign;
      ring.push(new THREE.Vector3(x, y, z));
    }
    rings.push(ring);
  }
  return buildLoft(rings, false, false, false);
}

function buildPillarsAndRails(): THREE.BufferGeometry[] {
  const parts: THREE.BufferGeometry[] = [];
  const xs = [-1.92, -1.68, -1.42, -1.16, -0.96, -0.58, -0.14, 0.36, 0.56, 0.78, 0.98];

  for (const sign of [-1, 1] as const) {
    const pts: THREE.Vector3[] = [];
    const ry: number[] = [];
    const rz: number[] = [];
    for (const x of xs) {
      const y = evalCurve(x, GREENHOUSE_Y_PTS) - 0.011;
      const z = evalCurve(x, GREENHOUSE_Z_PTS) * sign;
      pts.push(new THREE.Vector3(x, y, z));
      if (x < -1.02) {
        ry.push(0.036);
        rz.push(0.032);
      } else if (x <= 0.38) {
        ry.push(0.026);
        rz.push(0.030);
      } else {
        ry.push(0.026);
        rz.push(0.026);
      }
    }
    parts.push(buildSweepBeam(pts, ry, rz, 8));
    parts.push(buildCPillarSail(sign));
  }

  for (const headerX of [0.36, -0.96]) {
    const halfZ = evalCurve(headerX, GREENHOUSE_Z_PTS);
    const headerPts: THREE.Vector3[] = [];
    for (let k = 0; k <= 10; k++) {
      const zf = -1 + (2 * k) / 10;
      const z = halfZ * zf;
      headerPts.push(new THREE.Vector3(headerX, roofSurfaceY(headerX, z) - 0.011, z));
    }
    parts.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(headerPts), 12, 0.022, 6, false));
  }

  return parts;
}

function buildWindscreenGeometry(): THREE.BufferGeometry {
  const stepsX = 12;
  const stepsZ = 14;
  const rings: THREE.Vector3[][] = [];
  for (let i = 0; i <= stepsX; i++) {
    const t = i / stepsX;
    const ring: THREE.Vector3[] = [];
    for (let k = 0; k <= stepsZ; k++) {
      const zf = 1 - (2 * k) / stepsZ;
      ring.push(windscreenPoint(t, zf));
    }
    rings.push(ring);
  }
  return buildLoft(rings, false, false, false);
}

function buildRearWindowGeometry(): THREE.BufferGeometry {
  const stepsX = 12;
  const stepsZ = 14;
  const rings: THREE.Vector3[][] = [];
  for (let i = 0; i <= stepsX; i++) {
    const t = i / stepsX;
    const xBase = -1.92 + (-0.96 - -1.92) * t;
    const yBase = evalCurve(xBase, GREENHOUSE_Y_PTS);
    const halfZ = evalCurve(xBase, GREENHOUSE_Z_PTS) * 0.94;
    const bow = Math.sin(t * Math.PI);
    const ring: THREE.Vector3[] = [];
    for (let k = 0; k <= stepsZ; k++) {
      const zf = 1 - (2 * k) / stepsZ;
      const crown = 1 - zf * zf;
      const x = xBase - 0.028 * crown * bow + 0.010;
      const y = yBase + 0.030 * crown - 0.010;
      ring.push(new THREE.Vector3(x, y, halfZ * zf));
    }
    rings.push(ring);
  }
  return buildLoft(rings, false, false, false);
}

function buildSideWindowGeometry(sign: 1 | -1): THREE.BufferGeometry {
  const xs = [-1.54, -1.36, -1.14, -0.92, -0.60, -0.22, 0.14, 0.44, 0.68, 0.86];
  const stepsV = 7;
  const rings: THREE.Vector3[][] = [];

  for (const x of xs) {
    const yBot = evalCurve(x, BELT_PTS) + 0.008;
    const yTop = evalCurve(x, GREENHOUSE_Y_PTS) - 0.020;
    const zBot = bodyHalfWidthAt(x, 1.0) - 0.015;
    const zTop = evalCurve(x, GREENHOUSE_Z_PTS) - 0.014;
    const ring: THREE.Vector3[] = [];
    for (let k = 0; k <= stepsV; k++) {
      const v = sign === 1 ? k / stepsV : 1 - k / stepsV;
      const y = yBot + (yTop - yBot) * v;
      const z = (zBot + (zTop - zBot) * v + 0.016 * Math.sin(v * Math.PI)) * sign;
      ring.push(new THREE.Vector3(x, y, z));
    }
    rings.push(ring);
  }
  return buildLoft(rings, false, false, false);
}

function buildSidePillarStrip(
  x0: number,
  x1: number,
  sign: 1 | -1,
  outset: number
): THREE.BufferGeometry {
  const stepsV = 7;
  const rings: THREE.Vector3[][] = [];
  for (const x of [x0, x1]) {
    const yBot = evalCurve(x, BELT_PTS) + 0.004;
    const yTop = evalCurve(x, GREENHOUSE_Y_PTS) - 0.016;
    const zBot = bodyHalfWidthAt(x, 1.0) - 0.015 + outset;
    const zTop = evalCurve(x, GREENHOUSE_Z_PTS) - 0.014 + outset;
    const ring: THREE.Vector3[] = [];
    for (let k = 0; k <= stepsV; k++) {
      const v = sign === 1 ? k / stepsV : 1 - k / stepsV;
      const y = yBot + (yTop - yBot) * v;
      const z = (zBot + (zTop - zBot) * v + 0.016 * Math.sin(v * Math.PI)) * sign;
      ring.push(new THREE.Vector3(x, y, z));
    }
    rings.push(ring);
  }
  return buildLoft(rings, false, false, false);
}

function buildPanelGaps(): THREE.BufferGeometry {
  const gaps: THREE.BufferGeometry[] = [];
  const wGap = 0.0028;

  const sidePointAndNormal = (
    x: number,
    y: number,
    sign: 1 | -1
  ): { p: THREE.Vector3; n: THREE.Vector3 } => {
    const z = bodyHalfWidthAtXY(x, y) * sign;
    const eps = 0.015;
    const dzdx = (bodyHalfWidthAtXY(x + eps, y) - bodyHalfWidthAtXY(x - eps, y)) / (2 * eps);
    const dzdy = (bodyHalfWidthAtXY(x, y + eps) - bodyHalfWidthAtXY(x, y - eps)) / (2 * eps);
    const n = new THREE.Vector3(-dzdx, -dzdy, 1).normalize();
    n.z *= sign;
    n.x *= 1;
    return { p: new THREE.Vector3(x, y, z), n: new THREE.Vector3(-dzdx, -dzdy, sign).normalize() };
  };

  for (const sign of [-1, 1] as const) {
    // 1. Bonnet side shutline (cowl to headlight corner)
    const hoodPts: THREE.Vector3[] = [];
    const hoodNorms: THREE.Vector3[] = [];
    for (let i = 0; i <= 12; i++) {
      const t = i / 12;
      const x = 1.00 + (2.06 - 1.00) * t;
      const zf = 0.84 - 0.14 * t;
      const wS = bodyHalfWidthAt(x, 1.0);
      const y = evalCurve(x, BELT_PTS) + topDeckCrown(x, zf);
      hoodPts.push(new THREE.Vector3(x, y, wS * zf * sign));
      hoodNorms.push(new THREE.Vector3(0.08, 0.96, 0.24 * sign).normalize());
    }
    gaps.push(buildSurfaceRibbon(hoodPts, hoodNorms, wGap, 0.0022));

    // 2. Front door leading vertical shutline (x = 0.88)
    const fDoorPts: THREE.Vector3[] = [];
    const fDoorNorms: THREE.Vector3[] = [];
    const fYTop = evalCurve(0.88, BELT_PTS) - 0.01;
    for (let i = 0; i <= 10; i++) {
      const y = 0.235 + ((fYTop - 0.235) * i) / 10;
      const { p, n } = sidePointAndNormal(0.88, y, sign);
      fDoorPts.push(p);
      fDoorNorms.push(n);
    }
    gaps.push(buildSurfaceRibbon(fDoorPts, fDoorNorms, wGap, 0.0024));

    // 3. Center B-pillar door split shutline (x = -0.20)
    const mDoorPts: THREE.Vector3[] = [];
    const mDoorNorms: THREE.Vector3[] = [];
    const mYTop = evalCurve(-0.20, BELT_PTS) - 0.006;
    for (let i = 0; i <= 10; i++) {
      const y = 0.235 + ((mYTop - 0.235) * i) / 10;
      const { p, n } = sidePointAndNormal(-0.20, y, sign);
      mDoorPts.push(p);
      mDoorNorms.push(n);
    }
    gaps.push(buildSurfaceRibbon(mDoorPts, mDoorNorms, wGap, 0.0024));

    // 4. Rear door trailing shutline curving around rear wheel arch
    const rDoorPts: THREE.Vector3[] = [];
    const rDoorNorms: THREE.Vector3[] = [];
    for (let i = 0; i <= 12; i++) {
      const t = i / 12;
      const y = 0.235 + (0.975 - 0.235) * t;
      // Curves smoothly rearward above the wheel arch
      const x = -0.96 - 0.30 * Math.pow(t, 1.35);
      const { p, n } = sidePointAndNormal(x, y, sign);
      rDoorPts.push(p);
      rDoorNorms.push(n);
    }
    gaps.push(buildSurfaceRibbon(rDoorPts, rDoorNorms, wGap, 0.0024));

    // 5. Lower door sill shutline
    const sillPts: THREE.Vector3[] = [];
    const sillNorms: THREE.Vector3[] = [];
    for (let i = 0; i <= 10; i++) {
      const x = -0.96 + (0.88 - -0.96) * (i / 10);
      const { p, n } = sidePointAndNormal(x, 0.235, sign);
      sillPts.push(p);
      sillNorms.push(n);
    }
    gaps.push(buildSurfaceRibbon(sillPts, sillNorms, wGap, 0.0024));

    // 6. Front bumper-to-fender seam
    const fbPts: THREE.Vector3[] = [];
    const fbNorms: THREE.Vector3[] = [];
    for (let i = 0; i <= 6; i++) {
      const t = i / 6;
      const x = X_FRONT + 0.365 + 0.24 * t;
      const y = 0.56 + 0.105 * t;
      const { p, n } = sidePointAndNormal(x, y, sign);
      fbPts.push(p);
      fbNorms.push(n);
    }
    gaps.push(buildSurfaceRibbon(fbPts, fbNorms, wGap, 0.0024));

    // 7. Rear bumper-to-quarter seam
    const rbPts: THREE.Vector3[] = [];
    const rbNorms: THREE.Vector3[] = [];
    for (let i = 0; i <= 6; i++) {
      const t = i / 6;
      const x = X_REAR - 0.365 - 0.32 * t;
      const y = 0.57 + 0.21 * t;
      const { p, n } = sidePointAndNormal(x, y, sign);
      rbPts.push(p);
      rbNorms.push(n);
    }
    gaps.push(buildSurfaceRibbon(rbPts, rbNorms, wGap, 0.0024));

    // 8. Boot lid side shutline
    const bootPts: THREE.Vector3[] = [];
    const bootNorms: THREE.Vector3[] = [];
    for (let i = 0; i <= 8; i++) {
      const t = i / 8;
      const x = -1.92 - 0.32 * t;
      const zf = 0.78 - 0.04 * t;
      const wS = bodyHalfWidthAt(x, 1.0);
      const y = evalCurve(x, BELT_PTS) + topDeckCrown(x, zf);
      bootPts.push(new THREE.Vector3(x, y, wS * zf * sign));
      bootNorms.push(new THREE.Vector3(-0.18, 0.96, 0.16 * sign).normalize());
    }
    gaps.push(buildSurfaceRibbon(bootPts, bootNorms, wGap, 0.0022));
  }

  // 9. Front bonnet leading transverse shutline
  const hoodLeadPts: THREE.Vector3[] = [];
  const hoodLeadNorms: THREE.Vector3[] = [];
  for (let i = 0; i <= 14; i++) {
    const zf = -0.70 + (1.40 * i) / 14;
    const x = 2.06 + 0.095 * (1 - (zf / 0.70) * (zf / 0.70));
    const wS = bodyHalfWidthAt(x, 1.0);
    const y = evalCurve(x, BELT_PTS) + topDeckCrown(x, zf);
    hoodLeadPts.push(new THREE.Vector3(x, y, wS * zf));
    hoodLeadNorms.push(new THREE.Vector3(0.32, 0.95, 0).normalize());
  }
  gaps.push(buildSurfaceRibbon(hoodLeadPts, hoodLeadNorms, wGap, 0.0024));

  // 10. Fuel filler flap outline on right rear quarter (+z)
  const fuelCorners: readonly [number, number][] = [
    [-1.56, 0.76],
    [-1.40, 0.76],
    [-1.40, 0.875],
    [-1.56, 0.875],
    [-1.56, 0.76],
  ];
  for (let s = 0; s < 4; s++) {
    const [x0, y0] = fuelCorners[s];
    const [x1, y1] = fuelCorners[s + 1];
    const pts: THREE.Vector3[] = [];
    const norms: THREE.Vector3[] = [];
    for (let k = 0; k <= 4; k++) {
      const t = k / 4;
      const { p, n } = sidePointAndNormal(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, 1);
      pts.push(p);
      norms.push(n);
    }
    gaps.push(buildSurfaceRibbon(pts, norms, 0.002, 0.0024));
  }

  return mergeList(gaps);
}

function buildWheelArchLiners(): THREE.BufferGeometry[] {
  const parts: THREE.BufferGeometry[] = [];
  const rArch = ARCH_RX - 0.018;
  const steps = 18;

  for (const sign of [-1, 1] as const) {
    for (const wx of [X_FRONT, X_REAR]) {
      // Curved arch tunnel (inward-facing normals toward tyre)
      const zRings: THREE.Vector3[][] = [];
      const zVals = [0.55 * sign, 0.875 * sign];
      for (const z of zVals) {
        const ring: THREE.Vector3[] = [];
        for (let k = 0; k <= steps; k++) {
          const u = sign === 1 ? k / steps : 1 - k / steps;
          const a = -0.06 * Math.PI + u * 1.12 * Math.PI;
          const x = wx + Math.cos(a) * rArch;
          const y = Math.max(0.20, WHEEL_Y + Math.sin(a) * rArch);
          ring.push(new THREE.Vector3(x, y, z));
        }
        zRings.push(ring);
      }
      parts.push(buildLoft(zRings, false, false, false));

      // Solid dark inner backing wall so nothing shows through behind wheels
      const backWall = new THREE.CircleGeometry(rArch + 0.01, 20);
      if (sign === -1) backWall.rotateY(Math.PI);
      backWall.translate(wx, WHEEL_Y + 0.02, 0.56 * sign);
      parts.push(backWall);
    }
  }
  return parts;
}

function buildWheelGeometries(): {
  tyre: THREE.BufferGeometry;
  rim: THREE.BufferGeometry;
  brake: THREE.BufferGeometry;
} {
  // 235/45 R18 tyre with rounded shoulders, rim-protector bead, and rain tread channels
  const hw = TYRE_W * 0.5;
  const rInner = RIM_R - 0.004;
  const rOuter = TYRE_R;
  const gDepth = 0.0045;
  const tyreProfile: THREE.Vector2[] = [
    new THREE.Vector2(rInner, -hw * 0.86),
    new THREE.Vector2(rInner + 0.012, -hw * 0.96),
    new THREE.Vector2(rInner + 0.036, -hw),
    new THREE.Vector2(rOuter - 0.034, -hw * 0.99),
    new THREE.Vector2(rOuter - 0.010, -hw * 0.87),
    new THREE.Vector2(rOuter, -hw * 0.68),
    new THREE.Vector2(rOuter, -hw * 0.38),
    new THREE.Vector2(rOuter - gDepth, -hw * 0.34),
    new THREE.Vector2(rOuter - gDepth, -hw * 0.24),
    new THREE.Vector2(rOuter, -hw * 0.20),
    new THREE.Vector2(rOuter, -hw * 0.06),
    new THREE.Vector2(rOuter - gDepth, -hw * 0.03),
    new THREE.Vector2(rOuter - gDepth, hw * 0.03),
    new THREE.Vector2(rOuter, hw * 0.06),
    new THREE.Vector2(rOuter, hw * 0.20),
    new THREE.Vector2(rOuter - gDepth, hw * 0.24),
    new THREE.Vector2(rOuter - gDepth, hw * 0.34),
    new THREE.Vector2(rOuter, hw * 0.38),
    new THREE.Vector2(rOuter, hw * 0.68),
    new THREE.Vector2(rOuter - 0.010, hw * 0.87),
    new THREE.Vector2(rOuter - 0.034, hw * 0.99),
    new THREE.Vector2(rInner + 0.036, hw),
    new THREE.Vector2(rInner + 0.012, hw * 0.96),
    new THREE.Vector2(rInner, hw * 0.86),
    new THREE.Vector2(rInner, -hw * 0.86),
  ];
  const tyre = new THREE.LatheGeometry(tyreProfile, 32);
  tyre.rotateX(Math.PI / 2);
  tyre.computeVertexNormals();

  // 18-inch multi-spoke alloy rim (outer machined lip + inner barrel + 10 split-V spokes + 5 lug bolts)
  const rimParts: THREE.BufferGeometry[] = [];
  const barrelProfile: THREE.Vector2[] = [
    new THREE.Vector2(RIM_R + 0.002, -hw * 0.84),
    new THREE.Vector2(RIM_R + 0.003, hw * 0.85),
    new THREE.Vector2(RIM_R - 0.013, hw * 0.89),
    new THREE.Vector2(RIM_R - 0.020, hw * 0.72),
    new THREE.Vector2(RIM_R - 0.023, -hw * 0.78),
    new THREE.Vector2(RIM_R + 0.002, -hw * 0.84),
  ];
  const barrel = new THREE.LatheGeometry(barrelProfile, 32);
  barrel.rotateX(Math.PI / 2);
  rimParts.push(barrel);

  const hub = new THREE.CylinderGeometry(0.058, 0.066, 0.044, 20);
  hub.rotateX(Math.PI / 2);
  hub.translate(0, 0, hw * 0.44);
  rimParts.push(hub);

  const cap = new THREE.CylinderGeometry(0.032, 0.034, 0.014, 18);
  cap.rotateX(Math.PI / 2);
  cap.translate(0, 0, hw * 0.65);
  rimParts.push(cap);

  // 5 lug nuts around hub
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const lug = new THREE.CylinderGeometry(0.0075, 0.0075, 0.018, 6);
    lug.rotateX(Math.PI / 2);
    lug.translate(Math.cos(a) * 0.043, Math.sin(a) * 0.043, hw * 0.60);
    rimParts.push(lug);
  }

  // 5 paired Y/V twin-spokes (10 sculpted concave spokes)
  for (let i = 0; i < 5; i++) {
    const baseAngle = (i / 5) * Math.PI * 2;
    for (const sgn of [-1, 1] as const) {
      const spoke = new THREE.BoxGeometry(0.165, 0.016, 0.015);
      spoke.rotateY(-0.15);
      spoke.rotateZ(sgn * 0.14);
      spoke.translate(0.132, sgn * 0.024, hw * 0.61);
      spoke.rotateZ(baseAngle);
      rimParts.push(spoke);
    }
  }
  const rim = mergeList(rimParts);

  // Ventilated brake rotor disc + rotor hat + caliper
  const brakeParts: THREE.BufferGeometry[] = [];
  const rotor = new THREE.CylinderGeometry(0.168, 0.168, 0.024, 26);
  rotor.rotateX(Math.PI / 2);
  rotor.translate(0, 0, 0.004);
  brakeParts.push(rotor);

  const rotorHat = new THREE.CylinderGeometry(0.082, 0.088, 0.040, 20);
  rotorHat.rotateX(Math.PI / 2);
  rotorHat.translate(0, 0, 0.022);
  brakeParts.push(rotorHat);

  const caliper = new THREE.BoxGeometry(0.068, 0.118, 0.056);
  caliper.translate(-0.132, 0.036, 0.012);
  brakeParts.push(caliper);

  const brake = mergeList(brakeParts);
  return { tyre, rim, brake };
}

function buildBeaconRotorGeometry(): THREE.BufferGeometry {
  // Parabolic reflector dish opening toward +X (concave bright face -> u in [0.05, 0.45], dark back -> u in [0.58, 0.95])
  const parts: THREE.BufferGeometry[] = [];
  const stepsY = 6;
  const stepsS = 14;
  const y0 = 0.010;
  const y1 = 0.074;
  const thickness = 0.0055;

  const makeDishFace = (isFront: boolean): THREE.BufferGeometry => {
    const positions: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];
    for (let i = 0; i <= stepsY; i++) {
      const vFrac = i / stepsY;
      const y = y0 + (y1 - y0) * vFrac;
      const taper = 1 - 0.10 * Math.pow(2 * vFrac - 1, 2);
      for (let j = 0; j <= stepsS; j++) {
        const jFrac = j / stepsS;
        // Front: s goes -1 -> +1 so (+Y) x (+Z) = +X (concave front outward)
        // Back:  s goes +1 -> -1 so (+Y) x (-Z) = -X (convex back outward)
        const s = isFront ? -1 + 2 * jFrac : 1 - 2 * jFrac;
        const z = s * 0.034 * taper;
        const xBase = -0.022 + 0.034 * s * s * taper;
        const x = isFront ? xBase : xBase - thickness;
        positions.push(x, y, z);
        const uTex = isFront ? 0.08 + 0.34 * jFrac : 0.62 + 0.30 * jFrac;
        uvs.push(uTex, 0.12 + 0.76 * vFrac);
      }
    }
    const row = stepsS + 1;
    for (let i = 0; i < stepsY; i++) {
      for (let j = 0; j < stepsS; j++) {
        const a = i * row + j;
        const b = (i + 1) * row + j;
        const c = (i + 1) * row + (j + 1);
        const d = i * row + (j + 1);
        indices.push(a, b, c, a, c, d);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
    g.setIndex(indices);
    g.computeVertexNormals();
    return g;
  };

  parts.push(makeDishFace(true));
  parts.push(makeDishFace(false));

  // Small bulb / halogen capsule sitting at the parabolic focus (+X side of dish, bright UV)
  const bulb = new THREE.CylinderGeometry(0.008, 0.009, 0.034, 12);
  bulb.translate(0.006, 0.042, 0);
  const bulbUv = bulb.getAttribute("uv");
  for (let i = 0; i < bulbUv.count; i++) {
    bulbUv.setXY(i, 0.25, 0.5);
  }
  parts.push(bulb);

  // Dark rotating turntable disc at local base (dark UV)
  const disc = new THREE.CylinderGeometry(0.033, 0.035, 0.009, 18);
  disc.translate(0, 0.0055, 0);
  const discUv = disc.getAttribute("uv");
  for (let i = 0; i < discUv.count; i++) {
    discUv.setXY(i, 0.80, 0.5);
  }
  parts.push(disc);

  return mergeList(parts);
}

function createRotorTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    // Right half [128..256]: completely dark back shroud
    ctx.fillStyle = "#000000";
    ctx.fillRect(0, 0, 256, 128);

    // Left half [0..128]: blazing parabolic reflector front face & central lamp
    const grad = ctx.createRadialGradient(64, 64, 8, 64, 64, 64);
    grad.addColorStop(0.0, "#ffffff");
    grad.addColorStop(0.45, "#f0f7ff");
    grad.addColorStop(0.85, "#b8d6ff");
    grad.addColorStop(1.0, "#75aaff");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 126, 128);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createPlateTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    // Slightly rain-weathered reflective white French SIV plate
    const bg = ctx.createLinearGradient(0, 0, 0, 128);
    bg.addColorStop(0, "#d7dce3");
    bg.addColorStop(0.48, "#e5e9ef");
    bg.addColorStop(1, "#bfc5ce");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 512, 128);

    // Left EU blue band
    ctx.fillStyle = "#0a3791";
    ctx.fillRect(6, 6, 54, 116);

    // 12 EU stars
    ctx.fillStyle = "#ecc935";
    const cx = 33;
    const cy = 42;
    const r = 14;
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(cx + Math.cos(a) * r, cy + Math.sin(a) * r, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // "F" country identifier
    ctx.fillStyle = "#f2f5fa";
    ctx.font = "700 32px Arial, Helvetica, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("F", 33, 94);

    // Right French regional blue band (75)
    ctx.fillStyle = "#0a3791";
    ctx.fillRect(452, 6, 54, 116);
    ctx.fillStyle = "#f0f4fa";
    ctx.font = "700 28px Arial, Helvetica, sans-serif";
    ctx.fillText("75", 479, 92);

    // Fictional French SIV registration number
    ctx.fillStyle = "#14171d";
    ctx.font = "700 68px Arial, Helvetica, sans-serif";
    ctx.fillText("EV-417-PK", 256, 68);

    // Dark plate frame border
    ctx.strokeStyle = "#191d24";
    ctx.lineWidth = 6;
    ctx.strokeRect(3, 3, 506, 122);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

function createVisorTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 192;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    // Deep French Police navy background
    const bg = ctx.createLinearGradient(0, 0, 0, 192);
    bg.addColorStop(0, "#0b1a3d");
    bg.addColorStop(1, "#061026");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 512, 192);

    // Subtle tricolore accent bar near top
    ctx.fillStyle = "#1956cc";
    ctx.fillRect(24, 18, 154, 9);
    ctx.fillStyle = "#ebf0fa";
    ctx.fillRect(178, 18, 156, 9);
    ctx.fillStyle = "#ce2030";
    ctx.fillRect(334, 18, 154, 9);

    // Thin reflective bottom bar
    ctx.fillStyle = "#d0dcf2";
    ctx.fillRect(24, 166, 464, 5);

    // Crisp uppercase POLICE text
    ctx.fillStyle = "#f5f8ff";
    ctx.font = "900 104px Arial, Helvetica, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("POLICE", 256, 102);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

export function UnmarkedPoliceCar(props: ThreeElements["group"]) {
  const tyresRef = useRef<THREE.InstancedMesh>(null);
  const rimsRef = useRef<THREE.InstancedMesh>(null);
  const brakesRef = useRef<THREE.InstancedMesh>(null);

  const assets = useMemo(() => {
    const plateTex = createPlateTexture();
    const visorTex = createVisorTexture();
    const rotorTex = createRotorTexture();

    const materials = {
      bodyPaint: new THREE.MeshStandardMaterial({
        color: 0x2b313a,
        roughness: 0.16,
        metalness: 0.64,
      }),
      panelGap: new THREE.MeshStandardMaterial({
        color: 0x050608,
        roughness: 0.92,
        metalness: 0.05,
      }),
      darkTrim: new THREE.MeshStandardMaterial({
        color: 0x14171c,
        roughness: 0.34,
        metalness: 0.18,
      }),
      glossBlack: new THREE.MeshStandardMaterial({
        color: 0x090c10,
        roughness: 0.09,
        metalness: 0.52,
      }),
      chrome: new THREE.MeshStandardMaterial({
        color: 0x9aa4b0,
        roughness: 0.18,
        metalness: 0.90,
      }),
      glassSide: new THREE.MeshStandardMaterial({
        color: 0x060a10,
        roughness: 0.05,
        metalness: 0.70,
      }),
      glassWindscreen: new THREE.MeshStandardMaterial({
        color: 0x09101a,
        roughness: 0.06,
        metalness: 0.55,
        transparent: true,
        opacity: 0.44,
        depthWrite: false,
      }),
      interior: new THREE.MeshStandardMaterial({
        color: 0x0f1217,
        roughness: 0.86,
        metalness: 0.05,
      }),
      headlight: new THREE.MeshStandardMaterial({
        color: 0xdbe6f5,
        emissive: 0xd8e8ff,
        emissiveIntensity: 0.42,
        roughness: 0.10,
        metalness: 0.24,
      }),
      taillight: new THREE.MeshStandardMaterial({
        color: 0x52080d,
        emissive: 0xdc141e,
        emissiveIntensity: 0.68,
        roughness: 0.12,
        metalness: 0.22,
      }),
      plate: new THREE.MeshStandardMaterial({
        map: plateTex,
        roughness: 0.26,
        metalness: 0.14,
      }),
      visor: new THREE.MeshStandardMaterial({
        map: visorTex,
        emissiveMap: visorTex,
        emissive: 0xc8dcff,
        emissiveIntensity: 0.24,
        roughness: 0.48,
        metalness: 0.05,
      }),
      tyre: new THREE.MeshStandardMaterial({
        color: 0x16181c,
        roughness: 0.36,
        metalness: 0.08,
      }),
      rim: new THREE.MeshStandardMaterial({
        color: 0x969fa9,
        roughness: 0.20,
        metalness: 0.88,
      }),
      brake: new THREE.MeshStandardMaterial({
        color: 0x585f69,
        roughness: 0.34,
        metalness: 0.82,
      }),
      // Separate parent-animated police light materials (emissive #1f6bff, intensity 0 initially)
      beaconDome: new THREE.MeshStandardMaterial({
        color: 0x0d42b0,
        emissive: 0x1f6bff,
        emissiveIntensity: 0,
        roughness: 0.09,
        metalness: 0.15,
        transparent: true,
        opacity: 0.46,
        depthWrite: false,
      }),
      beaconRotor: new THREE.MeshStandardMaterial({
        color: 0xd8e8ff,
        map: rotorTex,
        emissive: 0x1f6bff,
        emissiveMap: rotorTex,
        emissiveIntensity: 0,
        roughness: 0.18,
        metalness: 0.65,
      }),
      strobeWsL: new THREE.MeshStandardMaterial({
        color: 0x142b52,
        emissive: 0x1f6bff,
        emissiveIntensity: 0,
        roughness: 0.12,
        metalness: 0.25,
      }),
      strobeWsR: new THREE.MeshStandardMaterial({
        color: 0x142b52,
        emissive: 0x1f6bff,
        emissiveIntensity: 0,
        roughness: 0.12,
        metalness: 0.25,
      }),
      strobeGrilleL: new THREE.MeshStandardMaterial({
        color: 0x142b52,
        emissive: 0x1f6bff,
        emissiveIntensity: 0,
        roughness: 0.12,
        metalness: 0.25,
      }),
      strobeGrilleR: new THREE.MeshStandardMaterial({
        color: 0x142b52,
        emissive: 0x1f6bff,
        emissiveIntensity: 0,
        roughness: 0.12,
        metalness: 0.25,
      }),
    };

    // 1. Painted Body Assembly
    const bodyParts: THREE.BufferGeometry[] = [
      buildLowerBodyGeometry(),
      buildRoofPanelGeometry(),
      ...buildPillarsAndRails(),
    ];

    const handleXs = [0.22, -0.66];
    for (const sign of [-1, 1] as const) {
      // Sculpted body-colour door handles
      for (const hx of handleXs) {
        const hy = 0.845;
        const hz = bodyHalfWidthAtXY(hx, hy) * sign;
        const handle = new THREE.BoxGeometry(0.17, 0.025, 0.024);
        handle.translate(hx, hy, hz + 0.014 * sign);
        bodyParts.push(handle);
      }

      // Aerodynamic wing mirror upper painted cap
      const mirrorCap = new THREE.SphereGeometry(0.068, 14, 10);
      mirrorCap.scale(1.18, 0.70, 1.52);
      mirrorCap.translate(0.67, 1.00, 0.975 * sign);
      bodyParts.push(mirrorCap);

      // Crisp painted wheel-arch eyebrow flares
      for (const wx of [X_FRONT, X_REAR]) {
        const lipPts: THREE.Vector3[] = [];
        for (let k = 0; k <= 14; k++) {
          const a = (k / 14) * Math.PI;
          const lx = wx + Math.cos(a) * (ARCH_RX - 0.006);
          const ly = sideBottomY(lx) + 0.008;
          const lz = (bodyHalfWidthAtXY(lx, ly) + 0.007) * sign;
          lipPts.push(new THREE.Vector3(lx, ly, lz));
        }
        bodyParts.push(
          new THREE.TubeGeometry(new THREE.CatmullRomCurve3(lipPts), 16, 0.012, 6, false)
        );
      }
    }

    // Roof shark-fin antenna
    const finShape = new THREE.Shape();
    finShape.moveTo(-0.09, 0);
    finShape.lineTo(0.08, 0);
    finShape.quadraticCurveTo(0.01, 0.026, -0.06, 0.056);
    finShape.lineTo(-0.09, 0.050);
    finShape.closePath();
    const finGeo = new THREE.ExtrudeGeometry(finShape, {
      depth: 0.020,
      bevelEnabled: true,
      bevelThickness: 0.005,
      bevelSize: 0.004,
      bevelSegments: 2,
    });
    finGeo.translate(0, 0, -0.010);
    finGeo.translate(-0.78, roofSurfaceY(-0.78, 0) - 0.005, 0);
    bodyParts.push(finGeo);

    // 2. Panel Gaps (Shutlines)
    const panelGapGeo = buildPanelGaps();

    // 3. Dark Matte / Satin Trim Assembly
    const trimParts: THREE.BufferGeometry[] = [...buildWheelArchLiners()];

    // Underbody chassis floor
    const underbody = new THREE.BoxGeometry(4.26, 0.13, 1.12);
    underbody.translate(0, 0.24, 0);
    trimParts.push(underbody);

    for (const sign of [-1, 1] as const) {
      // Lower door handle finger-recess pockets
      for (const hx of handleXs) {
        const hy = 0.845;
        const hz = bodyHalfWidthAtXY(hx, hy) * sign;
        const pocket = new THREE.BoxGeometry(0.13, 0.036, 0.008);
        pocket.translate(hx, hy, hz + 0.002 * sign);
        trimParts.push(pocket);
      }

      // Rocker skirt sills
      const skirt = new THREE.BoxGeometry(1.92, 0.042, 0.055);
      skirt.translate(0.01, 0.175, 0.82 * sign);
      trimParts.push(skirt);

      // Wing mirror lower housing & door-mounted stalk
      const stalk = new THREE.BoxGeometry(0.085, 0.026, 0.12);
      stalk.rotateY(-0.24 * sign);
      stalk.translate(0.69, 0.96, 0.875 * sign);
      trimParts.push(stalk);

      const mirrorUnder = new THREE.BoxGeometry(0.10, 0.022, 0.15);
      mirrorUnder.translate(0.66, 0.968, 0.975 * sign);
      trimParts.push(mirrorUnder);

      // Front bumper side intake / fog light recesses (curved to nose)
      const zA = sign === 1 ? 0.56 : -0.76;
      const zB = sign === 1 ? 0.76 : -0.56;
      trimParts.push(buildCurvedFasciaStrip("front", zA, zB, 0.265, 0.405, 0.035, 0.009, 6));
    }

    // Front upper grille (curved, generic, no logo)
    trimParts.push(buildCurvedFasciaStrip("front", -0.45, 0.45, 0.545, 0.675, 0.04, 0.010, 12));
    for (const gy of [0.57, 0.60, 0.63, 0.655]) {
      trimParts.push(
        buildCurvedFasciaStrip("front", -0.43, 0.43, gy - 0.005, gy + 0.005, 0.016, 0.016, 12)
      );
    }

    // Front lower black grille + horizontal slats + splitter chin lip
    trimParts.push(buildCurvedFasciaStrip("front", -0.53, 0.53, 0.235, 0.365, 0.045, 0.010, 14));
    for (const gy of [0.26, 0.30, 0.34]) {
      trimParts.push(
        buildCurvedFasciaStrip("front", -0.51, 0.51, gy - 0.005, gy + 0.005, 0.015, 0.016, 14)
      );
    }
    trimParts.push(buildCurvedFasciaStrip("front", -0.74, 0.74, 0.195, 0.222, 0.09, 0.014, 14));

    // Grille strobe dark mounting brackets (left & right)
    for (const sign of [-1, 1] as const) {
      const z0 = sign === -1 ? -0.345 : 0.205;
      const z1 = sign === -1 ? -0.205 : 0.345;
      trimParts.push(buildCurvedFasciaStrip("front", z0, z1, 0.278, 0.322, 0.026, 0.019, 4));
    }

    // Rear lower black diffuser valance + vertical strakes
    trimParts.push(buildCurvedFasciaStrip("rear", -0.74, 0.74, 0.215, 0.345, 0.06, 0.012, 14));
    for (const fz of [-0.34, -0.14, 0.14, 0.34]) {
      const rx = rearSurfaceX(0.275, Math.abs(fz)) - 0.016;
      const strake = new THREE.BoxGeometry(0.045, 0.095, 0.016);
      strake.translate(rx, 0.275, fz);
      trimParts.push(strake);
    }

    // Front & rear number plate backing plinths
    const fPlateX = frontSurfaceX(0.445, 0) + 0.012;
    const frontPlateBack = new THREE.BoxGeometry(0.022, 0.122, 0.534);
    frontPlateBack.translate(fPlateX - 0.005, 0.445, 0);
    trimParts.push(frontPlateBack);

    const rPlateX = rearSurfaceX(0.555, 0) - 0.012;
    const rearPlateBack = new THREE.BoxGeometry(0.022, 0.122, 0.534);
    rearPlateBack.translate(rPlateX + 0.005, 0.555, 0);
    trimParts.push(rearPlateBack);

    // Windscreen wipers resting neatly at cowl
    for (const [wx, wz, len] of [
      [0.975, -0.27, 0.58],
      [0.965, 0.31, 0.52],
    ] as const) {
      const wiper = new THREE.BoxGeometry(0.020, 0.016, len);
      wiper.rotateY(0.11);
      wiper.translate(wx, 0.948, wz);
      trimParts.push(wiper);
    }

    // Magnetic roof beacon base & roof power cord (above driver: -z side)
    const beaconX = 0.14;
    const beaconZ = -0.34;
    const beaconY = roofSurfaceY(beaconX, beaconZ);
    const slopeX =
      (roofSurfaceY(beaconX + 0.04, beaconZ) - roofSurfaceY(beaconX - 0.04, beaconZ)) / 0.08;
    const slopeZ =
      (roofSurfaceY(beaconX, beaconZ + 0.04) - roofSurfaceY(beaconX, beaconZ - 0.04)) / 0.08;

    const beaconQuat = new THREE.Quaternion().setFromUnitVectors(
      new THREE.Vector3(0, 1, 0),
      new THREE.Vector3(-slopeX, 1, -slopeZ).normalize()
    );
    const beaconEuler = new THREE.Euler().setFromQuaternion(beaconQuat);
    const beaconPos: [number, number, number] = [beaconX, beaconY - 0.003, beaconZ];
    const beaconRot: [number, number, number] = [beaconEuler.x, beaconEuler.y, beaconEuler.z];
    const beaconMatrix = new THREE.Matrix4().compose(
      new THREE.Vector3(...beaconPos),
      beaconQuat,
      new THREE.Vector3(1, 1, 1)
    );

    const magBase = new THREE.CylinderGeometry(0.068, 0.076, 0.032, 24);
    magBase.translate(0, 0.016, 0);
    magBase.applyMatrix4(beaconMatrix);
    trimParts.push(magBase);

    const cordPts = [
      new THREE.Vector3(
        beaconX - 0.04,
        roofSurfaceY(beaconX - 0.04, beaconZ - 0.05) + 0.006,
        beaconZ - 0.05
      ),
      new THREE.Vector3(beaconX - 0.09, roofSurfaceY(beaconX - 0.09, -0.46) + 0.006, -0.46),
      new THREE.Vector3(beaconX - 0.12, roofSurfaceY(beaconX - 0.12, -0.57) + 0.005, -0.57),
      new THREE.Vector3(
        beaconX - 0.13,
        evalCurve(beaconX - 0.13, GREENHOUSE_Y_PTS) - 0.012,
        -0.61
      ),
    ];
    trimParts.push(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(cordPts), 12, 0.005, 6, false)
    );

    // 4. Gloss Black Trim (B-pillars, quarter mullions, mirror faces, smoked lamp housings)
    const glossParts: THREE.BufferGeometry[] = [];
    for (const sign of [-1, 1] as const) {
      glossParts.push(buildSidePillarStrip(-0.26, -0.14, sign, 0.006));
      glossParts.push(buildSidePillarStrip(-1.15, -1.10, sign, 0.006));

      // Wing mirror glass face
      const mirrorGlass = new THREE.BoxGeometry(0.012, 0.072, 0.148);
      mirrorGlass.translate(0.60, 1.00, 0.975 * sign);
      glossParts.push(mirrorGlass);

      // Swept-back dark smoked headlight housing (curved to nose)
      const hlZ0 = sign === 1 ? 0.45 : -0.82;
      const hlZ1 = sign === 1 ? 0.82 : -0.45;
      glossParts.push(
        buildCurvedFasciaStrip(
          "front",
          hlZ0,
          hlZ1,
          0.635,
          0.715,
          0.055,
          0.011,
          8,
          (u) => {
            const outer = sign === 1 ? u : 1 - u;
            return 0.042 * outer;
          },
          (u) => {
            const outer = sign === 1 ? u : 1 - u;
            return 1.0 - 0.22 * outer;
          }
        )
      );
    }

    // Full-width smoked gloss-black rear tail-light bar housing
    glossParts.push(buildCurvedFasciaStrip("rear", -0.83, 0.83, 0.805, 0.895, 0.05, 0.011, 18));

    // 5. Chrome Accents (DLO window surround trim, beacon collar, dual exhaust tips)
    const chromeParts: THREE.BufferGeometry[] = [];
    for (const sign of [-1, 1] as const) {
      // Lower beltline chrome strip
      const beltPts: THREE.Vector3[] = [];
      for (let k = 0; k <= 12; k++) {
        const x = -1.56 + (2.44 * k) / 12;
        const y = evalCurve(x, BELT_PTS) + 0.007;
        const z = (bodyHalfWidthAt(x, 1.0) - 0.008) * sign;
        beltPts.push(new THREE.Vector3(x, y, z));
      }
      chromeParts.push(
        new THREE.TubeGeometry(new THREE.CatmullRomCurve3(beltPts), 16, 0.007, 6, false)
      );

      // Upper DLO arch chrome strip
      const archPts: THREE.Vector3[] = [];
      for (let k = 0; k <= 12; k++) {
        const x = -1.52 + (2.36 * k) / 12;
        const y = evalCurve(x, GREENHOUSE_Y_PTS) - 0.018;
        const z = (evalCurve(x, GREENHOUSE_Z_PTS) - 0.008) * sign;
        archPts.push(new THREE.Vector3(x, y, z));
      }
      chromeParts.push(
        new THREE.TubeGeometry(new THREE.CatmullRomCurve3(archPts), 16, 0.006, 6, false)
      );

      // Twin exhaust finishers
      const ez = 0.56 * sign;
      const exX = rearSurfaceX(0.265, 0.56) - 0.008;
      const exhaust = new THREE.CylinderGeometry(0.036, 0.036, 0.085, 16, 1, true);
      exhaust.rotateZ(Math.PI / 2);
      exhaust.scale(1, 0.72, 1.25);
      exhaust.translate(exX, 0.265, ez);
      chromeParts.push(exhaust);
    }

    // Beacon magnetic base retaining chrome ring
    const beaconRing = new THREE.TorusGeometry(0.066, 0.0045, 8, 24);
    beaconRing.rotateX(Math.PI / 2);
    beaconRing.translate(0, 0.032, 0);
    beaconRing.applyMatrix4(beaconMatrix);
    chromeParts.push(beaconRing);

    // 6. Side & Rear Tinted Glass
    const glassSideGeo = mergeList([
      buildSideWindowGeometry(1),
      buildSideWindowGeometry(-1),
      buildRearWindowGeometry(),
    ]);

    // 7. Semi-Transparent Windscreen
    const glassWindscreenGeo = buildWindscreenGeometry();

    // 8. Dark Matte Interior (dimly visible behind windscreen)
    const interiorParts: THREE.BufferGeometry[] = [];
    const cabinFloor = new THREE.BoxGeometry(2.50, 0.12, 1.48);
    cabinFloor.translate(-0.38, 0.42, 0);
    interiorParts.push(cabinFloor);

    const dashboard = new THREE.BoxGeometry(0.54, 0.28, 1.48);
    dashboard.translate(0.70, 0.81, 0);
    interiorParts.push(dashboard);

    const dashBinnacle = new THREE.BoxGeometry(0.26, 0.11, 0.42);
    dashBinnacle.translate(0.64, 0.97, -0.37);
    interiorParts.push(dashBinnacle);

    // Steering wheel on driver side (-z)
    const steerWheel = new THREE.TorusGeometry(0.165, 0.017, 8, 20);
    steerWheel.rotateY(Math.PI / 2);
    steerWheel.rotateZ(-0.34);
    steerWheel.translate(0.43, 0.90, -0.37);
    interiorParts.push(steerWheel);

    const steerCol = new THREE.CylinderGeometry(0.025, 0.032, 0.24, 8);
    steerCol.rotateZ(Math.PI / 2 - 0.34);
    steerCol.translate(0.53, 0.87, -0.37);
    interiorParts.push(steerCol);

    for (const sz of [-0.37, 0.37]) {
      const seatBack = new THREE.BoxGeometry(0.14, 0.56, 0.46);
      seatBack.rotateZ(0.22);
      seatBack.translate(-0.14, 0.78, sz);
      interiorParts.push(seatBack);

      const headrest = new THREE.BoxGeometry(0.11, 0.17, 0.24);
      headrest.rotateZ(0.14);
      headrest.translate(-0.22, 1.14, sz);
      interiorParts.push(headrest);
    }

    const rearBench = new THREE.BoxGeometry(0.16, 0.52, 1.34);
    rearBench.rotateZ(0.26);
    rearBench.translate(-1.04, 0.82, 0);
    interiorParts.push(rearBench);

    const parcelShelf = new THREE.BoxGeometry(0.48, 0.05, 1.40);
    parcelShelf.translate(-1.46, 0.99, 0);
    interiorParts.push(parcelShelf);

    const rvMirror = new THREE.BoxGeometry(0.034, 0.052, 0.19);
    rvMirror.translate(0.47, 1.32, 0);
    interiorParts.push(rvMirror);

    // Driver-side "POLICE" sun visor placement (behind windscreen, driver side -z)
    const visorAnchor = windscreenPoint(0.16, -0.38);
    const visorX = visorAnchor.x - 0.064;
    const visorY = visorAnchor.y - 0.034;
    const visorZ = -0.235;
    const visorTilt = 0.45;

    const visorBack = new THREE.BoxGeometry(0.014, 0.115, 0.275);
    visorBack.rotateZ(visorTilt);
    visorBack.translate(visorX - 0.008, visorY - 0.003, visorZ);
    interiorParts.push(visorBack);

    const visorFaceGeo = new THREE.PlaneGeometry(0.27, 0.11);
    visorFaceGeo.rotateY(Math.PI / 2);
    visorFaceGeo.rotateZ(visorTilt);
    visorFaceGeo.translate(visorX, visorY, visorZ);

    // Windscreen corner strobe housings (interior) & separate LED strobe bars ("strobe-ws-L", "strobe-ws-R")
    const makeWsStrobe = (sign: -1 | 1): THREE.BufferGeometry => {
      const anchor = windscreenPoint(0.095, 0.76 * sign);
      const sx = anchor.x - 0.044;
      const sy = anchor.y - 0.022;
      const sz = anchor.z;

      const shroud = new THREE.BoxGeometry(0.042, 0.036, 0.136);
      shroud.rotateZ(0.42);
      shroud.rotateY(-0.10 * sign);
      shroud.translate(sx - 0.014, sy, sz);
      interiorParts.push(shroud);

      const bar = new THREE.BoxGeometry(0.018, 0.026, 0.122);
      bar.rotateZ(0.42);
      bar.rotateY(-0.10 * sign);
      bar.translate(sx + 0.008, sy, sz);
      return bar;
    };

    const strobeWsLGeo = makeWsStrobe(-1);
    const strobeWsRGeo = makeWsStrobe(1);

    // Lower front grille LED strobe modules ("strobe-grille-L", "strobe-grille-R")
    const strobeGrilleLGeo = buildCurvedFasciaStrip(
      "front",
      -0.335,
      -0.215,
      0.285,
      0.315,
      0.020,
      0.023,
      4
    );
    const strobeGrilleRGeo = buildCurvedFasciaStrip(
      "front",
      0.215,
      0.335,
      0.285,
      0.315,
      0.020,
      0.023,
      4
    );

    // 9. Slim LED Headlights & Fog Lights (Emissive White, Dim)
    const headlightParts: THREE.BufferGeometry[] = [];
    for (const sign of [-1, 1] as const) {
      const hlZ0 = sign === 1 ? 0.46 : -0.80;
      const hlZ1 = sign === 1 ? 0.80 : -0.46;
      // Slim LED DRL signature blade along lower edge of headlight
      headlightParts.push(
        buildCurvedFasciaStrip("front", hlZ0, hlZ1, 0.642, 0.660, 0.024, 0.016, 8, (u) => {
          const outer = sign === 1 ? u : 1 - u;
          return 0.042 * outer;
        })
      );
      // Twin recessed LED projector optics inside headlight
      for (const frac of [0.24, 0.56]) {
        const zCenter = sign * (0.49 + frac * 0.27);
        headlightParts.push(
          buildCurvedFasciaStrip(
            "front",
            zCenter - 0.036,
            zCenter + 0.036,
            0.672 + frac * 0.026,
            0.700 + frac * 0.024,
            0.020,
            0.015,
            3
          )
        );
      }

      // Slim horizontal LED fog light inside lower corner air-curtain bezel
      const fz0 = sign === 1 ? 0.60 : -0.72;
      const fz1 = sign === 1 ? 0.72 : -0.60;
      headlightParts.push(buildCurvedFasciaStrip("front", fz0, fz1, 0.315, 0.342, 0.022, 0.014, 4));
    }

    // 10. Full-Width Tail Light Bar & Outer 3D Signatures (Emissive Red, Dim)
    const taillightParts: THREE.BufferGeometry[] = [];
    // Continuous full-width slim LED light bar across entire rear deck
    taillightParts.push(buildCurvedFasciaStrip("rear", -0.80, 0.80, 0.844, 0.864, 0.022, 0.016, 20));
    // Outer segmented executive LED tail signatures (3 subtle vertical blades per side)
    for (const sign of [-1, 1] as const) {
      for (const offset of [0.54, 0.63, 0.72]) {
        const zc = offset * sign;
        taillightParts.push(
          buildCurvedFasciaStrip("rear", zc - 0.024, zc + 0.024, 0.818, 0.882, 0.020, 0.016, 2)
        );
      }
      // Subtle lower rear bumper reflector strip
      const rz0 = sign === 1 ? 0.54 : -0.72;
      const rz1 = sign === 1 ? 0.72 : -0.54;
      taillightParts.push(buildCurvedFasciaStrip("rear", rz0, rz1, 0.365, 0.382, 0.016, 0.012, 4));
    }
    // High-mounted center brake light (CHMSL)
    const chmsl = new THREE.BoxGeometry(0.036, 0.018, 0.30);
    chmsl.translate(-1.04, 1.382, 0);
    taillightParts.push(chmsl);

    // 11. Front & Rear Number Plates (EU white with blue band)
    const frontPlate = new THREE.PlaneGeometry(0.52, 0.11);
    frontPlate.rotateY(Math.PI / 2);
    frontPlate.translate(fPlateX + 0.007, 0.445, 0);

    const rearPlate = new THREE.PlaneGeometry(0.52, 0.11);
    rearPlate.rotateY(-Math.PI / 2);
    rearPlate.translate(rPlateX - 0.007, 0.555, 0);

    // 12. Magnetic Beacon Dome & Inner Rotating Parabolic Reflector (local origin on dome vertical axis)
    const domeProfile: THREE.Vector2[] = [];
    const domeR = 0.063;
    const cylH = 0.058;
    domeProfile.push(new THREE.Vector2(domeR, 0));
    domeProfile.push(new THREE.Vector2(domeR * 0.96, cylH));
    for (let k = 1; k <= 12; k++) {
      const a = (k / 12) * Math.PI * 0.5;
      domeProfile.push(
        new THREE.Vector2(Math.cos(a) * domeR * 0.96, cylH + Math.sin(a) * domeR * 0.86)
      );
    }
    const beaconDomeGeo = new THREE.LatheGeometry(domeProfile, 26);
    beaconDomeGeo.computeVertexNormals();

    const beaconRotorGeo = buildBeaconRotorGeometry();

    // 13. 18-inch Multi-Spoke Wheels (Instanced)
    const wheels = buildWheelGeometries();

    const geometries = {
      body: mergeList(bodyParts),
      panelGap: panelGapGeo,
      trim: mergeList(trimParts),
      gloss: mergeList(glossParts),
      chrome: mergeList(chromeParts),
      glassSide: glassSideGeo,
      glassWindscreen: glassWindscreenGeo,
      interior: mergeList(interiorParts),
      visor: visorFaceGeo,
      headlight: mergeList(headlightParts),
      taillight: mergeList(taillightParts),
      plates: mergeList([frontPlate, rearPlate]),
      beaconDome: beaconDomeGeo,
      beaconRotor: beaconRotorGeo,
      strobeWsL: strobeWsLGeo,
      strobeWsR: strobeWsRGeo,
      strobeGrilleL: strobeGrilleLGeo,
      strobeGrilleR: strobeGrilleRGeo,
      tyre: wheels.tyre,
      rim: wheels.rim,
      brake: wheels.brake,
    };

    const textures = { plateTex, visorTex, rotorTex };
    return { geometries, materials, textures, beaconPos, beaconRot };
  }, []);

  useLayoutEffect(() => {
    const dummy = new THREE.Object3D();
    const placements: readonly [number, number, number][] = [
      [X_FRONT, WHEEL_Y, TRACK_HALF],
      [X_FRONT, WHEEL_Y, -TRACK_HALF],
      [X_REAR, WHEEL_Y, TRACK_HALF],
      [X_REAR, WHEEL_Y, -TRACK_HALF],
    ];
    const meshes = [tyresRef.current, rimsRef.current, brakesRef.current];
    for (const mesh of meshes) {
      if (!mesh) continue;
      for (let i = 0; i < placements.length; i++) {
        const [x, y, z] = placements[i];
        dummy.position.set(x, y, z);
        dummy.rotation.set(0, z < 0 ? Math.PI : 0, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
      }
      mesh.instanceMatrix.needsUpdate = true;
      mesh.computeBoundingSphere();
    }
  }, [assets]);

  useEffect(() => {
    return () => {
      for (const geo of Object.values(assets.geometries)) geo.dispose();
      for (const mat of Object.values(assets.materials)) mat.dispose();
      for (const tex of Object.values(assets.textures)) tex.dispose();
    };
  }, [assets]);

  return (
    <group {...props}>
      <mesh
        geometry={assets.geometries.body}
        material={assets.materials.bodyPaint}
        castShadow={false}
        receiveShadow={false}
      />
      <mesh
        geometry={assets.geometries.panelGap}
        material={assets.materials.panelGap}
        castShadow={false}
        receiveShadow={false}
      />
      <mesh
        geometry={assets.geometries.trim}
        material={assets.materials.darkTrim}
        castShadow={false}
        receiveShadow={false}
      />
      <mesh
        geometry={assets.geometries.gloss}
        material={assets.materials.glossBlack}
        castShadow={false}
        receiveShadow={false}
      />
      <mesh
        geometry={assets.geometries.chrome}
        material={assets.materials.chrome}
        castShadow={false}
        receiveShadow={false}
      />
      <mesh
        geometry={assets.geometries.glassSide}
        material={assets.materials.glassSide}
        castShadow={false}
        receiveShadow={false}
      />
      <mesh
        geometry={assets.geometries.interior}
        material={assets.materials.interior}
        castShadow={false}
        receiveShadow={false}
      />
      <mesh
        geometry={assets.geometries.visor}
        material={assets.materials.visor}
        castShadow={false}
        receiveShadow={false}
      />
      <mesh
        name="strobe-ws-L"
        geometry={assets.geometries.strobeWsL}
        material={assets.materials.strobeWsL}
        castShadow={false}
        receiveShadow={false}
      />
      <mesh
        name="strobe-ws-R"
        geometry={assets.geometries.strobeWsR}
        material={assets.materials.strobeWsR}
        castShadow={false}
        receiveShadow={false}
      />
      <mesh
        geometry={assets.geometries.glassWindscreen}
        material={assets.materials.glassWindscreen}
        castShadow={false}
        receiveShadow={false}
      />
      <mesh
        geometry={assets.geometries.headlight}
        name="headlight"
        material={assets.materials.headlight}
        castShadow={false}
        receiveShadow={false}
      />
      <mesh
        geometry={assets.geometries.taillight}
        name="taillight"
        material={assets.materials.taillight}
        castShadow={false}
        receiveShadow={false}
      />
      <mesh
        geometry={assets.geometries.plates}
        material={assets.materials.plate}
        castShadow={false}
        receiveShadow={false}
      />
      <mesh
        name="strobe-grille-L"
        geometry={assets.geometries.strobeGrilleL}
        material={assets.materials.strobeGrilleL}
        castShadow={false}
        receiveShadow={false}
      />
      <mesh
        name="strobe-grille-R"
        geometry={assets.geometries.strobeGrilleR}
        material={assets.materials.strobeGrilleR}
        castShadow={false}
        receiveShadow={false}
      />
      <group position={assets.beaconPos} rotation={assets.beaconRot}>
        <mesh
          name="beacon-rotor"
          position={[0, 0.032, 0]}
          geometry={assets.geometries.beaconRotor}
          material={assets.materials.beaconRotor}
          castShadow={false}
          receiveShadow={false}
        />
        <mesh
          name="beacon-dome"
          position={[0, 0.032, 0]}
          geometry={assets.geometries.beaconDome}
          material={assets.materials.beaconDome}
          castShadow={false}
          receiveShadow={false}
        />
      </group>
      <instancedMesh
        ref={tyresRef}
        args={[assets.geometries.tyre, assets.materials.tyre, 4]}
        castShadow={false}
        receiveShadow={false}
      />
      <instancedMesh
        ref={rimsRef}
        args={[assets.geometries.rim, assets.materials.rim, 4]}
        castShadow={false}
        receiveShadow={false}
      />
      <instancedMesh
        ref={brakesRef}
        args={[assets.geometries.brake, assets.materials.brake, 4]}
        castShadow={false}
        receiveShadow={false}
      />
    </group>
  );
}
