/* Rue haussmannienne mouillée : chaussée, caniveaux pavés, trottoirs, potelets, réverbères (modèle conçu avec Gemini) */
import { useEffect, useMemo, useRef } from "react";
import type { ThreeElements } from "@react-three/fiber";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

function createRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function normalizeForMerge(raw: THREE.BufferGeometry): THREE.BufferGeometry {
  const g = raw.index ? raw.toNonIndexed() : raw.clone();
  if (!g.getAttribute("normal")) {
    g.computeVertexNormals();
  }
  const pos = g.getAttribute("position");
  if (!g.getAttribute("uv") && pos) {
    g.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(pos.count * 2), 2));
  }
  for (const name of Object.keys(g.attributes)) {
    if (name !== "position" && name !== "normal" && name !== "uv") {
      g.deleteAttribute(name);
    }
  }
  return g;
}

function mergeAll(rawGeoms: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const normalized = rawGeoms.map(normalizeForMerge);
  for (const r of rawGeoms) {
    r.dispose();
  }
  const merged = mergeGeometries(normalized, false);
  for (const n of normalized) {
    n.dispose();
  }
  if (!merged) {
    throw new Error("Failed to merge WetStreet geometries");
  }
  return merged;
}

function createRibbonStrip(
  profileXY: ReadonlyArray<readonly [number, number]>,
  zMin: number,
  zMax: number,
  uLength: number,
  vRepeat: number
): THREE.BufferGeometry {
  const segCount = profileXY.length - 1;
  const positions = new Float32Array(segCount * 6 * 3);
  const uvs = new Float32Array(segCount * 6 * 2);

  let accumDist = 0;
  const dists: number[] = [0];
  for (let i = 0; i < segCount; i++) {
    const dx = profileXY[i + 1][0] - profileXY[i][0];
    const dy = profileXY[i + 1][1] - profileXY[i][1];
    accumDist += Math.hypot(dx, dy);
    dists.push(accumDist);
  }
  const denom = uLength > 0 ? uLength : Math.max(accumDist, 0.001);

  let pIdx = 0;
  let uvIdx = 0;
  for (let i = 0; i < segCount; i++) {
    const [x0, y0] = profileXY[i];
    const [x1, y1] = profileXY[i + 1];
    const u0 = dists[i] / denom;
    const u1 = dists[i + 1] / denom;

    // Counter-clockwise winding for outward/upward normals
    positions[pIdx++] = x0;
    positions[pIdx++] = y0;
    positions[pIdx++] = zMax;
    uvs[uvIdx++] = u0;
    uvs[uvIdx++] = 0;

    positions[pIdx++] = x1;
    positions[pIdx++] = y1;
    positions[pIdx++] = zMax;
    uvs[uvIdx++] = u1;
    uvs[uvIdx++] = 0;

    positions[pIdx++] = x1;
    positions[pIdx++] = y1;
    positions[pIdx++] = zMin;
    uvs[uvIdx++] = u1;
    uvs[uvIdx++] = vRepeat;

    positions[pIdx++] = x0;
    positions[pIdx++] = y0;
    positions[pIdx++] = zMax;
    uvs[uvIdx++] = u0;
    uvs[uvIdx++] = 0;

    positions[pIdx++] = x1;
    positions[pIdx++] = y1;
    positions[pIdx++] = zMin;
    uvs[uvIdx++] = u1;
    uvs[uvIdx++] = vRepeat;

    positions[pIdx++] = x0;
    positions[pIdx++] = y0;
    positions[pIdx++] = zMin;
    uvs[uvIdx++] = u0;
    uvs[uvIdx++] = vRepeat;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geo.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));
  geo.computeVertexNormals();
  return geo;
}

function createHorizontalPatch(
  xMin: number,
  xMax: number,
  zMin: number,
  zMax: number,
  y: number,
  flipV: boolean
): THREE.BufferGeometry {
  const geo = new THREE.BufferGeometry();
  const positions = new Float32Array([
    xMin, y, zMax,
    xMax, y, zMax,
    xMax, y, zMin,
    xMin, y, zMax,
    xMax, y, zMin,
    xMin, y, zMin,
  ]);

  const toU = (x: number): number => (Math.abs(x) - 4.08) / (6.9 - 4.08);
  const toV = (z: number): number => {
    const t = (z + 20) / 40;
    return flipV ? 1 - t : t;
  };

  const u0 = toU(xMin);
  const u1 = toU(xMax);
  const vMax = toV(zMax);
  const vMin = toV(zMin);

  const uvs = new Float32Array([
    u0, vMax,
    u1, vMax,
    u1, vMin,
    u0, vMax,
    u1, vMin,
    u0, vMin,
  ]);

  geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geo.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));
  geo.computeVertexNormals();
  return geo;
}

function makeCanvas(w: number, h: number): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c;
}

function configureTexture(
  canvas: HTMLCanvasElement,
  isColor: boolean,
  repeatX: number,
  repeatY: number
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 8;
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

interface PuddleShape {
  x: number;
  y: number;
  rx: number;
  ry: number;
  rot: number;
  strength: number;
}

function createRoadTextures(): {
  map: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const w = 512;
  const h = 2048;
  const rng = createRng(195407);

  const colorCanvas = makeCanvas(w, h);
  const roughCanvas = makeCanvas(w, h);
  const bumpCanvas = makeCanvas(w, h);

  const cCtx = colorCanvas.getContext("2d");
  const rCtx = roughCanvas.getContext("2d");
  const bCtx = bumpCanvas.getContext("2d");

  const puddles: PuddleShape[] = [];
  // Puddles biased along wheel ruts and road edges near gutters
  const rutAnchors = [0.09, 0.24, 0.42, 0.58, 0.76, 0.91];
  for (let i = 0; i < 42; i++) {
    const anchor = rutAnchors[Math.floor(rng() * rutAnchors.length)];
    const px = (anchor + (rng() - 0.5) * 0.14) * w;
    const py = rng() * h;
    const rx = (0.045 + rng() * 0.1) * w;
    const ry = (0.025 + rng() * 0.085) * h;
    puddles.push({
      x: px,
      y: py,
      rx,
      ry,
      rot: (rng() - 0.5) * 0.28,
      strength: 0.7 + rng() * 0.3,
    });
  }

  if (cCtx && rCtx && bCtx) {
    // 1. Base damp wet asphalt
    cCtx.fillStyle = "#1d2026";
    cCtx.fillRect(0, 0, w, h);

    rCtx.fillStyle = "rgb(49,49,49)"; // ~0.19 roughness on damp asphalt
    rCtx.fillRect(0, 0, w, h);

    bCtx.fillStyle = "rgb(128,128,128)";
    bCtx.fillRect(0, 0, w, h);

    // Subtle tonal patches & damp variations
    for (let i = 0; i < 90; i++) {
      const x = rng() * w;
      const y = rng() * h;
      const rad = 30 + rng() * 110;
      const g = cCtx.createRadialGradient(x, y, 2, x, y, rad);
      const tone = rng() > 0.5 ? "rgba(38,42,49,0.22)" : "rgba(14,16,20,0.24)";
      g.addColorStop(0, tone);
      g.addColorStop(1, "rgba(0,0,0,0)");
      cCtx.fillStyle = g;
      cCtx.fillRect(x - rad, y - rad, rad * 2, rad * 2);

      const rg = rCtx.createRadialGradient(x, y, 2, x, y, rad);
      const rv = Math.floor(38 + rng() * 18);
      rg.addColorStop(0, `rgba(${rv},${rv},${rv},0.45)`);
      rg.addColorStop(1, `rgba(${rv},${rv},${rv},0)`);
      rCtx.fillStyle = rg;
      rCtx.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }

    // Longitudinal worn tyre tracks (slightly smoother & darker)
    const wheelTracks = [0.22, 0.36, 0.64, 0.78];
    for (const tx of wheelTracks) {
      const cx = tx * w;
      const tw = w * 0.08;
      const cg = cCtx.createLinearGradient(cx - tw, 0, cx + tw, 0);
      cg.addColorStop(0, "rgba(10,12,16,0)");
      cg.addColorStop(0.5, "rgba(10,12,16,0.34)");
      cg.addColorStop(1, "rgba(10,12,16,0)");
      cCtx.fillStyle = cg;
      cCtx.fillRect(cx - tw, 0, tw * 2, h);

      const rg = rCtx.createLinearGradient(cx - tw, 0, cx + tw, 0);
      rg.addColorStop(0, "rgba(30,30,30,0)");
      rg.addColorStop(0.5, "rgba(30,30,30,0.65)");
      rg.addColorStop(1, "rgba(30,30,30,0)");
      rCtx.fillStyle = rg;
      rCtx.fillRect(cx - tw, 0, tw * 2, h);
    }

    // Fine asphalt aggregate speckles
    for (let i = 0; i < 24000; i++) {
      const x = rng() * w;
      const y = rng() * h;
      const sz = 1 + rng() * 1.6;
      const bright = rng() > 0.45;
      cCtx.fillStyle = bright ? "rgba(72,78,88,0.22)" : "rgba(8,10,13,0.28)";
      cCtx.fillRect(x, y, sz, sz);

      bCtx.fillStyle = bright ? "rgba(182,182,182,0.45)" : "rgba(76,76,76,0.45)";
      bCtx.fillRect(x, y, sz, sz);
    }

    // Tar repair cracks
    cCtx.strokeStyle = "rgba(8,9,12,0.65)";
    rCtx.strokeStyle = "rgba(24,24,24,0.6)";
    bCtx.strokeStyle = "rgba(92,92,92,0.6)";
    for (let c = 0; c < 12; c++) {
      let cx = rng() * w;
      let cy = rng() * h;
      const steps = 8 + Math.floor(rng() * 10);
      cCtx.lineWidth = 1.6;
      rCtx.lineWidth = 2.2;
      bCtx.lineWidth = 1.6;
      cCtx.beginPath();
      rCtx.beginPath();
      bCtx.beginPath();
      cCtx.moveTo(cx, cy);
      rCtx.moveTo(cx, cy);
      bCtx.moveTo(cx, cy);
      for (let s = 0; s < steps; s++) {
        cx += (rng() - 0.5) * 34;
        cy += (rng() - 0.5) * 90;
        cCtx.lineTo(cx, cy);
        rCtx.lineTo(cx, cy);
        bCtx.lineTo(cx, cy);
      }
      cCtx.stroke();
      rCtx.stroke();
      bCtx.stroke();
    }

    // Worn white dashed centre line (x = 0 => u = 0.5)
    const drawWornLineRect = (x0: number, y0: number, lw: number, lh: number): void => {
      cCtx.fillStyle = "rgba(188,192,196,0.58)";
      cCtx.fillRect(x0, y0, lw, lh);
      // Wear & grit cutouts over the paint
      const scuffs = Math.floor((lw * lh) / 36);
      for (let k = 0; k < scuffs; k++) {
        const sx = x0 + rng() * lw;
        const sy = y0 + rng() * lh;
        cCtx.fillStyle = rng() > 0.3 ? "rgba(24,27,33,0.62)" : "rgba(215,218,220,0.28)";
        cCtx.fillRect(sx, sy, 1 + rng() * 3.5, 2 + rng() * 6);
      }
    };

    const centerLineW = (0.14 / 7) * w;
    const dashLen = (3.0 / 40) * h;
    const pitch = (6.4 / 40) * h;
    for (let y = (1.6 / 40) * h; y < h - dashLen * 0.4; y += pitch) {
      drawWornLineRect(w * 0.5 - centerLineW * 0.5, y, centerLineW, Math.min(dashLen, h - y));
    }

    // Worn white edge lines near kerbs (x = ±3.34m)
    const edgeLineW = (0.11 / 7) * w;
    const leftEdgeX = ((3.5 - 3.34) / 7) * w - edgeLineW * 0.5;
    const rightEdgeX = ((3.5 + 3.34) / 7) * w - edgeLineW * 0.5;
    const edgeSegLen = (2.6 / 40) * h;
    const edgeGap = (0.9 / 40) * h;
    for (let y = 0; y < h; y += edgeSegLen + edgeGap) {
      const segH = Math.min(edgeSegLen, h - y);
      drawWornLineRect(leftEdgeX, y, edgeLineW, segH);
      drawWornLineRect(rightEdgeX, y, edgeLineW, segH);
    }

    // Registered puddle pass across color (darker), roughness (mirror-smooth 0.08), and bump (flat)
    for (const p of puddles) {
      const drawPuddleEllipse = (
        ctx: CanvasRenderingContext2D,
        inner: string,
        mid: string,
        outer: string
      ): void => {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.scale(1, p.ry / p.rx);
        const grad = ctx.createRadialGradient(0, 0, p.rx * 0.15, 0, 0, p.rx);
        grad.addColorStop(0, inner);
        grad.addColorStop(0.68, mid);
        grad.addColorStop(1, outer);
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(0, 0, p.rx, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      };

      drawPuddleEllipse(
        cCtx,
        `rgba(7,9,13,${0.62 * p.strength})`,
        `rgba(9,11,15,${0.48 * p.strength})`,
        "rgba(9,11,15,0)"
      );
      // Roughness ~0.08 (pixel 20) in puddle interior
      drawPuddleEllipse(
        rCtx,
        `rgba(20,20,20,${0.95 * p.strength})`,
        `rgba(23,23,23,${0.82 * p.strength})`,
        "rgba(23,23,23,0)"
      );
      // Flatten bump normals over puddle water
      drawPuddleEllipse(
        bCtx,
        `rgba(128,128,128,${0.96 * p.strength})`,
        `rgba(128,128,128,${0.84 * p.strength})`,
        "rgba(128,128,128,0)"
      );
    }

    // Subtle dark wet sheen strip along both road edges feeding into gutters
    const edgeWetW = w * 0.06;
    for (const side of [0, 1]) {
      const xStart = side === 0 ? 0 : w - edgeWetW;
      const cg = cCtx.createLinearGradient(
        side === 0 ? 0 : w,
        0,
        side === 0 ? edgeWetW : w - edgeWetW,
        0
      );
      cg.addColorStop(0, "rgba(7,9,13,0.62)");
      cg.addColorStop(1, "rgba(7,9,13,0)");
      cCtx.fillStyle = cg;
      cCtx.fillRect(xStart, 0, edgeWetW, h);

      const rg = rCtx.createLinearGradient(
        side === 0 ? 0 : w,
        0,
        side === 0 ? edgeWetW : w - edgeWetW,
        0
      );
      rg.addColorStop(0, "rgba(20,20,20,0.88)");
      rg.addColorStop(1, "rgba(20,20,20,0)");
      rCtx.fillStyle = rg;
      rCtx.fillRect(xStart, 0, edgeWetW, h);
    }
  }

  return {
    map: configureTexture(colorCanvas, true, 1, 1),
    roughnessMap: configureTexture(roughCanvas, false, 1, 1),
    bumpMap: configureTexture(bumpCanvas, false, 1, 1),
  };
}

function createSidewalkTextures(): {
  map: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const w = 512;
  const h = 2048;
  const rng = createRng(88421);

  const colorCanvas = makeCanvas(w, h);
  const roughCanvas = makeCanvas(w, h);
  const bumpCanvas = makeCanvas(w, h);

  const cCtx = colorCanvas.getContext("2d");
  const rCtx = roughCanvas.getContext("2d");
  const bCtx = bumpCanvas.getContext("2d");

  if (cCtx && rCtx && bCtx) {
    // Slightly lighter cool wet Parisian bitumen/flagstone grey
    cCtx.fillStyle = "#343942";
    cCtx.fillRect(0, 0, w, h);

    rCtx.fillStyle = "rgb(68,68,68)"; // ~0.26 damp flagstone
    rCtx.fillRect(0, 0, w, h);

    bCtx.fillStyle = "rgb(132,132,132)";
    bCtx.fillRect(0, 0, w, h);

    // Subtle flagstone slab grid (3 slabs across ~2.82m width, ~1.25m long along z)
    const cols = 3;
    const rows = 32;
    const cw = w / cols;
    const rh = h / rows;

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const shade = Math.floor(48 + rng() * 16);
        cCtx.fillStyle = `rgb(${shade},${shade + 4},${shade + 10})`;
        cCtx.fillRect(c * cw + 2, r * rh + 2, cw - 4, rh - 4);

        const rv = Math.floor(56 + rng() * 20);
        rCtx.fillStyle = `rgb(${rv},${rv},${rv})`;
        rCtx.fillRect(c * cw + 2, r * rh + 2, cw - 4, rh - 4);
      }
    }

    // Wet dark mortar / expansion joints
    cCtx.strokeStyle = "rgba(16,19,24,0.75)";
    cCtx.lineWidth = 3;
    rCtx.strokeStyle = "rgba(32,32,32,0.8)";
    rCtx.lineWidth = 3;
    bCtx.strokeStyle = "rgba(62,62,62,0.85)";
    bCtx.lineWidth = 3;

    for (let c = 0; c <= cols; c++) {
      const x = c * cw;
      cCtx.beginPath();
      cCtx.moveTo(x, 0);
      cCtx.lineTo(x, h);
      cCtx.stroke();
      rCtx.beginPath();
      rCtx.moveTo(x, 0);
      rCtx.lineTo(x, h);
      rCtx.stroke();
      bCtx.beginPath();
      bCtx.moveTo(x, 0);
      bCtx.lineTo(x, h);
      bCtx.stroke();
    }
    for (let r = 0; r <= rows; r++) {
      const y = r * rh;
      cCtx.beginPath();
      cCtx.moveTo(0, y);
      cCtx.lineTo(w, y);
      cCtx.stroke();
      rCtx.beginPath();
      rCtx.moveTo(0, y);
      rCtx.lineTo(w, y);
      rCtx.stroke();
      bCtx.beginPath();
      bCtx.moveTo(0, y);
      bCtx.lineTo(w, y);
      bCtx.stroke();
    }

    // Fine stone/asphalt micro-speckle
    for (let i = 0; i < 16000; i++) {
      const x = rng() * w;
      const y = rng() * h;
      const bright = rng() > 0.5;
      cCtx.fillStyle = bright ? "rgba(105,112,124,0.16)" : "rgba(18,21,26,0.22)";
      cCtx.fillRect(x, y, 1.5, 1.5);
      bCtx.fillStyle = bright ? "rgba(168,168,168,0.32)" : "rgba(92,92,92,0.32)";
      bCtx.fillRect(x, y, 1.5, 1.5);
    }

    // Sidewalk rainwater puddles
    for (let i = 0; i < 26; i++) {
      const px = (0.15 + rng() * 0.7) * w;
      const py = rng() * h;
      const rx = (0.08 + rng() * 0.18) * w;
      const ry = (0.02 + rng() * 0.055) * h;
      const rot = (rng() - 0.5) * 0.4;

      const stamp = (ctx: CanvasRenderingContext2D, c0: string, c1: string, c2: string): void => {
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(rot);
        ctx.scale(1, ry / rx);
        const g = ctx.createRadialGradient(0, 0, rx * 0.12, 0, 0, rx);
        g.addColorStop(0, c0);
        g.addColorStop(0.65, c1);
        g.addColorStop(1, c2);
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(0, 0, rx, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      };

      stamp(cCtx, "rgba(15,18,23,0.52)", "rgba(18,21,27,0.38)", "rgba(18,21,27,0)");
      stamp(rCtx, "rgba(24,24,24,0.92)", "rgba(28,28,28,0.75)", "rgba(28,28,28,0)");
      stamp(bCtx, "rgba(128,128,128,0.92)", "rgba(128,128,128,0.75)", "rgba(128,128,128,0)");
    }
  }

  return {
    map: configureTexture(colorCanvas, true, 1, 1),
    roughnessMap: configureTexture(roughCanvas, false, 1, 1),
    bumpMap: configureTexture(bumpCanvas, false, 1, 1),
  };
}

function createCobbleTextures(): {
  map: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const w = 256;
  const h = 512;
  const rng = createRng(40112);

  const colorCanvas = makeCanvas(w, h);
  const roughCanvas = makeCanvas(w, h);
  const bumpCanvas = makeCanvas(w, h);

  const cCtx = colorCanvas.getContext("2d");
  const rCtx = roughCanvas.getContext("2d");
  const bCtx = bumpCanvas.getContext("2d");

  if (cCtx && rCtx && bCtx) {
    // Dark wet mortar bed
    cCtx.fillStyle = "#101318";
    cCtx.fillRect(0, 0, w, h);

    rCtx.fillStyle = "rgb(20,20,20)"; // Mirror-wet joints & gutter channel
    rCtx.fillRect(0, 0, w, h);

    bCtx.fillStyle = "rgb(52,52,52)";
    bCtx.fillRect(0, 0, w, h);

    const cols = 3;
    const rows = 10;
    const cw = w / cols;
    const rh = h / rows;

    for (let c = 0; c < cols; c++) {
      const yOffset = (c % 2) * (rh * 0.5);
      for (let r = -1; r <= rows; r++) {
        const x = c * cw + 4;
        const y = r * rh + yOffset + 4;
        const sw = cw - 8;
        const sh = rh - 8;

        const base = Math.floor(34 + rng() * 20);
        const warmShift = Math.floor((rng() - 0.5) * 6);
        cCtx.fillStyle = `rgb(${base + warmShift},${base + 2},${base + 6})`;
        cCtx.fillRect(x, y, sw, sh);

        // Crown specular highlight variation
        const rv = Math.floor(32 + rng() * 22);
        rCtx.fillStyle = `rgb(${rv},${rv},${rv})`;
        rCtx.fillRect(x + 2, y + 2, sw - 4, sh - 4);

        const bv = Math.floor(178 + rng() * 44);
        bCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
        bCtx.fillRect(x + 2, y + 2, sw - 4, sh - 4);
      }
    }

    // Running rainwater sheen concentrated down the gutter trough
    const waterGrad = rCtx.createLinearGradient(0, 0, w, 0);
    waterGrad.addColorStop(0, "rgba(22,22,22,0.15)");
    waterGrad.addColorStop(0.55, "rgba(18,18,18,0.78)");
    waterGrad.addColorStop(1, "rgba(22,22,22,0.55)");
    rCtx.fillStyle = waterGrad;
    rCtx.fillRect(0, 0, w, h);

    const darkWater = cCtx.createLinearGradient(0, 0, w, 0);
    darkWater.addColorStop(0, "rgba(8,10,14,0.1)");
    darkWater.addColorStop(0.55, "rgba(8,10,14,0.45)");
    darkWater.addColorStop(1, "rgba(8,10,14,0.35)");
    cCtx.fillStyle = darkWater;
    cCtx.fillRect(0, 0, w, h);
  }

  return {
    map: configureTexture(colorCanvas, true, 1, 24),
    roughnessMap: configureTexture(roughCanvas, false, 1, 24),
    bumpMap: configureTexture(bumpCanvas, false, 1, 24),
  };
}

function createKerbTextures(): {
  map: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const w = 256;
  const h = 512;
  const rng = createRng(77203);

  const colorCanvas = makeCanvas(w, h);
  const roughCanvas = makeCanvas(w, h);
  const bumpCanvas = makeCanvas(w, h);

  const cCtx = colorCanvas.getContext("2d");
  const rCtx = roughCanvas.getContext("2d");
  const bCtx = bumpCanvas.getContext("2d");

  if (cCtx && rCtx && bCtx) {
    cCtx.fillStyle = "#3f444c";
    cCtx.fillRect(0, 0, w, h);

    rCtx.fillStyle = "rgb(66,66,66)";
    rCtx.fillRect(0, 0, w, h);

    bCtx.fillStyle = "rgb(132,132,132)";
    bCtx.fillRect(0, 0, w, h);

    // 4 granite kerbstone blocks per tile (1m each at repeatY = 10)
    const blocks = 4;
    const bh = h / blocks;
    for (let i = 0; i < blocks; i++) {
      const shade = Math.floor(58 + rng() * 14);
      cCtx.fillStyle = `rgb(${shade},${shade + 3},${shade + 7})`;
      cCtx.fillRect(0, i * bh + 2, w, bh - 4);
    }

    // Granite mineral speckle
    for (let i = 0; i < 6500; i++) {
      const x = rng() * w;
      const y = rng() * h;
      const light = rng() > 0.45;
      cCtx.fillStyle = light ? "rgba(130,136,144,0.22)" : "rgba(22,25,30,0.28)";
      cCtx.fillRect(x, y, 2, 2);
      bCtx.fillStyle = light ? "rgba(176,176,176,0.35)" : "rgba(86,86,86,0.35)";
      bCtx.fillRect(x, y, 2, 2);
    }

    // Block mortar joints
    cCtx.fillStyle = "rgba(14,16,20,0.85)";
    rCtx.fillStyle = "rgb(36,36,36)";
    bCtx.fillStyle = "rgb(48,48,48)";
    for (let i = 0; i < blocks; i++) {
      const y = i * bh;
      cCtx.fillRect(0, y, w, 4);
      rCtx.fillRect(0, y, w, 4);
      bCtx.fillRect(0, y, w, 4);
    }
  }

  return {
    map: configureTexture(colorCanvas, true, 1, 10),
    roughnessMap: configureTexture(roughCanvas, false, 1, 10),
    bumpMap: configureTexture(bumpCanvas, false, 1, 10),
  };
}

function createBarkTextures(): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const w = 256;
  const h = 512;
  const rng = createRng(55319);

  const colorCanvas = makeCanvas(w, h);
  const bumpCanvas = makeCanvas(w, h);
  const cCtx = colorCanvas.getContext("2d");
  const bCtx = bumpCanvas.getContext("2d");

  if (cCtx && bCtx) {
    cCtx.fillStyle = "#221f1c";
    cCtx.fillRect(0, 0, w, h);
    bCtx.fillStyle = "rgb(122,122,122)";
    bCtx.fillRect(0, 0, w, h);

    // Subtle rain-darkened plane-tree mottled patches
    for (let i = 0; i < 65; i++) {
      const x = rng() * w;
      const y = rng() * h;
      const rx = 8 + rng() * 24;
      const ry = 18 + rng() * 52;
      cCtx.fillStyle = rng() > 0.45 ? "rgba(56,53,46,0.36)" : "rgba(20,18,16,0.45)";
      cCtx.beginPath();
      cCtx.ellipse(x, y, rx, ry, (rng() - 0.5) * 0.25, 0, Math.PI * 2);
      cCtx.fill();
    }

    // Vertical bark fissures
    for (let i = 0; i < 120; i++) {
      const x = rng() * w;
      const y = rng() * h;
      const len = 35 + rng() * 140;
      cCtx.strokeStyle = "rgba(12,11,10,0.65)";
      cCtx.lineWidth = 1 + rng() * 2.2;
      cCtx.beginPath();
      cCtx.moveTo(x, y);
      cCtx.lineTo(x + (rng() - 0.5) * 8, y + len);
      cCtx.stroke();

      bCtx.strokeStyle = rng() > 0.3 ? "rgba(52,52,52,0.75)" : "rgba(195,195,195,0.45)";
      bCtx.lineWidth = 1.5 + rng() * 2;
      bCtx.beginPath();
      bCtx.moveTo(x, y);
      bCtx.lineTo(x + (rng() - 0.5) * 8, y + len);
      bCtx.stroke();
    }
  }

  return {
    map: configureTexture(colorCanvas, true, 2, 4),
    bumpMap: configureTexture(bumpCanvas, false, 2, 4),
  };
}

function buildParisianBollardGeometry(): THREE.BufferGeometry {
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.068, 0.0),
    new THREE.Vector2(0.068, 0.045),
    new THREE.Vector2(0.056, 0.065),
    new THREE.Vector2(0.053, 0.16),
    new THREE.Vector2(0.059, 0.18),
    new THREE.Vector2(0.048, 0.205),
    new THREE.Vector2(0.041, 0.72),
    new THREE.Vector2(0.053, 0.742),
    new THREE.Vector2(0.053, 0.772),
    new THREE.Vector2(0.039, 0.792),
    new THREE.Vector2(0.047, 0.822),
    new THREE.Vector2(0.045, 0.855),
    new THREE.Vector2(0.031, 0.882),
    new THREE.Vector2(0.014, 0.896),
    new THREE.Vector2(0.001, 0.902),
  ];
  const geo = new THREE.LatheGeometry(pts, 14);
  geo.computeVertexNormals();
  return geo;
}

function buildFlutedShaft(
  bottomR: number,
  topR: number,
  height: number,
  flutes: number,
  baseY: number
): THREE.BufferGeometry {
  const radialSegs = flutes * 4;
  const geo = new THREE.CylinderGeometry(topR, bottomR, height, radialSegs, 1, false);
  const pos = geo.getAttribute("position");
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const r = Math.hypot(x, z);
    if (r > 0.001) {
      const angle = Math.atan2(z, x);
      const wave = 1 - 0.06 * (0.5 - 0.5 * Math.cos(flutes * angle));
      pos.setX(i, x * wave);
      pos.setZ(i, z * wave);
    }
  }
  geo.translate(0, baseY + height * 0.5, 0);
  geo.computeVertexNormals();
  return geo;
}

function buildParisianLampGeometries(): {
  postGeo: THREE.BufferGeometry;
  glassGeo: THREE.BufferGeometry;
  coreGeo: THREE.BufferGeometry;
} {
  const parts: THREE.BufferGeometry[] = [];

  // Octagonal stepped cast-iron pedestal (0 to 0.95m)
  const plinthPts: THREE.Vector2[] = [
    new THREE.Vector2(0.185, 0.0),
    new THREE.Vector2(0.185, 0.08),
    new THREE.Vector2(0.16, 0.12),
    new THREE.Vector2(0.148, 0.24),
    new THREE.Vector2(0.158, 0.27),
    new THREE.Vector2(0.132, 0.31),
    new THREE.Vector2(0.118, 0.82),
    new THREE.Vector2(0.138, 0.86),
    new THREE.Vector2(0.122, 0.90),
    new THREE.Vector2(0.095, 0.95),
  ];
  parts.push(new THREE.LatheGeometry(plinthPts, 8));

  // Fluted cast-iron column (0.95m to 3.60m)
  parts.push(buildFlutedShaft(0.09, 0.056, 2.65, 12, 0.95));

  // Moulded capital & collar (3.60m to 3.84m)
  const capPts: THREE.Vector2[] = [
    new THREE.Vector2(0.056, 3.58),
    new THREE.Vector2(0.082, 3.62),
    new THREE.Vector2(0.068, 3.67),
    new THREE.Vector2(0.096, 3.74),
    new THREE.Vector2(0.115, 3.79),
    new THREE.Vector2(0.072, 3.83),
    new THREE.Vector2(0.132, 3.92),
    new THREE.Vector2(0.132, 3.95),
    new THREE.Vector2(0.04, 3.95),
  ];
  parts.push(new THREE.LatheGeometry(capPts, 12));

  // Classic Parisian ladder-rest crossbar at y = 3.48m
  const bar = new THREE.CylinderGeometry(0.013, 0.013, 0.44, 8);
  bar.rotateZ(Math.PI / 2);
  bar.translate(0, 3.48, 0);
  parts.push(bar);

  for (const sx of [-0.225, 0.225]) {
    const knob = new THREE.SphereGeometry(0.022, 8, 6);
    knob.translate(sx, 3.48, 0);
    parts.push(knob);
  }

  // Hexagonal lantern cage ribs (6 angled iron struts from y=3.94 to y=4.34)
  const botR = 0.13;
  const topR = 0.21;
  const botY = 3.94;
  const topY = 4.34;
  const up = new THREE.Vector3(0, 1, 0);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const p0 = new THREE.Vector3(Math.cos(a) * botR, botY, Math.sin(a) * botR);
    const p1 = new THREE.Vector3(Math.cos(a) * topR, topY, Math.sin(a) * topR);
    const dir = p1.clone().sub(p0);
    const len = dir.length();
    const rib = new THREE.CylinderGeometry(0.01, 0.011, len + 0.02, 6);
    const q = new THREE.Quaternion().setFromUnitVectors(up, dir.normalize());
    rib.applyQuaternion(q);
    rib.translate((p0.x + p1.x) * 0.5, (p0.y + p1.y) * 0.5, (p0.z + p1.z) * 0.5);
    parts.push(rib);
  }

  // Flared hexagonal pagoda hood + spire finial (4.33m to 4.68m)
  const hoodPts: THREE.Vector2[] = [
    new THREE.Vector2(0.18, 4.33),
    new THREE.Vector2(0.245, 4.345),
    new THREE.Vector2(0.225, 4.375),
    new THREE.Vector2(0.14, 4.43),
    new THREE.Vector2(0.068, 4.50),
    new THREE.Vector2(0.032, 4.55),
    new THREE.Vector2(0.044, 4.575),
    new THREE.Vector2(0.016, 4.61),
    new THREE.Vector2(0.002, 4.68),
  ];
  parts.push(new THREE.LatheGeometry(hoodPts, 6));

  const postGeo = mergeAll(parts);

  // Warm emissive hexagonal lantern glass
  const glassGeo = new THREE.CylinderGeometry(0.196, 0.122, 0.39, 6, 1, false);
  glassGeo.translate(0, 4.14, 0);

  // Inner brighter incandescent mantle core
  const coreGeo = new THREE.SphereGeometry(0.056, 10, 8);
  coreGeo.scale(1, 1.5, 1);
  coreGeo.translate(0, 4.16, 0);

  return { postGeo, glassGeo, coreGeo };
}

function buildTreeGrateParts(cx: number, cz: number, surfaceY: number): THREE.BufferGeometry[] {
  const parts: THREE.BufferGeometry[] = [];
  const half = 0.7; // 1.4m x 1.4m grate
  const border = 0.055;
  const thick = 0.018;
  const yCenter = surfaceY + 0.002;

  // Outer square frame
  const north = new THREE.BoxGeometry(half * 2, thick, border);
  north.translate(cx, yCenter, cz - half + border * 0.5);
  parts.push(north);

  const south = new THREE.BoxGeometry(half * 2, thick, border);
  south.translate(cx, yCenter, cz + half - border * 0.5);
  parts.push(south);

  const west = new THREE.BoxGeometry(border, thick, half * 2 - border * 2);
  west.translate(cx - half + border * 0.5, yCenter, cz);
  parts.push(west);

  const east = new THREE.BoxGeometry(border, thick, half * 2 - border * 2);
  east.translate(cx + half - border * 0.5, yCenter, cz);
  parts.push(east);

  // Inner circular collar & concentric decorative rings
  const rings: Array<{ radius: number; width: number; segs: number }> = [
    { radius: 0.28, width: 0.038, segs: 16 },
    { radius: 0.45, width: 0.022, segs: 16 },
    { radius: 0.60, width: 0.022, segs: 16 },
  ];
  for (const ring of rings) {
    for (let i = 0; i < ring.segs; i++) {
      const a0 = (i / ring.segs) * Math.PI * 2;
      const a1 = ((i + 1) / ring.segs) * Math.PI * 2;
      const am = (a0 + a1) * 0.5;
      const chord = 2 * ring.radius * Math.sin(Math.PI / ring.segs) + 0.008;
      const seg = new THREE.BoxGeometry(chord, thick * 0.9, ring.width);
      seg.rotateY(-am + Math.PI / 2);
      seg.translate(cx + Math.cos(am) * ring.radius, yCenter, cz + Math.sin(am) * ring.radius);
      parts.push(seg);
    }
  }

  // 16 radial ribs connecting inner collar cleanly to outer square border
  const innerR = 0.28;
  const outerBox = half - border * 0.45;
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const endR = outerBox / Math.max(Math.abs(ca), Math.abs(sa));
    const len = Math.max(0.05, endR - innerR);
    const midR = innerR + len * 0.5;
    const spoke = new THREE.BoxGeometry(len, thick * 0.9, 0.022);
    spoke.rotateY(-a);
    spoke.translate(cx + ca * midR, yCenter, cz + sa * midR);
    parts.push(spoke);
  }

  return parts;
}

function buildDrainGrateParts(
  cx: number,
  cz: number,
  sideSign: -1 | 1
): {
  ironParts: THREE.BufferGeometry[];
  recessParts: THREE.BufferGeometry[];
} {
  const ironParts: THREE.BufferGeometry[] = [];
  const recessParts: THREE.BufferGeometry[] = [];

  const gw = 0.34;
  const gl = 0.64;
  const border = 0.036;
  const thick = 0.018;
  const y = -0.016;

  // Cast-iron perimeter frame
  const f1 = new THREE.BoxGeometry(gw, thick, border);
  f1.translate(cx, y, cz - gl * 0.5 + border * 0.5);
  ironParts.push(f1);

  const f2 = new THREE.BoxGeometry(gw, thick, border);
  f2.translate(cx, y, cz + gl * 0.5 - border * 0.5);
  ironParts.push(f2);

  const f3 = new THREE.BoxGeometry(border, thick, gl - border * 2);
  f3.translate(cx - gw * 0.5 + border * 0.5, y, cz);
  ironParts.push(f3);

  const f4 = new THREE.BoxGeometry(border, thick, gl - border * 2);
  f4.translate(cx + gw * 0.5 - border * 0.5, y, cz);
  ironParts.push(f4);

  // Transverse cast-iron drainage slats
  const barCount = 9;
  const spanZ = gl - border * 2;
  for (let i = 0; i < barCount; i++) {
    const tz = cz - spanZ * 0.5 + ((i + 0.5) / barCount) * spanZ;
    const slat = new THREE.BoxGeometry(gw - border * 1.5, thick * 0.85, 0.022);
    slat.translate(cx, y, tz);
    ironParts.push(slat);
  }

  // Parisian kerbside cast-iron lintel plate ("bouche d'égout")
  const lintel = new THREE.BoxGeometry(0.18, 0.016, 0.78);
  lintel.translate(sideSign * 3.99, 0.152, cz);
  ironParts.push(lintel);

  // Dark recessed drain pit beneath the grate + kerb inlet slot
  const pit = new THREE.BoxGeometry(gw - border * 1.2, 0.01, gl - border * 1.2);
  pit.translate(cx, y - 0.012, cz);
  recessParts.push(pit);

  const kerbSlot = new THREE.BoxGeometry(0.02, 0.055, 0.60);
  kerbSlot.translate(sideSign * 3.896, 0.025, cz);
  recessParts.push(kerbSlot);

  return { ironParts, recessParts };
}

function addBranchSegment(
  parts: THREE.BufferGeometry[],
  p0: THREE.Vector3,
  p1: THREE.Vector3,
  r0: number,
  r1: number,
  radialSegs: number
): void {
  const dir = p1.clone().sub(p0);
  const len = dir.length();
  if (len < 0.02) return;

  const overlap = r0 * 0.35;
  const cyl = new THREE.CylinderGeometry(r1, r0, len + overlap, radialSegs, 1, false);
  const dirNorm = dir.clone().divideScalar(len);
  const up = new THREE.Vector3(0, 1, 0);
  const q = new THREE.Quaternion();
  if (dirNorm.y < -0.999) {
    q.setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI);
  } else {
    q.setFromUnitVectors(up, dirNorm);
  }
  cyl.applyQuaternion(q);
  const mid = p0.clone().add(p1).multiplyScalar(0.5);
  cyl.translate(mid.x, mid.y, mid.z);
  parts.push(cyl);
}

function buildBareTreeParts(
  originX: number,
  originY: number,
  originZ: number,
  seed: number
): THREE.BufferGeometry[] {
  const rng = createRng(seed);
  const parts: THREE.BufferGeometry[] = [];

  // Root flare buttresses inside the cast-iron tree grate opening
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + rng() * 0.4;
    const p0 = new THREE.Vector3(
      originX + Math.cos(a) * 0.16,
      originY - 0.02,
      originZ + Math.sin(a) * 0.16
    );
    const p1 = new THREE.Vector3(
      originX + Math.cos(a) * 0.06,
      originY + 0.38,
      originZ + Math.sin(a) * 0.06
    );
    addBranchSegment(parts, p0, p1, 0.085, 0.055, 6);
  }

  // Slightly crooked organic Parisian plane-tree trunk
  let cursor = new THREE.Vector3(originX, originY, originZ);
  let trunkDir = new THREE.Vector3((rng() - 0.5) * 0.08, 1, (rng() - 0.5) * 0.08).normalize();
  const trunkSteps = 4;
  let rCur = 0.20;
  for (let i = 0; i < trunkSteps; i++) {
    const segLen = 0.58 + rng() * 0.12;
    const nextR = rCur * (i === 0 ? 0.84 : 0.91);
    const nextPt = cursor.clone().addScaledVector(trunkDir, segLen);
    addBranchSegment(parts, cursor, nextPt, rCur, nextR, 8);
    cursor = nextPt;
    rCur = nextR;
    trunkDir = trunkDir
      .clone()
      .add(new THREE.Vector3((rng() - 0.5) * 0.16, 0.2, (rng() - 0.5) * 0.16))
      .normalize();
  }

  const growBranch = (
    start: THREE.Vector3,
    dir: THREE.Vector3,
    length: number,
    radius: number,
    depth: number
  ): void => {
    const segs = depth === 0 ? 3 : depth === 1 ? 2 : 1;
    const radialSegs = depth === 0 ? 7 : depth === 1 ? 5 : 4;
    let p = start.clone();
    let d = dir.clone().normalize();
    let r = radius;

    for (let s = 0; s < segs; s++) {
      const sl = (length / segs) * (0.88 + rng() * 0.24);
      const nr = Math.max(0.009, r * (depth === 0 ? 0.78 : 0.72));
      const np = p.clone().addScaledVector(d, sl);
      addBranchSegment(parts, p, np, r, nr, radialSegs);

      // Lateral offshoot mid-branch for fuller winter silhouette
      if (depth < 2 && s === 0 && rng() > 0.35) {
        const sideDir = d
          .clone()
          .add(new THREE.Vector3((rng() - 0.5) * 1.0, 0.25 + rng() * 0.35, (rng() - 0.5) * 1.0))
          .normalize();
        growBranch(np, sideDir, length * 0.58, nr * 0.75, depth + 1);
      }

      p = np;
      r = nr;
      d = d
        .clone()
        .add(new THREE.Vector3((rng() - 0.5) * 0.36, 0.18 + rng() * 0.16, (rng() - 0.5) * 0.36))
        .normalize();
    }

    if (depth >= 2) return;

    const childCount = depth === 0 ? 3 : 2 + (rng() > 0.45 ? 1 : 0);
    for (let c = 0; c < childCount; c++) {
      const azimuth = (c / childCount) * Math.PI * 2 + rng() * 0.9;
      const spread = depth === 0 ? 0.58 + rng() * 0.28 : 0.65 + rng() * 0.35;
      const childDir = d
        .clone()
        .add(
          new THREE.Vector3(
            Math.cos(azimuth) * spread,
            0.22 + rng() * 0.32,
            Math.sin(azimuth) * spread
          )
        )
        .normalize();
      growBranch(p, childDir, length * (0.64 + rng() * 0.14), r * 0.78, depth + 1);
    }
  };

  // 5 primary scaffold limbs forming the bare winter crown
  const primaryCount = 5;
  for (let i = 0; i < primaryCount; i++) {
    const angle = (i / primaryCount) * Math.PI * 2 + rng() * 0.45;
    const tilt = 0.48 + rng() * 0.28;
    const dir = new THREE.Vector3(
      Math.cos(angle) * tilt,
      0.82 + rng() * 0.25,
      Math.sin(angle) * tilt
    ).normalize();
    const startPt = cursor.clone().add(new THREE.Vector3(0, -0.15 + rng() * 0.18, 0));
    growBranch(startPt, dir, 1.85 + rng() * 0.45, 0.095, 0);
  }

  return parts;
}

export function WetStreet(props: ThreeElements["group"]) {
  const bollardRef = useRef<THREE.InstancedMesh>(null);
  const lampPostRef = useRef<THREE.InstancedMesh>(null);
  const lampGlassRef = useRef<THREE.InstancedMesh>(null);
  const lampCoreRef = useRef<THREE.InstancedMesh>(null);

  const assets = useMemo(() => {
    const geometries: THREE.BufferGeometry[] = [];
    const materials: THREE.Material[] = [];
    const textures: THREE.Texture[] = [];

    const trackGeo = (g: THREE.BufferGeometry): THREE.BufferGeometry => {
      geometries.push(g);
      return g;
    };
    const trackMat = <T extends THREE.Material>(m: T): T => {
      materials.push(m);
      return m;
    };

    // --- Textures ---
    const roadTex = createRoadTextures();
    textures.push(roadTex.map, roadTex.roughnessMap, roadTex.bumpMap);

    const sidewalkTex = createSidewalkTextures();
    textures.push(sidewalkTex.map, sidewalkTex.roughnessMap, sidewalkTex.bumpMap);

    const cobbleTex = createCobbleTextures();
    textures.push(cobbleTex.map, cobbleTex.roughnessMap, cobbleTex.bumpMap);

    const kerbTex = createKerbTextures();
    textures.push(kerbTex.map, kerbTex.roughnessMap, kerbTex.bumpMap);

    const barkTex = createBarkTextures();
    textures.push(barkTex.map, barkTex.bumpMap);

    // --- Materials (meshStandardMaterial only) ---
    const roadMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: roadTex.map,
        roughnessMap: roadTex.roughnessMap,
        bumpMap: roadTex.bumpMap,
        bumpScale: 0.014,
        roughness: 1.0,
        metalness: 0.06,
      })
    );

    const gutterMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: cobbleTex.map,
        roughnessMap: cobbleTex.roughnessMap,
        bumpMap: cobbleTex.bumpMap,
        bumpScale: 0.028,
        roughness: 1.0,
        metalness: 0.05,
      })
    );

    const kerbMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: kerbTex.map,
        roughnessMap: kerbTex.roughnessMap,
        bumpMap: kerbTex.bumpMap,
        bumpScale: 0.018,
        roughness: 1.0,
        metalness: 0.04,
      })
    );

    const sidewalkMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: sidewalkTex.map,
        roughnessMap: sidewalkTex.roughnessMap,
        bumpMap: sidewalkTex.bumpMap,
        bumpScale: 0.014,
        roughness: 1.0,
        metalness: 0.04,
      })
    );

    const castIronMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: "#1b2026",
        roughness: 0.26,
        metalness: 0.68,
      })
    );

    const darkRecessMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: "#13110f",
        roughness: 0.58,
        metalness: 0.02,
      })
    );

    const greenIronMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: "#162f24",
        roughness: 0.23,
        metalness: 0.52,
      })
    );

    const lampGlassMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: "#ffd99a",
        emissive: "#ffaa44",
        emissiveIntensity: 2.3,
        roughness: 0.18,
        metalness: 0.04,
        transparent: true,
        opacity: 0.76,
      })
    );

    const lampCoreMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: "#fff5dc",
        emissive: "#ffdf9e",
        emissiveIntensity: 4.5,
        roughness: 0.2,
        metalness: 0.0,
      })
    );

    const barkMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: barkTex.map,
        bumpMap: barkTex.bumpMap,
        bumpScale: 0.03,
        roughness: 0.44,
        metalness: 0.04,
      })
    );

    // --- 1. Roadway geometry (7m x 40m, y = 0) ---
    const roadGeo = new THREE.PlaneGeometry(7.0, 40.0, 1, 1);
    roadGeo.rotateX(-Math.PI / 2);
    trackGeo(roadGeo);

    // --- 2. Cobbled gutters ("caniveaux", 0.40m wide along each kerb) ---
    const leftGutter = createRibbonStrip(
      [
        [-3.9, -0.016],
        [-3.78, -0.022],
        [-3.64, -0.014],
        [-3.5, 0.0],
      ],
      -20,
      20,
      0.4,
      1
    );
    const rightGutter = createRibbonStrip(
      [
        [3.5, 0.0],
        [3.64, -0.014],
        [3.78, -0.022],
        [3.9, -0.016],
      ],
      -20,
      20,
      0.4,
      1
    );
    const gutterGeo = trackGeo(mergeAll([leftGutter, rightGutter]));

    // --- 3. Granite kerbs (15 cm high with chamfered edge + tree-pit rims) ---
    const leftKerb = createRibbonStrip(
      [
        [-4.08, 0.15],
        [-3.92, 0.15],
        [-3.9, 0.13],
        [-3.9, -0.03],
      ],
      -20,
      20,
      0.36,
      1
    );
    const rightKerb = createRibbonStrip(
      [
        [3.9, -0.03],
        [3.9, 0.13],
        [3.92, 0.15],
        [4.08, 0.15],
      ],
      -20,
      20,
      0.36,
      1
    );

    const kerbParts: THREE.BufferGeometry[] = [leftKerb, rightKerb];
    // End caps at z = ±20 for clean segment ends
    for (const sx of [-1, 1]) {
      for (const ez of [-20, 20]) {
        const cap = new THREE.BoxGeometry(0.18, 0.18, 0.01);
        cap.translate(sx * 3.99, 0.06, ez);
        kerbParts.push(cap);
      }
    }
    // Subtle granite rim walls inside each 1.4m x 1.4m tree pit
    const treePositions: ReadonlyArray<readonly [number, number]> = [
      [-5.05, -6.0],
      [5.05, 6.0],
    ];
    for (const [tx, tz] of treePositions) {
      const pitHalf = 0.7;
      const wallH = 0.055;
      const wy = 0.15 - wallH * 0.5;
      const wN = new THREE.BoxGeometry(pitHalf * 2, wallH, 0.02);
      wN.translate(tx, wy, tz - pitHalf);
      const wS = new THREE.BoxGeometry(pitHalf * 2, wallH, 0.02);
      wS.translate(tx, wy, tz + pitHalf);
      const wW = new THREE.BoxGeometry(0.02, wallH, pitHalf * 2);
      wW.translate(tx - pitHalf, wy, tz);
      const wE = new THREE.BoxGeometry(0.02, wallH, pitHalf * 2);
      wE.translate(tx + pitHalf, wy, tz);
      kerbParts.push(wN, wS, wW, wE);
    }
    const kerbGeo = trackGeo(mergeAll(kerbParts));

    // --- 4. Sidewalks (up to x = ±6.9, y = 0.15, cut cleanly around tree pits) ---
    const sidewalkParts: THREE.BufferGeometry[] = [
      // Left sidewalk around tree pit (-5.75..-4.35, -6.7..-5.3)
      createHorizontalPatch(-6.9, -4.08, -20.0, -6.7, 0.15, true),
      createHorizontalPatch(-6.9, -4.08, -5.3, 20.0, 0.15, true),
      createHorizontalPatch(-6.9, -5.75, -6.7, -5.3, 0.15, true),
      createHorizontalPatch(-4.35, -4.08, -6.7, -5.3, 0.15, true),
      // Right sidewalk around tree pit (4.35..5.75, 5.3..6.7)
      createHorizontalPatch(4.08, 6.9, -20.0, 5.3, 0.15, false),
      createHorizontalPatch(4.08, 6.9, 6.7, 20.0, 0.15, false),
      createHorizontalPatch(5.75, 6.9, 5.3, 6.7, 0.15, false),
      createHorizontalPatch(4.08, 4.35, 5.3, 6.7, 0.15, false),
    ];
    const sidewalkGeo = trackGeo(mergeAll(sidewalkParts));

    // --- 5. Cast-iron grates, kerb inlets & roadway manhole covers ---
    const castIronParts: THREE.BufferGeometry[] = [];
    const recessParts: THREE.BufferGeometry[] = [];

    // Two gutter drain grates near the kerbs
    const leftDrain = buildDrainGrateParts(-3.71, -6.5, -1);
    const rightDrain = buildDrainGrateParts(3.71, 7.5, 1);
    castIronParts.push(...leftDrain.ironParts, ...rightDrain.ironParts);
    recessParts.push(...leftDrain.recessParts, ...rightDrain.recessParts);

    // Two Parisian cast-iron tree grates + recessed dark soil beds
    for (const [tx, tz] of treePositions) {
      castIronParts.push(...buildTreeGrateParts(tx, tz, 0.15));
      const soil = new THREE.PlaneGeometry(1.4, 1.4);
      soil.rotateX(-Math.PI / 2);
      soil.translate(tx, 0.105, tz);
      recessParts.push(soil);
    }

    // Two flush cast-iron roadway manhole covers
    const manholePositions: ReadonlyArray<readonly [number, number]> = [
      [-1.15, -10.5],
      [1.3, 4.2],
    ];
    for (const [mx, mz] of manholePositions) {
      const disc = new THREE.CylinderGeometry(0.36, 0.38, 0.012, 16);
      disc.translate(mx, 0.002, mz);
      castIronParts.push(disc);
    }

    const castIronGeo = trackGeo(mergeAll(castIronParts));
    const recessGeo = trackGeo(mergeAll(recessParts));

    // --- 6. Parisian bollards (InstancedMesh every 1.5 m along each kerb) ---
    const bollardGeo = trackGeo(buildParisianBollardGeometry());
    const bollardMatrices: THREE.Matrix4[] = [];
    for (const sx of [-1, 1]) {
      for (let z = -18.75; z <= 18.751; z += 1.5) {
        const m = new THREE.Matrix4().makeTranslation(sx * 4.22, 0.15, z);
        bollardMatrices.push(m);
      }
    }

    // --- 7. Classic Parisian street lamps (3 per side, InstancedMesh) ---
    const lampParts = buildParisianLampGeometries();
    const lampPostGeo = trackGeo(lampParts.postGeo);
    const lampGlassGeo = trackGeo(lampParts.glassGeo);
    const lampCoreGeo = trackGeo(lampParts.coreGeo);

    const lampMatrices: THREE.Matrix4[] = [];
    const lampZs = [-13.5, 0.0, 13.5];
    for (const sx of [-1, 1]) {
      for (const lz of lampZs) {
        const m = new THREE.Matrix4().makeTranslation(sx * 4.3, 0.15, lz);
        lampMatrices.push(m);
      }
    }

    // --- 8. Two bare Parisian plane trees (merged) ---
    const treeParts: THREE.BufferGeometry[] = [
      ...buildBareTreeParts(-5.05, 0.105, -6.0, 10293),
      ...buildBareTreeParts(5.05, 0.105, 6.0, 48317),
    ];
    const treesGeo = trackGeo(mergeAll(treeParts));

    return {
      roadGeo,
      gutterGeo,
      kerbGeo,
      sidewalkGeo,
      castIronGeo,
      recessGeo,
      bollardGeo,
      lampPostGeo,
      lampGlassGeo,
      lampCoreGeo,
      treesGeo,
      roadMat,
      gutterMat,
      kerbMat,
      sidewalkMat,
      castIronMat,
      darkRecessMat,
      greenIronMat,
      lampGlassMat,
      lampCoreMat,
      barkMat,
      bollardMatrices,
      lampMatrices,
      geometries,
      materials,
      textures,
    };
  }, []);

  useEffect(() => {
    const applyMatrices = (
      mesh: THREE.InstancedMesh | null,
      matrices: THREE.Matrix4[]
    ): void => {
      if (!mesh) return;
      for (let i = 0; i < matrices.length; i++) {
        mesh.setMatrixAt(i, matrices[i]);
      }
      mesh.instanceMatrix.needsUpdate = true;
      mesh.computeBoundingSphere();
    };

    applyMatrices(bollardRef.current, assets.bollardMatrices);
    applyMatrices(lampPostRef.current, assets.lampMatrices);
    applyMatrices(lampGlassRef.current, assets.lampMatrices);
    applyMatrices(lampCoreRef.current, assets.lampMatrices);
  }, [assets]);

  useEffect(() => {
    return () => {
      for (const g of assets.geometries) g.dispose();
      for (const m of assets.materials) m.dispose();
      for (const t of assets.textures) t.dispose();
    };
  }, [assets]);

  return (
    <group {...props}>
      <mesh
        geometry={assets.roadGeo}
        material={assets.roadMat}
        castShadow={false}
        receiveShadow={true}
      />
      <mesh
        geometry={assets.gutterGeo}
        material={assets.gutterMat}
        castShadow={false}
        receiveShadow={true}
      />
      <mesh
        geometry={assets.kerbGeo}
        material={assets.kerbMat}
        castShadow={false}
        receiveShadow={true}
      />
      <mesh
        geometry={assets.sidewalkGeo}
        material={assets.sidewalkMat}
        castShadow={false}
        receiveShadow={true}
      />
      <mesh
        geometry={assets.castIronGeo}
        material={assets.castIronMat}
        castShadow={false}
        receiveShadow={true}
      />
      <mesh
        geometry={assets.recessGeo}
        material={assets.darkRecessMat}
        castShadow={false}
        receiveShadow={true}
      />
      <instancedMesh
        ref={bollardRef}
        args={[assets.bollardGeo, assets.greenIronMat, assets.bollardMatrices.length]}
        castShadow={false}
        receiveShadow={false}
        frustumCulled={false}
      />
      <instancedMesh
        ref={lampPostRef}
        args={[assets.lampPostGeo, assets.greenIronMat, assets.lampMatrices.length]}
        castShadow={false}
        receiveShadow={false}
        frustumCulled={false}
      />
      <instancedMesh
        ref={lampGlassRef}
        args={[assets.lampGlassGeo, assets.lampGlassMat, assets.lampMatrices.length]}
        castShadow={false}
        receiveShadow={false}
        frustumCulled={false}
      />
      <instancedMesh
        ref={lampCoreRef}
        args={[assets.lampCoreGeo, assets.lampCoreMat, assets.lampMatrices.length]}
        castShadow={false}
        receiveShadow={false}
        frustumCulled={false}
      />
      <mesh
        geometry={assets.treesGeo}
        material={assets.barkMat}
        castShadow={false}
        receiveShadow={false}
      />
    </group>
  );
}
