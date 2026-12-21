/* Fourgon de police banalisé, version détaillée (phares headlight-L/R, feux taillight-L/R) (modèle conçu avec Gemini) */
import { useEffect, useMemo } from "react";
import * as THREE from "three";
import type { ThreeElements } from "@react-three/fiber";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

const FRONT_AXLE_X = 1.62;
const REAR_AXLE_X = -1.56;
const WHEEL_R = 0.345;
const WHEEL_Z = 0.855;
const ARCH_R = 0.41;

const WS_X_TOP = 1.38;
const WS_X_BOT = 1.98;
const CAB_WIN_X_MIN = 0.74;
const CAB_WIN_X_MAX = 1.86;
const DOOR_X_MIN = -0.46;
const DOOR_X_MAX = 0.64;
const MID_WIN_X_MIN = -0.38;
const MID_WIN_X_MAX = 0.56;
const REAR_WIN_X_MIN = -2.26;
const REAR_WIN_X_MAX = -0.58;

type Vec3 = [number, number, number];
type Quad = [Vec3, Vec3, Vec3, Vec3];

interface BodyStation {
  x: number;
  yBot: number;
  yBelt: number;
  yTop: number;
  wBot: number;
  wBelt: number;
  wTop: number;
  crown: number;
  frontWrap: number;
  rearWrap: number;
  bonnetCrease: number;
}

const _vA = new THREE.Vector3();
const _vB = new THREE.Vector3();
const _vC = new THREE.Vector3();
const _e1 = new THREE.Vector3();
const _e2 = new THREE.Vector3();
const _faceN = new THREE.Vector3();
const _nTmp = new THREE.Vector3();

function isFinite3(x: number, y: number, z: number): boolean {
  return Number.isFinite(x) && Number.isFinite(y) && Number.isFinite(z);
}

function sanitizeGeo(raw: THREE.BufferGeometry): THREE.BufferGeometry {
  const src = raw.index ? raw.toNonIndexed() : raw.clone();
  const posAttr = src.getAttribute("position");
  if (!posAttr || posAttr.count < 3) {
    src.dispose();
    const empty = new THREE.BufferGeometry();
    empty.setAttribute("position", new THREE.Float32BufferAttribute([], 3));
    empty.setAttribute("normal", new THREE.Float32BufferAttribute([], 3));
    empty.setAttribute("uv", new THREE.Float32BufferAttribute([], 2));
    return empty;
  }

  if (!src.getAttribute("normal")) {
    src.computeVertexNormals();
  }
  const normAttr = src.getAttribute("normal");
  const uvAttr = src.getAttribute("uv");

  const outPos: number[] = [];
  const outNorm: number[] = [];
  const outUv: number[] = [];

  const triCount = Math.floor(posAttr.count / 3);
  for (let t = 0; t < triCount; t++) {
    const i0 = t * 3;
    const i1 = i0 + 1;
    const i2 = i0 + 2;

    const ax = posAttr.getX(i0);
    const ay = posAttr.getY(i0);
    const az = posAttr.getZ(i0);
    const bx = posAttr.getX(i1);
    const by = posAttr.getY(i1);
    const bz = posAttr.getZ(i1);
    const cx = posAttr.getX(i2);
    const cy = posAttr.getY(i2);
    const cz = posAttr.getZ(i2);

    if (!isFinite3(ax, ay, az) || !isFinite3(bx, by, bz) || !isFinite3(cx, cy, cz)) {
      continue;
    }

    _vA.set(ax, ay, az);
    _vB.set(bx, by, bz);
    _vC.set(cx, cy, cz);
    _e1.subVectors(_vB, _vA);
    _e2.subVectors(_vC, _vA);
    _faceN.crossVectors(_e1, _e2);
    const areaSq = _faceN.lengthSq();
    if (!Number.isFinite(areaSq) || areaSq < 1e-13) {
      continue;
    }
    _faceN.divideScalar(Math.sqrt(areaSq));

    const verts = [i0, i1, i2];
    const coords: [number, number, number][] = [
      [ax, ay, az],
      [bx, by, bz],
      [cx, cy, cz],
    ];

    for (let k = 0; k < 3; k++) {
      const idx = verts[k];
      const [px, py, pz] = coords[k];
      outPos.push(px, py, pz);

      if (normAttr) {
        const nx = normAttr.getX(idx);
        const ny = normAttr.getY(idx);
        const nz = normAttr.getZ(idx);
        if (isFinite3(nx, ny, nz)) {
          _nTmp.set(nx, ny, nz);
          const lenSq = _nTmp.lengthSq();
          if (lenSq > 1e-8) {
            _nTmp.divideScalar(Math.sqrt(lenSq));
          } else {
            _nTmp.copy(_faceN);
          }
        } else {
          _nTmp.copy(_faceN);
        }
      } else {
        _nTmp.copy(_faceN);
      }
      outNorm.push(_nTmp.x, _nTmp.y, _nTmp.z);

      let u = (px + 2.6) / 5.2;
      let v = py / 2.0;
      if (uvAttr) {
        const su = uvAttr.getX(idx);
        const sv = uvAttr.getY(idx);
        if (Number.isFinite(su) && Number.isFinite(sv)) {
          u = su;
          v = sv;
        }
      }
      outUv.push(u, v);
    }
  }

  src.dispose();
  const clean = new THREE.BufferGeometry();
  clean.setAttribute("position", new THREE.Float32BufferAttribute(outPos, 3));
  clean.setAttribute("normal", new THREE.Float32BufferAttribute(outNorm, 3));
  clean.setAttribute("uv", new THREE.Float32BufferAttribute(outUv, 2));
  return clean;
}

function mergeParts(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  if (parts.length === 0) {
    const empty = new THREE.BufferGeometry();
    empty.setAttribute("position", new THREE.Float32BufferAttribute([], 3));
    empty.setAttribute("normal", new THREE.Float32BufferAttribute([], 3));
    empty.setAttribute("uv", new THREE.Float32BufferAttribute([], 2));
    return empty;
  }
  const normalized: THREE.BufferGeometry[] = [];
  for (const g of parts) {
    const clean = sanitizeGeo(g);
    g.dispose();
    if (clean.getAttribute("position").count >= 3) {
      normalized.push(clean);
    } else {
      clean.dispose();
    }
  }
  if (normalized.length === 0) {
    const empty = new THREE.BufferGeometry();
    empty.setAttribute("position", new THREE.Float32BufferAttribute([], 3));
    empty.setAttribute("normal", new THREE.Float32BufferAttribute([], 3));
    empty.setAttribute("uv", new THREE.Float32BufferAttribute([], 2));
    return empty;
  }
  const merged = mergeGeometries(normalized, false);
  for (const g of normalized) {
    g.dispose();
  }
  return merged ?? sanitizeGeo(new THREE.BufferGeometry());
}

function transformGeo(
  g: THREE.BufferGeometry,
  px: number,
  py: number,
  pz: number,
  rx = 0,
  ry = 0,
  rz = 0,
): THREE.BufferGeometry {
  if (rx !== 0 || ry !== 0 || rz !== 0) {
    g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)));
  }
  if (px !== 0 || py !== 0 || pz !== 0) {
    g.translate(px, py, pz);
  }
  return g;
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
  list.push(transformGeo(g, px, py, pz, rx, ry, rz));
}

function addRoundedBox(
  list: THREE.BufferGeometry[],
  sx: number,
  sy: number,
  sz: number,
  radius: number,
  bevel: number,
  px: number,
  py: number,
  pz: number,
  rx = 0,
  ry = 0,
  rz = 0,
  curveSegments = 5,
): void {
  const b = Math.min(bevel, sx * 0.22, sy * 0.22, sz * 0.22);
  const w = Math.max(0.002, sx - b * 2);
  const h = Math.max(0.002, sy - b * 2);
  const d = Math.max(0.002, sz - b * 2);
  const r = Math.min(radius, w * 0.45, h * 0.45);
  const hw = w * 0.5;
  const hh = h * 0.5;

  const shape = new THREE.Shape();
  shape.moveTo(-hw + r, -hh);
  shape.lineTo(hw - r, -hh);
  shape.quadraticCurveTo(hw, -hh, hw, -hh + r);
  shape.lineTo(hw, hh - r);
  shape.quadraticCurveTo(hw, hh, hw - r, hh);
  shape.lineTo(-hw + r, hh);
  shape.quadraticCurveTo(-hw, hh, -hw, hh - r);
  shape.lineTo(-hw, -hh + r);
  shape.quadraticCurveTo(-hw, -hh, -hw + r, -hh);

  const g = new THREE.ExtrudeGeometry(shape, {
    depth: d,
    bevelEnabled: b > 0.0004,
    bevelThickness: b,
    bevelSize: b,
    bevelSegments: 2,
    curveSegments,
  });
  g.translate(0, 0, -d * 0.5);
  list.push(transformGeo(g, px, py, pz, rx, ry, rz));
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
  openEnded = false,
): void {
  const g = new THREE.CylinderGeometry(rTop, rBot, height, radialSegs, 1, openEnded);
  list.push(transformGeo(g, px, py, pz, rx, ry, rz));
}

function addTube(
  list: THREE.BufferGeometry[],
  pts: Vec3[],
  radius: number,
  tubularSegs: number,
  radialSegs: number,
  closed = false,
): void {
  const curve = new THREE.CatmullRomCurve3(pts.map(([x, y, z]) => new THREE.Vector3(x, y, z)), closed);
  list.push(new THREE.TubeGeometry(curve, tubularSegs, radius, radialSegs, closed));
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
      const yArc = WHEEL_R + Math.sqrt(Math.max(0, ARCH_R * ARCH_R - dx * dx));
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
    Math.abs(xm - REAR_AXLE_X) < ARCH_R - 0.004 ||
    Math.abs(xm - FRONT_AXLE_X) < ARCH_R - 0.004
  );
}

function buildBodyStations(): BodyStation[] {
  const raw: Array<[number, number, number, number, number, number, number, number, number, number, number]> = [
    // x, yBot, yBelt, yTop, wBot, wBelt, wTop, crown, frontWrap, rearWrap, bonnetCrease
    [-2.565, 0.44, 1.15, 1.845, 0.785, 0.815, 0.725, 0.012, 0, 0.032, 0],
    [-2.548, 0.37, 1.155, 1.895, 0.875, 0.902, 0.815, 0.018, 0, 0.026, 0],
    [-2.515, 0.33, 1.16, 1.925, 0.922, 0.946, 0.858, 0.022, 0, 0.018, 0],
    [-2.45, 0.305, 1.16, 1.94, 0.946, 0.97, 0.882, 0.024, 0, 0.008, 0],
    [-2.35, 0.3, 1.16, 1.942, 0.954, 0.976, 0.888, 0.025, 0, 0, 0],
    [REAR_WIN_X_MIN, 0.3, 1.16, 1.942, 0.955, 0.977, 0.888, 0.025, 0, 0, 0],
    [-1.97, 0.3, 1.16, 1.942, 0.955, 0.977, 0.888, 0.025, 0, 0, 0],
    [-1.93, 0.3, 1.16, 1.942, 0.955, 0.977, 0.888, 0.025, 0, 0, 0],
    [-1.87, 0.3, 1.16, 1.942, 0.955, 0.977, 0.888, 0.025, 0, 0, 0],
    [-1.79, 0.3, 1.16, 1.942, 0.955, 0.977, 0.888, 0.025, 0, 0, 0],
    [-1.68, 0.3, 1.16, 1.942, 0.955, 0.977, 0.888, 0.025, 0, 0, 0],
    [REAR_AXLE_X, 0.3, 1.16, 1.942, 0.955, 0.977, 0.888, 0.025, 0, 0, 0],
    [-1.44, 0.3, 1.16, 1.942, 0.955, 0.977, 0.888, 0.025, 0, 0, 0],
    [-1.33, 0.3, 1.16, 1.942, 0.955, 0.977, 0.888, 0.025, 0, 0, 0],
    [-1.25, 0.3, 1.16, 1.942, 0.955, 0.977, 0.888, 0.025, 0, 0, 0],
    [-1.19, 0.3, 1.16, 1.942, 0.955, 0.977, 0.888, 0.025, 0, 0, 0],
    [-1.15, 0.3, 1.16, 1.942, 0.955, 0.977, 0.888, 0.025, 0, 0, 0],
    [-0.86, 0.3, 1.16, 1.942, 0.955, 0.977, 0.888, 0.025, 0, 0, 0],
    [REAR_WIN_X_MAX, 0.3, 1.16, 1.942, 0.955, 0.977, 0.888, 0.025, 0, 0, 0],
    [DOOR_X_MIN, 0.3, 1.16, 1.942, 0.955, 0.977, 0.888, 0.025, 0, 0, 0],
    [MID_WIN_X_MIN, 0.3, 1.16, 1.942, 0.955, 0.977, 0.888, 0.025, 0, 0, 0],
    [0.09, 0.3, 1.16, 1.942, 0.955, 0.977, 0.888, 0.025, 0, 0, 0],
    [MID_WIN_X_MAX, 0.3, 1.16, 1.942, 0.955, 0.977, 0.888, 0.025, 0, 0, 0],
    [DOOR_X_MAX, 0.3, 1.16, 1.942, 0.955, 0.977, 0.888, 0.025, 0, 0, 0],
    [CAB_WIN_X_MIN, 0.3, 1.16, 1.942, 0.955, 0.977, 0.888, 0.025, 0, 0, 0],
    [1.04, 0.3, 1.16, 1.930, 0.955, 0.977, 0.884, 0.022, 0, 0, 0],
    [1.21, 0.3, 1.16, 1.912, 0.955, 0.976, 0.872, 0.020, 0, 0, 0],
    [1.26, 0.3, 1.16, 1.900, 0.954, 0.974, 0.864, 0.018, 0, 0, 0],
    [1.32, 0.3, 1.16, 1.880, 0.953, 0.973, 0.854, 0.016, 0, 0, 0],
    [WS_X_TOP, 0.3, 1.16, 1.845, 0.952, 0.972, 0.844, 0.014, 0, 0, 0],
    [1.46, 0.3, 1.16, 1.758, 0.950, 0.970, 0.856, 0.011, 0, 0, 0],
    [1.54, 0.3, 1.16, 1.672, 0.948, 0.967, 0.868, 0.009, 0, 0, 0],
    [FRONT_AXLE_X, 0.3, 1.16, 1.588, 0.946, 0.964, 0.878, 0.008, 0, 0, 0],
    [1.70, 0.3, 1.16, 1.504, 0.943, 0.961, 0.888, 0.008, 0, 0, 0],
    [1.78, 0.3, 1.16, 1.422, 0.939, 0.956, 0.896, 0.009, 0, 0, 0],
    [CAB_WIN_X_MAX, 0.3, 1.158, 1.344, 0.935, 0.950, 0.902, 0.010, 0, 0, 0],
    [1.92, 0.3, 1.154, 1.290, 0.931, 0.946, 0.904, 0.012, 0, 0, 0],
    [WS_X_BOT, 0.3, 1.148, 1.238, 0.927, 0.942, 0.905, 0.014, 0.002, 0, 0],
    [2.03, 0.3, 1.125, 1.216, 0.922, 0.938, 0.896, 0.018, 0.008, 0, 0.004],
    [2.12, 0.305, 1.082, 1.182, 0.910, 0.928, 0.878, 0.022, 0.016, 0, 0.010],
    [2.24, 0.315, 1.022, 1.132, 0.892, 0.912, 0.852, 0.023, 0.028, 0, 0.012],
    [2.36, 0.325, 0.960, 1.072, 0.866, 0.888, 0.818, 0.021, 0.044, 0, 0.010],
    [2.46, 0.34, 0.895, 1.005, 0.830, 0.854, 0.774, 0.017, 0.062, 0, 0.006],
    [2.525, 0.36, 0.835, 0.942, 0.785, 0.812, 0.722, 0.012, 0.078, 0, 0.002],
    [2.56, 0.385, 0.775, 0.882, 0.730, 0.758, 0.665, 0.008, 0.088, 0, 0],
    [2.572, 0.42, 0.725, 0.825, 0.655, 0.680, 0.595, 0.005, 0.092, 0, 0],
  ];

  return raw.map(
    ([x, yBot, yBelt, yTop, wBot, wBelt, wTop, crown, frontWrap, rearWrap, bonnetCrease]) => ({
      x,
      yBot,
      yBelt,
      yTop,
      wBot,
      wBelt,
      wTop,
      crown,
      frontWrap,
      rearWrap,
      bonnetCrease,
    }),
  );
}

function sampleRing(st: BodyStation): Vec3[] {
  const { x, yBot, yBelt, yTop, wBot, wBelt, wTop, crown, frontWrap, rearWrap, bonnetCrease } = st;
  const yArch = archLiftY(x, yBot);
  const availLow = Math.max(0.18, yBelt - yArch);

  const y3 = Math.max(yBot + 0.055, yArch + Math.min(0.024, availLow * 0.12));
  const y4 = Math.max(y3 + 0.032, Math.min(yBelt - 0.14, yBot + 0.19));
  const y5 = y4 + (yBelt - y4) * 0.48;
  const y6 = Math.max(y5 + 0.035, yBelt - Math.min(0.068, (yBelt - y4) * 0.34));

  const yWinSpan = Math.max(0.06, yTop - yBelt);
  const yWinTop = yBelt + yWinSpan * 0.835;
  const y8 = yBelt + (yWinTop - yBelt) * 0.35;
  const y9 = yBelt + (yWinTop - yBelt) * 0.70;
  const y11 = yBelt + yWinSpan * 0.935;
  const y12 = yTop - Math.min(0.006, yWinSpan * 0.025);

  const swageBulge = x < 2.25 && x > -2.42 ? 0.007 : 0.002;
  const w4 = wBot + (wBelt - wBot) * 0.42;
  const w5 = wBot + (wBelt - wBot) * 0.88 + 0.006;
  const w6 = wBelt + swageBulge;
  const w8 = wBelt + (wTop - wBelt) * 0.28;
  const w9 = wBelt + (wTop - wBelt) * 0.62;
  const w10 = wBelt + (wTop - wBelt) * 0.90;
  const w11 = wTop * 0.992;
  const w12 = wTop * 0.912;

  const isCargoRoof = x > -2.42 && x < 1.24;
  const ditchDip = isCargoRoof ? -0.005 : 0;

  const rightHalf: Array<[number, number]> = [
    [0, yBot], // 0: bottom center
    [wBot * 0.72, yBot], // 1: underbody edge
    [wBot * 0.935, yArch], // 2: lower sill / arch lip
    [wBot * 0.985, y3], // 3: rocker cladding bottom
    [w4, y4], // 4: rocker cladding top crease
    [w5, y5], // 5: mid lower flank convex belly
    [w6, y6], // 6: sculpted shoulder swage line
    [wBelt, yBelt], // 7: beltline / window sill
    [w8, y8], // 8: window lower-mid
    [w9, y9], // 9: window upper-mid
    [w10, yWinTop], // 10: window top header
    [w11, y11], // 11: cant-rail outer curve
    [w12, y12], // 12: cant-rail top / A-pillar edge
    [wTop * 0.76, yTop + crown * 0.34 + ditchDip + bonnetCrease * 0.55], // 13: roof ditch / bonnet crease
    [wTop * 0.40, yTop + crown * 0.80 + bonnetCrease], // 14: roof mid-crown / bonnet bulge
    [0, yTop + crown + bonnetCrease * 0.45], // 15: roof / bonnet centerline
  ];

  const maxW = Math.max(0.5, wBelt);
  const wrapX = (zAbs: number): number => {
    const t = Math.min(1, zAbs / maxW);
    const t2 = t * t;
    return x - frontWrap * t2 + rearWrap * t2;
  };

  const ring: Vec3[] = [];
  for (let i = 0; i < rightHalf.length; i++) {
    const z = rightHalf[i][0];
    ring.push([wrapX(z), rightHalf[i][1], z]);
  }
  for (let i = rightHalf.length - 2; i >= 1; i--) {
    const z = rightHalf[i][0];
    ring.push([wrapX(z), rightHalf[i][1], -z]);
  }
  return ring;
}

function buildDomedCap(ring: Vec3[], isFront: boolean, domeDepth: number): THREE.BufferGeometry {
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

  const sign = isFront ? 1 : -1;
  const midRing: Vec3[] = ring.map((p) => [
    p[0] * 0.55 + cx * 0.45 + sign * domeDepth * 0.65,
    p[1] * 0.55 + cy * 0.45,
    p[2] * 0.55 + cz * 0.45,
  ]);
  const center: Vec3 = [cx + sign * domeDepth, cy, cz];

  const positions: number[] = [];
  const uvs: number[] = [];

  for (let j = 0; j < m; j++) {
    const jNext = (j + 1) % m;
    const o0 = ring[j];
    const o1 = ring[jNext];
    const m0 = midRing[j];
    const m1 = midRing[jNext];

    if (isFront) {
      positions.push(
        o0[0], o0[1], o0[2], m0[0], m0[1], m0[2], o1[0], o1[1], o1[2],
        m0[0], m0[1], m0[2], m1[0], m1[1], m1[2], o1[0], o1[1], o1[2],
        center[0], center[1], center[2], m1[0], m1[1], m1[2], m0[0], m0[1], m0[2],
      );
    } else {
      positions.push(
        o0[0], o0[1], o0[2], o1[0], o1[1], o1[2], m0[0], m0[1], m0[2],
        m0[0], m0[1], m0[2], o1[0], o1[1], o1[2], m1[0], m1[1], m1[2],
        center[0], center[1], center[2], m0[0], m0[1], m0[2], m1[0], m1[1], m1[2],
      );
    }
    for (let k = 0; k < 9; k++) {
      uvs.push(0.5, 0.5);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geo.computeVertexNormals();
  return geo;
}

function buildBodyShell(
  bodyPaintParts: THREE.BufferGeometry[],
  trimParts: THREE.BufferGeometry[],
  panelGapParts: THREE.BufferGeometry[],
  glassCabParts: THREE.BufferGeometry[],
  glassPrivacyParts: THREE.BufferGeometry[],
): void {
  const stations = buildBodyStations();
  const rings = stations.map(sampleRing);
  const n = rings.length;
  const m = rings[0].length; // 30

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
    const inArchX = isInWheelArchSpan(x0, x1);
    const inWsX = x0 >= WS_X_TOP - 1e-4 && x1 <= WS_X_BOT + 1e-4;
    const inCabWinX = x0 >= CAB_WIN_X_MIN - 1e-4 && x1 <= CAB_WIN_X_MAX + 1e-4;
    const inMidWinX = x0 >= MID_WIN_X_MIN - 1e-4 && x1 <= MID_WIN_X_MAX + 1e-4;
    const inRearWinX = x0 >= REAR_WIN_X_MIN - 1e-4 && x1 <= REAR_WIN_X_MAX + 1e-4;
    const inSideWinX = inCabWinX || inMidWinX || inRearWinX;

    for (let j = 0; j < m; j++) {
      const jNext = (j + 1) % m;
      if (inArchX && (j === 1 || j === m - 2)) {
        continue;
      }
      if (inWsX && j >= 12 && j <= 17) {
        continue;
      }
      if (inSideWinX && ((j >= 7 && j <= 9) || (j >= 20 && j <= 22))) {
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

  bodyPaintParts.push(
    shellGeo,
    buildDomedCap(rings[0], false, 0.012),
    buildDomedCap(rings[n - 1], true, 0.012),
  );

  // --- Windscreen curved glass, black ceramic frit & perimeter rubber gasket ---
  const wsStartIdx = stations.findIndex((s) => Math.abs(s.x - WS_X_TOP) < 1e-4);
  const wsEndIdx = stations.findIndex((s) => Math.abs(s.x - WS_X_BOT) < 1e-4);

  const wsPos: number[] = [];
  const wsUvs: number[] = [];
  const wsIdx: number[] = [];
  const wsSegU = 16;
  const wsRows = wsEndIdx - wsStartIdx;

  for (let ir = 0; ir <= wsRows; ir++) {
    const r = rings[wsStartIdx + ir];
    const pRight = r[12];
    const pLeft = r[18];
    const pCrown = r[15];
    const vFrac = ir / wsRows;
    for (let iu = 0; iu <= wsSegU; iu++) {
      const uFrac = iu / wsSegU;
      const t = 1 - uFrac * 2;
      const z = pLeft[2] + (pRight[2] - pLeft[2]) * (1 - uFrac);
      const crownLift = (pCrown[1] - pRight[1]) * (1 - t * t);
      const bulge = 0.024 * (1 - t * t);
      const px = pRight[0] + bulge * 0.72 - 0.006;
      const py = pRight[1] + crownLift + bulge * 0.56 - 0.006;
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

  const wsTrimQuads: Quad[] = [];
  const gasketW = 0.032;
  for (let i = wsStartIdx; i < wsEndIdx; i++) {
    const r0 = rings[i];
    const r1 = rings[i + 1];
    wsTrimQuads.push([
      [r0[12][0] + 0.004, r0[12][1] + 0.004, r0[12][2] + 0.006],
      [r1[12][0] + 0.004, r1[12][1] + 0.004, r1[12][2] + 0.006],
      [r1[12][0] + 0.004, r1[12][1] + 0.004, r1[12][2] - gasketW],
      [r0[12][0] + 0.004, r0[12][1] + 0.004, r0[12][2] - gasketW],
    ]);
    wsTrimQuads.push([
      [r0[18][0] + 0.004, r0[18][1] + 0.004, r0[18][2] + gasketW],
      [r1[18][0] + 0.004, r1[18][1] + 0.004, r1[18][2] + gasketW],
      [r1[18][0] + 0.004, r1[18][1] + 0.004, r1[18][2] - 0.006],
      [r0[18][0] + 0.004, r0[18][1] + 0.004, r0[18][2] - 0.006],
    ]);
  }
  for (let j = 12; j <= 17; j++) {
    const t0 = rings[wsStartIdx][j];
    const t1 = rings[wsStartIdx][j + 1];
    wsTrimQuads.push([
      [t0[0] - 0.005, t0[1] + 0.005, t0[2]],
      [t0[0] + 0.036, t0[1] - 0.030, t0[2]],
      [t1[0] + 0.036, t1[1] - 0.030, t1[2]],
      [t1[0] - 0.005, t1[1] + 0.005, t1[2]],
    ]);
    const b0 = rings[wsEndIdx][j];
    const b1 = rings[wsEndIdx][j + 1];
    wsTrimQuads.push([
      [b0[0] - 0.034, b0[1] + 0.030, b0[2]],
      [b0[0] + 0.014, b0[1] - 0.003, b0[2]],
      [b1[0] + 0.014, b1[1] - 0.003, b1[2]],
      [b1[0] - 0.034, b1[1] + 0.030, b1[2]],
    ]);
  }
  trimParts.push(buildQuadStrip(wsTrimQuads));

  // --- Side windows (semi-transparent cab windows + deeply tinted mid & rear privacy glass) ---
  const buildSideWindowBay = (
    xMin: number,
    xMax: number,
    targetGlass: THREE.BufferGeometry[],
    inset: number,
    addBacking: boolean,
  ): void => {
    const sIdx = stations.findIndex((s) => Math.abs(s.x - xMin) < 1e-4);
    const eIdx = stations.findIndex((s) => Math.abs(s.x - xMax) < 1e-4);
    if (sIdx < 0 || eIdx <= sIdx) return;

    const glassQuads: Quad[] = [];
    const trimQuads: Quad[] = [];
    const backQuads: Quad[] = [];

    for (let i = sIdx; i < eIdx; i++) {
      const r0 = rings[i];
      const r1 = rings[i + 1];

      // Right (+Z): j = 7, 8, 9
      for (const j of [7, 8, 9]) {
        glassQuads.push([
          [r0[j][0], r0[j][1], r0[j][2] - inset],
          [r1[j][0], r1[j][1], r1[j][2] - inset],
          [r1[j + 1][0], r1[j + 1][1], r1[j + 1][2] - inset],
          [r0[j + 1][0], r0[j + 1][1], r0[j + 1][2] - inset],
        ]);
        if (addBacking) {
          backQuads.push([
            [r0[j][0], r0[j][1], r0[j][2] - inset - 0.012],
            [r1[j][0], r1[j][1], r1[j][2] - inset - 0.012],
            [r1[j + 1][0], r1[j + 1][1], r1[j + 1][2] - inset - 0.012],
            [r0[j + 1][0], r0[j + 1][1], r0[j + 1][2] - inset - 0.012],
          ]);
        }
      }
      // Right bottom sill & top header reveals
      trimQuads.push([
        r0[7],
        r1[7],
        [r1[7][0], r1[7][1], r1[7][2] - inset - 0.008],
        [r0[7][0], r0[7][1], r0[7][2] - inset - 0.008],
      ]);
      trimQuads.push([
        r0[10],
        [r0[10][0], r0[10][1], r0[10][2] - inset - 0.008],
        [r1[10][0], r1[10][1], r1[10][2] - inset - 0.008],
        r1[10],
      ]);

      // Left (-Z): j = 20, 21, 22
      for (const j of [20, 21, 22]) {
        glassQuads.push([
          [r0[j][0], r0[j][1], r0[j][2] + inset],
          [r1[j][0], r1[j][1], r1[j][2] + inset],
          [r1[j + 1][0], r1[j + 1][1], r1[j + 1][2] + inset],
          [r0[j + 1][0], r0[j + 1][1], r0[j + 1][2] + inset],
        ]);
        if (addBacking) {
          backQuads.push([
            [r0[j][0], r0[j][1], r0[j][2] + inset + 0.012],
            [r1[j][0], r1[j][1], r1[j][2] + inset + 0.012],
            [r1[j + 1][0], r1[j + 1][1], r1[j + 1][2] + inset + 0.012],
            [r0[j + 1][0], r0[j + 1][1], r0[j + 1][2] + inset + 0.012],
          ]);
        }
      }
      // Left bottom sill & top header reveals
      trimQuads.push([
        r0[23],
        [r0[23][0], r0[23][1], r0[23][2] + inset + 0.008],
        [r1[23][0], r1[23][1], r1[23][2] + inset + 0.008],
        r1[23],
      ]);
      trimQuads.push([
        r0[20],
        r1[20],
        [r1[20][0], r1[20][1], r1[20][2] + inset + 0.008],
        [r0[20][0], r0[20][1], r0[20][2] + inset + 0.008],
      ]);
    }

    // Front & rear vertical window pillar reveals
    for (const edgeIdx of [sIdx, eIdx]) {
      const isRearEdge = edgeIdx === sIdx;
      const r = rings[edgeIdx];
      for (const j of [7, 8, 9]) {
        const a0 = r[j];
        const a1 = r[j + 1];
        const b0: Vec3 = [a0[0], a0[1], a0[2] - inset - 0.008];
        const b1: Vec3 = [a1[0], a1[1], a1[2] - inset - 0.008];
        trimQuads.push(isRearEdge ? [a0, b0, b1, a1] : [a0, a1, b1, b0]);
      }
      for (const j of [20, 21, 22]) {
        const a0 = r[j];
        const a1 = r[j + 1];
        const b0: Vec3 = [a0[0], a0[1], a0[2] + inset + 0.008];
        const b1: Vec3 = [a1[0], a1[1], a1[2] + inset + 0.008];
        trimQuads.push(isRearEdge ? [a0, b0, b1, a1] : [a0, a1, b1, b0]);
      }
    }

    targetGlass.push(buildQuadStrip(glassQuads));
    trimParts.push(buildQuadStrip(trimQuads));
    if (addBacking && backQuads.length > 0) {
      panelGapParts.push(buildQuadStrip(backQuads));
    }
  };

  buildSideWindowBay(CAB_WIN_X_MIN, CAB_WIN_X_MAX, glassCabParts, 0.015, false);
  buildSideWindowBay(MID_WIN_X_MIN, MID_WIN_X_MAX, glassPrivacyParts, 0.013, true);
  buildSideWindowBay(REAR_WIN_X_MIN, REAR_WIN_X_MAX, glassPrivacyParts, 0.013, true);

  // Subtle exterior matte-black window B-pillar & C-pillar blackout appliques
  for (const s of [-1, 1] as const) {
    // B-pillar blackout trim between cab & mid windows
    addBox(trimParts, 0.145, 0.61, 0.016, 0.65, 1.48, s * 0.935, s * -0.135, 0, 0);
    // C-pillar blackout trim between mid & rear windows
    addBox(trimParts, 0.175, 0.61, 0.016, -0.48, 1.48, s * 0.935, s * -0.135, 0, 0);
    // Front cab quarter-window vertical divider mullion
    addBox(trimParts, 0.022, 0.43, 0.018, 1.56, 1.38, s * 0.946, s * -0.14, 0, 0);
    // Lower window rubber weatherstrip belt trim running full glazing length
    addBox(trimParts, 4.10, 0.020, 0.018, -0.20, 1.164, s * 0.974);
  }

  // Subtle cargo roof stiffening beads (stop well behind cab beacon zone x=1.04)
  for (const rz of [-0.50, -0.25, 0, 0.25, 0.50]) {
    addBox(bodyPaintParts, 2.88, 0.012, 0.038, -0.84, 1.964 - Math.abs(rz) * 0.024, rz);
  }
}

function buildWheelArchFlare(
  trimParts: THREE.BufferGeometry[],
  panelGapParts: THREE.BufferGeometry[],
  ax: number,
  side: 1 | -1,
): void {
  // Swept plastic wheel arch cladding molding with flat outer face & beveled edges
  const segs = 28;
  const rIn = ARCH_R - 0.008;
  const rOut = ARCH_R + 0.056;
  const zInner = side * 0.915;
  const zBase = side * 0.962;
  const zOuter = side * 0.990;

  const profile: Array<[number, number]> = [
    [rIn, zInner],
    [rIn, zOuter - side * 0.006],
    [rIn + 0.012, zOuter],
    [rOut - 0.010, zOuter - side * 0.004],
    [rOut, zBase],
  ];

  const quads: Quad[] = [];
  const aStart = -0.06;
  const aEnd = Math.PI + 0.06;
  for (let i = 0; i < segs; i++) {
    const t0 = i / segs;
    const t1 = (i + 1) / segs;
    const a0 = aStart + t0 * (aEnd - aStart);
    const a1 = aStart + t1 * (aEnd - aStart);
    const c0 = Math.cos(a0);
    const s0 = Math.sin(a0);
    const c1 = Math.cos(a1);
    const s1 = Math.sin(a1);

    for (let k = 0; k < profile.length - 1; k++) {
      const [rA, zA] = profile[k];
      const [rB, zB] = profile[k + 1];
      const p00: Vec3 = [ax + c0 * rA, Math.max(0.27, WHEEL_R + s0 * rA), zA];
      const p10: Vec3 = [ax + c1 * rA, Math.max(0.27, WHEEL_R + s1 * rA), zA];
      const p11: Vec3 = [ax + c1 * rB, Math.max(0.27, WHEEL_R + s1 * rB), zB];
      const p01: Vec3 = [ax + c0 * rB, Math.max(0.27, WHEEL_R + s0 * rB), zB];
      if (side === 1) {
        quads.push([p00, p01, p11, p10]);
      } else {
        quads.push([p00, p10, p11, p01]);
      }
    }
  }
  trimParts.push(buildQuadStrip(quads));

  // Deep dark recessed wheel well liner tub & inner backing wall
  const tub = new THREE.CylinderGeometry(
    ARCH_R - 0.002,
    ARCH_R - 0.002,
    0.34,
    24,
    1,
    true,
    -Math.PI * 0.5,
    Math.PI,
  );
  tub.rotateX(Math.PI / 2);
  tub.translate(ax, WHEEL_R, side * 0.78);
  panelGapParts.push(tub);

  const backDisc = new THREE.CircleGeometry(ARCH_R, 22, 0, Math.PI);
  if (side === -1) {
    backDisc.rotateY(Math.PI);
  }
  backDisc.translate(ax, WHEEL_R, side * 0.61);
  panelGapParts.push(backDisc);
}

function buildCurvedBumperBar(
  parts: THREE.BufferGeometry[],
  xCenter: number,
  xEdge: number,
  halfWidth: number,
  yBot: number,
  yTop: number,
  depth: number,
  isFront: boolean,
  segs = 18,
): void {
  const quads: Quad[] = [];
  const sign = isFront ? 1 : -1;
  const profile: Array<[number, number]> = [
    [yBot, -depth],
    [yBot, -depth * 0.12],
    [yBot + (yTop - yBot) * 0.14, 0],
    [yBot + (yTop - yBot) * 0.84, 0],
    [yTop, -depth * 0.16],
    [yTop, -depth],
  ];

  const ptAt = (u: number, y: number, dOff: number): Vec3 => {
    const z = u * halfWidth;
    const curve = u * u;
    const xFace = xCenter + (xEdge - xCenter) * curve;
    return [xFace + sign * dOff, y, z];
  };

  for (let i = 0; i < segs; i++) {
    const u0 = -1 + (i / segs) * 2;
    const u1 = -1 + ((i + 1) / segs) * 2;
    for (let k = 0; k < profile.length - 1; k++) {
      const [y0, d0] = profile[k];
      const [y1, d1] = profile[k + 1];
      const p00 = ptAt(u0, y0, d0);
      const p10 = ptAt(u1, y0, d0);
      const p11 = ptAt(u1, y1, d1);
      const p01 = ptAt(u0, y1, d1);
      if (isFront) {
        quads.push([p00, p01, p11, p10]);
      } else {
        quads.push([p00, p10, p11, p01]);
      }
    }
  }
  parts.push(buildQuadStrip(quads));
}

function buildHeadlightAssembly(
  side: 1 | -1,
  trimParts: THREE.BufferGeometry[],
  chromeParts: THREE.BufferGeometry[],
  emitterParts: THREE.BufferGeometry[],
  amberParts: THREE.BufferGeometry[],
  lensClearParts: THREE.BufferGeometry[],
): void {
  const localTrim: THREE.BufferGeometry[] = [];
  const localChrome: THREE.BufferGeometry[] = [];
  const localEmit: THREE.BufferGeometry[] = [];
  const localAmber: THREE.BufferGeometry[] = [];
  const localLens: THREE.BufferGeometry[] = [];

  // Recessed sculpted headlight housing bowl
  addRoundedBox(localTrim, 0.13, 0.155, 0.42, 0.032, 0.012, -0.02, 0, 0);
  // Dark inner projector mask bezel
  addRoundedBox(localTrim, 0.035, 0.125, 0.37, 0.024, 0.006, 0.024, 0, 0);

  // Outer low-beam projector chrome shroud ring + internal reflector cone
  const shroud = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0.032, 0.0),
      new THREE.Vector2(0.044, 0.006),
      new THREE.Vector2(0.046, 0.028),
      new THREE.Vector2(0.036, 0.034),
      new THREE.Vector2(0.031, 0.026),
    ],
    20,
  );
  shroud.rotateZ(-Math.PI / 2);
  shroud.translate(0.022, -0.004, side * 0.055);
  localChrome.push(shroud);

  // Inner high-beam parabolic chrome reflector bowl
  const bowl = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0.004, 0.0),
      new THREE.Vector2(0.024, 0.008),
      new THREE.Vector2(0.040, 0.024),
      new THREE.Vector2(0.046, 0.034),
      new THREE.Vector2(0.041, 0.034),
      new THREE.Vector2(0.020, 0.012),
    ],
    20,
  );
  bowl.rotateZ(-Math.PI / 2);
  bowl.translate(0.018, -0.006, -side * 0.068);
  localChrome.push(bowl);

  // Chrome horizontal signature spear inside headlamp
  addBox(localChrome, 0.022, 0.014, 0.34, 0.046, -0.048, -side * 0.01);

  // Emitter 1: Domed glass projector optic lens (low beam)
  const projLens = new THREE.SphereGeometry(0.031, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.55);
  projLens.rotateZ(-Math.PI / 2);
  projLens.translate(0.044, -0.004, side * 0.055);
  localEmit.push(projLens);

  // Emitter 2: Inner high-beam reflector core glow
  const hiCore = new THREE.SphereGeometry(0.024, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55);
  hiCore.rotateZ(-Math.PI / 2);
  hiCore.translate(0.036, -0.006, -side * 0.068);
  localEmit.push(hiCore);

  // Emitter 3: Modern French van C-shaped LED DRL light guide tube
  addTube(
    localEmit,
    [
      [0.052, 0.046, -side * 0.165],
      [0.054, 0.050, -side * 0.04],
      [0.050, 0.046, side * 0.11],
      [0.042, 0.022, side * 0.155],
      [0.038, -0.034, side * 0.148],
    ],
    0.0085,
    18,
    8,
  );

  // Amber outer turn signal lens nestled on outer edge
  addRoundedBox(localAmber, 0.032, 0.052, 0.052, 0.012, 0.004, 0.034, -0.008, side * 0.168);

  // Outer clear curved polycarbonate headlamp cover
  addRoundedBox(localLens, 0.024, 0.142, 0.405, 0.028, 0.008, 0.058, 0, 0);

  const xf = new THREE.Matrix4()
    .makeTranslation(2.462, 0.895, side * 0.695)
    .multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0, side * -0.34, 0.14)));

  const pushAll = (src: THREE.BufferGeometry[], dst: THREE.BufferGeometry[]): void => {
    for (const g of src) {
      g.applyMatrix4(xf);
      dst.push(g);
    }
  };
  pushAll(localTrim, trimParts);
  pushAll(localChrome, chromeParts);
  pushAll(localEmit, emitterParts);
  pushAll(localAmber, amberParts);
  pushAll(localLens, lensClearParts);
}

function buildTaillightAssembly(
  side: 1 | -1,
  trimParts: THREE.BufferGeometry[],
  chromeParts: THREE.BufferGeometry[],
  emitterParts: THREE.BufferGeometry[],
  amberParts: THREE.BufferGeometry[],
  lensClearParts: THREE.BufferGeometry[],
): void {
  const localTrim: THREE.BufferGeometry[] = [];
  const localChrome: THREE.BufferGeometry[] = [];
  const localEmit: THREE.BufferGeometry[] = [];
  const localAmber: THREE.BufferGeometry[] = [];
  const localLens: THREE.BufferGeometry[] = [];

  // Vertical D-pillar sculpted housing hugging rear corner
  addRoundedBox(localTrim, 0.11, 0.72, 0.155, 0.028, 0.012, 0.01, 0, 0);
  // Chrome horizontal internal optics dividers
  addBox(localChrome, 0.045, 0.008, 0.125, -0.032, 0.09, 0);
  addBox(localChrome, 0.045, 0.008, 0.125, -0.032, -0.10, 0);
  addBox(localChrome, 0.045, 0.008, 0.125, -0.032, -0.22, 0);

  // Twin vertical LED light-guide signature rails (wrapping slightly onto side corner)
  addTube(
    localEmit,
    [
      [-0.048, -0.29, side * 0.044],
      [-0.052, -0.10, side * 0.046],
      [-0.052, 0.12, side * 0.046],
      [-0.048, 0.30, side * 0.040],
      [-0.046, 0.31, -side * 0.032],
    ],
    0.011,
    18,
    8,
  );
  // 3 stacked horizontal LED brake blades in upper & mid chambers
  for (const by of [0.24, 0.16, -0.02]) {
    addRoundedBox(localEmit, 0.024, 0.046, 0.088, 0.009, 0.004, -0.048, by, -side * 0.012);
  }
  // Lower rear fog/position LED bar
  addRoundedBox(localEmit, 0.024, 0.055, 0.088, 0.009, 0.004, -0.048, -0.275, -side * 0.012);

  // Amber turn signal LED chamber
  addRoundedBox(localAmber, 0.024, 0.072, 0.092, 0.010, 0.004, -0.046, -0.155, -side * 0.010);

  // Clear white reverse lamp chamber + chrome reflector behind it
  addRoundedBox(localChrome, 0.020, 0.056, 0.086, 0.008, 0.003, -0.040, 0.045, -side * 0.010);

  // Outer clear/smoked curved lens cover
  addRoundedBox(localLens, 0.022, 0.70, 0.145, 0.026, 0.008, -0.055, 0, 0);

  const xf = new THREE.Matrix4()
    .makeTranslation(-2.495, 1.12, side * 0.875)
    .multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0, side * 0.14, 0)));

  const pushAll = (src: THREE.BufferGeometry[], dst: THREE.BufferGeometry[]): void => {
    for (const g of src) {
      g.applyMatrix4(xf);
      dst.push(g);
    }
  };
  pushAll(localTrim, trimParts);
  pushAll(localChrome, chromeParts);
  pushAll(localEmit, emitterParts);
  pushAll(localAmber, amberParts);
  pushAll(localLens, lensClearParts);
}

function buildDoorMirror(
  side: 1 | -1,
  trimParts: THREE.BufferGeometry[],
  chromeParts: THREE.BufferGeometry[],
  amberParts: THREE.BufferGeometry[],
): void {
  // Triangular black A-pillar mounting sail
  addRoundedBox(trimParts, 0.135, 0.175, 0.036, 0.018, 0.007, 1.67, 1.245, side * 0.954, side * -0.14, side * -0.08, 0);

  // Sculpted upper & lower aerodynamic mirror stalks
  addTube(
    trimParts,
    [
      [1.66, 1.31, side * 0.96],
      [1.64, 1.32, side * 1.045],
      [1.62, 1.315, side * 1.11],
    ],
    0.014,
    10,
    8,
  );
  addTube(
    trimParts,
    [
      [1.66, 1.19, side * 0.96],
      [1.64, 1.185, side * 1.045],
      [1.62, 1.205, side * 1.11],
    ],
    0.014,
    10,
    8,
  );

  // Rounded aerodynamic commercial vertical mirror head
  addRoundedBox(trimParts, 0.092, 0.265, 0.152, 0.032, 0.016, 1.608, 1.265, side * 1.132, 0, side * -0.14, 0);
  // Horizontal split divider between upper main & lower wide-angle blind-spot mirror
  addBox(trimParts, 0.016, 0.010, 0.132, 1.564, 1.198, side * 1.134, 0, side * -0.14, 0);
  // Reflective upper & lower mirror glass panes facing -X
  addRoundedBox(chromeParts, 0.008, 0.165, 0.126, 0.016, 0.002, 1.562, 1.300, side * 1.134, 0, side * -0.14, 0);
  addRoundedBox(chromeParts, 0.008, 0.056, 0.124, 0.014, 0.002, 1.563, 1.164, side * 1.134, 0, side * -0.14, 0);
  // Integrated outer LED turn-signal repeater strip
  addRoundedBox(amberParts, 0.018, 0.018, 0.088, 0.005, 0.003, 1.652, 1.265, side * 1.142, 0, side * -0.14, 0);
}

function buildWheels(
  tyreParts: THREE.BufferGeometry[],
  alloyParts: THREE.BufferGeometry[],
  chromeParts: THREE.BufferGeometry[],
  brakeParts: THREE.BufferGeometry[],
  trimParts: THREE.BufferGeometry[],
): void {
  // Realistic 215/65 R16C commercial van tyre profile (outer radius exactly WHEEL_R = 0.345 m)
  const tyreProfile = [
    new THREE.Vector2(0.208, -0.094),
    new THREE.Vector2(0.220, -0.104),
    new THREE.Vector2(0.254, -0.111),
    new THREE.Vector2(0.288, -0.113),
    new THREE.Vector2(0.318, -0.109),
    new THREE.Vector2(0.336, -0.098),
    new THREE.Vector2(0.343, -0.084),
    new THREE.Vector2(0.345, -0.068),
    new THREE.Vector2(0.345, 0.0),
    new THREE.Vector2(0.345, 0.068),
    new THREE.Vector2(0.343, 0.084),
    new THREE.Vector2(0.336, 0.098),
    new THREE.Vector2(0.318, 0.109),
    new THREE.Vector2(0.288, 0.113),
    new THREE.Vector2(0.254, 0.111),
    new THREE.Vector2(0.220, 0.104),
    new THREE.Vector2(0.208, 0.094),
    new THREE.Vector2(0.208, -0.094),
  ];

  // 16-inch outer rim barrel + lip + recessed inner well
  const barrelProfile = [
    new THREE.Vector2(0.184, -0.088),
    new THREE.Vector2(0.211, -0.094),
    new THREE.Vector2(0.215, -0.086),
    new THREE.Vector2(0.194, -0.068),
    new THREE.Vector2(0.188, 0.048),
    new THREE.Vector2(0.204, 0.078),
    new THREE.Vector2(0.216, 0.090),
    new THREE.Vector2(0.212, 0.098),
    new THREE.Vector2(0.196, 0.096),
    new THREE.Vector2(0.184, 0.072),
    new THREE.Vector2(0.176, -0.084),
  ];

  // Sculpted central hub dish & center cap
  const hubProfile = [
    new THREE.Vector2(0.002, 0.025),
    new THREE.Vector2(0.078, 0.025),
    new THREE.Vector2(0.082, 0.056),
    new THREE.Vector2(0.064, 0.068),
    new THREE.Vector2(0.036, 0.074),
    new THREE.Vector2(0.034, 0.082),
    new THREE.Vector2(0.002, 0.085),
  ];

  const wheelCoords: Array<[number, number, 1 | -1]> = [
    [FRONT_AXLE_X, WHEEL_R, 1],
    [FRONT_AXLE_X, WHEEL_R, -1],
    [REAR_AXLE_X, WHEEL_R, 1],
    [REAR_AXLE_X, WHEEL_R, -1],
  ];

  for (const [wx, wy, s] of wheelCoords) {
    const rotX = s === 1 ? Math.PI / 2 : -Math.PI / 2;

    const tGeo = new THREE.LatheGeometry(tyreProfile, 36);
    tGeo.rotateX(rotX);
    tGeo.translate(wx, wy, s * WHEEL_Z);
    tyreParts.push(tGeo);

    const bGeo = new THREE.LatheGeometry(barrelProfile, 32);
    bGeo.rotateX(rotX);
    bGeo.translate(wx, wy, s * WHEEL_Z);
    alloyParts.push(bGeo);

    const hGeo = new THREE.LatheGeometry(hubProfile, 24);
    hGeo.rotateX(rotX);
    hGeo.translate(wx, wy, s * WHEEL_Z);
    alloyParts.push(hGeo);

    // 5 twin-spoke sculpted alloy spokes + 5 chrome lug bolts
    for (let k = 0; k < 5; k++) {
      const baseAngle = (k / 5) * Math.PI * 2 + 0.22;

      for (const pairOff of [-0.145, 0.145]) {
        const a = baseAngle + pairOff;
        const rMid = 0.132;
        const spoke = new THREE.BoxGeometry(0.118, 0.019, 0.022);
        // Dish spoke gently outward from hub toward rim
        spoke.rotateY(s * -0.14);
        spoke.rotateZ(a);
        spoke.translate(
          wx + Math.cos(a) * rMid,
          wy + Math.sin(a) * rMid,
          s * (WHEEL_Z + 0.064),
        );
        alloyParts.push(spoke);
      }

      // Chrome hex lug bolt
      const lugAngle = baseAngle;
      const lug = new THREE.CylinderGeometry(0.010, 0.010, 0.020, 6);
      lug.rotateX(Math.PI / 2);
      lug.translate(
        wx + Math.cos(lugAngle) * 0.056,
        wy + Math.sin(lugAngle) * 0.056,
        s * (WHEEL_Z + 0.068),
      );
      chromeParts.push(lug);
    }

    // Rubber valve stem near outer rim
    const valve = new THREE.CylinderGeometry(0.0045, 0.0055, 0.022, 8);
    valve.rotateX(Math.PI / 2);
    valve.translate(wx + 0.174, wy, s * (WHEEL_Z + 0.082));
    trimParts.push(valve);

    // Ventilated steel brake disc rotor behind spokes
    const disc = new THREE.CylinderGeometry(0.154, 0.154, 0.018, 24);
    disc.rotateX(Math.PI / 2);
    disc.translate(wx, wy, s * (WHEEL_Z - 0.018));
    brakeParts.push(disc);

    // Brake caliper gripping the rear/front edge of the rotor
    const calX = wx < 0 ? wx + 0.118 : wx - 0.118;
    addRoundedBox(trimParts, 0.068, 0.125, 0.056, 0.014, 0.006, calX, wy + 0.025, s * (WHEEL_Z - 0.015));
  }
}

function buildCabInterior(
  interiorParts: THREE.BufferGeometry[],
  seatParts: THREE.BufferGeometry[],
  chromeParts: THREE.BufferGeometry[],
  trimParts: THREE.BufferGeometry[],
  panelGapParts: THREE.BufferGeometry[],
): void {
  // Cab floor pan & dark acoustic carpet
  addBox(interiorParts, 1.44, 0.04, 1.72, 1.32, 0.37, 0);
  // Cab headliner
  addBox(interiorParts, 0.78, 0.032, 1.66, 1.00, 1.865, 0);

  // Full bulkhead partition wall behind front seats + dark cargo enclosure so no light leaks
  addBox(interiorParts, 0.05, 1.48, 1.78, 0.62, 1.11, 0);
  addBox(panelGapParts, 0.06, 0.34, 0.68, 0.625, 1.48, 0); // recessed partition mesh window
  addBox(panelGapParts, 3.05, 1.42, 1.66, -0.94, 1.12, 0); // opaque dark cargo interior block

  // Sculpted dashboard : FLAT TOP DECK right at y = 1.185 around x = 1.70..1.94 (dash strobe mounts here!)
  addRoundedBox(interiorParts, 0.34, 0.11, 1.68, 0.022, 0.010, 1.81, 1.130, 0);
  // Level top pad ensuring clean y = 1.185 at x = 1.84 across center/passenger/driver
  addBox(interiorParts, 0.28, 0.016, 1.62, 1.83, 1.178, 0);
  // Lower dash fascia & glovebox knee bolster
  addRoundedBox(interiorParts, 0.30, 0.30, 1.68, 0.022, 0.010, 1.78, 0.94, 0);
  // Defroster vent strip near base of windscreen
  addBox(panelGapParts, 0.036, 0.008, 1.12, 1.925, 1.188, 0);

  // Driver instrument cluster binnacle hood (French LHD = -Z side, tucked cleanly behind x = 1.77)
  addRoundedBox(interiorParts, 0.17, 0.10, 0.38, 0.028, 0.010, 1.70, 1.215, -0.44);
  addBox(panelGapParts, 0.02, 0.085, 0.32, 1.625, 1.205, -0.44, 0, 0, -0.18);
  // Subtle chrome twin dial bezels inside cluster
  for (const dz of [-0.51, -0.37]) {
    const ring = new THREE.TorusGeometry(0.032, 0.004, 8, 18);
    ring.rotateY(Math.PI / 2);
    ring.translate(1.622, 1.205, dz);
    chromeParts.push(ring);
  }

  // Center console stack + infotainment screen recess + French van dash-mounted gear shifter
  addRoundedBox(interiorParts, 0.24, 0.50, 0.34, 0.020, 0.008, 1.68, 0.92, 0.0);
  addBox(panelGapParts, 0.018, 0.14, 0.22, 1.562, 1.07, 0.0, 0, 0, -0.12);
  // HVAC vents left/right/center
  for (const vz of [-0.74, -0.14, 0.14, 0.74]) {
    addBox(panelGapParts, 0.020, 0.072, 0.072, 1.638, 1.09, vz);
  }
  // Dash-mounted gear lever stalk & round shift knob
  addCylinder(chromeParts, 0.007, 0.008, 0.14, 8, 1.53, 0.92, -0.08, 0, 0, -0.58);
  const knob = new THREE.SphereGeometry(0.024, 12, 10);
  knob.translate(1.48, 0.97, -0.08);
  trimParts.push(knob);

  // Steering column shroud, turn/wiper stalks & 3-spoke sculpted steering wheel (-Z French driver side)
  addCylinder(interiorParts, 0.036, 0.044, 0.28, 12, 1.58, 1.08, -0.44, 0, 0, -1.16);
  // Indicator & wiper stalks
  addCylinder(trimParts, 0.006, 0.007, 0.12, 8, 1.51, 1.12, -0.54, 1.38, 0, 0);
  addCylinder(trimParts, 0.006, 0.007, 0.12, 8, 1.51, 1.12, -0.34, -1.38, 0, 0);

  // Steering wheel rim & 3 spokes + central airbag boss
  const wheelXf = new THREE.Matrix4()
    .makeTranslation(1.445, 1.145, -0.44)
    .multiply(new THREE.Matrix4().makeRotationZ(0.38));

  const rim = new THREE.TorusGeometry(0.168, 0.017, 12, 28);
  rim.rotateY(Math.PI / 2);
  rim.applyMatrix4(wheelXf);
  trimParts.push(rim);

  const hub = new THREE.CylinderGeometry(0.056, 0.062, 0.044, 16);
  hub.rotateZ(Math.PI / 2);
  hub.applyMatrix4(wheelXf);
  interiorParts.push(hub);

  for (const sa of [Math.PI * 0.5, -0.22, Math.PI + 0.22]) {
    const spoke = new THREE.BoxGeometry(0.022, 0.028, 0.125);
    spoke.rotateX(sa);
    spoke.translate(0, -Math.sin(sa) * 0.088, Math.cos(sa) * 0.088);
    spoke.applyMatrix4(wheelXf);
    interiorParts.push(spoke);
  }

  // Foot pedals (accelerator, brake, clutch)
  for (const pz of [-0.32, -0.44, -0.56]) {
    addBox(trimParts, 0.018, 0.075, 0.042, 1.72, 0.52, pz, 0, 0, -0.32);
  }

  // Helper to build a realistic contoured van seat with bolsters & chrome headrest rods
  const addContouredSeat = (
    cz: number,
    width: number,
    headrestOffsets: number[],
  ): void => {
    // Metal pedestal base
    addBox(interiorParts, 0.44, 0.28, width * 0.88, 1.04, 0.53, cz);
    // Sculpted seat cushion
    addRoundedBox(seatParts, 0.48, 0.11, width, 0.032, 0.014, 1.06, 0.725, cz);
    // Side thigh bolsters
    for (const bs of [-1, 1] as const) {
      addRoundedBox(seatParts, 0.46, 0.055, 0.085, 0.020, 0.010, 1.06, 0.775, cz + bs * (width * 0.5 - 0.042));
    }
    // Reclined backrest + lateral lumbar bolsters
    addRoundedBox(seatParts, 0.105, 0.62, width * 0.96, 0.034, 0.016, 0.82, 1.08, cz, 0, 0, 0.14);
    for (const bs of [-1, 1] as const) {
      addRoundedBox(
        seatParts,
        0.12,
        0.54,
        0.082,
        0.024,
        0.012,
        0.845,
        1.07,
        cz + bs * (width * 0.48 - 0.04),
        0,
        0,
        0.14,
      );
    }
    // Headrests with twin chrome support posts
    for (const hz of headrestOffsets) {
      for (const rz of [-0.048, 0.048]) {
        addCylinder(chromeParts, 0.0055, 0.0055, 0.12, 8, 0.775, 1.41, cz + hz + rz, 0, 0, 0.12);
      }
      addRoundedBox(seatParts, 0.085, 0.185, 0.215, 0.035, 0.018, 0.768, 1.515, cz + hz, 0, 0, 0.08);
    }
  };

  // Driver seat (-Z) with inboard folding armrest
  addContouredSeat(-0.44, 0.50, [0]);
  addRoundedBox(seatParts, 0.30, 0.055, 0.062, 0.018, 0.008, 0.98, 0.99, -0.17);
  // Dual front passenger bench (+Z)
  addContouredSeat(0.30, 0.88, [-0.20, 0.22]);

  // Interior door cards with armrests
  for (const s of [-1, 1] as const) {
    addBox(interiorParts, 1.06, 0.66, 0.045, 1.24, 0.82, s * 0.88);
    addRoundedBox(trimParts, 0.46, 0.055, 0.068, 0.014, 0.006, 1.18, 0.95, s * 0.84);
  }

  // Interior rear-view mirror & folded sun visors
  addRoundedBox(trimParts, 0.024, 0.058, 0.205, 0.012, 0.004, 1.49, 1.72, 0);
  addCylinder(trimParts, 0.007, 0.007, 0.10, 8, 1.465, 1.78, 0, 0, 0, 0.36);
  for (const vz of [-0.42, 0.42]) {
    addRoundedBox(interiorParts, 0.018, 0.13, 0.38, 0.014, 0.005, 1.38, 1.81, vz, 0, 0, 0.72);
  }
}

function createPlateTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext("2d");

  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 0, 128);
    grad.addColorStop(0, "#e4e8ec");
    grad.addColorStop(0.48, "#f3f5f8");
    grad.addColorStop(1, "#c8cfd6");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 128);

    // Subtle dark outer frame
    ctx.strokeStyle = "#16191e";
    ctx.lineWidth = 6;
    ctx.strokeRect(3, 3, 506, 122);

    // Left EU blue band
    ctx.fillStyle = "#003399";
    ctx.fillRect(6, 6, 58, 116);

    // 12 yellow EU stars in a circle
    ctx.fillStyle = "#ffcc00";
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(35 + Math.cos(a) * 14.5, 40 + Math.sin(a) * 14.5, 2.3, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 36px Arial, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("F", 35, 95);

    // Right French department blue band (75 - Paris / Île-de-France)
    ctx.fillStyle = "#003399";
    ctx.fillRect(448, 6, 58, 116);
    // Stylized regional logo box
    ctx.fillStyle = "#f2f5fa";
    ctx.fillRect(458, 18, 38, 34);
    ctx.fillStyle = "#c8102e";
    ctx.beginPath();
    ctx.arc(477, 35, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#003399";
    ctx.fillRect(462, 33, 30, 4);

    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 31px Arial, sans-serif";
    ctx.fillText("75", 477, 92);

    // French SIV registration number: GK-582-ZR
    ctx.fillStyle = "#0d1014";
    ctx.font = "bold 68px Arial, Helvetica, sans-serif";
    ctx.fillText("GK-582-ZR", 256, 68);

    // Subtle mounting rivets
    ctx.fillStyle = "#7a828c";
    ctx.beginPath();
    ctx.arc(92, 64, 3.5, 0, Math.PI * 2);
    ctx.arc(420, 64, 3.5, 0, Math.PI * 2);
    ctx.fill();

    // Subtle damp road grime gradient along lower edge
    const grime = ctx.createLinearGradient(0, 74, 0, 128);
    grime.addColorStop(0, "rgba(18, 22, 28, 0)");
    grime.addColorStop(1, "rgba(18, 22, 28, 0.24)");
    ctx.fillStyle = grime;
    ctx.fillRect(0, 74, 512, 54);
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
    // Base slightly damp paint roughness modulator (~0.82 so base roughness 0.35 modulates around ~0.29..0.38)
    ctx.fillStyle = "#d2d2d2";
    ctx.fillRect(0, 0, 256, 256);

    let seed = 9187;
    const rand = (): number => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    // Subtle damp water-run streaks (darker = glossier wet film)
    for (let i = 0; i < 120; i++) {
      const x = rand() * 256;
      const y = rand() * 256;
      const h = 18 + rand() * 84;
      const w = 1 + rand() * 2.5;
      const v = Math.floor(156 + rand() * 54);
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(x, y, w, h);
    }

    // Fine wet raindrop beads
    for (let i = 0; i < 360; i++) {
      const x = rand() * 256;
      const y = rand() * 256;
      const r = 0.7 + rand() * 2.2;
      const v = Math.floor(132 + rand() * 98);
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
  bump: THREE.CanvasTexture;
} {
  // LatheGeometry UVs: u = circumference (0..1), v = profile across sidewall -> tread -> sidewall
  const size = 512;
  const aCanvas = document.createElement("canvas");
  aCanvas.width = size;
  aCanvas.height = size;
  const aCtx = aCanvas.getContext("2d");

  const rCanvas = document.createElement("canvas");
  rCanvas.width = size;
  rCanvas.height = size;
  const rCtx = rCanvas.getContext("2d");

  const bCanvas = document.createElement("canvas");
  bCanvas.width = size;
  bCanvas.height = size;
  const bCtx = bCanvas.getContext("2d");

  if (aCtx && rCtx && bCtx) {
    // Charcoal vulcanized rubber base
    aCtx.fillStyle = "#1a1d22";
    aCtx.fillRect(0, 0, size, size);
    rCtx.fillStyle = "#bcbcbc";
    rCtx.fillRect(0, 0, size, size);
    bCtx.fillStyle = "#808080";
    bCtx.fillRect(0, 0, size, size);

    // Wet tread contact band (v ~ 168..344)
    aCtx.fillStyle = "#121417";
    aCtx.fillRect(0, 168, size, 176);
    rCtx.fillStyle = "#7a7a7a";
    rCtx.fillRect(0, 168, size, 176);
    bCtx.fillStyle = "#9e9e9e";
    bCtx.fillRect(0, 168, size, 176);

    // 4 deep circumferential rain drainage grooves
    for (const gy of [200, 236, 270, 306]) {
      aCtx.fillStyle = "#07080a";
      aCtx.fillRect(0, gy, size, 10);
      rCtx.fillStyle = "#dedede";
      rCtx.fillRect(0, gy, size, 10);
      bCtx.fillStyle = "#202020";
      bCtx.fillRect(0, gy, size, 10);
    }

    // Angled shoulder blocks & interlocking center tread sipes
    for (let x = 0; x < size; x += 20) {
      aCtx.fillStyle = "#0a0c0e";
      bCtx.fillStyle = "#343434";
      // Shoulder sipes
      aCtx.fillRect(x, 168, 5, 34);
      bCtx.fillRect(x, 168, 5, 34);
      aCtx.fillRect(x + 9, 314, 5, 34);
      bCtx.fillRect(x + 9, 314, 5, 34);
      // Center rib notches
      aCtx.fillRect(x + 4, 212, 4, 22);
      bCtx.fillRect(x + 4, 212, 4, 22);
      aCtx.fillRect(x + 12, 248, 4, 20);
      bCtx.fillRect(x + 12, 248, 4, 20);
      aCtx.fillRect(x + 6, 282, 4, 22);
      bCtx.fillRect(x + 6, 282, 4, 22);
    }

    // Sidewall concentric moulding rings & rim-protector rib
    for (const sy of [34, 62, 128, 152, 360, 384, 450, 478]) {
      aCtx.fillStyle = "#262b32";
      aCtx.fillRect(0, sy, size, 4);
      rCtx.fillStyle = "#969696";
      rCtx.fillRect(0, sy, size, 4);
      bCtx.fillStyle = "#b8b8b8";
      bCtx.fillRect(0, sy, size, 4);
    }

    // Commercial tyre shoulder buttress lugs on both sidewalls
    for (let x = 0; x < size; x += 24) {
      aCtx.fillStyle = "#22262d";
      aCtx.fillRect(x, 134, 12, 16);
      aCtx.fillRect(x, 362, 12, 16);
      bCtx.fillStyle = "#b6b6b6";
      bCtx.fillRect(x, 134, 12, 16);
      bCtx.fillRect(x, 362, 12, 16);
    }

    // Moulded sidewall markings & sizing text (visible in close-up)
    const drawSidewallText = (yPos: number, flip: boolean): void => {
      aCtx.save();
      bCtx.save();
      aCtx.translate(0, yPos);
      bCtx.translate(0, yPos);
      if (flip) {
        aCtx.scale(1, -1);
        bCtx.scale(1, -1);
      }
      const label = "CARGO PRO   215/65 R16C 109/107T   RADIAL TUBELESS";
      aCtx.font = "bold 17px Arial, sans-serif";
      bCtx.font = "bold 17px Arial, sans-serif";
      aCtx.fillStyle = "#313740";
      bCtx.fillStyle = "#d0d0d0";
      aCtx.textBaseline = "middle";
      bCtx.textBaseline = "middle";
      aCtx.fillText(label, 18, 0);
      bCtx.fillText(label, 18, 0);
      aCtx.restore();
      bCtx.restore();
    };
    drawSidewallText(95, false);
    drawSidewallText(417, true);
  }

  const albedo = new THREE.CanvasTexture(aCanvas);
  albedo.colorSpace = THREE.SRGBColorSpace;
  albedo.wrapS = THREE.RepeatWrapping;
  albedo.wrapT = THREE.ClampToEdgeWrapping;
  albedo.anisotropy = 4;
  albedo.needsUpdate = true;

  const roughness = new THREE.CanvasTexture(rCanvas);
  roughness.wrapS = THREE.RepeatWrapping;
  roughness.wrapT = THREE.ClampToEdgeWrapping;
  roughness.needsUpdate = true;

  const bump = new THREE.CanvasTexture(bCanvas);
  bump.wrapS = THREE.RepeatWrapping;
  bump.wrapT = THREE.ClampToEdgeWrapping;
  bump.needsUpdate = true;

  return { albedo, roughness, bump };
}

export function UnmarkedPoliceVan(props: ThreeElements["group"]) {
  const assets = useMemo(() => {
    const plateTex = createPlateTexture();
    const wetRoughTex = createWetRoughnessTexture();
    const tyreTex = createTyreTextures();

    const bodyPaintParts: THREE.BufferGeometry[] = [];
    const trimParts: THREE.BufferGeometry[] = [];
    const roofRailParts: THREE.BufferGeometry[] = [];
    const panelGapParts: THREE.BufferGeometry[] = [];
    const chromeParts: THREE.BufferGeometry[] = [];
    const alloyWheelParts: THREE.BufferGeometry[] = [];
    const brakeDiscParts: THREE.BufferGeometry[] = [];
    const tyreParts: THREE.BufferGeometry[] = [];
    const interiorParts: THREE.BufferGeometry[] = [];
    const interiorSeatParts: THREE.BufferGeometry[] = [];
    const plateParts: THREE.BufferGeometry[] = [];
    const glassPrivacyParts: THREE.BufferGeometry[] = [];
    const glassCabParts: THREE.BufferGeometry[] = [];
    const lensClearParts: THREE.BufferGeometry[] = [];
    const amberParts: THREE.BufferGeometry[] = [];
    const brakeRedParts: THREE.BufferGeometry[] = [];
    const plateLampParts: THREE.BufferGeometry[] = [];
    const headlightLParts: THREE.BufferGeometry[] = [];
    const headlightRParts: THREE.BufferGeometry[] = [];
    const taillightLParts: THREE.BufferGeometry[] = [];
    const taillightRParts: THREE.BufferGeometry[] = [];

    // 1. Curvilinear lofted body shell, recessed windscreen & side windows
    buildBodyShell(bodyPaintParts, trimParts, panelGapParts, glassCabParts, glassPrivacyParts);

    // 2. Sculpted front bumper, lower air dam, fog lamps & front radiator grille (centre x=2.57, y=0.795)
    buildCurvedBumperBar(trimParts, 2.596, 2.41, 0.905, 0.275, 0.615, 0.22, true, 20);
    // Lower matte chin spoiler lip
    buildCurvedBumperBar(trimParts, 2.605, 2.45, 0.80, 0.225, 0.285, 0.14, true, 16);
    // Front bumper side corner extensions back to front wheel arches
    for (const s of [-1, 1] as const) {
      addRoundedBox(trimParts, 0.44, 0.31, 0.12, 0.022, 0.010, 2.24, 0.44, s * 0.90, 0, s * -0.17, 0);
      // Lower bumper sculpted fog-lamp pod + chrome trim ring + clear lens
      addCylinder(panelGapParts, 0.056, 0.062, 0.045, 16, 2.515, 0.40, s * 0.695, 0, s * -0.22, Math.PI / 2);
      const fogBezel = new THREE.TorusGeometry(0.050, 0.008, 10, 20);
      fogBezel.rotateY(Math.PI / 2 + s * -0.22);
      fogBezel.translate(2.536, 0.40, s * 0.695);
      chromeParts.push(fogBezel);
      addCylinder(chromeParts, 0.042, 0.032, 0.018, 16, 2.525, 0.40, s * 0.695, 0, s * -0.22, Math.PI / 2);
      addCylinder(lensClearParts, 0.045, 0.045, 0.008, 16, 2.538, 0.40, s * 0.695, 0, s * -0.22, Math.PI / 2);
      // Front mudflaps
      addBox(trimParts, 0.018, 0.17, 0.23, 1.19, 0.22, s * 0.855);
    }

    // Lower bumper intake grille + horizontal slats
    buildCurvedBumperBar(panelGapParts, 2.592, 2.545, 0.56, 0.295, 0.415, 0.05, true, 12);
    for (const ly of [0.325, 0.360, 0.392]) {
      buildCurvedBumperBar(trimParts, 2.602, 2.555, 0.55, ly - 0.007, ly + 0.007, 0.024, true, 12);
    }

    // Front parking sensor dots & tow eye cover
    for (const sz of [-0.62, -0.32, 0.32, 0.62]) {
      const sx = 2.602 - 0.075 * (sz / 0.85) * (sz / 0.85);
      addCylinder(panelGapParts, 0.010, 0.010, 0.008, 10, sx, 0.50, sz, 0, 0, Math.PI / 2);
    }
    addBox(panelGapParts, 0.008, 0.052, 0.052, 2.578, 0.51, 0.48, 0, -0.18, 0);

    // Front radiator grille (centred right at x=2.57, y=0.795, curved to nose contour, no logo)
    buildCurvedBumperBar(panelGapParts, 2.542, 2.482, 0.555, 0.670, 0.920, 0.055, true, 14);
    // Outer upper & lower grille surround bezels
    buildCurvedBumperBar(trimParts, 2.572, 2.512, 0.57, 0.908, 0.930, 0.036, true, 14);
    buildCurvedBumperBar(trimParts, 2.572, 2.512, 0.57, 0.660, 0.682, 0.036, true, 14);
    // Horizontal sculpted slats across grille face
    for (const gy of [0.712, 0.754, 0.795, 0.838, 0.878]) {
      buildCurvedBumperBar(trimParts, 2.570, 2.510, 0.545, gy - 0.008, gy + 0.008, 0.026, true, 14);
    }
    // Subtle dark-chrome upper grille accent strip bridging the headlights
    buildCurvedBumperBar(chromeParts, 2.575, 2.515, 0.565, 0.888, 0.904, 0.016, true, 14);
    // Vertical grille support ribs
    for (const gz of [-0.46, -0.22, 0, 0.22, 0.46]) {
      const gx = 2.556 - 0.058 * (gz / 0.56) * (gz / 0.56);
      addBox(trimParts, 0.026, 0.24, 0.014, gx, 0.795, gz);
    }

    // 3. Rear sculpted bumper, loading step tread, reflectors, parking sensors & exhaust
    buildCurvedBumperBar(trimParts, -2.592, -2.50, 0.92, 0.27, 0.525, 0.20, false, 18);
    // Non-slip textured rear loading step pad
    addRoundedBox(panelGapParts, 0.11, 0.018, 1.34, 0.012, 0.004, -2.548, 0.530, 0);
    for (const s of [-1, 1] as const) {
      addRoundedBox(trimParts, 0.48, 0.255, 0.115, 0.020, 0.008, -2.26, 0.40, s * 0.915, 0, s * 0.09, 0);
      // Rear mudflaps
      addBox(trimParts, 0.018, 0.18, 0.24, -1.99, 0.22, s * 0.855);
      // Rear bumper recessed red reflectors
      addRoundedBox(brakeRedParts, 0.018, 0.036, 0.165, 0.008, 0.003, -2.575, 0.405, s * 0.71, 0, s * 0.12, 0);
    }
    for (const sz of [-0.58, -0.22, 0.22, 0.58]) {
      const sx = -2.594 + 0.038 * (sz / 0.85) * (sz / 0.85);
      addCylinder(panelGapParts, 0.010, 0.010, 0.008, 10, sx, 0.42, sz, 0, 0, Math.PI / 2);
    }

    // Underbody chassis pan, rear axle beam & exhaust tailpipe with chrome tip
    addBox(panelGapParts, 4.54, 0.08, 1.40, -0.02, 0.265, 0);
    addCylinder(panelGapParts, 0.034, 0.034, 1.56, 10, REAR_AXLE_X, 0.30, 0, Math.PI / 2, 0, 0);
    addCylinder(trimParts, 0.028, 0.028, 0.42, 12, -2.36, 0.23, -0.62, 0, 0, Math.PI / 2);
    addCylinder(chromeParts, 0.032, 0.030, 0.10, 14, -2.56, 0.23, -0.62, 0, 0, Math.PI / 2, true);

    // 4. Wheel arch plastic cladding flares, lower rocker sill cladding & body-side rub strips
    for (const ax of [REAR_AXLE_X, FRONT_AXLE_X]) {
      for (const s of [-1, 1] as const) {
        buildWheelArchFlare(trimParts, panelGapParts, ax, s);
      }
    }
    for (const s of [-1, 1] as const) {
      // Lower rocker sill plastic cladding connecting front & rear arches
      addRoundedBox(trimParts, 2.38, 0.115, 0.052, 0.016, 0.008, 0.03, 0.325, s * 0.958);
      // Segmented mid-lower protective side rub moldings
      addRoundedBox(trimParts, 0.52, 0.145, 0.026, 0.014, 0.006, -2.23, 0.535, s * 0.974);
      addRoundedBox(trimParts, 0.66, 0.145, 0.026, 0.014, 0.006, -0.82, 0.535, s * 0.974);
      addRoundedBox(trimParts, 1.07, 0.145, 0.026, 0.014, 0.006, 0.09, 0.535, s * 0.974);
      addRoundedBox(trimParts, 0.52, 0.145, 0.026, 0.014, 0.006, 0.94, 0.535, s * 0.974);
    }

    // 5. Crisp panel gaps (shut-lines), sliding side door with rail (+Z), door handles & fuel flap (-Z)
    // Sliding side door (+Z) full perimeter shut-line gap
    addBox(panelGapParts, 0.010, 1.46, 0.012, DOOR_X_MIN, 1.09, 0.968);
    addBox(panelGapParts, 0.010, 1.46, 0.012, DOOR_X_MAX, 1.09, 0.968);
    addBox(panelGapParts, 1.10, 0.010, 0.012, 0.09, 1.825, 0.896);
    addBox(panelGapParts, 1.10, 0.010, 0.012, 0.09, 0.365, 0.962);

    // Recessed horizontal sliding door rail on +Z rear quarter panel (y = 1.07, below rear window)
    addBox(panelGapParts, 1.84, 0.044, 0.024, -1.39, 1.072, 0.968);
    addBox(trimParts, 1.86, 0.014, 0.024, -1.39, 1.098, 0.973); // upper rail lip
    addBox(trimParts, 1.86, 0.014, 0.024, -1.39, 1.046, 0.973); // lower rail lip
    addBox(roofRailParts, 1.80, 0.016, 0.016, -1.39, 1.072, 0.974); // metallic track bar
    addRoundedBox(trimParts, 0.045, 0.042, 0.028, 0.008, 0.004, -2.31, 1.072, 0.974); // rear rubber end stop
    addRoundedBox(trimParts, 0.068, 0.040, 0.030, 0.008, 0.004, -0.49, 1.072, 0.978); // sliding door roller hinge carriage

    // Sliding door exterior flush pull handle & finger bowl (+Z)
    addRoundedBox(panelGapParts, 0.145, 0.068, 0.016, 0.016, 0.004, 0.49, 1.035, 0.975);
    addRoundedBox(trimParts, 0.125, 0.032, 0.036, 0.010, 0.006, 0.49, 1.035, 0.990);

    // Left (-Z) C-pillar vertical panel seam + fuel filler flap door behind B-pillar
    addBox(panelGapParts, 0.010, 1.46, 0.012, DOOR_X_MIN, 1.09, -0.968);
    addBox(panelGapParts, 0.165, 0.185, 0.008, 0.48, 0.87, -0.974);
    addRoundedBox(bodyPaintParts, 0.152, 0.172, 0.010, 0.018, 0.003, 0.48, 0.87, -0.976);

    // Front cab door shut-lines & ergonomic pull handles on both sides
    for (const s of [-1, 1] as const) {
      addBox(panelGapParts, 0.010, 1.46, 0.012, 0.66, 1.09, s * 0.968); // B-pillar vertical gap
      addBox(panelGapParts, 0.010, 0.56, 0.012, 1.78, 1.02, s * 0.955); // front fender door seam
      addBox(panelGapParts, 0.010, 0.40, 0.012, 1.22, 0.56, s * 0.962); // lower front fender seam
      // Door pull handle with recessed bowl & key cylinder
      addRoundedBox(panelGapParts, 0.15, 0.068, 0.016, 0.016, 0.004, 0.83, 1.035, s * 0.975);
      addRoundedBox(trimParts, 0.128, 0.032, 0.036, 0.010, 0.006, 0.83, 1.035, s * 0.990);
      addCylinder(chromeParts, 0.008, 0.008, 0.010, 10, 0.768, 1.035, s * 0.985, Math.PI / 2, 0, 0);
    }

    // Bonnet perimeter shut-line seams
    for (const s of [-1, 1] as const) {
      addTube(
        panelGapParts,
        [
          [1.98, 1.235, s * 0.80],
          [2.18, 1.168, s * 0.77],
          [2.38, 1.062, s * 0.72],
          [2.51, 0.962, s * 0.62],
        ],
        0.0045,
        12,
        5,
      );
    }
    addTube(
      panelGapParts,
      [
        [2.51, 0.960, -0.62],
        [2.548, 0.952, -0.30],
        [2.562, 0.948, 0],
        [2.548, 0.952, 0.30],
        [2.51, 0.960, 0.62],
      ],
      0.005,
      14,
      5,
    );

    // 6. Rear twin barn doors: seams, 4 heavy-duty external hinges, tinted windows, handle, plate brow, wiper, 3rd brake light
    addBox(panelGapParts, 0.014, 1.34, 0.012, -2.570, 1.20, 0); // center 50/50 split seam
    addBox(panelGapParts, 0.014, 0.012, 1.56, -2.558, 1.855, 0); // top header seam
    addBox(panelGapParts, 0.014, 0.012, 1.56, -2.568, 0.545, 0); // lower door seam
    for (const s of [-1, 1] as const) {
      addBox(panelGapParts, 0.014, 1.32, 0.012, -2.546, 1.20, s * 0.785); // outer door seam

      // Heavy-duty 270-degree articulated external barn-door hinges (upper & lower per door)
      for (const hy of [0.76, 1.62]) {
        addRoundedBox(trimParts, 0.044, 0.068, 0.072, 0.010, 0.004, -2.538, hy, s * 0.805);
        addRoundedBox(trimParts, 0.022, 0.056, 0.052, 0.008, 0.003, -2.558, hy, s * 0.768);
        addCylinder(trimParts, 0.016, 0.016, 0.088, 12, -2.565, hy, s * 0.822);
        addCylinder(chromeParts, 0.009, 0.009, 0.094, 10, -2.565, hy, s * 0.822);
      }

      // Rounded-corner tinted rear barn-door windows + rubber surround gaskets
      addRoundedBox(trimParts, 0.020, 0.58, 0.63, 0.048, 0.006, -2.558, 1.50, s * 0.39, 0, s * 0.04, 0);
      addRoundedBox(glassPrivacyParts, 0.018, 0.515, 0.565, 0.038, 0.004, -2.564, 1.50, s * 0.39, 0, s * 0.04, 0);
    }

    // Vertical ergonomic grab handle & keyhole on right rear door (+Z)
    addRoundedBox(panelGapParts, 0.016, 0.18, 0.054, 0.012, 0.004, -2.570, 1.03, 0.11);
    addRoundedBox(trimParts, 0.036, 0.145, 0.034, 0.010, 0.006, -2.586, 1.03, 0.11);
    addCylinder(chromeParts, 0.009, 0.009, 0.010, 10, -2.575, 0.92, 0.11, 0, 0, Math.PI / 2);

    // Rear license plate plinth, overhanging lamp brow & plate lamp emitter on left rear door (-Z)
    addRoundedBox(trimParts, 0.044, 0.028, 0.34, 0.008, 0.004, -2.576, 0.775, -0.37);
    addBox(plateLampParts, 0.016, 0.010, 0.18, -2.578, 0.760, -0.37);

    // Rear wiper on left barn door
    addCylinder(trimParts, 0.014, 0.016, 0.024, 10, -2.574, 1.185, -0.36, 0, 0, Math.PI / 2);
    addBox(trimParts, 0.014, 0.016, 0.32, -2.582, 1.245, -0.22, -0.34, 0, 0);

    // High-mount 3rd LED brake light above rear barn doors
    addRoundedBox(trimParts, 0.036, 0.044, 0.32, 0.010, 0.004, -2.525, 1.908, 0);
    addRoundedBox(brakeRedParts, 0.022, 0.024, 0.27, 0.006, 0.002, -2.542, 1.908, 0);

    // 7. Detailed headlights (projector + chrome reflector + DRL) & vertical LED tail lights
    // Required named meshes: headlight-L (-Z), headlight-R (+Z), taillight-L (-Z), taillight-R (+Z)
    buildHeadlightAssembly(-1, trimParts, chromeParts, headlightLParts, amberParts, lensClearParts);
    buildHeadlightAssembly(1, trimParts, chromeParts, headlightRParts, amberParts, lensClearParts);
    buildTaillightAssembly(-1, trimParts, chromeParts, taillightLParts, amberParts, lensClearParts);
    buildTaillightAssembly(1, trimParts, chromeParts, taillightRParts, amberParts, lensClearParts);

    // 8. Sculpted door mirrors on twin stalks (left & right)
    buildDoorMirror(-1, trimParts, chromeParts, amberParts);
    buildDoorMirror(1, trimParts, chromeParts, amberParts);

    // 9. Windscreen slatted cowl vent panel & twin curved aero wipers
    addRoundedBox(trimParts, 0.095, 0.028, 1.66, 0.014, 0.006, 2.005, 1.236, 0, 0, 0, -0.18);
    for (const wz of [-0.42, 0.16]) {
      // Washer nozzle
      addBox(trimParts, 0.024, 0.012, 0.018, 2.03, 1.244, wz + 0.04);
      // Wiper pivot cap
      addCylinder(trimParts, 0.014, 0.016, 0.020, 10, 1.995, 1.250, wz, 0, 0, -0.45);
      // Articulated wiper arm
      addTube(
        trimParts,
        [
          [1.992, 1.255, wz],
          [1.962, 1.288, wz + 0.18],
          [1.944, 1.306, wz + 0.34],
        ],
        0.0075,
        8,
        6,
      );
      // Aero-blade rubber strip hugging windscreen lower arc
      addTube(
        trimParts,
        [
          [1.964, 1.278, wz + 0.08],
          [1.946, 1.300, wz + 0.32],
          [1.930, 1.316, wz + 0.56],
        ],
        0.007,
        10,
        6,
      );
    }

    // 10. Low-profile longitudinal roof rails (z = ±0.74, keeping cab roof center near x=1.04 clear for beacon!)
    for (const s of [-1, 1] as const) {
      const rz = s * 0.745;
      // Aerodynamic longitudinal rail bar
      addTube(
        roofRailParts,
        [
          [-2.24, 1.958, rz],
          [-2.14, 2.012, rz],
          [-0.66, 2.015, rz],
          [0.84, 2.006, rz],
          [0.95, 1.952, rz],
        ],
        0.016,
        24,
        10,
      );
      // Sculpted stanchion mounting feet sitting in roof ditch
      for (const [fx, fy] of [
        [-2.22, 1.965],
        [-0.66, 1.978],
        [0.92, 1.960],
      ] as Array<[number, number]>) {
        addRoundedBox(trimParts, 0.115, 0.052, 0.044, 0.014, 0.006, fx, fy, rz);
      }
    }
    // Subtle rear roof unmarked radio antenna (well aft of cab beacon zone)
    addCylinder(trimParts, 0.014, 0.020, 0.018, 12, -2.18, 1.970, 0);
    addCylinder(trimParts, 0.003, 0.006, 0.22, 8, -2.23, 2.065, 0, 0, 0, 0.44);

    // 11. French SIV license plates 'GK-582-ZR' (front bumper & rear left barn door)
    const frontPlate = new THREE.PlaneGeometry(0.52, 0.11);
    frontPlate.rotateY(Math.PI / 2);
    frontPlate.translate(2.612, 0.47, 0);
    plateParts.push(frontPlate);
    addRoundedBox(trimParts, 0.014, 0.126, 0.542, 0.008, 0.003, 2.602, 0.47, 0);

    const rearPlate = new THREE.PlaneGeometry(0.52, 0.11);
    rearPlate.rotateY(-Math.PI / 2);
    rearPlate.translate(-2.578, 0.69, -0.37);
    plateParts.push(rearPlate);
    addRoundedBox(trimParts, 0.012, 0.124, 0.540, 0.008, 0.003, -2.569, 0.69, -0.37);

    // 12. Four realistic 16-inch alloy wheels, brake discs & detailed sidewall tyres
    buildWheels(tyreParts, alloyWheelParts, chromeParts, brakeDiscParts, trimParts);

    // 13. Visible dark cab interior (dashboard with flat y~1.185 top at x~1.84, steering wheel, seats)
    buildCabInterior(interiorParts, interiorSeatParts, chromeParts, trimParts, panelGapParts);

    const geometries = {
      bodyPaint: mergeParts(bodyPaintParts),
      trim: mergeParts(trimParts),
      roofRail: mergeParts(roofRailParts),
      panelGap: mergeParts(panelGapParts),
      chrome: mergeParts(chromeParts),
      alloyWheel: mergeParts(alloyWheelParts),
      brakeDisc: mergeParts(brakeDiscParts),
      tyre: mergeParts(tyreParts),
      interior: mergeParts(interiorParts),
      interiorSeat: mergeParts(interiorSeatParts),
      plate: mergeParts(plateParts),
      glassPrivacy: mergeParts(glassPrivacyParts),
      glassCab: mergeParts(glassCabParts),
      lensClear: mergeParts(lensClearParts),
      amber: mergeParts(amberParts),
      brakeRed: mergeParts(brakeRedParts),
      plateLamp: mergeParts(plateLampParts),
      headlightL: mergeParts(headlightLParts),
      headlightR: mergeParts(headlightRParts),
      taillightL: mergeParts(taillightLParts),
      taillightR: mergeParts(taillightRParts),
    };

    const makeHeadlightMaterial = (): THREE.MeshStandardMaterial =>
      new THREE.MeshStandardMaterial({
        color: "#fff8ec",
        emissive: "#fff3dc",
        emissiveIntensity: 1.5,
        metalness: 0.12,
        roughness: 0.12,
      });

    const makeTaillightMaterial = (): THREE.MeshStandardMaterial =>
      new THREE.MeshStandardMaterial({
        color: "#5c0a08",
        emissive: "#ff2a1a",
        emissiveIntensity: 1.2,
        metalness: 0.14,
        roughness: 0.14,
      });

    const materials = {
      bodyPaint: new THREE.MeshPhysicalMaterial({
        color: "#2b2f36",
        metalness: 0.56,
        roughness: 0.35,
        roughnessMap: wetRoughTex,
        clearcoat: 0.88,
        clearcoatRoughness: 0.12,
        reflectivity: 0.9,
      }),
      trim: new THREE.MeshStandardMaterial({
        color: "#171a20",
        metalness: 0.08,
        roughness: 0.50,
        roughnessMap: wetRoughTex,
      }),
      roofRail: new THREE.MeshStandardMaterial({
        color: "#262b33",
        metalness: 0.72,
        roughness: 0.30,
      }),
      panelGap: new THREE.MeshStandardMaterial({
        color: "#090b0e",
        metalness: 0.04,
        roughness: 0.92,
      }),
      chrome: new THREE.MeshStandardMaterial({
        color: "#d6dee6",
        metalness: 0.94,
        roughness: 0.12,
      }),
      alloyWheel: new THREE.MeshStandardMaterial({
        color: "#9aa3ae",
        metalness: 0.78,
        roughness: 0.26,
      }),
      brakeDisc: new THREE.MeshStandardMaterial({
        color: "#6b727c",
        metalness: 0.82,
        roughness: 0.38,
      }),
      tyre: new THREE.MeshStandardMaterial({
        color: "#c6cbd2",
        map: tyreTex.albedo,
        roughnessMap: tyreTex.roughness,
        bumpMap: tyreTex.bump,
        bumpScale: 0.008,
        metalness: 0.04,
        roughness: 0.62,
      }),
      interior: new THREE.MeshStandardMaterial({
        color: "#191d23",
        metalness: 0.08,
        roughness: 0.78,
      }),
      interiorSeat: new THREE.MeshStandardMaterial({
        color: "#242931",
        metalness: 0.04,
        roughness: 0.88,
      }),
      plate: new THREE.MeshStandardMaterial({
        map: plateTex,
        metalness: 0.12,
        roughness: 0.24,
      }),
      glassPrivacy: new THREE.MeshPhysicalMaterial({
        color: "#0a0f16",
        metalness: 0.20,
        roughness: 0.06,
        clearcoat: 1.0,
        clearcoatRoughness: 0.05,
        reflectivity: 0.95,
      }),
      glassCab: new THREE.MeshPhysicalMaterial({
        color: "#111b25",
        metalness: 0.12,
        roughness: 0.05,
        clearcoat: 1.0,
        clearcoatRoughness: 0.05,
        transparent: true,
        opacity: 0.38,
        depthWrite: false,
      }),
      lensClear: new THREE.MeshPhysicalMaterial({
        color: "#dce6f2",
        metalness: 0.08,
        roughness: 0.04,
        clearcoat: 1.0,
        clearcoatRoughness: 0.04,
        transparent: true,
        opacity: 0.18,
        depthWrite: false,
      }),
      amber: new THREE.MeshStandardMaterial({
        color: "#804008",
        emissive: "#d96c0a",
        emissiveIntensity: 0.18,
        metalness: 0.12,
        roughness: 0.18,
      }),
      brakeRed: new THREE.MeshStandardMaterial({
        color: "#6b0b0b",
        emissive: "#d41c14",
        emissiveIntensity: 0.35,
        metalness: 0.14,
        roughness: 0.18,
      }),
      plateLamp: new THREE.MeshStandardMaterial({
        color: "#eef2f8",
        emissive: "#fff4e0",
        emissiveIntensity: 0.55,
        metalness: 0.05,
        roughness: 0.22,
      }),
      headlightL: makeHeadlightMaterial(),
      headlightR: makeHeadlightMaterial(),
      taillightL: makeTaillightMaterial(),
      taillightR: makeTaillightMaterial(),
    };

    const textures = [
      plateTex,
      wetRoughTex,
      tyreTex.albedo,
      tyreTex.roughness,
      tyreTex.bump,
    ];

    return { geometries, materials, textures };
  }, []);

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
      <mesh geometry={assets.geometries.bodyPaint} material={assets.materials.bodyPaint} />
      <mesh geometry={assets.geometries.trim} material={assets.materials.trim} />
      <mesh geometry={assets.geometries.roofRail} material={assets.materials.roofRail} />
      <mesh geometry={assets.geometries.panelGap} material={assets.materials.panelGap} />
      <mesh geometry={assets.geometries.chrome} material={assets.materials.chrome} />
      <mesh geometry={assets.geometries.alloyWheel} material={assets.materials.alloyWheel} />
      <mesh geometry={assets.geometries.brakeDisc} material={assets.materials.brakeDisc} />
      <mesh geometry={assets.geometries.tyre} material={assets.materials.tyre} />
      <mesh geometry={assets.geometries.interior} material={assets.materials.interior} />
      <mesh geometry={assets.geometries.interiorSeat} material={assets.materials.interiorSeat} />
      <mesh geometry={assets.geometries.plate} material={assets.materials.plate} />
      <mesh geometry={assets.geometries.glassPrivacy} material={assets.materials.glassPrivacy} />
      <mesh geometry={assets.geometries.amber} material={assets.materials.amber} />
      <mesh geometry={assets.geometries.brakeRed} material={assets.materials.brakeRed} />
      <mesh geometry={assets.geometries.plateLamp} material={assets.materials.plateLamp} />
      <mesh
        name="headlight-L"
        geometry={assets.geometries.headlightL}
        material={assets.materials.headlightL}
      />
      <mesh
        name="headlight-R"
        geometry={assets.geometries.headlightR}
        material={assets.materials.headlightR}
      />
      <mesh
        name="taillight-L"
        geometry={assets.geometries.taillightL}
        material={assets.materials.taillightL}
      />
      <mesh
        name="taillight-R"
        geometry={assets.geometries.taillightR}
        material={assets.materials.taillightR}
      />
      <mesh geometry={assets.geometries.glassCab} material={assets.materials.glassCab} />
      <mesh geometry={assets.geometries.lensClear} material={assets.materials.lensClear} />
    </group>
  );
}
