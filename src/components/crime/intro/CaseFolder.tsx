/* Dossier judiciaire 26-MB (PIECE A CONVICTION 26-MB), format portrait: couverture articulee ("cover")
   avec cadre encastre pour le diorama, coins metal brosse (#6b717c), clips/rivets laiton, liasse et onglets,
   feuille superieure ("top-sheet") recevant la texture sheet. */
import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { useI18n } from "@/context/i18n";

/** langue des textures (textes peints sur les modèles), fixée avant de les dessiner */
let LANG: "fr" | "en" = "fr";
const T = (fr: string, en: string) => (LANG === "en" ? en : fr);
import type { ThreeElements } from "@react-three/fiber";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

export const FOLDER_W = 0.27;
export const FOLDER_D = 0.34;
export const COVER_T = 0.0032;
export const SPINE_HINGE_Y = 0.024;

const CORNER_R = 0.007;
const BEVEL_W = 0.00075;
const BEVEL_H = 0.00065;

/* Recessed square mount on open cover inside (holds 6.95 m plinth at x30 = 0.232 m) */
const MOUNT_CX = FOLDER_W * 0.5;
const MOUNT_BED_HALF = 0.123;
const MOUNT_RIM_HALF = 0.1255;
const MOUNT_DEPTH = 0.0009;

const SHEET_W = 0.222;
const SHEET_D = 0.312;
const SHEET_T = 0.00048;
const LOWER_SHEET_COUNT = 26;

function makeRand(seedInit: number): () => number {
  let state = seedInit >>> 0;
  return () => {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}

function makeCanvas(w: number, h: number): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D | null } {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  return { canvas, ctx: canvas.getContext("2d") };
}

function sanitizeGeo(geo: THREE.BufferGeometry): THREE.BufferGeometry {
  if (!geo.getAttribute("normal")) geo.computeVertexNormals();
  const normal = geo.getAttribute("normal");
  if (normal) {
    for (let i = 0; i < normal.count; i++) {
      const nx = normal.getX(i), ny = normal.getY(i), nz = normal.getZ(i);
      const lenSq = nx * nx + ny * ny + nz * nz;
      if (!Number.isFinite(lenSq) || lenSq < 1e-10) normal.setXYZ(i, 0, 1, 0);
      else { const inv = 1 / Math.sqrt(lenSq); normal.setXYZ(i, nx * inv, ny * inv, nz * inv); }
    }
    normal.needsUpdate = true;
  }
  if (!geo.getAttribute("uv")) {
    const pos = geo.getAttribute("position");
    const uv = new Float32Array(pos.count * 2);
    for (let i = 0; i < pos.count; i++) {
      uv[i * 2] = (pos.getX(i) + pos.getZ(i)) * 4;
      uv[i * 2 + 1] = (pos.getY(i) + pos.getZ(i)) * 4;
    }
    geo.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  }
  return geo;
}

function mergeParts(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const normalized: THREE.BufferGeometry[] = [];
  for (const raw of parts) {
    const g = raw.index ? raw.toNonIndexed() : raw.clone();
    raw.dispose();
    sanitizeGeo(g);
    for (const key of Object.keys(g.attributes)) {
      if (key !== "position" && key !== "normal" && key !== "uv") g.deleteAttribute(key);
    }
    g.clearGroups();
    normalized.push(g);
  }
  const merged = mergeGeometries(normalized, false);
  for (const g of normalized) g.dispose();
  if (!merged) throw new Error("Failed to merge CaseFolder geometries");
  return sanitizeGeo(merged);
}

function remapUV(geo: THREE.BufferGeometry, u0: number, u1: number, v0: number, v1: number): THREE.BufferGeometry {
  const uv = geo.getAttribute("uv");
  if (!uv) return geo;
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(
      i,
      u0 + THREE.MathUtils.clamp(uv.getX(i), 0, 1) * (u1 - u0),
      v0 + THREE.MathUtils.clamp(uv.getY(i), 0, 1) * (v1 - v0)
    );
  }
  uv.needsUpdate = true;
  return geo;
}

function boxPlanarUV(geo: THREE.BufferGeometry, scale = 12): THREE.BufferGeometry {
  const pos = geo.getAttribute("position"), norm = geo.getAttribute("normal");
  const uv = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const ax = norm ? Math.abs(norm.getX(i)) : 0;
    const ay = norm ? Math.abs(norm.getY(i)) : 1;
    const az = norm ? Math.abs(norm.getZ(i)) : 0;
    if (ay >= ax && ay >= az) { uv[i * 2] = x * scale; uv[i * 2 + 1] = z * scale; }
    else if (ax >= az) { uv[i * 2] = z * scale; uv[i * 2 + 1] = y * scale; }
    else { uv[i * 2] = x * scale; uv[i * 2 + 1] = y * scale; }
  }
  geo.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  return geo;
}

function mirrorZGeo(geo: THREE.BufferGeometry): THREE.BufferGeometry {
  const out = geo.index ? geo.toNonIndexed() : geo;
  if (out !== geo) geo.dispose();
  out.scale(1, 1, -1);
  const pos = out.getAttribute("position");
  for (let i = 0; i < pos.count; i += 3) {
    const x1 = pos.getX(i + 1), y1 = pos.getY(i + 1), z1 = pos.getZ(i + 1);
    pos.setXYZ(i + 1, pos.getX(i + 2), pos.getY(i + 2), pos.getZ(i + 2));
    pos.setXYZ(i + 2, x1, y1, z1);
  }
  pos.needsUpdate = true;
  out.computeVertexNormals();
  return out;
}

function polyShape(pts: Array<[number, number]>): THREE.Shape {
  const s = new THREE.Shape();
  s.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) s.lineTo(pts[i][0], pts[i][1]);
  s.closePath();
  return s;
}

function rectPath(x0: number, y0: number, x1: number, y1: number, cw: boolean): THREE.Path {
  const p = new THREE.Path();
  p.moveTo(x0, y0);
  if (cw) { p.lineTo(x0, y1); p.lineTo(x1, y1); p.lineTo(x1, y0); }
  else { p.lineTo(x1, y0); p.lineTo(x1, y1); p.lineTo(x0, y1); }
  p.closePath();
  return p;
}

function roundedRect(cx: number, cy: number, hw: number, hh: number, r: number, cw: boolean): THREE.Shape {
  const s = new THREE.Shape();
  if (!cw) {
    s.moveTo(cx - hw + r, cy - hh);
    s.lineTo(cx + hw - r, cy - hh); s.quadraticCurveTo(cx + hw, cy - hh, cx + hw, cy - hh + r);
    s.lineTo(cx + hw, cy + hh - r); s.quadraticCurveTo(cx + hw, cy + hh, cx + hw - r, cy + hh);
    s.lineTo(cx - hw + r, cy + hh); s.quadraticCurveTo(cx - hw, cy + hh, cx - hw, cy + hh - r);
    s.lineTo(cx - hw, cy - hh + r); s.quadraticCurveTo(cx - hw, cy - hh, cx - hw + r, cy - hh);
  } else {
    s.moveTo(cx - hw + r, cy - hh);
    s.quadraticCurveTo(cx - hw, cy - hh, cx - hw, cy - hh + r); s.lineTo(cx - hw, cy + hh - r);
    s.quadraticCurveTo(cx - hw, cy + hh, cx - hw + r, cy + hh); s.lineTo(cx + hw - r, cy + hh);
    s.quadraticCurveTo(cx + hw, cy + hh, cx + hw, cy + hh - r); s.lineTo(cx + hw, cy - hh + r);
    s.quadraticCurveTo(cx + hw, cy - hh, cx + hw - r, cy - hh);
  }
  s.closePath();
  return s;
}

/* -------------------------------------------------------------------------- */
/* Board, Crowned Ribbed Spine, and Recessed Mount Geometry Builders          */
/* -------------------------------------------------------------------------- */

function folderPanelShape(w: number, d: number, r: number, inset = 0): THREE.Shape {
  const hd = d * 0.5 - inset, x0 = inset, x1 = w - inset, cr = Math.max(0.001, r - inset);
  const s = new THREE.Shape();
  s.moveTo(x0, -hd);
  s.lineTo(x1 - cr, -hd); s.quadraticCurveTo(x1, -hd, x1, -hd + cr);
  s.lineTo(x1, hd - cr); s.quadraticCurveTo(x1, hd, x1 - cr, hd);
  s.lineTo(x0, hd); s.closePath();
  return s;
}

function buildPanelFaceGeo(
  shape: THREE.Shape, w: number, d: number, yPos: number, faceUp: boolean, flipU: boolean,
  uRange: [number, number] = [0, 1], vRange: [number, number] = [0, 1]
): THREE.BufferGeometry {
  const geo = new THREE.ShapeGeometry(shape, 8);
  geo.rotateX(faceUp ? -Math.PI / 2 : Math.PI / 2);
  geo.translate(0, yPos, 0);
  const pos = geo.getAttribute("position");
  const uv = new Float32Array(pos.count * 2);
  const hd = d * 0.5, [u0, u1] = uRange, [v0, v1] = vRange;
  for (let i = 0; i < pos.count; i++) {
    const rawU = THREE.MathUtils.clamp(pos.getX(i) / w, 0, 1);
    uv[i * 2] = u0 + (flipU ? 1 - rawU : rawU) * (u1 - u0);
    uv[i * 2 + 1] = v0 + THREE.MathUtils.clamp(1 - (pos.getZ(i) + hd) / d, 0, 1) * (v1 - v0);
  }
  geo.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  geo.computeVertexNormals();
  return sanitizeGeo(geo);
}

/* 3-band chamfered board perimeter showing heavy binder-board thickness */
function buildBevelPerimeterGeo(w: number, d: number, r: number, yBot: number, yTop: number): THREE.BufferGeometry {
  const dedup = (shape: THREE.Shape): THREE.Vector2[] => {
    const pts: THREE.Vector2[] = [];
    for (const p of shape.getPoints(8)) {
      const prev = pts[pts.length - 1];
      if (!prev || prev.distanceToSquared(p) > 1e-10) pts.push(p);
    }
    if (pts.length > 1 && pts[0].distanceToSquared(pts[pts.length - 1]) < 1e-10) pts.pop();
    return pts;
  };
  const inPts = dedup(folderPanelShape(w, d, r, BEVEL_W));
  const outPts = dedup(folderPanelShape(w, d, r, 0));
  const count = Math.min(inPts.length, outPts.length);
  const rings = [
    { pts: inPts, y: yBot, v: 0.02 }, { pts: outPts, y: yBot + BEVEL_H, v: 0.28 },
    { pts: outPts, y: yTop - BEVEL_H, v: 0.72 }, { pts: inPts, y: yTop, v: 0.98 },
  ];
  const positions: number[] = [], uvs: number[] = [];
  for (let rIdx = 0; rIdx < rings.length - 1; rIdx++) {
    const ra = rings[rIdx], rb = rings[rIdx + 1];
    for (let i = 0; i < count; i++) {
      const j = (i + 1) % count;
      const a0 = ra.pts[i], a1 = ra.pts[j], b0 = rb.pts[i], b1 = rb.pts[j];
      const uA = 0.968 + (i / count) * 0.028, uB = 0.968 + ((i + 1) / count) * 0.028;
      positions.push(
        a0.x, ra.y, -a0.y, a1.x, ra.y, -a1.y, b1.x, rb.y, -b1.y,
        a0.x, ra.y, -a0.y, b1.x, rb.y, -b1.y, b0.x, rb.y, -b0.y
      );
      uvs.push(uA, ra.v, uB, ra.v, uB, rb.v, uA, ra.v, uB, rb.v, uA, rb.v);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geo.computeVertexNormals();
  return sanitizeGeo(geo);
}

function buildBackAndSpineGeo(): THREE.BufferGeometry {
  const innerShape = folderPanelShape(FOLDER_W, FOLDER_D, CORNER_R, BEVEL_W);
  const parts: THREE.BufferGeometry[] = [
    buildPanelFaceGeo(innerShape, FOLDER_W, FOLDER_D, COVER_T, true, false, [0.01, 0.71], [0.01, 0.99]),
    buildPanelFaceGeo(innerShape, FOLDER_W, FOLDER_D, 0, false, false, [0.01, 0.71], [0.01, 0.99]),
    buildBevelPerimeterGeo(FOLDER_W, FOLDER_D, CORNER_R, 0, COVER_T),
  ];

  // Crowned cloth spine exterior with 4 raised binding ribs (normal facing -X)
  const ySegs = 10, zSegs = 28, halfD = FOLDER_D * 0.5, crown = 0.0024;
  const ribZs = [-0.118, -0.042, 0.042, 0.118];
  const spineX = (y: number, z: number): number => {
    const arc = Math.sin(THREE.MathUtils.clamp(y / SPINE_HINGE_Y, 0, 1) * Math.PI);
    let extra = 0;
    for (const rz of ribZs) {
      const dz = Math.abs(z - rz);
      if (dz < 0.0042) { const k = Math.cos((dz / 0.0042) * Math.PI * 0.5); extra += k * k * 0.00075; }
    }
    return -(arc * (crown + extra));
  };

  const positions: number[] = [], uvs: number[] = [];
  for (let iz = 0; iz < zSegs; iz++) {
    const fz0 = iz / zSegs, fz1 = (iz + 1) / zSegs;
    const z0 = -halfD + fz0 * FOLDER_D, z1 = -halfD + fz1 * FOLDER_D;
    for (let iy = 0; iy < ySegs; iy++) {
      const fy0 = iy / ySegs, fy1 = (iy + 1) / ySegs;
      const y0 = fy0 * SPINE_HINGE_Y, y1 = fy1 * SPINE_HINGE_Y;
      const u0 = 0.75 + fy0 * 0.2, u1 = 0.75 + fy1 * 0.2;
      const x00 = spineX(y0, z0), x10 = spineX(y0, z1), x11 = spineX(y1, z1), x01 = spineX(y1, z0);
      positions.push(x00, y0, z0, x10, y0, z1, x11, y1, z1, x00, y0, z0, x11, y1, z1, x01, y1, z0);
      uvs.push(u0, 1 - fz0, u0, 1 - fz1, u1, 1 - fz1, u0, 1 - fz0, u1, 1 - fz1, u1, 1 - fz0);
    }
  }
  const outerSpine = new THREE.BufferGeometry();
  outerSpine.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  outerSpine.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  outerSpine.computeVertexNormals();
  parts.push(sanitizeGeo(outerSpine));

  const coreH = SPINE_HINGE_Y - COVER_T;
  const spineCore = new THREE.BoxGeometry(COVER_T, coreH, FOLDER_D - 0.002);
  spineCore.translate(COVER_T * 0.5, COVER_T + coreH * 0.5, 0);
  parts.push(remapUV(spineCore, 0.05, 0.65, 0.05, 0.95));

  for (const zSign of [-1, 1] as const) {
    const cap = new THREE.BoxGeometry(crown + COVER_T, SPINE_HINGE_Y - 0.001, 0.0012);
    cap.translate((COVER_T - crown) * 0.5, SPINE_HINGE_Y * 0.5, zSign * (halfD - 0.0008));
    parts.push(remapUV(cap, 0.76, 0.94, 0.02, 0.08));

    const gusset = new THREE.BoxGeometry(0.022, 0.0095, 0.0011);
    gusset.translate(0.013, COVER_T + 0.00475, zSign * (halfD - 0.0022));
    parts.push(remapUV(gusset, 0.08, 0.25, 0.08, 0.25));
  }
  const liner = new THREE.BoxGeometry(0.016, 0.00045, FOLDER_D - 0.006);
  liner.translate(0.0095, COVER_T + 0.00022, 0);
  parts.push(remapUV(liner, 0.02, 0.16, 0.04, 0.96));
  return mergeParts(parts);
}

function buildFrontCoverOuterGeo(): THREE.BufferGeometry {
  const innerShape = folderPanelShape(FOLDER_W, FOLDER_D, CORNER_R, BEVEL_W);
  const topPanel = buildPanelFaceGeo(innerShape, FOLDER_W, FOLDER_D, COVER_T, true, false);
  const plaque = new THREE.BoxGeometry(0.146, 0.00045, 0.066);
  plaque.translate(0.142, COVER_T + 0.000225, -0.048);
  const pos = plaque.getAttribute("position");
  const uv = new Float32Array(pos.count * 2);
  const hd = FOLDER_D * 0.5;
  for (let i = 0; i < pos.count; i++) {
    uv[i * 2] = THREE.MathUtils.clamp(pos.getX(i) / FOLDER_W, 0, 1);
    uv[i * 2 + 1] = THREE.MathUtils.clamp(1 - (pos.getZ(i) + hd) / FOLDER_D, 0, 1);
  }
  plaque.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  return mergeParts([topPanel, plaque]);
}

/* Front cover inside (left page when open) with 3D bevelled square recessed mount */
function buildFrontCoverInnerGeo(): THREE.BufferGeometry {
  const outerShape = folderPanelShape(FOLDER_W, FOLDER_D, CORNER_R, BEVEL_W);
  const r = MOUNT_RIM_HALF, b = MOUNT_BED_HALF, d = MOUNT_DEPTH, cx = MOUNT_CX, hd = FOLDER_D * 0.5;
  outerShape.holes.push(rectPath(cx - r, -r, cx + r, r, true));

  const surround = buildPanelFaceGeo(outerShape, FOLDER_W, FOLDER_D, 0, false, true);
  const positions: number[] = [], uvs: number[] = [];
  type P3 = [number, number, number];
  const quad = (p0: P3, p1: P3, p2: P3, p3: P3) => {
    for (const p of [p0, p1, p2, p0, p2, p3]) {
      positions.push(p[0], p[1], p[2]);
      uvs.push(THREE.MathUtils.clamp(1 - p[0] / FOLDER_W, 0, 1), THREE.MathUtils.clamp(1 - (p[2] + hd) / FOLDER_D, 0, 1));
    }
  };
  quad([cx - b, d, -b], [cx + b, d, -b], [cx + b, d, b], [cx - b, d, b]);
  quad([cx - r, 0, -r], [cx + r, 0, -r], [cx + b, d, -b], [cx - b, d, -b]);
  quad([cx + r, 0, r], [cx - r, 0, r], [cx - b, d, b], [cx + b, d, b]);
  quad([cx - r, 0, r], [cx - r, 0, -r], [cx - b, d, -b], [cx - b, d, b]);
  quad([cx + r, 0, -r], [cx + r, 0, r], [cx + b, d, b], [cx + b, d, -b]);

  const cavity = new THREE.BufferGeometry();
  cavity.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  cavity.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  cavity.computeVertexNormals();
  return mergeParts([surround, sanitizeGeo(cavity)]);
}

/* -------------------------------------------------------------------------- */
/* Brushed-Metal (#6b717c) & Aged Brass Hardware Builders                     */
/* -------------------------------------------------------------------------- */

function makeDomeRivet(r: number, h: number, segs = 10): THREE.BufferGeometry {
  const pts = [
    new THREE.Vector2(r * 1.08, 0), new THREE.Vector2(r, h * 0.3),
    new THREE.Vector2(r * 0.8, h * 0.7), new THREE.Vector2(r * 0.42, h * 0.93), new THREE.Vector2(0.00005, h),
  ];
  return boxPlanarUV(new THREE.LatheGeometry(pts, segs), 80);
}

function makeCornerProtectorMetal(zSign: -1 | 1): THREE.BufferGeometry[] {
  const arm = 0.024, bandW = 0.0062, pad = 0.00045, capT = 0.00042;
  const rOut = CORNER_R + pad, rIn = Math.max(0.0012, rOut - bandW);

  const lShape = (wIn: number): THREE.Shape => {
    const s = new THREE.Shape();
    s.moveTo(-arm, 0); s.lineTo(-rOut, 0); s.quadraticCurveTo(0, 0, 0, rOut); s.lineTo(0, arm); s.lineTo(-wIn, arm);
    if (wIn > 0.002) { s.lineTo(-wIn, wIn + rIn * 0.55); s.quadraticCurveTo(-wIn, wIn, -wIn - rIn * 0.55, wIn); }
    else { s.lineTo(-wIn, rOut); s.quadraticCurveTo(-wIn, wIn, -rOut, wIn); }
    s.lineTo(-arm, wIn); s.closePath();
    return s;
  };
  const place = (raw: THREE.BufferGeometry, yOff: number): THREE.BufferGeometry => {
    raw.rotateX(-Math.PI / 2); raw.translate(0, yOff, 0);
    const g = zSign === -1 ? mirrorZGeo(raw) : raw;
    g.translate(FOLDER_W + pad, 0, zSign * (FOLDER_D * 0.5 + pad));
    return boxPlanarUV(g, 18);
  };

  const capOpts = { depth: capT * 0.65, bevelEnabled: true, bevelSize: 0.00032, bevelThickness: capT * 0.35, bevelSegments: 2, curveSegments: 6 };
  const capShape = lShape(bandW);
  return [
    place(new THREE.ExtrudeGeometry(capShape, capOpts), COVER_T + capT * 0.35),
    place(new THREE.ExtrudeGeometry(capShape, capOpts), -capT * 0.65),
    place(new THREE.ExtrudeGeometry(lShape(0.0009), { depth: COVER_T + capT * 1.4, bevelEnabled: false, curveSegments: 6 }), -capT * 0.7),
  ];
}

function makeCornerRivets(zSign: -1 | 1): THREE.BufferGeometry[] {
  const parts: THREE.BufferGeometry[] = [], capT = 0.00042;
  for (const [rx, rz] of [
    [FOLDER_W - 0.0185, zSign * (FOLDER_D * 0.5 - 0.0031)],
    [FOLDER_W - 0.0031, zSign * (FOLDER_D * 0.5 - 0.0185)],
  ]) {
    const t = makeDomeRivet(0.0014, 0.00055, 8); t.translate(rx, COVER_T + capT, rz); parts.push(t);
    const b = makeDomeRivet(0.0014, 0.00055, 8); b.rotateX(Math.PI); b.translate(rx, -capT, rz); parts.push(b);
  }
  return parts;
}

/* 4 machined brass corner clips framing the recessed square diorama mount */
function buildMountCornerClips(): THREE.BufferGeometry[] {
  const parts: THREE.BufferGeometry[] = [];
  const arm = 0.023, ow = 0.0052, ov = 0.0052;
  const flange = polyShape([[-ow, -ow], [arm, -ow], [arm, 0.0007], [0.0007, 0.0007], [0.0007, arm], [-ow, arm]]);
  const hood = polyShape([[-0.0022, -0.0022], [0.015, -0.0022], [0.015, 0.0018], [ov, ov], [0.0018, 0.015], [-0.0022, 0.015]]);
  const corners = [
    { x: MOUNT_CX - MOUNT_BED_HALF, z: -MOUNT_BED_HALF, rotY: 0 },
    { x: MOUNT_CX + MOUNT_BED_HALF, z: -MOUNT_BED_HALF, rotY: -Math.PI / 2 },
    { x: MOUNT_CX + MOUNT_BED_HALF, z: MOUNT_BED_HALF, rotY: Math.PI },
    { x: MOUNT_CX - MOUNT_BED_HALF, z: MOUNT_BED_HALF, rotY: Math.PI / 2 },
  ];
  for (const c of corners) {
    const fGeo = new THREE.ExtrudeGeometry(flange, { depth: 0.00032, bevelEnabled: true, bevelSize: 0.00028, bevelThickness: 0.00022, bevelSegments: 2, curveSegments: 4 });
    fGeo.rotateX(Math.PI / 2); fGeo.translate(0, -0.00022, 0);
    const hGeo = new THREE.ExtrudeGeometry(hood, { depth: 0.00034, bevelEnabled: true, bevelSize: 0.0003, bevelThickness: 0.00024, bevelSegments: 2, curveSegments: 4 });
    hGeo.rotateX(Math.PI / 2); hGeo.translate(0, -0.00056, 0);
    const local: THREE.BufferGeometry[] = [boxPlanarUV(fGeo, 22), boxPlanarUV(hGeo, 24)];
    for (const [sx, sz] of [[0.0185, -0.0024], [-0.0024, 0.0185]]) {
      const sc = makeDomeRivet(0.00135, 0.00048, 8); sc.rotateX(Math.PI); sc.translate(sx, -0.00062, sz); local.push(sc);
    }
    for (const g of local) { g.rotateY(c.rotY); g.translate(c.x, 0, c.z); parts.push(g); }
  }
  return parts;
}

/* Front cover outer brass plaque bezel echoing NamePlate.tsx */
function buildCoverLabelBezel(): THREE.BufferGeometry[] {
  const hw = 0.078, hd = 0.037, cx = 0.142, cz = -0.048;
  const s = roundedRect(0, 0, hw, hd, 0.003, false);
  s.holes.push(rectPath(-0.0725, -0.0315, 0.0725, 0.0315, true));
  const bezel = new THREE.ExtrudeGeometry(s, { depth: 0.00048, bevelEnabled: true, bevelSize: 0.00042, bevelThickness: 0.00032, bevelSegments: 2, curveSegments: 6 });
  bezel.rotateX(-Math.PI / 2); bezel.translate(cx, COVER_T + 0.00032, cz);
  const parts: THREE.BufferGeometry[] = [boxPlanarUV(bezel, 16)];
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const riv = makeDomeRivet(0.0013, 0.0005, 8);
      riv.translate(cx + sx * (hw - 0.0028), COVER_T + 0.00105, cz + sz * (hd - 0.0028));
      parts.push(riv);
    }
  }
  return parts;
}

function buildStaticMetalGeo(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [...makeCornerProtectorMetal(-1), ...makeCornerProtectorMetal(1)];
  for (const zSign of [-1, 1] as const) {
    const cap = new THREE.BoxGeometry(0.014, SPINE_HINGE_Y + 0.0006, 0.014);
    cap.translate(0.0044, SPINE_HINGE_Y * 0.5, zSign * (FOLDER_D * 0.5 - 0.0068));
    parts.push(boxPlanarUV(cap, 16));
  }
  for (const hz of [-0.105, 0, 0.105]) {
    const knuckle = new THREE.CylinderGeometry(0.0018, 0.0018, 0.036, 12);
    knuckle.rotateX(Math.PI / 2); knuckle.translate(-0.0006, SPINE_HINGE_Y, hz);
    parts.push(boxPlanarUV(knuckle, 20));
  }
  const rail = new THREE.BoxGeometry(0.0085, 0.00095, 0.235);
  rail.translate(0.0115, COVER_T + 0.00075, 0);
  parts.push(boxPlanarUV(rail, 12));
  return mergeParts(parts);
}

function buildCoverMetalGeo(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [...makeCornerProtectorMetal(-1), ...makeCornerProtectorMetal(1)];
  const oH = MOUNT_RIM_HALF + 0.0016, iH = MOUNT_RIM_HALF - 0.0003, trimT = 0.00032;
  const s = new THREE.Shape(rectPath(-oH, -oH, oH, oH, false).getPoints());
  s.holes.push(rectPath(-iH, -iH, iH, iH, true));
  const frame = new THREE.ExtrudeGeometry(s, { depth: trimT * 0.65, bevelEnabled: true, bevelSize: 0.00024, bevelThickness: trimT * 0.35, bevelSegments: 1, curveSegments: 2 });
  frame.rotateX(Math.PI / 2); frame.translate(MOUNT_CX, -trimT * 0.35, 0);
  parts.push(boxPlanarUV(frame, 10));

  const spineStrip = new THREE.BoxGeometry(0.0045, 0.00035, FOLDER_D - 0.036);
  spineStrip.translate(0.0032, COVER_T + 0.00017, 0);
  parts.push(boxPlanarUV(spineStrip, 12));
  return mergeParts(parts);
}

function buildStaticBrassGeo(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [...makeCornerRivets(-1), ...makeCornerRivets(1)];
  for (const rz of [-0.152, -0.118, -0.042, 0.042, 0.118, 0.152]) {
    const riv = makeDomeRivet(0.0021, 0.00085, 10);
    riv.rotateZ(Math.PI / 2); riv.translate(Math.abs(rz) < 0.14 ? -0.00315 : -0.0026, SPINE_HINGE_Y * 0.5, rz);
    parts.push(riv);
  }
  for (const pz of [-0.088, 0.088]) {
    const col = new THREE.CylinderGeometry(0.0036, 0.0039, 0.0012, 14);
    col.translate(0.0115, COVER_T + 0.0014, pz); parts.push(boxPlanarUV(col, 40));
    const head = makeDomeRivet(0.0031, 0.0009, 12); head.translate(0.0115, COVER_T + 0.002, pz); parts.push(head);
  }
  return mergeParts(parts);
}

function buildCoverBrassGeo(): THREE.BufferGeometry {
  return mergeParts([...makeCornerRivets(-1), ...makeCornerRivets(1), ...buildMountCornerClips(), ...buildCoverLabelBezel()]);
}

/* -------------------------------------------------------------------------- */
/* Paper Stack, Staggered Tabs, Top Sheet, Photo, Paperclip & Elastic Strap   */
/* -------------------------------------------------------------------------- */

function buildPaperStackAndTabsGeo(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const rand = makeRand(26082026);
  for (let i = 0; i < LOWER_SHEET_COUNT; i++) {
    const y = 0.004 + i * 0.00061;
    let w = SHEET_W, d = SHEET_D;
    let xC = 0.132 + (rand() - 0.48) * 0.0075, zC = (rand() - 0.5) * 0.009, rotY = (rand() - 0.5) * 0.028;
    if (i === 4) { xC = 0.145; zC = 0.005; rotY = 0.018; }
    else if (i === 10) { w = 0.214; d = 0.304; xC = 0.149; zC = -0.006; rotY = -0.017; }
    else if (i === 17) { xC = 0.143; zC = -0.008; rotY = 0.021; }
    else if (i === 22) { xC = 0.14; zC = 0.007; rotY = -0.018; }

    const minHalfX = w * 0.5 * Math.cos(rotY) + d * 0.5 * Math.abs(Math.sin(rotY));
    if (xC - minHalfX < 0.0185) xC = 0.0185 + minHalfX;

    const curled = i === 10 || i === 17 || i === 22 || i === 25;
    const sheet = curled ? new THREE.BoxGeometry(w, SHEET_T, d, 4, 1, 6) : new THREE.BoxGeometry(w, SHEET_T, d);
    if (curled) {
      const pos = sheet.getAttribute("position");
      for (let k = 0; k < pos.count; k++) {
        const nx = (pos.getX(k) + w * 0.5) / w, nz = pos.getZ(k) / (d * 0.5);
        pos.setY(k, pos.getY(k) + 0.00022 * Math.pow(Math.max(0, nx - 0.6) / 0.4, 2) * (0.5 + 0.5 * nz * nz));
      }
      pos.needsUpdate = true; sheet.computeVertexNormals();
    }
    if (i === 10 || i === 19) remapUV(sheet, 0.34, 0.49, 0.02, 0.98);
    else if (i % 3 === 1) remapUV(sheet, 0.175, 0.325, 0.02, 0.98);
    else remapUV(sheet, 0.01, 0.16, 0.02, 0.98);
    sheet.rotateY(rotY); sheet.translate(xC, y, zC);
    parts.push(sheet);
  }

  const tabs = [
    { z0: -0.144, z1: -0.064, y: 0.0004, t: COVER_T - 0.0008, xBase: FOLDER_W - 0.002, tabW: 0.013, v0: 0.76, v1: 0.99 },
    { z0: -0.06, z1: 0.012, y: 0.0156, t: 0.00075, xBase: 0.242, tabW: 0.036, v0: 0.51, v1: 0.74 },
    { z0: 0.016, z1: 0.088, y: 0.0112, t: 0.00075, xBase: 0.242, tabW: 0.036, v0: 0.26, v1: 0.49 },
    { z0: 0.092, z1: 0.154, y: 0.007, t: 0.00075, xBase: 0.242, tabW: 0.034, v0: 0.01, v1: 0.24 },
  ];
  for (const tab of tabs) {
    const sh = 0.007;
    const s = new THREE.Shape();
    s.moveTo(0, -tab.z1); s.lineTo(tab.tabW - 0.0025, -tab.z1 + sh);
    s.quadraticCurveTo(tab.tabW, -tab.z1 + sh + 0.001, tab.tabW, -tab.z1 + sh + 0.0035);
    s.lineTo(tab.tabW, -tab.z0 - sh - 0.0035);
    s.quadraticCurveTo(tab.tabW, -tab.z0 - sh - 0.001, tab.tabW - 0.0025, -tab.z0 - sh);
    s.lineTo(0, -tab.z0); s.closePath();

    const ext = new THREE.ExtrudeGeometry(s, { depth: tab.t, bevelEnabled: false, curveSegments: 5 });
    ext.rotateX(-Math.PI / 2); ext.translate(tab.xBase, tab.y, 0);
    const pos = ext.getAttribute("position"), uv = new Float32Array(pos.count * 2);
    const zLen = tab.z1 - tab.z0, visX = Math.max(tab.xBase, FOLDER_W - 0.004), visW = Math.max(0.006, tab.xBase + tab.tabW - visX);
    for (let i = 0; i < pos.count; i++) {
      uv[i * 2] = 0.52 + THREE.MathUtils.clamp((pos.getX(i) - visX) / visW, 0, 1) * 0.46;
      uv[i * 2 + 1] = tab.v0 + THREE.MathUtils.clamp(1 - (pos.getZ(i) - tab.z0) / zLen, 0, 1) * (tab.v1 - tab.v0);
    }
    ext.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
    parts.push(sanitizeGeo(ext));
  }
  return mergeParts(parts);
}

/* Portrait top sheet, upright from +Y with -Z as top of page */
function buildTopSheetGeo(): THREE.BufferGeometry {
  const geo = new THREE.BoxGeometry(SHEET_W, 0.00042, SHEET_D, 10, 1, 14);
  const pos = geo.getAttribute("position"), norm = geo.getAttribute("normal"), uv = geo.getAttribute("uv");
  for (let i = 0; i < pos.count; i++) {
    const nx = (pos.getX(i) + SHEET_W * 0.5) / SHEET_W, nz = pos.getZ(i) / (SHEET_D * 0.5);
    const ripple = 0.00016 * Math.sin(nx * Math.PI * 1.45) * Math.cos(nz * Math.PI * 0.65);
    const lift = 0.00024 * Math.pow(Math.max(0, nx - 0.58) / 0.42, 2) * (0.35 + 0.65 * nz * nz);
    pos.setY(i, pos.getY(i) + ripple + lift);
    if (norm && norm.getY(i) < 0.5) uv.setXY(i, 0.015, 0.985);
  }
  pos.needsUpdate = true; uv.needsUpdate = true; geo.computeVertexNormals();
  return sanitizeGeo(geo);
}

function buildPhotoGeo(): THREE.BufferGeometry {
  const w = 0.068, d = 0.088;
  const geo = new THREE.BoxGeometry(w, 0.00042, d, 6, 1, 8);
  const pos = geo.getAttribute("position");
  for (let i = 0; i < pos.count; i++) {
    const nx = pos.getX(i) / (w * 0.5), nz = pos.getZ(i) / (d * 0.5);
    pos.setY(i, pos.getY(i) + 0.00015 * (nx * nx + 0.6 * Math.max(0, nz) * nz));
  }
  pos.needsUpdate = true; geo.computeVertexNormals();
  return sanitizeGeo(geo);
}

function buildPaperclipGeo(): THREE.BufferGeometry {
  const yf = 0.00062, yb = -0.00062;
  const raw: Array<[number, number, number]> = [
    [-0.0022, yf, -0.027], [-0.0022, yf, -0.044], [-0.0004, yf + 0.0001, -0.0472],
    [0.0022, yf + 0.0001, -0.0472], [0.0036, yf, -0.043], [0.0036, yf, -0.022],
    [0.0018, yf, -0.0178], [-0.0024, yf, -0.0178], [-0.0045, yf, -0.022],
    [-0.0045, yf + 0.00015, -0.0455], [-0.0036, 0.0001, -0.0494], [-0.0004, yb, -0.0502],
    [0.0034, yb, -0.0488], [0.0046, yb, -0.0445], [0.0044, yb, -0.025],
  ];
  const curve = new THREE.CatmullRomCurve3(raw.map(([x, y, z]) => new THREE.Vector3(x, y, z)), false, "centripetal", 0.5);
  return sanitizeGeo(new THREE.TubeGeometry(curve, 52, 0.00038, 8, false));
}

function buildElasticStrapGeo(): THREE.BufferGeometry {
  const bandW = 0.014, bandT = 0.00135, hz = FOLDER_D * 0.5 + 0.0008;
  const yBot = -0.0002, yTop = SPINE_HINGE_Y + COVER_T + 0.0005;
  const yMid = (yBot + yTop) * 0.5, hh = (yTop - yBot) * 0.5, r = 0.0026;
  const outer = roundedRect(0, yMid, hz + bandT, hh + bandT, r + bandT, false);
  outer.holes.push(roundedRect(0, yMid, hz, hh, r, true));
  const geo = new THREE.ExtrudeGeometry(outer, { depth: bandW, bevelEnabled: false, curveSegments: 6 });
  geo.translate(0, 0, -bandW * 0.5); geo.rotateY(Math.PI / 2); geo.computeVertexNormals();
  return sanitizeGeo(boxPlanarUV(geo, 16));
}

/* -------------------------------------------------------------------------- */
/* Compact Procedural Canvas Textures                                         */
/* -------------------------------------------------------------------------- */

function toTex(canvas: HTMLCanvasElement, srgb: boolean, repeat = false): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  if (repeat) { tex.wrapS = THREE.RepeatWrapping; tex.wrapT = THREE.RepeatWrapping; }
  tex.anisotropy = 4; tex.needsUpdate = true;
  return tex;
}

function drawEdgeShades(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, d: number, a: number): void {
  const specs: Array<[number, number, number, number, number, number, number, number]> = [
    [x, y, x + d, y, x, y, d, h], [x + w, y, x + w - d, y, x + w - d, y, d, h],
    [x, y, x, y + d, x, y, w, d], [x, y + h, x, y + h - d, x, y + h - d, w, d],
  ];
  for (const [x0, y0, x1, y1, rx, ry, rw, rh] of specs) {
    const g = ctx.createLinearGradient(x0, y0, x1, y1);
    g.addColorStop(0, `rgba(6,8,12,${a})`); g.addColorStop(1, "rgba(6,8,12,0)");
    ctx.fillStyle = g; ctx.fillRect(rx, ry, rw, rh);
  }
}

function drawBuckram(ctx: CanvasRenderingContext2D, w: number, h: number, seed: number, baseHex: string, spine: "left" | "right"): void {
  const rand = makeRand(seed);
  ctx.fillStyle = baseHex; ctx.fillRect(0, 0, w, h);
  const maxD = Math.max(w, h);
  const wash = ctx.createRadialGradient(w * 0.48, h * 0.46, maxD * 0.08, w * 0.5, h * 0.5, maxD * 0.72);
  wash.addColorStop(0, "rgba(66,78,100,0.22)"); wash.addColorStop(1, "rgba(10,12,18,0.36)");
  ctx.fillStyle = wash; ctx.fillRect(0, 0, w, h);

  ctx.fillStyle = "rgba(255,255,255,0.024)"; for (let y = 0; y < h; y += 3) ctx.fillRect(0, y, w, 1);
  ctx.fillStyle = "rgba(0,0,0,0.055)"; for (let x = 0; x < w; x += 3) ctx.fillRect(x, 0, 1, h);
  for (let i = 0; i < Math.floor((w * h) / 480); i++) {
    const hz = rand() > 0.5, l = 3 + rand() * 8;
    ctx.fillStyle = rand() > 0.45 ? "rgba(130,144,168,0.045)" : "rgba(8,10,14,0.07)";
    ctx.fillRect(rand() * w, rand() * h, hz ? l : 1, hz ? 1 : l);
  }
  const bw = w * 0.078, bx = spine === "left" ? 0 : w - bw, cx = spine === "left" ? bw : w - bw;
  ctx.fillStyle = "rgba(12,15,22,0.55)"; ctx.fillRect(bx, 0, bw, h);
  ctx.strokeStyle = "rgba(6,8,12,0.72)"; ctx.lineWidth = Math.max(1.8, w * 0.0028);
  ctx.beginPath(); ctx.moveTo(cx, 0); ctx.lineTo(cx, h); ctx.stroke();
  drawEdgeShades(ctx, 0, 0, w, h, Math.max(10, Math.min(w, h) * 0.032), 0.42);
}

function drawStamp(ctx: CanvasRenderingContext2D, cx: number, cy: number, ang: number, label: string, seed: number, scale = 1): void {
  const rand = makeRand(seed), { canvas: off, ctx: o } = makeCanvas(280, 92);
  if (!o) return;
  o.strokeStyle = "#b32c2c"; o.fillStyle = "#b32c2c";
  o.lineWidth = 4; o.strokeRect(8, 8, 264, 76); o.lineWidth = 1.6; o.strokeRect(15, 15, 250, 62);
  o.font = '900 28px Impact, "Arial Black", Arial, sans-serif'; o.textAlign = "center"; o.textBaseline = "middle";
  o.fillText(label, 140, 47, 238);
  o.globalCompositeOperation = "destination-out";
  for (let i = 0; i < 380; i++) { o.fillStyle = `rgba(0,0,0,${0.2 + rand() * 0.6})`; o.fillRect(rand() * 280, rand() * 92, 2, 1.6); }
  ctx.save(); ctx.translate(cx, cy); ctx.rotate(ang); ctx.scale(scale, scale);
  ctx.globalAlpha = 0.86; ctx.drawImage(off, -140, -46); ctx.restore();
}

function makeBuckramBumpTex(): THREE.CanvasTexture {
  const s = 128, { canvas, ctx } = makeCanvas(s, s);
  if (ctx) {
    const rand = makeRand(3388);
    ctx.fillStyle = "rgb(128,128,128)"; ctx.fillRect(0, 0, s, s);
    for (let y = 0; y < s; y += 2) { const v = y % 4 === 0 ? 148 : 108; ctx.fillStyle = `rgb(${v},${v},${v})`; ctx.fillRect(0, y, s, 1); }
    for (let x = 0; x < s; x += 2) { ctx.fillStyle = x % 4 === 0 ? "rgba(255,255,255,0.16)" : "rgba(0,0,0,0.16)"; ctx.fillRect(x, 0, 1, s); }
    for (let i = 0; i < 400; i++) { const v = 104 + Math.floor(rand() * 48); ctx.fillStyle = `rgba(${v},${v},${v},0.45)`; ctx.fillRect(rand() * s, rand() * s, 2, 1.5); }
  }
  const tex = toTex(canvas, false, true); tex.repeat.set(6, 8);
  return tex;
}

function makeCoverOuterTextures(): { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } {
  const w = 768, h = 960, { canvas, ctx } = makeCanvas(w, h), { canvas: bCan, ctx: bctx } = makeCanvas(384, 480);
  const pW = (0.146 / FOLDER_W) * w, pH = (0.066 / FOLDER_D) * h;
  const pCX = (0.142 / FOLDER_W) * w, pCY = ((FOLDER_D * 0.5 - 0.048) / FOLDER_D) * h;

  if (ctx) {
    drawBuckram(ctx, w, h, 8821, "#222936", "left");
    ctx.strokeStyle = "rgba(184,150,79,0.34)"; ctx.lineWidth = 2; ctx.strokeRect(80, 38, w - 116, h - 76);

    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillStyle = "rgba(218,212,196,0.88)"; ctx.font = 'bold 15px "Times New Roman", Georgia, serif'; ctx.fillText(T("REPUBLIQUE FRANCAISE", "FRENCH REPUBLIC"), pCX, 84);
    ctx.fillStyle = "rgba(196,166,102,0.9)"; ctx.font = 'bold 18px "Times New Roman", Georgia, serif'; ctx.fillText(T("DIRECTION CENTRALE DE LA POLICE JUDICIAIRE", "CENTRAL DIRECTORATE OF THE JUDICIAL POLICE"), pCX, 114, w - 170);
    ctx.strokeStyle = "rgba(184,150,79,0.45)"; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(120, 136); ctx.lineTo(w - 76, 136); ctx.stroke();
    ctx.fillStyle = "rgba(180,190,206,0.72)"; ctx.font = 'bold 11px "Courier New", Courier, monospace'; ctx.fillText(T("SERVICE DES SCELLES  /  SECTION CRIMINALISTIQUE", "EVIDENCE OFFICE  /  FORENSIC SECTION"), pCX, 154);

    // Embossed evidence label plaque ("PIECE A CONVICTION 26-MB")
    const px = pCX - pW * 0.5, py = pCY - pH * 0.5;
    const pg = ctx.createLinearGradient(px, py, px, py + pH);
    pg.addColorStop(0, "#141821"); pg.addColorStop(0.5, "#1a202c"); pg.addColorStop(1, "#11151d");
    ctx.fillStyle = pg; ctx.fillRect(px, py, pW, pH);
    ctx.strokeStyle = "rgba(194,160,88,0.65)"; ctx.lineWidth = 1.6; ctx.strokeRect(px + 8, py + 8, pW - 16, pH - 16);

    ctx.font = 'bold 19px "Courier New", Courier, monospace';
    ctx.fillStyle = "rgba(8,10,14,0.82)"; ctx.fillText(T("PIECE A CONVICTION", "EXHIBIT"), pCX + 2, pCY - 38);
    ctx.fillStyle = "#d9be7c"; ctx.fillText(T("PIECE A CONVICTION", "EXHIBIT"), pCX, pCY - 40);
    ctx.font = '900 58px Impact, "Arial Black", Arial, sans-serif';
    ctx.fillStyle = "rgba(6,8,12,0.85)"; ctx.fillText("26-MB", pCX + 2, pCY + 10);
    ctx.fillStyle = "#e6cf94"; ctx.fillText("26-MB", pCX, pCY + 8);
    ctx.fillStyle = "rgba(184,192,208,0.74)"; ctx.font = 'bold 10px "Courier New", Courier, monospace';
    ctx.fillText(T("DOSSIER ORIGINAL  /  CONSERVATION JUDICIAIRE", "ORIGINAL FILE  /  JUDICIAL CUSTODY"), pCX, pCY + 62);

    ctx.textAlign = "left"; ctx.textBaseline = "alphabetic";
    ctx.fillStyle = "rgba(184,150,79,0.85)"; ctx.font = 'bold 16px "Times New Roman", Georgia, serif'; ctx.fillText(T("OBJET :", "SUBJECT:"), 120, 532);
    ctx.fillStyle = "rgba(232,228,218,0.92)"; ctx.font = 'bold 23px "Courier New", Courier, monospace'; ctx.fillText("BUSALLI, Mateo", 200, 532);
    ctx.strokeStyle = "rgba(164,174,192,0.36)"; ctx.beginPath(); ctx.moveTo(194, 542); ctx.lineTo(w - 86, 542); ctx.stroke();
    ctx.fillStyle = "rgba(184,194,210,0.72)"; ctx.font = '11px "Courier New", Courier, monospace';
    ctx.fillText(T("PIECES INVENTORIEES : 06  //  STATUT : INSTRUCTION", "ITEMS LOGGED: 06  //  STATUS: UNDER INVESTIGATION"), 120, 574);
    ctx.fillText(T("CONSULTATION RESERVEE AUX MAGISTRATS ET OPJ", "RESTRICTED TO MAGISTRATES AND INVESTIGATORS"), 120, 594);

    drawStamp(ctx, 486, 690, -0.22, T("CONFIDENTIEL", "CONFIDENTIAL"), 7723, 1.0);

    ctx.fillStyle = "#e8e3d6"; ctx.fillRect(120, 782, 214, 74);
    ctx.strokeStyle = "rgba(40,44,52,0.5)"; ctx.strokeRect(122, 784, 210, 70);
    const br = makeRand(4417); ctx.fillStyle = "#16181d";
    for (let bx = 132; bx < 320;) { const bw = [1.5, 2.5, 3.8, 4.8][Math.floor(br() * 4)]; ctx.fillRect(bx, 790, bw, 48); bx += bw + 1.8 + br() * 2.4; }
    ctx.textAlign = "center"; ctx.fillStyle = "#1a1c22"; ctx.font = 'bold 11px "Courier New", Courier, monospace'; ctx.fillText("* PJ-26-MB-0006 *", 227, 851);

    ctx.strokeStyle = "rgba(184,150,79,0.45)"; ctx.lineWidth = 1.6; ctx.strokeRect(514, 794, 148, 54);
    ctx.textBaseline = "middle"; ctx.fillStyle = "rgba(218,200,150,0.84)"; ctx.font = 'bold 14px "Courier New", Courier, monospace'; ctx.fillText(T("SCELLE N 06", "EXHIBIT NO. 06"), 588, 814);
    ctx.font = '10px "Courier New", Courier, monospace'; ctx.fillStyle = "rgba(176,186,204,0.72)"; ctx.fillText(T("ARCHIVE CENTRALE", "CENTRAL ARCHIVE"), 588, 834);
  }
  if (bctx) {
    bctx.fillStyle = "rgb(128,128,128)"; bctx.fillRect(0, 0, 384, 480);
    for (let y = 0; y < 480; y += 2) { bctx.fillStyle = y % 4 === 0 ? "rgb(142,142,142)" : "rgb(114,114,114)"; bctx.fillRect(0, y, 384, 1); }
    bctx.fillStyle = "rgb(52,52,52)"; bctx.fillRect(28, 0, 4, 480);
    bctx.fillStyle = "rgb(148,148,148)"; bctx.fillRect((pCX - pW * 0.5) * 0.5, (pCY - pH * 0.5) * 0.5, pW * 0.5, pH * 0.5);
    bctx.textAlign = "center"; bctx.textBaseline = "middle"; bctx.fillStyle = "rgb(240,240,240)";
    bctx.font = 'bold 10px "Courier New", Courier, monospace'; bctx.fillText(T("PIECE A CONVICTION", "EXHIBIT"), pCX * 0.5, pCY * 0.5 - 20);
    bctx.font = '900 29px Impact, "Arial Black", Arial, sans-serif'; bctx.fillText("26-MB", pCX * 0.5, pCY * 0.5 + 4);
  }
  return { map: toTex(canvas, true), bumpMap: toTex(bCan, false) };
}

function makeCoverInnerMap(): THREE.CanvasTexture {
  const w = 768, h = 960, { canvas, ctx } = makeCanvas(w, h);
  const mL = (1 - (MOUNT_CX + MOUNT_RIM_HALF) / FOLDER_W) * w, mR = (1 - (MOUNT_CX - MOUNT_RIM_HALF) / FOLDER_W) * w;
  const mT = ((FOLDER_D * 0.5 - MOUNT_RIM_HALF) / FOLDER_D) * h, mB = ((FOLDER_D * 0.5 + MOUNT_RIM_HALF) / FOLDER_D) * h;
  const mW = mR - mL, mH = mB - mT;

  if (ctx) {
    drawBuckram(ctx, w, h, 3319, "#1c222e", "right");
    ctx.strokeStyle = "rgba(184,150,79,0.24)"; ctx.lineWidth = 1.4;
    ctx.setLineDash([6, 4]); ctx.strokeRect(18, 18, w - 70, h - 36); ctx.setLineDash([]);

    const hCY = mT * 0.5;
    ctx.strokeStyle = "rgba(184,150,79,0.42)";
    ctx.beginPath(); ctx.moveTo(mL + 14, hCY - 22); ctx.lineTo(mR - 14, hCY - 22);
    ctx.moveTo(mL + 14, hCY + 22); ctx.lineTo(mR - 14, hCY + 22); ctx.stroke();
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillStyle = "rgba(218,192,130,0.9)"; ctx.font = 'bold 16px "Courier New", Courier, monospace';
    ctx.fillText(T("POLICE JUDICIAIRE  /  PIECE A CONVICTION 26-MB", "JUDICIAL POLICE  /  EXHIBIT 26-MB"), w * 0.5, hCY - 5);
    ctx.fillStyle = "rgba(164,176,198,0.72)"; ctx.font = 'bold 10px "Courier New", Courier, monospace';
    ctx.fillText(T("SCELLE N 26-MB-01  //  RELEVE DE SCENE  //  ECHELLE 1:30", "EXHIBIT NO. 26-MB-01  //  SCENE SURVEY  //  SCALE 1:30"), w * 0.5, hCY + 11);

    ctx.fillStyle = "#12161e"; ctx.fillRect(mL, mT, mW, mH);
    drawEdgeShades(ctx, mL, mT, mW, mH, 26, 0.72);
    ctx.strokeStyle = "rgba(138,150,172,0.24)"; ctx.lineWidth = 1;
    for (let i = 1; i < 20; i++) {
      const tx = mL + (mW * i) / 20, ty = mT + (mH * i) / 20, len = i % 5 === 0 ? 10 : 5;
      ctx.beginPath();
      ctx.moveTo(tx, mT + 3); ctx.lineTo(tx, mT + 3 + len); ctx.moveTo(tx, mB - 3); ctx.lineTo(tx, mB - 3 - len);
      ctx.moveTo(mL + 3, ty); ctx.lineTo(mL + 3 + len, ty); ctx.moveTo(mR - 3, ty); ctx.lineTo(mR - 3 - len, ty);
      ctx.stroke();
    }

    const fCY = mB + (h - mB) * 0.5, barX = mL + 18, segW = 26;
    for (let i = 0; i < 6; i++) { ctx.fillStyle = i % 2 === 0 ? "rgba(218,206,178,0.78)" : "rgba(38,46,60,0.9)"; ctx.fillRect(barX + i * segW, fCY - 6, segW, 9); }
    ctx.strokeStyle = "rgba(184,150,79,0.55)"; ctx.strokeRect(barX, fCY - 6, segW * 6, 9);
    ctx.textAlign = "left"; ctx.fillStyle = "rgba(176,186,204,0.72)"; ctx.font = 'bold 9px "Courier New", Courier, monospace';
    ctx.fillText("0      2      4      6 m", barX, fCY + 14);
    ctx.textAlign = "center"; ctx.fillStyle = "rgba(198,176,122,0.8)"; ctx.font = 'bold 11px "Courier New", Courier, monospace';
    ctx.fillText(T("ARCHIVES CENTRALES  /  DOSSIER 26-MB", "CENTRAL ARCHIVES  /  CASE FILE 26-MB"), w * 0.56, fCY - 2);
    ctx.fillStyle = "rgba(154,166,188,0.66)"; ctx.font = '9px "Courier New", Courier, monospace';
    ctx.fillText(T("NE PAS DETACHER DU SUPPORT", "DO NOT DETACH FROM MOUNT"), w * 0.56, fCY + 13);
    drawStamp(ctx, mR - 72, fCY, -0.08, T("SCELLE PJ", "EVIDENCE"), 5541, 0.42);
  }
  return toTex(canvas, true);
}

/* Atlas: back cover [0..0.72], crowned spine [0.74..0.96], layered board edges [0.965..1] */
function makeBackAndSpineMap(): THREE.CanvasTexture {
  const w = 768, h = 768, { canvas, ctx } = makeCanvas(w, h);
  if (ctx) {
    ctx.save(); ctx.beginPath(); ctx.rect(0, 0, 554, h); ctx.clip();
    drawBuckram(ctx, 554, h, 5113, "#1f2633", "left");
    ctx.strokeStyle = "rgba(184,150,79,0.2)"; ctx.lineWidth = 1.4;
    ctx.setLineDash([5, 4]); ctx.strokeRect(54, 22, 476, h - 44); ctx.setLineDash([]);
    ctx.restore();

    const sx = 568, sw = 168;
    ctx.fillStyle = "#161b24"; ctx.fillRect(sx, 0, sw, h);
    const sg = ctx.createLinearGradient(sx, 0, sx + sw, 0);
    sg.addColorStop(0, "rgba(0,0,0,0.45)"); sg.addColorStop(0.5, "rgba(255,255,255,0.08)"); sg.addColorStop(1, "rgba(0,0,0,0.45)");
    ctx.fillStyle = sg; ctx.fillRect(sx, 0, sw, h);

    for (const f of [0.153, 0.376, 0.624, 0.847]) {
      ctx.fillStyle = "rgba(184,150,79,0.45)";
      ctx.fillRect(sx + 14, f * h - 7, sw - 28, 2); ctx.fillRect(sx + 14, f * h + 5, sw - 28, 2);
    }
    ctx.fillStyle = "#8a2926"; ctx.fillRect(sx + 10, 148, sw - 20, 26);
    ctx.strokeStyle = "rgba(196,162,89,0.55)"; ctx.strokeRect(sx + 12, 150, sw - 24, 22);

    ctx.fillStyle = "#e8e1d1"; ctx.fillRect(sx + 20, 314, sw - 40, 140);
    ctx.strokeStyle = "#1f2430"; ctx.lineWidth = 2.5; ctx.strokeRect(sx + 25, 319, sw - 50, 130);
    ctx.save(); ctx.translate(sx + sw * 0.5, 384); ctx.rotate(-Math.PI / 2);
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillStyle = "#181c24"; ctx.font = '900 30px Impact, "Arial Black", Arial, sans-serif'; ctx.fillText("26-MB", 0, -14);
    ctx.fillStyle = "#7a2320"; ctx.font = 'bold 12px "Courier New", Courier, monospace'; ctx.fillText(T("SCELLE PJ", "EVIDENCE"), 0, 18);
    ctx.restore();

    ctx.fillStyle = "#1a202b"; ctx.fillRect(740, 0, w - 740, h);
    ctx.fillStyle = "#5a4b39"; ctx.fillRect(740, h * 0.24, w - 740, h * 0.52);
    ctx.fillStyle = "#3a322a";
    for (let y = Math.floor(h * 0.26); y < h * 0.74; y += 6) ctx.fillRect(740, y, w - 740, 2);
  }
  return toTex(canvas, true);
}

function makeBrushedMetalRoughTex(): THREE.CanvasTexture {
  const s = 256, { canvas, ctx } = makeCanvas(s, s);
  if (ctx) {
    const rand = makeRand(260842);
    ctx.fillStyle = "rgb(202,202,202)"; ctx.fillRect(0, 0, s, s);
    for (let y = 0; y < s; y++) { const b = 186 + Math.floor(rand() * 34); ctx.fillStyle = `rgb(${b},${b},${b})`; ctx.fillRect(0, y, s, 1); }
    for (let i = 0; i < 800; i++) {
      const sh = rand() > 0.45 ? 160 + Math.floor(rand() * 34) : 220 + Math.floor(rand() * 30);
      ctx.fillStyle = `rgba(${sh},${sh},${sh},0.14)`; ctx.fillRect(rand() * s, rand() * s, 18 + rand() * 88, 1);
    }
  }
  return toTex(canvas, false, true);
}

function makePaperStackAtlas(): THREE.CanvasTexture {
  const s = 512, { canvas, ctx } = makeCanvas(s, s);
  if (ctx) {
    const rand = makeRand(4409);
    for (const [x, sw, col] of [[0, 86, "#eae3d2"], [86, 86, "#ded3ba"], [172, 84, "#c5d2dc"]] as const) {
      ctx.fillStyle = col; ctx.fillRect(x, 0, sw, s);
      for (let i = 0; i < 320; i++) {
        ctx.fillStyle = rand() > 0.5 ? "rgba(92,74,48,0.06)" : "rgba(255,252,244,0.08)";
        ctx.fillRect(x + rand() * sw, rand() * s, 2 + rand() * 6, 1.5);
      }
      ctx.fillStyle = "rgba(64,52,34,0.14)"; ctx.fillRect(x + sw - 4, 0, 4, s);
    }
    const tabs = [
      { y: 0, bg: "#8c2b28", fg: "#f2e7cf", label: "26-MB" }, { y: 128, bg: "#324760", fg: "#e6ebf2", label: "PV-01" },
      { y: 256, bg: "#9e7a3c", fg: "#181a20", label: T("LABO", "LAB") }, { y: 384, bg: "#2e3542", fg: "#e2d4ae", label: T("SCELLE", "SEALED") },
    ];
    for (const t of tabs) {
      ctx.fillStyle = t.bg; ctx.fillRect(256, t.y, 256, 128);
      ctx.strokeStyle = "rgba(255,255,255,0.18)"; ctx.lineWidth = 2; ctx.strokeRect(262, t.y + 6, 244, 116);
      ctx.save(); ctx.translate(384, t.y + 64); ctx.rotate(Math.PI / 2);
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillStyle = t.fg; ctx.font = 'bold 26px "Courier New", Courier, monospace'; ctx.fillText(t.label, 0, 0);
      ctx.restore();
    }
  }
  return toTex(canvas, true);
}

function makeDefaultTopSheetTex(): THREE.CanvasTexture {
  const w = 512, h = 640, { canvas, ctx } = makeCanvas(w, h);
  if (ctx) {
    const rand = makeRand(1998);
    ctx.fillStyle = "#efe8d8"; ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 650; i++) { ctx.fillStyle = rand() > 0.5 ? "rgba(120,98,64,0.05)" : "rgba(255,255,255,0.06)"; ctx.fillRect(rand() * w, rand() * h, 3, 2); }
    ctx.strokeStyle = "#26282e"; ctx.lineWidth = 2; ctx.strokeRect(32, 32, w - 64, h - 64);
    ctx.fillStyle = "#1d2026"; ctx.textAlign = "center";
    ctx.font = 'bold 20px "Courier New", Courier, monospace'; ctx.fillText(T("FICHE DE RENSEIGNEMENT", "INTELLIGENCE RECORD"), w * 0.5, 76);
    ctx.font = 'bold 13px "Courier New", Courier, monospace'; ctx.fillText(T("DOSSIER JUDICIAIRE 26-MB", "CASE FILE 26-MB"), w * 0.5, 100);
    ctx.beginPath(); ctx.moveTo(48, 116); ctx.lineTo(w - 48, 116); ctx.stroke();

    ctx.textAlign = "left"; ctx.font = '13px "Courier New", Courier, monospace';
    [
      T("OBJET     : BUSALLI, Mateo", "SUBJECT   : BUSALLI, Mateo"), T("REF. PV   : PJ-2026-MB-06", "REPORT    : PJ-2026-MB-06"),
      T("STATUT    : INSTRUCTION EN COURS", "STATUS    : INVESTIGATION ONGOING"), T("SCELLE    : PIECE A CONVICTION 26-MB", "EXHIBIT   : 26-MB"), T("LIEU      : BUREAU / RELEVE 1:30", "PLACE     : OFFICE / SURVEY 1:30"),
    ].forEach((line, idx) => ctx.fillText(line, 52, 152 + idx * 28));

    for (let i = 0; i < 12; i++) {
      const y = 314 + i * 22;
      ctx.fillStyle = "rgba(32,34,40,0.55)"; ctx.fillRect(52, y, 220 + rand() * 170, 5);
      if (i === 2 || i === 6 || i === 9) { ctx.fillStyle = "#121318"; ctx.fillRect(140 + (i % 2) * 40, y - 3, 145, 12); }
    }
    drawStamp(ctx, 360, 540, -0.16, T("VERIFIE", "VERIFIED"), 6112, 0.72);
  }
  return toTex(canvas, true);
}

function makePhotoTex(): THREE.CanvasTexture {
  const w = 256, h = 320, { canvas, ctx } = makeCanvas(w, h);
  if (ctx) {
    ctx.fillStyle = "#ece6d8"; ctx.fillRect(0, 0, w, h);
    const px = 14, py = 14, pw = w - 28, ph = h - 46;
    const bg = ctx.createLinearGradient(px, py, px, py + ph);
    bg.addColorStop(0, "#1d2026"); bg.addColorStop(0.55, "#343840"); bg.addColorStop(1, "#181a1f");
    ctx.fillStyle = bg; ctx.fillRect(px, py, pw, ph);
    const cone = ctx.createRadialGradient(w * 0.52, py + ph * 0.42, 8, w * 0.52, py + ph * 0.45, 96);
    cone.addColorStop(0, "rgba(220,218,210,0.48)"); cone.addColorStop(1, "rgba(220,218,210,0)");
    ctx.fillStyle = cone; ctx.fillRect(px, py, pw, ph);
    ctx.fillStyle = "rgba(18,20,24,0.75)"; ctx.fillRect(px + 28, py + 128, pw - 56, 72);
    ctx.strokeStyle = "rgba(216,212,202,0.5)"; ctx.strokeRect(px + 42, py + 114, 54, 34);
    const rand = makeRand(7331);
    for (let i = 0; i < 450; i++) { const g = Math.floor(rand() * 255); ctx.fillStyle = `rgba(${g},${g},${g},0.08)`; ctx.fillRect(px + rand() * pw, py + rand() * ph, 2, 2); }
    ctx.fillStyle = "#3a3834"; ctx.font = 'bold 11px "Courier New", Courier, monospace'; ctx.textAlign = "center";
    ctx.fillText(T("VUE 06  //  26-MB", "VIEW 06  //  26-MB"), w * 0.5, h - 12);
  }
  return toTex(canvas, true);
}

function makeElasticTex(): THREE.CanvasTexture {
  const w = 128, h = 64, { canvas, ctx } = makeCanvas(w, h);
  if (ctx) {
    ctx.fillStyle = "#18191d"; ctx.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 6) { ctx.fillStyle = y % 12 === 0 ? "#25272d" : "#111216"; ctx.fillRect(0, y, w, 3); }
    for (let x = 0; x < w; x += 4) { ctx.fillStyle = x % 8 === 0 ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.18)"; ctx.fillRect(x, 0, 2, h); }
  }
  return toTex(canvas, true, true);
}

/* -------------------------------------------------------------------------- */
/* CaseFolder Component                                                       */
/* -------------------------------------------------------------------------- */

export function CaseFolder({
  open = 0,
  sheet,
  ...props
}: { open?: number; sheet?: THREE.Texture } & ThreeElements["group"]) {
  const { lang } = useI18n();
  const assets = useMemo(() => {
    LANG = lang;
    const geo = {
      backAndSpine: buildBackAndSpineGeo(),
      frontOuter: buildFrontCoverOuterGeo(),
      frontInner: buildFrontCoverInnerGeo(),
      frontEdge: buildBevelPerimeterGeo(FOLDER_W, FOLDER_D, CORNER_R, 0, COVER_T),
      staticMetal: buildStaticMetalGeo(),
      coverMetal: buildCoverMetalGeo(),
      staticBrass: buildStaticBrassGeo(),
      coverBrass: buildCoverBrassGeo(),
      paperStack: buildPaperStackAndTabsGeo(),
      topSheet: buildTopSheetGeo(),
      photo: buildPhotoGeo(),
      paperclip: buildPaperclipGeo(),
      elastic: buildElasticStrapGeo(),
    };
    const outerTex = makeCoverOuterTextures();
    const innerMap = makeCoverInnerMap();
    const backMap = makeBackAndSpineMap();
    const buckramBump = makeBuckramBumpTex();
    const metalRough = makeBrushedMetalRoughTex();
    const paperStackMap = makePaperStackAtlas();
    const topSheetMap = makeDefaultTopSheetTex();
    const photoMap = makePhotoTex();
    const elasticMap = makeElasticTex();

    // 8 static materials (+ 1 dynamic topSheetMat = 9 total, <= 10)
    const mat = {
      coverOuter: new THREE.MeshStandardMaterial({ map: outerTex.map, bumpMap: outerTex.bumpMap, bumpScale: 0.00055, roughness: 0.86, metalness: 0.04 }),
      coverInner: new THREE.MeshStandardMaterial({ map: innerMap, bumpMap: buckramBump, bumpScale: 0.00035, roughness: 0.84, metalness: 0.04 }),
      backAndSpine: new THREE.MeshStandardMaterial({ map: backMap, bumpMap: buckramBump, bumpScale: 0.00038, roughness: 0.86, metalness: 0.04 }),
      brushedMetal: new THREE.MeshStandardMaterial({ color: "#6b717c", roughnessMap: metalRough, roughness: 0.3, metalness: 0.78 }),
      brass: new THREE.MeshStandardMaterial({ color: "#b8964f", emissive: "#a07a30", emissiveIntensity: 0.1, roughnessMap: metalRough, roughness: 0.34, metalness: 0.76 }),
      paperStack: new THREE.MeshStandardMaterial({ map: paperStackMap, roughness: 0.89, metalness: 0.0 }),
      photo: new THREE.MeshStandardMaterial({ map: photoMap, roughness: 0.42, metalness: 0.02 }),
      elastic: new THREE.MeshStandardMaterial({ map: elasticMap, bumpMap: elasticMap, bumpScale: 0.00035, roughness: 0.86, metalness: 0.04 }),
    };
    const textures = [
      outerTex.map, outerTex.bumpMap, innerMap, backMap, buckramBump,
      metalRough, paperStackMap, topSheetMap, photoMap, elasticMap,
    ];
    return { geo, mat, topSheetMap, textures };
  }, [lang]);

  useEffect(() => {
    return () => {
      for (const g of Object.values(assets.geo)) g.dispose();
      for (const m of Object.values(assets.mat)) m.dispose();
      for (const t of assets.textures) t.dispose();
    };
  }, [assets]);

  const externalSheet = useMemo(() => {
    if (!sheet) return { map: null as THREE.Texture | null, owned: false };
    if (sheet.colorSpace === THREE.SRGBColorSpace) return { map: sheet, owned: false };
    const cloned = sheet.clone();
    cloned.colorSpace = THREE.SRGBColorSpace;
    cloned.needsUpdate = true;
    return { map: cloned, owned: true };
  }, [sheet]);

  useEffect(() => {
    return () => { if (externalSheet.owned && externalSheet.map) externalSheet.map.dispose(); };
  }, [externalSheet]);

  const topSheetMat = useMemo(
    () => new THREE.MeshStandardMaterial({ map: externalSheet.map ?? assets.topSheetMap, roughness: 0.87, metalness: 0.0 }),
    [assets.topSheetMap, externalSheet.map]
  );

  useEffect(() => {
    return () => { topSheetMat.dispose(); };
  }, [topSheetMat]);

  const coverRotZ = open * Math.PI;
  const strapU = THREE.MathUtils.clamp(open * 4.5, 0, 1);
  const strapSlide = 1 - Math.pow(1 - strapU, 3);
  const strapX = 0.228 + strapSlide * 0.088;
  const strapY = Math.sin(strapU * Math.PI) * 0.005;
  const strapZ = strapSlide * 0.006;

  return (
    <group {...props}>
      <mesh geometry={assets.geo.backAndSpine} material={assets.mat.backAndSpine} castShadow receiveShadow />
      <mesh geometry={assets.geo.staticMetal} material={assets.mat.brushedMetal} castShadow receiveShadow />
      <mesh geometry={assets.geo.staticBrass} material={assets.mat.brass} castShadow receiveShadow />
      <mesh geometry={assets.geo.paperStack} material={assets.mat.paperStack} castShadow receiveShadow />

      <mesh
        name="top-sheet"
        position={[0.136, 0.0204, 0.001]}
        rotation={[0, -0.01, 0]}
        geometry={assets.geo.topSheet}
        material={topSheetMat}
        castShadow
        receiveShadow
      />

      <group visible={!sheet} position={[0.194, 0.021, -0.054]} rotation={[0, 0.095, 0]}>
        <mesh geometry={assets.geo.photo} material={assets.mat.photo} castShadow receiveShadow />
        <mesh geometry={assets.geo.paperclip} material={assets.mat.brushedMetal} castShadow />
      </group>

      <group name="cover" position={[0, SPINE_HINGE_Y, 0]} rotation={[0, 0, coverRotZ]}>
        <mesh geometry={assets.geo.frontOuter} material={assets.mat.coverOuter} castShadow receiveShadow />
        <mesh geometry={assets.geo.frontInner} material={assets.mat.coverInner} castShadow receiveShadow />
        <mesh geometry={assets.geo.frontEdge} material={assets.mat.backAndSpine} castShadow receiveShadow />
        <mesh geometry={assets.geo.coverMetal} material={assets.mat.brushedMetal} castShadow receiveShadow />
        <mesh geometry={assets.geo.coverBrass} material={assets.mat.brass} castShadow receiveShadow />
      </group>

      <group
        name="elastic-strap"
        visible={!sheet}
        position={[strapX, strapY, strapZ]}
        rotation={[0, strapSlide * 0.15, 0]}
        scale={[1, 1 - strapSlide * 0.58, 1 + strapSlide * 0.02]}
      >
        <mesh geometry={assets.geo.elastic} material={assets.mat.elastic} castShadow receiveShadow />
      </group>
    </group>
  );
}
