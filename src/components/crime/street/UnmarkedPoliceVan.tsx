/* Fourgon banalisé : porte latérale ouverte, mallettes, gyrophare tournant, stroboscopes (modèle conçu avec Gemini) */
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import type { ThreeElements } from "@react-three/fiber";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

const FRONT_AXLE_X = 1.62;
const REAR_AXLE_X = -1.56;
const WHEEL_R = 0.345;
const WHEEL_Z = 0.855;
const ARCH_R = 0.405;

const DOOR_X_MIN = -0.46;
const DOOR_X_MAX = 0.64;
const DOOR_SLIDE_X = -0.92;
const DOOR_OUT_Z = 0.092;

const CAB_WIN_X_MIN = 0.72;
const CAB_WIN_X_MAX = 1.86;
const WS_X_TOP = 1.38;
const WS_X_BOT = 1.98;

const BEACON_X = 1.04;
const BEACON_Z = -0.22;
const BEACON_BASE_Y = 1.950;
const BEACON_DOME_Y = BEACON_BASE_Y + 0.028;
const BEACON_ROTOR_Y = BEACON_DOME_Y + 0.044;

type Vec3Tuple = [number, number, number];
type Quad = [Vec3Tuple, Vec3Tuple, Vec3Tuple, Vec3Tuple];

interface BodyStation {
  x: number;
  yBot: number;
  yBelt: number;
  yTop: number;
  wBot: number;
  wBelt: number;
  wTop: number;
  crown: number;
}

function normalizeGeo(raw: THREE.BufferGeometry): THREE.BufferGeometry {
  const geo = raw.index ? raw.toNonIndexed() : raw.clone();
  if (!geo.getAttribute("normal")) {
    geo.computeVertexNormals();
  }
  if (!geo.getAttribute("uv")) {
    const pos = geo.getAttribute("position");
    const uvs = new Float32Array(pos.count * 2);
    for (let i = 0; i < pos.count; i++) {
      uvs[i * 2] = (pos.getX(i) + 2.6) / 5.2;
      uvs[i * 2 + 1] = pos.getY(i) / 2.0;
    }
    geo.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));
  }
  for (const key of Object.keys(geo.attributes)) {
    if (key !== "position" && key !== "normal" && key !== "uv") {
      geo.deleteAttribute(key);
    }
  }
  return geo;
}

function mergeList(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  if (parts.length === 0) {
    return new THREE.BufferGeometry();
  }
  const normalized = parts.map((g) => {
    const n = normalizeGeo(g);
    g.dispose();
    return n;
  });
  const merged = mergeGeometries(normalized, false);
  for (const g of normalized) {
    g.dispose();
  }
  return merged ?? new THREE.BufferGeometry();
}

function addBox(
  list: THREE.BufferGeometry[],
  sx: number,
  sy: number,
  sz: number,
  px: number,
  py: number,
  pz: number,
  rx = 0,
  ry = 0,
  rz = 0,
): void {
  const g = new THREE.BoxGeometry(sx, sy, sz);
  if (rx !== 0 || ry !== 0 || rz !== 0) {
    g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)));
  }
  g.translate(px, py, pz);
  list.push(g);
}

function addCylinder(
  list: THREE.BufferGeometry[],
  rTop: number,
  rBot: number,
  height: number,
  radialSegs: number,
  px: number,
  py: number,
  pz: number,
  rx = 0,
  ry = 0,
  rz = 0,
): void {
  const g = new THREE.CylinderGeometry(rTop, rBot, height, radialSegs);
  if (rx !== 0 || ry !== 0 || rz !== 0) {
    g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)));
  }
  g.translate(px, py, pz);
  list.push(g);
}

function buildQuadStrip(quads: Quad[]): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  for (const [p0, p1, p2, p3] of quads) {
    positions.push(
      p0[0], p0[1], p0[2],
      p1[0], p1[1], p1[2],
      p2[0], p2[1], p2[2],
      p0[0], p0[1], p0[2],
      p2[0], p2[1], p2[2],
      p3[0], p3[1], p3[2],
    );
    uvs.push(0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geo.computeVertexNormals();
  return geo;
}

function archLiftY(x: number, baseBot: number): number {
  let yMin = baseBot;
  for (const ax of [REAR_AXLE_X, FRONT_AXLE_X]) {
    const dx = x - ax;
    if (Math.abs(dx) < ARCH_R) {
      const yArc = WHEEL_R + Math.sqrt(ARCH_R * ARCH_R - dx * dx);
      if (yArc > yMin) {
        yMin = yArc;
      }
    }
  }
  return yMin;
}

function isInWheelArchSpan(x0: number, x1: number): boolean {
  const xm = (x0 + x1) * 0.5;
  return (
    Math.abs(xm - REAR_AXLE_X) < ARCH_R - 0.005 ||
    Math.abs(xm - FRONT_AXLE_X) < ARCH_R - 0.005
  );
}

function sampleRing(st: BodyStation): Vec3Tuple[] {
  const { x, yBot, yBelt, yTop, wBot, wBelt, wTop, crown } = st;
  const yArch = archLiftY(x, yBot);
  const y3Base = yBot + Math.min(0.085, (yBelt - yBot) * 0.14);
  const y3 = Math.max(y3Base, yArch + 0.018);
  const y4Base = y3Base + (yBelt - y3Base) * 0.44;
  const y4 = Math.min(yBelt - 0.04, Math.max(y4Base, y3 + (yBelt - y3) * 0.46));
  const y6 = yBelt + (yTop - yBelt) * 0.50;
  const y7 = yBelt + (yTop - yBelt) * 0.84;
  const y8 = yBelt + (yTop - yBelt) * 0.95;

  const w4 = wBot + (wBelt - wBot) * 0.52;
  const w6 = wBelt + (wTop - wBelt) * 0.48;
  const w7 = wBelt + (wTop - wBelt) * 0.89;

  const rightHalf: Array<[number, number]> = [
    [0, yBot], // 0: bottom center
    [wBot * 0.74, yBot], // 1: underbody outer edge
    [wBot * 0.96, yArch], // 2: lower sill / arch lip
    [wBot, y3], // 3: sill top / doorway bottom
    [w4, y4], // 4: lower body mid
    [wBelt, yBelt], // 5: beltline / window sill
    [w6, y6], // 6: upper side mid
    [w7, y7], // 7: window top / doorway header
    [wTop, y8], // 8: cant rail outer
    [wTop * 0.87, yTop], // 9: cant rail top / A-pillar inner edge
    [wTop * 0.45, yTop + crown * 0.76], // 10: roof mid
    [0, yTop + crown], // 11: roof crown
  ];

  const ring: Vec3Tuple[] = [];
  for (let i = 0; i < rightHalf.length; i++) {
    ring.push([x, rightHalf[i][1], rightHalf[i][0]]);
  }
  for (let i = rightHalf.length - 2; i >= 1; i--) {
    ring.push([x, rightHalf[i][1], -rightHalf[i][0]]);
  }
  return ring;
}

function buildBodyStations(): BodyStation[] {
  const specs: Array<[number, number, number, number, number, number, number, number]> = [
    // x, yBot, yBelt, yTop, wBot, wBelt, wTop, crown
    [-2.56, 0.37, 1.14, 1.87, 0.83, 0.86, 0.77, 0.012],
    [-2.53, 0.34, 1.15, 1.91, 0.90, 0.93, 0.84, 0.018],
    [-2.46, 0.31, 1.16, 1.94, 0.945, 0.968, 0.878, 0.023],
    [-2.32, 0.30, 1.16, 1.945, 0.955, 0.975, 0.885, 0.025],
    [-1.965, 0.30, 1.16, 1.945, 0.955, 0.975, 0.885, 0.025],
    [-1.90, 0.30, 1.16, 1.945, 0.955, 0.975, 0.885, 0.025],
    [-1.80, 0.30, 1.16, 1.945, 0.955, 0.975, 0.885, 0.025],
    [-1.68, 0.30, 1.16, 1.945, 0.955, 0.975, 0.885, 0.025],
    [-1.56, 0.30, 1.16, 1.945, 0.955, 0.975, 0.885, 0.025],
    [-1.44, 0.30, 1.16, 1.945, 0.955, 0.975, 0.885, 0.025],
    [-1.32, 0.30, 1.16, 1.945, 0.955, 0.975, 0.885, 0.025],
    [-1.22, 0.30, 1.16, 1.945, 0.955, 0.975, 0.885, 0.025],
    [-1.155, 0.30, 1.16, 1.945, 0.955, 0.975, 0.885, 0.025],
    [-0.82, 0.30, 1.16, 1.945, 0.955, 0.975, 0.885, 0.025],
    [DOOR_X_MIN, 0.30, 1.16, 1.945, 0.955, 0.975, 0.885, 0.025],
    [0.09, 0.30, 1.16, 1.945, 0.955, 0.975, 0.885, 0.025],
    [DOOR_X_MAX, 0.30, 1.16, 1.945, 0.955, 0.975, 0.885, 0.025],
    [CAB_WIN_X_MIN, 0.30, 1.16, 1.945, 0.955, 0.975, 0.885, 0.025],
    [1.08, 0.30, 1.16, 1.935, 0.955, 0.975, 0.880, 0.024],
    [1.215, 0.30, 1.16, 1.915, 0.955, 0.975, 0.868, 0.022],
    [1.30, 0.30, 1.16, 1.890, 0.953, 0.972, 0.852, 0.018],
    [WS_X_TOP, 0.30, 1.16, 1.840, 0.952, 0.970, 0.838, 0.014],
    [1.50, 0.30, 1.16, 1.720, 0.950, 0.968, 0.854, 0.010],
    [1.62, 0.30, 1.16, 1.590, 0.946, 0.964, 0.870, 0.008],
    [1.74, 0.30, 1.16, 1.460, 0.942, 0.958, 0.886, 0.008],
    [CAB_WIN_X_MAX, 0.30, 1.16, 1.340, 0.936, 0.950, 0.900, 0.010],
    [WS_X_BOT, 0.30, 1.15, 1.240, 0.928, 0.942, 0.905, 0.014],
    [2.025, 0.30, 1.12, 1.215, 0.922, 0.938, 0.895, 0.018],
    [2.18, 0.31, 1.04, 1.150, 0.902, 0.920, 0.865, 0.022],
    [2.34, 0.32, 0.95, 1.070, 0.870, 0.892, 0.822, 0.020],
    [2.46, 0.34, 0.86, 0.980, 0.822, 0.848, 0.768, 0.016],
    [2.53, 0.36, 0.78, 0.890, 0.760, 0.790, 0.705, 0.010],
    [2.57, 0.39, 0.72, 0.820, 0.700, 0.730, 0.645, 0.006],
  ];

  return specs.map(([x, yBot, yBelt, yTop, wBot, wBelt, wTop, crown]) => ({
    x,
    yBot,
    yBelt,
    yTop,
    wBot,
    wBelt,
    wTop,
    crown,
  }));
}

function buildCapGeo(ring: Vec3Tuple[], isFront: boolean): THREE.BufferGeometry {
  const m = ring.length;
  let cx = 0;
  let cy = 0;
  let cz = 0;
  for (const p of ring) {
    cx += p[0];
    cy += p[1];
    cz += p[2];
  }
  cx /= m;
  cy /= m;
  cz /= m;

  const positions: number[] = [];
  const uvs: number[] = [];
  for (let j = 0; j < m; j++) {
    const a = ring[j];
    const b = ring[(j + 1) % m];
    if (isFront) {
      positions.push(cx, cy, cz, b[0], b[1], b[2], a[0], a[1], a[2]);
      uvs.push(0.5, 0.5, b[2] * 0.5 + 0.5, b[1] * 0.5, a[2] * 0.5 + 0.5, a[1] * 0.5);
    } else {
      positions.push(cx, cy, cz, a[0], a[1], a[2], b[0], b[1], b[2]);
      uvs.push(0.5, 0.5, a[2] * 0.5 + 0.5, a[1] * 0.5, b[2] * 0.5 + 0.5, b[1] * 0.5);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geo.computeVertexNormals();
  return geo;
}

function addRibPanel(
  parts: THREE.BufferGeometry[],
  x0: number,
  x1: number,
  yBot: number,
  yTop: number,
  zBot: number,
  zTop: number,
  side: 1 | -1,
  protrusion: number,
): void {
  const xm = (x0 + x1) * 0.5;
  const len = x1 - x0;
  const ym = (yBot + yTop) * 0.5;
  const h = yTop - yBot;
  const zm = ((zBot + zTop) * 0.5 + protrusion) * side;
  const tiltX = Math.atan2((zTop - zBot) * side, h);
  addBox(parts, len, h, protrusion * 2.1, xm, ym, zm, -tiltX, 0, 0);
}

function buildLoftedBody(
  bodyPaintParts: THREE.BufferGeometry[],
  trimParts: THREE.BufferGeometry[],
  glassCabParts: THREE.BufferGeometry[],
): void {
  const stations = buildBodyStations();
  const rings = stations.map(sampleRing);
  const n = rings.length;
  const m = rings[0].length;

  const positions: number[] = [];
  const uvs: number[] = [];
  for (let i = 0; i < n; i++) {
    const u = (stations[i].x + 2.6) / 5.2;
    for (let j = 0; j < m; j++) {
      const p = rings[i][j];
      positions.push(p[0], p[1], p[2]);
      uvs.push(u, j / m);
    }
  }

  const indices: number[] = [];
  for (let i = 0; i < n - 1; i++) {
    const x0 = stations[i].x;
    const x1 = stations[i + 1].x;
    const inDoorX = x0 >= DOOR_X_MIN - 1e-4 && x1 <= DOOR_X_MAX + 1e-4;
    const inArchX = isInWheelArchSpan(x0, x1);
    const inWsX = x0 >= WS_X_TOP - 1e-4 && x1 <= WS_X_BOT + 1e-4;
    const inCabWinX = x0 >= CAB_WIN_X_MIN - 1e-4 && x1 <= CAB_WIN_X_MAX + 1e-4;

    for (let j = 0; j < m; j++) {
      const jNext = (j + 1) % m;
      if (inDoorX && j >= 3 && j <= 6) {
        continue;
      }
      if (inArchX && (j === 1 || j === m - 2)) {
        continue;
      }
      if (inWsX && j >= 9 && j <= 12) {
        continue;
      }
      if (inCabWinX && ((j >= 5 && j <= 6) || (j >= 15 && j <= 16))) {
        continue;
      }
      const p00 = i * m + j;
      const p10 = (i + 1) * m + j;
      const p11 = (i + 1) * m + jNext;
      const p01 = i * m + jNext;
      indices.push(p00, p10, p11, p00, p11, p01);
    }
  }

  const shellGeo = new THREE.BufferGeometry();
  shellGeo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  shellGeo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  shellGeo.setIndex(indices);
  shellGeo.computeVertexNormals();

  bodyPaintParts.push(shellGeo, buildCapGeo(rings[0], false), buildCapGeo(rings[n - 1], true));

  // --- Windscreen glass & black rubber gasket built directly from loft opening ---
  const wsStartIdx = stations.findIndex((s) => Math.abs(s.x - WS_X_TOP) < 1e-4);
  const wsEndIdx = stations.findIndex((s) => Math.abs(s.x - WS_X_BOT) < 1e-4);

  const wsPos: number[] = [];
  const wsUvs: number[] = [];
  const wsIdx: number[] = [];
  const wsSegU = 12;
  const wsRows = wsEndIdx - wsStartIdx;

  for (let ir = 0; ir <= wsRows; ir++) {
    const r = rings[wsStartIdx + ir];
    const pRight = r[9];
    const pLeft = r[13];
    const pCrown = r[11];
    const vFrac = ir / wsRows;
    for (let iu = 0; iu <= wsSegU; iu++) {
      const uFrac = iu / wsSegU;
      const t = 1 - uFrac * 2; // +1 at right (+z) to -1 at left (-z)
      const z = pLeft[2] + (pRight[2] - pLeft[2]) * (1 - uFrac);
      const crownLift = (pCrown[1] - pRight[1]) * (1 - t * t);
      const bulge = 0.020 * (1 - t * t);
      const px = pRight[0] + bulge * 0.72 - 0.005;
      const py = pRight[1] + crownLift + bulge * 0.55 - 0.005;
      wsPos.push(px, py, z);
      wsUvs.push(uFrac, vFrac);
    }
  }
  for (let ir = 0; ir < wsRows; ir++) {
    for (let iu = 0; iu < wsSegU; iu++) {
      const a = ir * (wsSegU + 1) + iu;
      const b = (ir + 1) * (wsSegU + 1) + iu;
      const c = b + 1;
      const d = a + 1;
      wsIdx.push(a, b, c, a, c, d);
    }
  }
  const wsGeo = new THREE.BufferGeometry();
  wsGeo.setAttribute("position", new THREE.Float32BufferAttribute(wsPos, 3));
  wsGeo.setAttribute("uv", new THREE.Float32BufferAttribute(wsUvs, 2));
  wsGeo.setIndex(wsIdx);
  wsGeo.computeVertexNormals();
  glassCabParts.push(wsGeo);

  // Windscreen perimeter black gasket / frit reveal
  const wsTrimQuads: Quad[] = [];
  const gasketW = 0.028;
  for (let i = wsStartIdx; i < wsEndIdx; i++) {
    const r0 = rings[i];
    const r1 = rings[i + 1];
    // Right (+z) A-pillar gasket strip
    wsTrimQuads.push([
      [r0[9][0] + 0.004, r0[9][1] + 0.004, r0[9][2] + 0.006],
      [r1[9][0] + 0.004, r1[9][1] + 0.004, r1[9][2] + 0.006],
      [r1[9][0] + 0.004, r1[9][1] + 0.004, r1[9][2] - gasketW],
      [r0[9][0] + 0.004, r0[9][1] + 0.004, r0[9][2] - gasketW],
    ]);
    // Left (-z) A-pillar gasket strip
    wsTrimQuads.push([
      [r0[13][0] + 0.004, r0[13][1] + 0.004, r0[13][2] + gasketW],
      [r1[13][0] + 0.004, r1[13][1] + 0.004, r1[13][2] + gasketW],
      [r1[13][0] + 0.004, r1[13][1] + 0.004, r1[13][2] - 0.006],
      [r0[13][0] + 0.004, r0[13][1] + 0.004, r0[13][2] - 0.006],
    ]);
  }
  // Top header & bottom cowl gasket strips
  for (const j of [9, 10, 11, 12]) {
    const t0 = rings[wsStartIdx][j];
    const t1 = rings[wsStartIdx][j + 1];
    wsTrimQuads.push([
      [t0[0] - 0.005, t0[1] + 0.006, t0[2]],
      [t0[0] + 0.032, t0[1] - 0.026, t0[2]],
      [t1[0] + 0.032, t1[1] - 0.026, t1[2]],
      [t1[0] - 0.005, t1[1] + 0.006, t1[2]],
    ]);
    const b0 = rings[wsEndIdx][j];
    const b1 = rings[wsEndIdx][j + 1];
    wsTrimQuads.push([
      [b0[0] - 0.028, b0[1] + 0.026, b0[2]],
      [b0[0] + 0.012, b0[1] - 0.002, b0[2]],
      [b1[0] + 0.012, b1[1] - 0.002, b1[2]],
      [b1[0] - 0.028, b1[1] + 0.026, b1[2]],
    ]);
  }
  trimParts.push(buildQuadStrip(wsTrimQuads));

  // --- Cab side windows (semi-transparent glass recessed into lofted door frames) ---
  const cabStartIdx = stations.findIndex((s) => Math.abs(s.x - CAB_WIN_X_MIN) < 1e-4);
  const cabEndIdx = stations.findIndex((s) => Math.abs(s.x - CAB_WIN_X_MAX) < 1e-4);
  const cabGlassQuads: Quad[] = [];
  const cabTrimQuads: Quad[] = [];
  const winInset = 0.014;

  for (let i = cabStartIdx; i < cabEndIdx; i++) {
    const r0 = rings[i];
    const r1 = rings[i + 1];
    // Right (+z) cab window glass (j = 5..7)
    for (const j of [5, 6]) {
      cabGlassQuads.push([
        [r0[j][0], r0[j][1], r0[j][2] - winInset],
        [r1[j][0], r1[j][1], r1[j][2] - winInset],
        [r1[j + 1][0], r1[j + 1][1], r1[j + 1][2] - winInset],
        [r0[j + 1][0], r0[j + 1][1], r0[j + 1][2] - winInset],
      ]);
    }
    // Right (+z) bottom sill & top header reveal gaskets
    cabTrimQuads.push([
      r0[5],
      r1[5],
      [r1[5][0], r1[5][1], r1[5][2] - winInset - 0.008],
      [r0[5][0], r0[5][1], r0[5][2] - winInset - 0.008],
    ]);
    cabTrimQuads.push([
      r0[7],
      [r0[7][0], r0[7][1], r0[7][2] - winInset - 0.008],
      [r1[7][0], r1[7][1], r1[7][2] - winInset - 0.008],
      r1[7],
    ]);

    // Left (-z) cab window glass (j = 15..17)
    for (const j of [15, 16]) {
      cabGlassQuads.push([
        [r0[j][0], r0[j][1], r0[j][2] + winInset],
        [r1[j][0], r1[j][1], r1[j][2] + winInset],
        [r1[j + 1][0], r1[j + 1][1], r1[j + 1][2] + winInset],
        [r0[j + 1][0], r0[j + 1][1], r0[j + 1][2] + winInset],
      ]);
    }
    // Left (-z) bottom sill & top header reveal gaskets
    cabTrimQuads.push([
      r0[17],
      [r0[17][0], r0[17][1], r0[17][2] + winInset + 0.008],
      [r1[17][0], r1[17][1], r1[17][2] + winInset + 0.008],
      r1[17],
    ]);
    cabTrimQuads.push([
      r0[15],
      r1[15],
      [r1[15][0], r1[15][1], r1[15][2] + winInset + 0.008],
      [r0[15][0], r0[15][1], r0[15][2] + winInset + 0.008],
    ]);
  }
  // B-pillar vertical rubber seal on cab windows
  for (const j of [5, 6]) {
    const a0 = rings[cabStartIdx][j];
    const a1 = rings[cabStartIdx][j + 1];
    cabTrimQuads.push([
      a0,
      [a0[0], a0[1], a0[2] - winInset - 0.008],
      [a1[0], a1[1], a1[2] - winInset - 0.008],
      a1,
    ]);
  }
  for (const j of [15, 16]) {
    const a0 = rings[cabStartIdx][j];
    const a1 = rings[cabStartIdx][j + 1];
    cabTrimQuads.push([
      a0,
      [a0[0], a0[1], a0[2] + winInset + 0.008],
      [a1[0], a1[1], a1[2] + winInset + 0.008],
      a1,
    ]);
  }
  glassCabParts.push(buildQuadStrip(cabGlassQuads));
  trimParts.push(buildQuadStrip(cabTrimQuads));

  // --- Sliding doorway recessed jambs & rubber weatherstrip ---
  const doorStartIdx = stations.findIndex((s) => Math.abs(s.x - DOOR_X_MIN) < 1e-4);
  const doorEndIdx = stations.findIndex((s) => Math.abs(s.x - DOOR_X_MAX) < 1e-4);
  const jambDepth = 0.082;
  const jambQuads: Quad[] = [];
  const rStart = rings[doorStartIdx];
  const rEnd = rings[doorEndIdx];

  // Bottom sill (+y normal)
  jambQuads.push([
    rStart[3],
    rEnd[3],
    [rEnd[3][0], rEnd[3][1], rEnd[3][2] - jambDepth],
    [rStart[3][0], rStart[3][1], rStart[3][2] - jambDepth],
  ]);
  // Top header (-y normal)
  jambQuads.push([
    rStart[7],
    [rStart[7][0], rStart[7][1], rStart[7][2] - jambDepth],
    [rEnd[7][0], rEnd[7][1], rEnd[7][2] - jambDepth],
    rEnd[7],
  ]);
  // Rear jamb (+x) & Front jamb (-x)
  for (let j = 3; j <= 6; j++) {
    const a0 = rStart[j];
    const a1 = rStart[j + 1];
    jambQuads.push([
      a0,
      [a0[0], a0[1], a0[2] - jambDepth],
      [a1[0], a1[1], a1[2] - jambDepth],
      a1,
    ]);
    const b0 = rEnd[j];
    const b1 = rEnd[j + 1];
    jambQuads.push([
      b0,
      b1,
      [b1[0], b1[1], b1[2] - jambDepth],
      [b0[0], b0[1], b0[2] - jambDepth],
    ]);
  }
  bodyPaintParts.push(buildQuadStrip(jambQuads));

  // Black rubber doorway perimeter weatherstrip + recessed plastic step well
  addBox(trimParts, 1.09, 0.020, 0.020, (DOOR_X_MIN + DOOR_X_MAX) * 0.5, rStart[7][1] - 0.006, rStart[7][2] - 0.048);
  addBox(trimParts, 0.020, 1.42, 0.020, DOOR_X_MIN + 0.008, 1.10, 0.90);
  addBox(trimParts, 0.020, 1.42, 0.020, DOOR_X_MAX - 0.008, 1.10, 0.90);
  addBox(trimParts, 1.08, 0.026, 0.16, (DOOR_X_MIN + DOOR_X_MAX) * 0.5, 0.386, 0.85);

  // --- Ribbed side panels on van body (modern stamped van swage ribs & upper panel blanks) ---
  // Left (-z) full cargo flank: upper panel blank frame & horizontal stiffening ribs
  addRibPanel(bodyPaintParts, -2.38, 0.56, 1.74, 1.78, 0.904, 0.896, -1, 0.011);
  addRibPanel(bodyPaintParts, -2.38, 0.56, 1.21, 1.25, 0.970, 0.966, -1, 0.011);
  addRibPanel(bodyPaintParts, -2.38, 0.56, 1.01, 1.045, 0.972, 0.974, -1, 0.010);
  addRibPanel(bodyPaintParts, -2.38, 0.56, 0.80, 0.835, 0.968, 0.971, -1, 0.010);
  // Vertical panel-blank dividers on left (-z) side
  for (const vx of [-2.36, -1.04, 0.54]) {
    addBox(bodyPaintParts, 0.055, 0.53, 0.022, vx, 1.495, -0.935, 0.11, 0, 0);
  }
  // Right (+z) rear quarter panel matching ribs (behind sliding doorway)
  addRibPanel(bodyPaintParts, -2.38, -0.50, 1.74, 1.78, 0.904, 0.896, 1, 0.011);
  addRibPanel(bodyPaintParts, -2.38, -0.50, 1.21, 1.25, 0.970, 0.966, 1, 0.011);
  addRibPanel(bodyPaintParts, -2.38, -0.50, 0.80, 0.835, 0.968, 0.971, 1, 0.010);
  addBox(bodyPaintParts, 0.055, 0.53, 0.022, -2.36, 1.495, 0.935, -0.11, 0, 0);
  addBox(bodyPaintParts, 0.055, 0.53, 0.022, -0.52, 1.495, 0.935, -0.11, 0, 0);

  // Subtle roof stiffening ribs over cargo bay (stopping before cab beacon zone)
  for (const rz of [-0.54, -0.27, 0, 0.27, 0.54]) {
    addBox(bodyPaintParts, 3.16, 0.016, 0.044, -0.78, 1.966 - Math.abs(rz) * 0.024, rz);
  }

  // --- Sliding side door (always open: slid back ~0.92 m along -x and out +z) ---
  const doorX0 = DOOR_X_MIN + 0.008 + DOOR_SLIDE_X;
  const doorX1 = DOOR_X_MAX - 0.008 + DOOR_SLIDE_X;
  const doorProfile: Array<[number, number]> = [];
  for (let j = 3; j <= 7; j++) {
    const pt = rStart[j];
    let y = pt[1];
    if (j === 3) y += 0.006;
    if (j === 7) y -= 0.006;
    doorProfile.push([y, pt[2] + DOOR_OUT_Z]);
  }
  const doorThick = 0.052;
  const doorOuterQuads: Quad[] = [];
  const doorInnerQuads: Quad[] = [];

  for (let k = 0; k < doorProfile.length - 1; k++) {
    const [y0, z0] = doorProfile[k];
    const [y1, z1] = doorProfile[k + 1];
    // Outer painted face (+z)
    doorOuterQuads.push([
      [doorX0, y0, z0],
      [doorX1, y0, z0],
      [doorX1, y1, z1],
      [doorX0, y1, z1],
    ]);
    // Rear edge (-x)
    doorOuterQuads.push([
      [doorX0, y0, z0],
      [doorX0, y1, z1],
      [doorX0, y1, z1 - doorThick],
      [doorX0, y0, z0 - doorThick],
    ]);
    // Front edge (+x)
    doorOuterQuads.push([
      [doorX1, y0, z0],
      [doorX1, y0, z0 - doorThick],
      [doorX1, y1, z1 - doorThick],
      [doorX1, y1, z1],
    ]);
    // Inner dark trim panel (-z)
    doorInnerQuads.push([
      [doorX0, y0, z0 - doorThick],
      [doorX0, y1, z1 - doorThick],
      [doorX1, y1, z1 - doorThick],
      [doorX1, y0, z0 - doorThick],
    ]);
  }
  // Top & bottom door thickness caps
  {
    const [yb, zb] = doorProfile[0];
    doorOuterQuads.push([
      [doorX0, yb, zb],
      [doorX0, yb, zb - doorThick],
      [doorX1, yb, zb - doorThick],
      [doorX1, yb, zb],
    ]);
    const [yt, zt] = doorProfile[doorProfile.length - 1];
    doorOuterQuads.push([
      [doorX0, yt, zt],
      [doorX1, yt, zt],
      [doorX1, yt, zt - doorThick],
      [doorX0, yt, zt - doorThick],
    ]);
  }

  bodyPaintParts.push(buildQuadStrip(doorOuterQuads));
  trimParts.push(buildQuadStrip(doorInnerQuads));

  // Matching horizontal ribs & upper panel blank on the open sliding door
  addRibPanel(bodyPaintParts, doorX0 + 0.04, doorX1 - 0.04, 1.72, 1.76, 0.904 + DOOR_OUT_Z, 0.896 + DOOR_OUT_Z, 1, 0.011);
  addRibPanel(bodyPaintParts, doorX0 + 0.04, doorX1 - 0.04, 1.21, 1.25, 0.970 + DOOR_OUT_Z, 0.966 + DOOR_OUT_Z, 1, 0.011);
  addRibPanel(bodyPaintParts, doorX0 + 0.04, doorX1 - 0.04, 1.01, 1.045, 0.972 + DOOR_OUT_Z, 0.974 + DOOR_OUT_Z, 1, 0.010);
  addRibPanel(bodyPaintParts, doorX0 + 0.04, doorX1 - 0.04, 0.80, 0.835, 0.968 + DOOR_OUT_Z, 0.971 + DOOR_OUT_Z, 1, 0.010);
  addBox(bodyPaintParts, 0.048, 0.51, 0.022, doorX0 + 0.06, 1.485, 0.935 + DOOR_OUT_Z, -0.11, 0, 0);
  addBox(bodyPaintParts, 0.048, 0.51, 0.022, doorX1 - 0.06, 1.485, 0.935 + DOOR_OUT_Z, -0.11, 0, 0);

  // Sliding door lower black plastic rub strip, exterior handle & roller arms
  const doorMidX = (doorX0 + doorX1) * 0.5;
  addBox(trimParts, 1.05, 0.16, 0.026, doorMidX, 0.55, 0.972 + DOOR_OUT_Z);
  // Exterior vertical-horizontal pull handle near front edge of door
  addBox(trimParts, 0.14, 0.056, 0.014, doorX1 - 0.12, 1.03, 0.976 + DOOR_OUT_Z);
  addBox(trimParts, 0.11, 0.032, 0.036, doorX1 - 0.12, 1.03, 0.990 + DOOR_OUT_Z);
  // Guide roller arms connecting open door back to body track rails
  addBox(trimParts, 0.055, 0.036, 0.105, doorX0 + 0.03, 0.99, 0.975);
  addBox(trimParts, 0.065, 0.028, 0.095, doorX1 - 0.06, 0.43, 0.965);
  addBox(trimParts, 0.055, 0.026, 0.095, doorX1 - 0.06, 1.76, 0.910);
}

function buildFlightCase(
  alumParts: THREE.BufferGeometry[],
  trimParts: THREE.BufferGeometry[],
  cx: number,
  yBase: number,
  cz: number,
  sx: number,
  sy: number,
  sz: number,
  rotY: number,
): void {
  const localAlum: THREE.BufferGeometry[] = [];
  const localTrim: THREE.BufferGeometry[] = [];

  // Brushed aluminium shell
  addBox(localAlum, sx, sy, sz, 0, sy * 0.5, 0);

  // Corrugated horizontal strengthening ribs on all four sides
  const ribCount = Math.max(3, Math.floor(sy / 0.06));
  for (let i = 0; i < ribCount; i++) {
    const ry = sy * (0.16 + (i / Math.max(1, ribCount - 1)) * 0.52);
    addBox(localAlum, sx - 0.036, 0.011, sz + 0.012, 0, ry, 0);
    addBox(localAlum, sx + 0.012, 0.011, sz - 0.036, 0, ry, 0);
  }

  // Lid split tongue-and-groove black valence band
  const lidY = sy * 0.74;
  addBox(localTrim, sx + 0.016, 0.018, sz + 0.016, 0, lidY, 0);

  // Reinforced black edge extrusions & 8 rounded corner protectors
  const edge = 0.022;
  for (const sxSign of [-1, 1]) {
    for (const szSign of [-1, 1]) {
      const px = sxSign * (sx * 0.5 - 0.003);
      const pz = szSign * (sz * 0.5 - 0.003);
      addBox(localTrim, edge, sy + 0.008, edge, px, sy * 0.5, pz);
      for (const py of [0.016, sy - 0.016]) {
        const corner = new THREE.SphereGeometry(0.022, 10, 8);
        corner.translate(px, py, pz);
        localTrim.push(corner);
      }
    }
  }
  for (const py of [0.008, sy - 0.008]) {
    for (const szSign of [-1, 1]) {
      addBox(localTrim, sx + 0.008, 0.018, 0.018, 0, py, szSign * (sz * 0.5 - 0.002));
    }
    for (const sxSign of [-1, 1]) {
      addBox(localTrim, 0.018, 0.018, sz + 0.008, sxSign * (sx * 0.5 - 0.002), py, 0);
    }
  }

  // Silver butterfly draw-latches & black rubber-grip handle facing +z (doorway)
  for (const lx of [-sx * 0.28, sx * 0.28]) {
    addBox(localAlum, 0.046, 0.058, 0.018, lx, lidY, sz * 0.5 + 0.009);
    addBox(localTrim, 0.028, 0.016, 0.024, lx, lidY + 0.010, sz * 0.5 + 0.012);
  }
  addBox(localTrim, 0.13, 0.020, 0.028, 0, sy * 0.44, sz * 0.5 + 0.024);
  addBox(localTrim, 0.018, 0.022, 0.028, -0.056, sy * 0.44, sz * 0.5 + 0.012);
  addBox(localTrim, 0.018, 0.022, 0.028, 0.056, sy * 0.44, sz * 0.5 + 0.012);
  // Subtle dark identification placard on top lid
  addBox(localTrim, sx * 0.28, 0.006, sz * 0.18, sx * 0.22, sy + 0.003, sz * 0.18);

  const xf = new THREE.Matrix4()
    .makeTranslation(cx, yBase, cz)
    .multiply(new THREE.Matrix4().makeRotationY(rotY));

  for (const g of localAlum) {
    g.applyMatrix4(xf);
    alumParts.push(g);
  }
  for (const g of localTrim) {
    g.applyMatrix4(xf);
    trimParts.push(g);
  }
}

function buildBeaconDomeGeo(): THREE.BufferGeometry {
  const pts = [
    new THREE.Vector2(0.068, 0.0),
    new THREE.Vector2(0.066, 0.018),
    new THREE.Vector2(0.063, 0.052),
    new THREE.Vector2(0.060, 0.074),
    new THREE.Vector2(0.054, 0.090),
    new THREE.Vector2(0.042, 0.103),
    new THREE.Vector2(0.024, 0.111),
    new THREE.Vector2(0.001, 0.114),
  ];
  return new THREE.LatheGeometry(pts, 28);
}

function buildBeaconRotorGeo(): THREE.BufferGeometry {
  // Local origin (0, 0, 0) on dome vertical axis.
  // Front (+x) concave parabolic reflector dish + bulb core mapped to UV u in [0.05, 0.45] (bright).
  // Rear (-x) opaque backing shell + top/bottom caps mapped to UV u in [0.55, 0.95] (dark).
  const segS = 14;
  const segY = 4;
  const halfH = 0.028;
  const halfW = 0.032;

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const xFront = (s: number): number => -0.015 + 0.030 * s * s;
  const xBack = (s: number): number => -0.022 + 0.037 * s * s;

  // 1. Front concave luminous reflector dish (+x normals)
  const frontStart = 0;
  for (let iy = 0; iy <= segY; iy++) {
    const vy = iy / segY;
    const y = -halfH + vy * (halfH * 2);
    for (let is = 0; is <= segS; is++) {
      const us = is / segS;
      const s = us * 2 - 1;
      positions.push(xFront(s), y, s * halfW);
      uvs.push(0.08 + us * 0.34, vy);
    }
  }
  for (let iy = 0; iy < segY; iy++) {
    for (let is = 0; is < segS; is++) {
      const a = frontStart + iy * (segS + 1) + is;
      const b = frontStart + (iy + 1) * (segS + 1) + is;
      const c = b + 1;
      const d = a + 1;
      indices.push(a, b, c, a, c, d);
    }
  }

  // 2. Rear convex opaque dark backing shell (-x normals)
  const backStart = positions.length / 3;
  for (let iy = 0; iy <= segY; iy++) {
    const vy = iy / segY;
    const y = -halfH + vy * (halfH * 2);
    for (let is = 0; is <= segS; is++) {
      const us = is / segS;
      const s = us * 2 - 1;
      positions.push(xBack(s), y, s * halfW);
      uvs.push(0.58 + us * 0.34, vy);
    }
  }
  for (let iy = 0; iy < segY; iy++) {
    for (let is = 0; is < segS; is++) {
      const a = backStart + iy * (segS + 1) + is;
      const b = backStart + (iy + 1) * (segS + 1) + is;
      const c = b + 1;
      const d = a + 1;
      indices.push(a, c, b, a, d, c);
    }
  }

  // 3. Top (+y) & Bottom (-y) dark rim caps closing the dish-to-back gap
  const capQuads: Quad[] = [];
  for (let is = 0; is < segS; is++) {
    const s0 = (is / segS) * 2 - 1;
    const s1 = ((is + 1) / segS) * 2 - 1;
    const z0 = s0 * halfW;
    const z1 = s1 * halfW;
    // Top cap (+y normal)
    capQuads.push([
      [xBack(s0), halfH, z0],
      [xFront(s0), halfH, z0],
      [xFront(s1), halfH, z1],
      [xBack(s1), halfH, z1],
    ]);
    // Bottom cap (-y normal)
    capQuads.push([
      [xBack(s0), -halfH, z0],
      [xBack(s1), -halfH, z1],
      [xFront(s1), -halfH, z1],
      [xFront(s0), -halfH, z0],
    ]);
  }
  const capGeo = buildQuadStrip(capQuads);
  const capUv = capGeo.getAttribute("uv");
  for (let i = 0; i < capUv.count; i++) {
    capUv.setXY(i, 0.75, 0.5);
  }

  const dishGeo = new THREE.BufferGeometry();
  dishGeo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  dishGeo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  dishGeo.setIndex(indices);
  dishGeo.computeVertexNormals();

  // 4. Luminous focal emitter core sitting in front of dish (+x side)
  const coreGeo = new THREE.CylinderGeometry(0.0085, 0.0085, 0.036, 12);
  coreGeo.translate(0.009, 0, 0);
  const coreUv = coreGeo.getAttribute("uv");
  for (let i = 0; i < coreUv.count; i++) {
    coreUv.setXY(i, 0.25, 0.5);
  }

  // 5. Dark vertical spindle stem along local Y axis
  const spindleGeo = new THREE.CylinderGeometry(0.006, 0.008, 0.064, 10);
  spindleGeo.translate(-0.006, -0.006, 0);
  const spindleUv = spindleGeo.getAttribute("uv");
  for (let i = 0; i < spindleUv.count; i++) {
    spindleUv.setXY(i, 0.78, 0.5);
  }

  return mergeList([dishGeo, capGeo, coreGeo, spindleGeo]);
}

function createRotorTextures(): {
  albedo: THREE.CanvasTexture;
  emissive: THREE.CanvasTexture;
} {
  const albedoCanvas = document.createElement("canvas");
  albedoCanvas.width = 64;
  albedoCanvas.height = 32;
  const aCtx = albedoCanvas.getContext("2d");
  if (aCtx) {
    aCtx.fillStyle = "#eef5ff";
    aCtx.fillRect(0, 0, 32, 32);
    aCtx.fillStyle = "#11151d";
    aCtx.fillRect(32, 0, 32, 32);
  }
  const albedo = new THREE.CanvasTexture(albedoCanvas);
  albedo.colorSpace = THREE.SRGBColorSpace;
  albedo.minFilter = THREE.NearestFilter;
  albedo.magFilter = THREE.NearestFilter;
  albedo.needsUpdate = true;

  const emCanvas = document.createElement("canvas");
  emCanvas.width = 64;
  emCanvas.height = 32;
  const eCtx = emCanvas.getContext("2d");
  if (eCtx) {
    eCtx.fillStyle = "#ffffff";
    eCtx.fillRect(0, 0, 32, 32);
    eCtx.fillStyle = "#000000";
    eCtx.fillRect(32, 0, 32, 32);
  }
  const emissive = new THREE.CanvasTexture(emCanvas);
  emissive.minFilter = THREE.NearestFilter;
  emissive.magFilter = THREE.NearestFilter;
  emissive.needsUpdate = true;

  return { albedo, emissive };
}

function createStrobeOpticTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.fillStyle = "#1d2738";
    ctx.fillRect(0, 0, 256, 64);

    // 6 crisp TIR police LED cells
    const count = 6;
    const padX = 10;
    const gap = 8;
    const cellW = (256 - padX * 2 - gap * (count - 1)) / count;
    for (let i = 0; i < count; i++) {
      const cx = padX + i * (cellW + gap) + cellW * 0.5;
      const cy = 32;
      const grad = ctx.createRadialGradient(cx, cy, 3, cx, cy, cellW * 0.58);
      grad.addColorStop(0, "#ffffff");
      grad.addColorStop(0.55, "#d8e9ff");
      grad.addColorStop(1, "#384b6b");
      ctx.fillStyle = grad;
      ctx.fillRect(padX + i * (cellW + gap), 10, cellW, 44);
    }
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
    const grad = ctx.createLinearGradient(0, 0, 0, 128);
    grad.addColorStop(0, "#dce0e5");
    grad.addColorStop(0.5, "#ebedf0");
    grad.addColorStop(1, "#c1c7ce");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 128);

    // Outer thin black border
    ctx.strokeStyle = "#181b20";
    ctx.lineWidth = 6;
    ctx.strokeRect(3, 3, 506, 122);

    // Left EU blue band
    ctx.fillStyle = "#0e358c";
    ctx.fillRect(6, 6, 58, 116);

    // 12 yellow EU stars
    ctx.fillStyle = "#edc938";
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(35 + Math.cos(a) * 14, 42 + Math.sin(a) * 14, 2.3, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = "#f2f5f9";
    ctx.font = "bold 36px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("F", 35, 96);

    // Right French department blue band
    ctx.fillStyle = "#0e358c";
    ctx.fillRect(448, 6, 58, 116);
    ctx.fillStyle = "#f2f5f9";
    ctx.font = "bold 30px sans-serif";
    ctx.fillText("75", 477, 92);
    ctx.fillStyle = "#2d60bf";
    ctx.fillRect(459, 22, 36, 34);

    // Generic French SIV registration
    ctx.fillStyle = "#101318";
    ctx.font = "bold 70px monospace";
    ctx.fillText("EV-418-NP", 256, 70);

    // Rain & road spray grime along bottom edge
    const grime = ctx.createLinearGradient(0, 76, 0, 128);
    grime.addColorStop(0, "rgba(16, 20, 26, 0)");
    grime.addColorStop(1, "rgba(16, 20, 26, 0.30)");
    ctx.fillStyle = grime;
    ctx.fillRect(0, 76, 512, 52);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

function createWetRoughnessTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");

  if (ctx) {
    ctx.fillStyle = "#c0c0c0";
    ctx.fillRect(0, 0, 256, 256);

    let seed = 7331;
    const rand = (): number => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    // Vertical wet rain streaks (darker = glossier wet clearcoat film)
    for (let i = 0; i < 110; i++) {
      const x = rand() * 256;
      const y = rand() * 256;
      const h = 20 + rand() * 76;
      const w = 1 + rand() * 2.4;
      const v = Math.floor(138 + rand() * 52);
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(x, y, w, h);
    }

    // Fine raindrop beads
    for (let i = 0; i < 300; i++) {
      const x = rand() * 256;
      const y = rand() * 256;
      const r = 0.7 + rand() * 2.3;
      const v = Math.floor(160 + rand() * 78);
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 3);
  tex.needsUpdate = true;
  return tex;
}

function createTyreTextures(): {
  albedo: THREE.CanvasTexture;
  roughness: THREE.CanvasTexture;
} {
  // LatheGeometry UV: u wraps around circumference, v runs across profile
  // (v ~ 0..0.32 & 0.68..1.0 = sidewalls; v ~ 0.32..0.68 = tread)
  const aCanvas = document.createElement("canvas");
  aCanvas.width = 256;
  aCanvas.height = 256;
  const aCtx = aCanvas.getContext("2d");

  const rCanvas = document.createElement("canvas");
  rCanvas.width = 256;
  rCanvas.height = 256;
  const rCtx = rCanvas.getContext("2d");

  if (aCtx && rCtx) {
    // Base rubber charcoal
    aCtx.fillStyle = "#191c20";
    aCtx.fillRect(0, 0, 256, 256);
    // Satin sidewall roughness
    rCtx.fillStyle = "#b8b8b8";
    rCtx.fillRect(0, 0, 256, 256);

    // Wet tread band (v = 82..174)
    aCtx.fillStyle = "#131518";
    aCtx.fillRect(0, 82, 256, 92);
    rCtx.fillStyle = "#7e7e7e";
    rCtx.fillRect(0, 82, 256, 92);

    // Circumferential rain drainage channels in tread
    for (const ty of [100, 120, 136, 156]) {
      aCtx.fillStyle = "#08090b";
      aCtx.fillRect(0, ty, 256, 5);
      rCtx.fillStyle = "#d8d8d8";
      rCtx.fillRect(0, ty, 256, 5);
    }

    // Tread shoulder sipes & blocks
    aCtx.fillStyle = "#0d0f12";
    for (let x = 0; x < 256; x += 12) {
      aCtx.fillRect(x, 82, 3, 18);
      aCtx.fillRect(x + 5, 156, 3, 18);
      aCtx.fillRect(x + 2, 106, 2, 12);
      aCtx.fillRect(x + 7, 138, 2, 12);
    }

    // Moulded concentric sidewall ribs & commercial sidewall block ribs
    for (const sy of [26, 42, 66, 190, 214, 230]) {
      aCtx.fillStyle = "#24282e";
      aCtx.fillRect(0, sy, 256, 3);
      rCtx.fillStyle = "#969696";
      rCtx.fillRect(0, sy, 256, 3);
    }
    aCtx.fillStyle = "#22262c";
    for (let x = 0; x < 256; x += 16) {
      aCtx.fillRect(x, 48, 8, 12);
      aCtx.fillRect(x, 196, 8, 12);
    }
  }

  const albedo = new THREE.CanvasTexture(aCanvas);
  albedo.colorSpace = THREE.SRGBColorSpace;
  albedo.wrapS = THREE.RepeatWrapping;
  albedo.wrapT = THREE.ClampToEdgeWrapping;
  albedo.needsUpdate = true;

  const roughness = new THREE.CanvasTexture(rCanvas);
  roughness.wrapS = THREE.RepeatWrapping;
  roughness.wrapT = THREE.ClampToEdgeWrapping;
  roughness.needsUpdate = true;

  return { albedo, roughness };
}

export function UnmarkedPoliceVan(props: ThreeElements["group"]) {
  const lugMeshRef = useRef<THREE.InstancedMesh>(null);
  const rimHoleMeshRef = useRef<THREE.InstancedMesh>(null);

  const assets = useMemo(() => {
    const plateTex = createPlateTexture();
    const wetRoughTex = createWetRoughnessTexture();
    const strobeTex = createStrobeOpticTexture();
    const rotorTex = createRotorTextures();
    const tyreTex = createTyreTextures();

    const bodyPaintParts: THREE.BufferGeometry[] = [];
    const trimParts: THREE.BufferGeometry[] = [];
    const glassCabParts: THREE.BufferGeometry[] = [];
    const glassOpaqueParts: THREE.BufferGeometry[] = [];
    const interiorParts: THREE.BufferGeometry[] = [];
    const caseAlumParts: THREE.BufferGeometry[] = [];
    const caseTrimParts: THREE.BufferGeometry[] = [];
    const tyreParts: THREE.BufferGeometry[] = [];
    const steelRimParts: THREE.BufferGeometry[] = [];
    const hubcapParts: THREE.BufferGeometry[] = [];
    const headlightParts: THREE.BufferGeometry[] = [];
    const taillightParts: THREE.BufferGeometry[] = [];
    const indicatorParts: THREE.BufferGeometry[] = [];
    const cargoLampParts: THREE.BufferGeometry[] = [];
    const plateParts: THREE.BufferGeometry[] = [];

    // 1. Lofted body shell, rounded corners, ribbed flanks, windscreen/cab cutouts & open sliding door
    buildLoftedBody(bodyPaintParts, trimParts, glassCabParts);

    // 2. Front & rear black bumpers, stealth grille, rub strips, wheel arch flares & wheel wells
    // Front black bumper (sculpted central bar + lower chin spoiler + corner wraps)
    addBox(trimParts, 0.24, 0.30, 1.72, 2.48, 0.41, 0);
    addBox(trimParts, 0.14, 0.08, 1.56, 2.53, 0.27, 0);
    addBox(trimParts, 0.05, 0.14, 1.04, 2.58, 0.34, 0); // lower intake
    for (const gy of [0.31, 0.365]) {
      addBox(trimParts, 0.03, 0.016, 1.00, 2.595, gy, 0);
    }
    for (const s of [-1, 1] as const) {
      addBox(trimParts, 0.42, 0.29, 0.15, 2.30, 0.41, s * 0.875, 0, s * -0.20, 0);
      // Lower bumper fog lamp bezels
      addCylinder(trimParts, 0.048, 0.054, 0.042, 14, 2.575, 0.39, s * 0.69, 0, 0, Math.PI / 2);
      // Front mudflaps
      addBox(trimParts, 0.018, 0.16, 0.23, 1.20, 0.22, s * 0.855);
    }

    // Front radiator grille (generic modern slatted utility grille, NO logo)
    addBox(trimParts, 0.06, 0.27, 1.04, 2.515, 0.79, 0); // dark recessed backing
    addBox(trimParts, 0.04, 0.024, 1.06, 2.55, 0.92, 0); // top bezel
    addBox(trimParts, 0.04, 0.024, 1.06, 2.55, 0.66, 0); // bottom bezel
    for (const gy of [0.70, 0.745, 0.845, 0.885]) {
      addBox(trimParts, 0.028, 0.018, 1.02, 2.56, gy, 0);
    }
    for (const gz of [-0.46, 0, 0.46]) {
      addBox(trimParts, 0.028, 0.25, 0.018, 2.558, 0.79, gz);
    }
    // Stealth housings for front grille LED strobe modules (left & right of center)
    for (const s of [-1, 1] as const) {
      addBox(trimParts, 0.030, 0.052, 0.175, 2.536, 0.795, s * 0.24);
    }

    // Rear black bumper, corner wraps, loading step tread & mudflaps
    addBox(trimParts, 0.20, 0.27, 1.82, -2.50, 0.38, 0);
    addBox(trimParts, 0.11, 0.026, 1.32, -2.55, 0.522, 0); // textured rear step
    for (const s of [-1, 1] as const) {
      addBox(trimParts, 0.38, 0.26, 0.14, -2.33, 0.38, s * 0.90, 0, s * 0.11, 0);
      addBox(trimParts, 0.018, 0.18, 0.24, -1.98, 0.22, s * 0.855);
    }

    // Lower body-side matte black plastic protective rub strips
    // Left (-z) full cargo + cab
    addBox(trimParts, 0.54, 0.16, 0.026, -2.23, 0.55, -0.972);
    addBox(trimParts, 2.34, 0.16, 0.026, 0.03, 0.55, -0.972);
    // Right (+z) rear quarter & cab (skipping open sliding doorway)
    addBox(trimParts, 0.54, 0.16, 0.026, -2.23, 0.55, 0.972);
    addBox(trimParts, 0.67, 0.16, 0.026, -0.81, 0.55, 0.972);
    addBox(trimParts, 0.54, 0.16, 0.026, 0.93, 0.55, 0.972);

    // Exterior recessed sliding door track rail on +z rear quarter panel
    addBox(trimParts, 1.76, 0.052, 0.022, -1.36, 0.99, 0.975);
    addBox(trimParts, 1.74, 0.022, 0.032, -1.36, 0.99, 0.964);

    // Cab door shut-lines, exterior cab door handles, & roof stubby antenna
    for (const s of [-1, 1] as const) {
      addBox(trimParts, 0.012, 1.48, 0.014, 0.66, 1.10, s * 0.972);
      addBox(trimParts, 0.14, 0.054, 0.012, 0.82, 1.03, s * 0.976);
      addBox(trimParts, 0.11, 0.032, 0.034, 0.82, 1.03, s * 0.990);
      // Cab quarter-glass vertical divider mullion
      addBox(trimParts, 0.024, 0.42, 0.020, 1.54, 1.38, s * 0.946, s * -0.14, 0, 0);
    }
    // Stubby unmarked roof antenna centered near cab front header
    addCylinder(trimParts, 0.014, 0.018, 0.018, 10, 1.24, 1.94, 0);
    addCylinder(trimParts, 0.003, 0.006, 0.24, 8, 1.19, 2.05, 0, 0, 0.42);

    // Wheel arch flares (4 semi-circular molded trims) + deep recessed wheel wells
    for (const ax of [REAR_AXLE_X, FRONT_AXLE_X]) {
      for (const s of [-1, 1] as const) {
        const flare = new THREE.TorusGeometry(ARCH_R + 0.008, 0.026, 8, 24, Math.PI);
        flare.translate(ax, WHEEL_R, s * 0.958);
        trimParts.push(flare);

        // Recessed dark wheel well tub
        const tub = new THREE.CylinderGeometry(
          ARCH_R,
          ARCH_R,
          0.32,
          22,
          1,
          true,
          -Math.PI * 0.5,
          Math.PI,
        );
        tub.rotateX(Math.PI / 2);
        tub.translate(ax, WHEEL_R, s * 0.80);
        interiorParts.push(tub);

        const backDisc = new THREE.CircleGeometry(ARCH_R, 20, 0, Math.PI);
        if (s === -1) {
          backDisc.rotateY(Math.PI);
        }
        backDisc.translate(ax, WHEEL_R, s * 0.64);
        interiorParts.push(backDisc);
      }
    }

    // Underbody chassis dark pan & subtle exhaust tailpipe
    addBox(trimParts, 4.56, 0.08, 1.38, -0.02, 0.27, 0);
    addCylinder(trimParts, 0.028, 0.028, 0.34, 10, -2.44, 0.24, -0.60, 0, 0, Math.PI / 2);

    // 3. Wipers & wing mirrors on stalks
    for (const wz of [-0.38, 0.16]) {
      addBox(trimParts, 0.020, 0.018, 0.54, 1.985, 1.245, wz, 0.06, -0.16, 0.74);
      addBox(trimParts, 0.014, 0.014, 0.50, 1.955, 1.270, wz + 0.17, 0.05, -0.10, 0.76);
    }

    // Wing mirrors on twin stalks (door sail mount + upper/lower stalks + sculpted dual mirror housing)
    for (const s of [-1, 1] as const) {
      // Triangular door-corner mounting sail
      addBox(trimParts, 0.12, 0.16, 0.032, 1.66, 1.24, s * 0.955, s * -0.14, s * -0.08, 0);
      // Twin cylindrical stalks extending outward
      addCylinder(trimParts, 0.013, 0.015, 0.18, 10, 1.64, 1.31, s * 1.03, Math.PI / 2, 0, s * -0.08);
      addCylinder(trimParts, 0.013, 0.015, 0.18, 10, 1.64, 1.19, s * 1.03, Math.PI / 2, 0, s * 0.06);
      // Sculpted commercial vertical mirror head + lower convex mirror divider
      addBox(trimParts, 0.095, 0.25, 0.145, 1.61, 1.27, s * 1.125, 0, s * -0.14, 0);
      addBox(trimParts, 0.018, 0.012, 0.13, 1.56, 1.21, s * 1.126, 0, s * -0.14, 0);
      // Reflective mirror glass facing rear (-x)
      addBox(glassOpaqueParts, 0.008, 0.22, 0.122, 1.560, 1.27, s * 1.128, 0, s * -0.14, 0);
      // Subtle mirror side-repeater indicator strip
      addBox(indicatorParts, 0.014, 0.018, 0.075, 1.658, 1.27, s * 1.135, 0, s * -0.14, 0);
    }

    // 4. Rear twin doors with heavy-duty hinges, privacy windows, handle & plate lamp brow
    addBox(trimParts, 0.016, 1.38, 0.016, -2.562, 1.21, 0); // center split seam
    addBox(trimParts, 0.016, 0.016, 1.58, -2.560, 1.88, 0); // top shut-line
    for (const s of [-1, 1] as const) {
      addBox(trimParts, 0.016, 1.35, 0.016, -2.560, 1.20, s * 0.79); // outer door seam
      // Heavy-duty 2-piece external barn-door hinges (2 per door)
      for (const hy of [0.76, 1.62]) {
        addBox(trimParts, 0.042, 0.066, 0.064, -2.558, hy, s * 0.805);
        addCylinder(trimParts, 0.016, 0.016, 0.082, 10, -2.578, hy, s * 0.822);
      }
      // Dark tinted rear door upper windows + rubber gaskets
      addBox(trimParts, 0.018, 0.56, 0.62, -2.556, 1.49, s * 0.39, 0, 0, -0.02);
      addBox(glassOpaqueParts, 0.018, 0.50, 0.56, -2.562, 1.49, s * 0.39, 0, 0, -0.02);
    }
    // Vertical black grab handle on right rear door
    addBox(trimParts, 0.038, 0.15, 0.038, -2.575, 1.04, 0.11);
    // Rear number plate lamp brow on left rear door + dim plate lamp strip
    addBox(trimParts, 0.042, 0.024, 0.28, -2.572, 0.78, -0.36);
    addBox(cargoLampParts, 0.018, 0.010, 0.16, -2.574, 0.765, -0.36);

    // 5. Slim dim emissive headlights & vertical dim red tail lights
    for (const s of [-1, 1] as const) {
      // Slim modern swept-back headlight housing + dim low-beam lens + upper DRL brow
      addBox(trimParts, 0.16, 0.125, 0.38, 2.455, 0.90, s * 0.68, 0, s * -0.28, 0.13);
      addBox(headlightParts, 0.085, 0.072, 0.27, 2.495, 0.895, s * 0.655, 0, s * -0.28, 0.13);
      addBox(headlightParts, 0.075, 0.018, 0.31, 2.492, 0.942, s * 0.670, 0, s * -0.28, 0.13);
      addBox(indicatorParts, 0.075, 0.058, 0.075, 2.462, 0.895, s * 0.825, 0, s * -0.38, 0.13);

      // Vertical van tail lights hugging rear D-pillars (dim red + subtle amber lower section)
      addBox(trimParts, 0.11, 0.68, 0.145, -2.505, 1.14, s * 0.865);
      addBox(taillightParts, 0.052, 0.48, 0.116, -2.542, 1.20, s * 0.865);
      addBox(indicatorParts, 0.052, 0.13, 0.116, -2.542, 0.88, s * 0.865);
      // Rear bumper red reflectors
      addBox(taillightParts, 0.018, 0.036, 0.17, -2.602, 0.42, s * 0.73);
    }
    // High-mount 3rd brake light
    addBox(trimParts, 0.032, 0.042, 0.30, -2.536, 1.90, 0);
    addBox(taillightParts, 0.022, 0.024, 0.25, -2.550, 1.90, 0);

    // 6. Number plates (white with blue EU band)
    const frontPlate = new THREE.PlaneGeometry(0.52, 0.11);
    frontPlate.rotateY(Math.PI / 2);
    frontPlate.translate(2.604, 0.47, 0);
    plateParts.push(frontPlate);
    addBox(trimParts, 0.012, 0.125, 0.54, 2.596, 0.47, 0);

    const rearPlate = new THREE.PlaneGeometry(0.52, 0.11);
    rearPlate.rotateY(-Math.PI / 2);
    rearPlate.translate(-2.572, 0.70, -0.36);
    plateParts.push(rearPlate);
    addBox(trimParts, 0.010, 0.124, 0.54, -2.565, 0.70, -0.36);

    // 7. Magnetic roof beacon base & power cable (dome & rotor are separate named meshes)
    addCylinder(trimParts, 0.078, 0.088, 0.028, 22, BEACON_X, BEACON_BASE_Y + 0.014, BEACON_Z);
    const cableCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(BEACON_X, BEACON_BASE_Y + 0.018, BEACON_Z - 0.08),
      new THREE.Vector3(BEACON_X + 0.04, BEACON_BASE_Y + 0.014, BEACON_Z - 0.30),
      new THREE.Vector3(BEACON_X + 0.01, BEACON_BASE_Y - 0.004, -0.76),
      new THREE.Vector3(BEACON_X - 0.02, BEACON_BASE_Y - 0.038, -0.88),
      new THREE.Vector3(BEACON_X - 0.03, BEACON_BASE_Y - 0.15, -0.90),
    ]);
    trimParts.push(new THREE.TubeGeometry(cableCurve, 18, 0.0045, 6, false));

    // 8. Dark cab interior (visible behind tinted windscreen & cab windows) + visor strobe shrouds
    addBox(interiorParts, 1.38, 0.04, 1.72, 1.34, 0.37, 0); // cab floor
    addBox(interiorParts, 0.74, 0.035, 1.66, 1.00, 1.86, 0); // cab headliner
    // Dashboard & instrument binnacle
    addBox(interiorParts, 0.44, 0.30, 1.74, 1.78, 1.01, 0);
    addBox(interiorParts, 0.24, 0.12, 0.42, 1.70, 1.18, -0.42);
    // Steering column & steering wheel on left (-z) French driver side
    addCylinder(interiorParts, 0.028, 0.032, 0.32, 10, 1.56, 1.08, -0.42, 0, 0, -1.18);
    const wheelRing = new THREE.TorusGeometry(0.165, 0.017, 10, 24);
    wheelRing.rotateY(Math.PI / 2);
    wheelRing.rotateZ(0.38);
    wheelRing.translate(1.44, 1.14, -0.42);
    interiorParts.push(wheelRing);
    addBox(interiorParts, 0.04, 0.09, 0.09, 1.44, 1.14, -0.42, 0, 0, 0.38);
    // Driver seat (-z) & dual passenger bench (+z) with headrests
    addBox(interiorParts, 0.48, 0.10, 0.48, 1.02, 0.76, -0.42);
    addBox(interiorParts, 0.10, 0.62, 0.46, 0.80, 1.10, -0.42, 0, 0, 0.12);
    addBox(interiorParts, 0.08, 0.18, 0.22, 0.76, 1.50, -0.42);
    addBox(interiorParts, 0.48, 0.10, 0.84, 1.02, 0.76, 0.32);
    addBox(interiorParts, 0.10, 0.62, 0.82, 0.80, 1.10, 0.32, 0, 0, 0.12);
    addBox(interiorParts, 0.08, 0.18, 0.22, 0.76, 1.50, 0.14);
    addBox(interiorParts, 0.08, 0.18, 0.22, 0.76, 1.50, 0.50);
    // Interior rear-view mirror
    addBox(trimParts, 0.025, 0.055, 0.20, 1.48, 1.72, 0);
    addCylinder(trimParts, 0.008, 0.008, 0.09, 8, 1.46, 1.78, 0, 0, 0.3);
    // Black visor strobe shrouds behind top-left & top-right windscreen corners
    for (const s of [-1, 1] as const) {
      addBox(trimParts, 0.068, 0.046, 0.255, 1.428, 1.72, s * 0.45);
    }

    // 9. Dark cargo interior, crew bench & TWO aluminium forensic flight cases
    addBox(interiorParts, 3.12, 0.04, 1.78, -0.92, 0.37, 0); // cargo floor pan
    for (let rx = -2.35; rx <= 0.52; rx += 0.24) {
      addBox(interiorParts, 0.028, 0.008, 1.68, rx, 0.392, 0);
    }
    // Ceiling liner, structural roof bows & dim cargo dome light
    addBox(interiorParts, 3.10, 0.04, 1.68, -0.92, 1.85, 0);
    for (const bx of [-2.05, -1.35, -0.65, 0.05]) {
      addBox(interiorParts, 0.045, 0.036, 1.66, bx, 1.82, 0);
    }
    addBox(trimParts, 0.26, 0.022, 0.11, -0.02, 1.825, 0.18);
    addBox(cargoLampParts, 0.22, 0.012, 0.08, -0.02, 1.815, 0.18);

    // Interior walls, vertical structural ribs, wheel tubs & front bulkhead
    addBox(interiorParts, 3.12, 1.48, 0.04, -0.92, 1.11, -0.87); // left (-z) wall
    for (const rx of [-2.12, -1.56, -1.00, -0.44, 0.12, 0.56]) {
      addBox(interiorParts, 0.046, 1.46, 0.045, rx, 1.11, -0.835);
    }
    addBox(interiorParts, 2.02, 1.48, 0.04, -1.47, 1.11, 0.87); // right (+z) rear quarter wall
    addBox(interiorParts, 0.04, 1.48, 1.78, -2.46, 1.11, 0); // rear interior wall
    addBox(interiorParts, 0.048, 1.48, 1.78, 0.635, 1.11, 0); // cab bulkhead
    addBox(trimParts, 0.056, 0.36, 0.70, 0.625, 1.48, 0); // bulkhead inspection grille frame
    for (const s of [-1, 1] as const) {
      addBox(interiorParts, 0.82, 0.40, 0.25, REAR_AXLE_X, 0.58, s * 0.745);
    }

    // Forensic crew bench along -z wall (visible through open +z sliding doorway)
    for (const segX of [-0.80, -0.28, 0.24]) {
      addBox(interiorParts, 0.50, 0.074, 0.44, segX, 0.785, -0.61); // segmented seat cushion
      addBox(interiorParts, 0.50, 0.36, 0.068, segX, 1.09, -0.81); // segmented backrest
    }
    for (const lx of [-0.98, -0.28, 0.42]) {
      addBox(trimParts, 0.038, 0.38, 0.038, lx, 0.575, -0.42);
      addBox(trimParts, 0.038, 0.38, 0.038, lx, 0.575, -0.79);
      addBox(trimParts, 0.034, 0.034, 0.40, lx, 0.735, -0.605);
    }
    addBox(trimParts, 1.48, 0.030, 0.030, -0.28, 0.51, -0.42);

    // TWO aluminium forensic flight cases (1 on floor by open doorway, 1 on the bench)
    buildFlightCase(caseAlumParts, caseTrimParts, 0.14, 0.394, 0.20, 0.64, 0.28, 0.42, 0.16);
    buildFlightCase(caseAlumParts, caseTrimParts, -0.18, 0.822, -0.57, 0.48, 0.22, 0.34, -0.14);

    // 10. Four steel wheels with commercial hubcaps & sculpted tyre sidewalls
    const tyreProfile = [
      new THREE.Vector2(0.214, -0.094),
      new THREE.Vector2(0.260, -0.106),
      new THREE.Vector2(0.304, -0.112),
      new THREE.Vector2(0.334, -0.104),
      new THREE.Vector2(0.345, -0.082),
      new THREE.Vector2(0.345, 0.082),
      new THREE.Vector2(0.334, 0.104),
      new THREE.Vector2(0.304, 0.112),
      new THREE.Vector2(0.260, 0.106),
      new THREE.Vector2(0.214, 0.094),
      new THREE.Vector2(0.214, -0.094),
    ];

    const steelRimProfile = [
      new THREE.Vector2(0.001, -0.072),
      new THREE.Vector2(0.206, -0.072),
      new THREE.Vector2(0.218, -0.092),
      new THREE.Vector2(0.222, 0.094),
      new THREE.Vector2(0.206, 0.102),
      new THREE.Vector2(0.184, 0.056),
      new THREE.Vector2(0.128, 0.058),
      new THREE.Vector2(0.105, 0.078),
      new THREE.Vector2(0.001, 0.078),
    ];

    // Commercial silver-grey utility centre hubcap leaving outer black steel rim & vents exposed
    const hubcapProfile = [
      new THREE.Vector2(0.124, 0.062),
      new THREE.Vector2(0.118, 0.088),
      new THREE.Vector2(0.098, 0.098),
      new THREE.Vector2(0.066, 0.096),
      new THREE.Vector2(0.052, 0.106),
      new THREE.Vector2(0.001, 0.109),
    ];

    const wheelCoords: Array<[number, number, 1 | -1]> = [
      [FRONT_AXLE_X, WHEEL_R, 1],
      [FRONT_AXLE_X, WHEEL_R, -1],
      [REAR_AXLE_X, WHEEL_R, 1],
      [REAR_AXLE_X, WHEEL_R, -1],
    ];

    for (const [wx, wy, s] of wheelCoords) {
      const tGeo = new THREE.LatheGeometry(tyreProfile, 32);
      tGeo.rotateX(s === 1 ? Math.PI / 2 : -Math.PI / 2);
      tGeo.translate(wx, wy, s * WHEEL_Z);
      tyreParts.push(tGeo);

      const rGeo = new THREE.LatheGeometry(steelRimProfile, 28);
      rGeo.rotateX(s === 1 ? Math.PI / 2 : -Math.PI / 2);
      rGeo.translate(wx, wy, s * WHEEL_Z);
      steelRimParts.push(rGeo);

      const hGeo = new THREE.LatheGeometry(hubcapProfile, 26);
      hGeo.rotateX(s === 1 ? Math.PI / 2 : -Math.PI / 2);
      hGeo.translate(wx, wy, s * WHEEL_Z);
      hubcapParts.push(hGeo);
    }

    // Instanced geometries for wheel lug nuts & steel rim cooling holes
    const lugNutGeo = new THREE.CylinderGeometry(0.011, 0.011, 0.018, 6);
    lugNutGeo.rotateX(Math.PI / 2);

    const rimHoleGeo = new THREE.CylinderGeometry(0.016, 0.016, 0.012, 10);
    rimHoleGeo.rotateX(Math.PI / 2);

    // Police light geometries (separate meshes animated by parent via name)
    const beaconDomeGeo = buildBeaconDomeGeo();
    const beaconRotorGeo = buildBeaconRotorGeo();
    const strobeWsGeo = new THREE.BoxGeometry(0.022, 0.028, 0.22);
    const strobeGrilleGeo = new THREE.BoxGeometry(0.022, 0.036, 0.15);

    const geometries = {
      bodyPaint: mergeList(bodyPaintParts),
      trim: mergeList(trimParts),
      glassCab: mergeList(glassCabParts),
      glassOpaque: mergeList(glassOpaqueParts),
      interior: mergeList(interiorParts),
      caseAlum: mergeList(caseAlumParts),
      caseTrim: mergeList(caseTrimParts),
      tyre: mergeList(tyreParts),
      steelRim: mergeList(steelRimParts),
      hubcap: mergeList(hubcapParts),
      headlight: mergeList(headlightParts),
      taillight: mergeList(taillightParts),
      indicator: mergeList(indicatorParts),
      cargoLamp: mergeList(cargoLampParts),
      plate: mergeList(plateParts),
      lugNut: lugNutGeo,
      rimHole: rimHoleGeo,
      beaconDome: beaconDomeGeo,
      beaconRotor: beaconRotorGeo,
      strobeWs: strobeWsGeo,
      strobeGrille: strobeGrilleGeo,
    };

    const makeStrobeMaterial = (): THREE.MeshStandardMaterial =>
      new THREE.MeshStandardMaterial({
        color: "#182c4e",
        map: strobeTex,
        emissive: "#1f6bff",
        emissiveMap: strobeTex,
        emissiveIntensity: 0,
        metalness: 0.16,
        roughness: 0.14,
      });

    const materials = {
      paint: new THREE.MeshStandardMaterial({
        color: "#22303e",
        metalness: 0.52,
        roughness: 0.22,
        roughnessMap: wetRoughTex,
      }),
      trim: new THREE.MeshStandardMaterial({
        color: "#15191f",
        metalness: 0.12,
        roughness: 0.38,
        roughnessMap: wetRoughTex,
      }),
      glassCab: new THREE.MeshStandardMaterial({
        color: "#0b141e",
        metalness: 0.36,
        roughness: 0.06,
        transparent: true,
        opacity: 0.46,
        depthWrite: false,
      }),
      glassOpaque: new THREE.MeshStandardMaterial({
        color: "#091018",
        metalness: 0.48,
        roughness: 0.06,
      }),
      interior: new THREE.MeshStandardMaterial({
        color: "#13171d",
        metalness: 0.10,
        roughness: 0.82,
      }),
      caseAlum: new THREE.MeshStandardMaterial({
        color: "#a4b0bc",
        metalness: 0.86,
        roughness: 0.26,
      }),
      caseTrim: new THREE.MeshStandardMaterial({
        color: "#181c22",
        metalness: 0.34,
        roughness: 0.50,
      }),
      tyre: new THREE.MeshStandardMaterial({
        color: "#b8bdc4",
        map: tyreTex.albedo,
        roughnessMap: tyreTex.roughness,
        metalness: 0.04,
        roughness: 0.54,
      }),
      steelRim: new THREE.MeshStandardMaterial({
        color: "#1a1f26",
        metalness: 0.72,
        roughness: 0.38,
      }),
      hubcap: new THREE.MeshStandardMaterial({
        color: "#8b949e",
        metalness: 0.62,
        roughness: 0.28,
      }),
      lugNut: new THREE.MeshStandardMaterial({
        color: "#adb6c0",
        metalness: 0.88,
        roughness: 0.24,
      }),
      rimHole: new THREE.MeshStandardMaterial({
        color: "#060709",
        metalness: 0.08,
        roughness: 0.94,
      }),
      headlight: new THREE.MeshStandardMaterial({
        color: "#cfd6df",
        emissive: "#ffe4b8",
        emissiveIntensity: 0.52,
        metalness: 0.18,
        roughness: 0.10,
      }),
      taillight: new THREE.MeshStandardMaterial({
        color: "#4a0b0d",
        emissive: "#df1818",
        emissiveIntensity: 0.58,
        metalness: 0.14,
        roughness: 0.12,
      }),
      indicator: new THREE.MeshStandardMaterial({
        color: "#472909",
        emissive: "#e06d10",
        emissiveIntensity: 0.10,
        metalness: 0.12,
        roughness: 0.16,
      }),
      cargoLamp: new THREE.MeshStandardMaterial({
        color: "#d4dce4",
        emissive: "#cfe0f5",
        emissiveIntensity: 0.40,
        metalness: 0.10,
        roughness: 0.20,
      }),
      plate: new THREE.MeshStandardMaterial({
        map: plateTex,
        metalness: 0.08,
        roughness: 0.26,
      }),
      // Separate materials for each parent-animated police light mesh
      beaconDome: new THREE.MeshStandardMaterial({
        color: "#0d3b96",
        emissive: "#1f6bff",
        emissiveIntensity: 0,
        metalness: 0.12,
        roughness: 0.10,
        transparent: true,
        opacity: 0.48,
        depthWrite: false,
      }),
      beaconRotor: new THREE.MeshStandardMaterial({
        color: "#ffffff",
        map: rotorTex.albedo,
        emissive: "#1f6bff",
        emissiveMap: rotorTex.emissive,
        emissiveIntensity: 0,
        metalness: 0.72,
        roughness: 0.18,
      }),
      strobeWsL: makeStrobeMaterial(),
      strobeWsR: makeStrobeMaterial(),
      strobeGrilleL: makeStrobeMaterial(),
      strobeGrilleR: makeStrobeMaterial(),
    };

    const textures = [
      plateTex,
      wetRoughTex,
      strobeTex,
      rotorTex.albedo,
      rotorTex.emissive,
      tyreTex.albedo,
      tyreTex.roughness,
    ];

    return { geometries, materials, textures, wheelCoords };
  }, []);

  useEffect(() => {
    const dummy = new THREE.Object3D();

    if (lugMeshRef.current) {
      let idx = 0;
      for (const [wx, wy, s] of assets.wheelCoords) {
        for (let k = 0; k < 5; k++) {
          const a = (k / 5) * Math.PI * 2;
          dummy.position.set(
            wx + Math.cos(a) * 0.082,
            wy + Math.sin(a) * 0.082,
            s * (WHEEL_Z + 0.097),
          );
          dummy.rotation.set(0, 0, a);
          dummy.scale.set(1, 1, 1);
          dummy.updateMatrix();
          lugMeshRef.current.setMatrixAt(idx++, dummy.matrix);
        }
      }
      lugMeshRef.current.instanceMatrix.needsUpdate = true;
      lugMeshRef.current.computeBoundingSphere();
    }

    if (rimHoleMeshRef.current) {
      let idx = 0;
      for (const [wx, wy, s] of assets.wheelCoords) {
        for (let k = 0; k < 12; k++) {
          const a = (k / 12) * Math.PI * 2;
          dummy.position.set(
            wx + Math.cos(a) * 0.158,
            wy + Math.sin(a) * 0.158,
            s * (WHEEL_Z + 0.058),
          );
          dummy.rotation.set(0, 0, a);
          dummy.scale.set(1, 1, 1);
          dummy.updateMatrix();
          rimHoleMeshRef.current.setMatrixAt(idx++, dummy.matrix);
        }
      }
      rimHoleMeshRef.current.instanceMatrix.needsUpdate = true;
      rimHoleMeshRef.current.computeBoundingSphere();
    }
  }, [assets]);

  useEffect(() => {
    return () => {
      for (const g of Object.values(assets.geometries)) {
        g.dispose();
      }
      for (const m of Object.values(assets.materials)) {
        m.dispose();
      }
      for (const t of assets.textures) {
        t.dispose();
      }
    };
  }, [assets]);

  return (
    <group {...props}>
      <mesh
        geometry={assets.geometries.bodyPaint}
        material={assets.materials.paint}
        castShadow={false}
        receiveShadow={false}
      />
      <mesh
        geometry={assets.geometries.trim}
        material={assets.materials.trim}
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
        geometry={assets.geometries.caseAlum}
        material={assets.materials.caseAlum}
        castShadow={false}
        receiveShadow={false}
      />
      <mesh
        geometry={assets.geometries.caseTrim}
        material={assets.materials.caseTrim}
        castShadow={false}
        receiveShadow={false}
      />
      <mesh
        geometry={assets.geometries.tyre}
        material={assets.materials.tyre}
        castShadow={false}
        receiveShadow={false}
      />
      <mesh
        geometry={assets.geometries.steelRim}
        material={assets.materials.steelRim}
        castShadow={false}
        receiveShadow={false}
      />
      <mesh
        geometry={assets.geometries.hubcap}
        material={assets.materials.hubcap}
        castShadow={false}
        receiveShadow={false}
      />
      <instancedMesh
        ref={lugMeshRef}
        args={[assets.geometries.lugNut, assets.materials.lugNut, 20]}
        castShadow={false}
        receiveShadow={false}
      />
      <instancedMesh
        ref={rimHoleMeshRef}
        args={[assets.geometries.rimHole, assets.materials.rimHole, 48]}
        castShadow={false}
        receiveShadow={false}
      />
      <mesh
        geometry={assets.geometries.glassOpaque}
        material={assets.materials.glassOpaque}
        castShadow={false}
        receiveShadow={false}
      />
      <mesh
        geometry={assets.geometries.headlight}
        material={assets.materials.headlight}
        castShadow={false}
        receiveShadow={false}
      />
      <mesh
        geometry={assets.geometries.taillight}
        material={assets.materials.taillight}
        castShadow={false}
        receiveShadow={false}
      />
      <mesh
        geometry={assets.geometries.indicator}
        material={assets.materials.indicator}
        castShadow={false}
        receiveShadow={false}
      />
      <mesh
        geometry={assets.geometries.cargoLamp}
        material={assets.materials.cargoLamp}
        castShadow={false}
        receiveShadow={false}
      />
      <mesh
        geometry={assets.geometries.plate}
        material={assets.materials.plate}
        castShadow={false}
        receiveShadow={false}
      />
      <mesh
        name="strobe-ws-L"
        position={[1.466, 1.72, -0.45]}
        geometry={assets.geometries.strobeWs}
        material={assets.materials.strobeWsL}
        castShadow={false}
        receiveShadow={false}
      />
      <mesh
        name="strobe-ws-R"
        position={[1.466, 1.72, 0.45]}
        geometry={assets.geometries.strobeWs}
        material={assets.materials.strobeWsR}
        castShadow={false}
        receiveShadow={false}
      />
      <mesh
        name="strobe-grille-L"
        position={[2.556, 0.795, -0.24]}
        geometry={assets.geometries.strobeGrille}
        material={assets.materials.strobeGrilleL}
        castShadow={false}
        receiveShadow={false}
      />
      <mesh
        name="strobe-grille-R"
        position={[2.556, 0.795, 0.24]}
        geometry={assets.geometries.strobeGrille}
        material={assets.materials.strobeGrilleR}
        castShadow={false}
        receiveShadow={false}
      />
      <mesh
        name="beacon-rotor"
        position={[BEACON_X, BEACON_ROTOR_Y, BEACON_Z]}
        geometry={assets.geometries.beaconRotor}
        material={assets.materials.beaconRotor}
        castShadow={false}
        receiveShadow={false}
      />
      <mesh
        name="beacon-dome"
        position={[BEACON_X, BEACON_DOME_Y, BEACON_Z]}
        geometry={assets.geometries.beaconDome}
        material={assets.materials.beaconDome}
        castShadow={false}
        receiveShadow={false}
      />
      <mesh
        geometry={assets.geometries.glassCab}
        material={assets.materials.glassCab}
        castShadow={false}
        receiveShadow={false}
      />
    </group>
  );
}
