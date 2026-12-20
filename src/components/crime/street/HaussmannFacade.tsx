/* Immeuble haussmannien détaillé : consoles, garde-corps ouvragés, commerces, toit en zinc (modèle conçu avec Gemini) */
/* Immeuble haussmannien : rez-de-chaussée commercial varié, consoles sculptées, ferronnerie, mansarde en zinc */
import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import type { ThreeElements } from "@react-three/fiber";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

const BAYS = [-6.5, -3.9, -1.3, 1.3, 3.9, 6.5] as const;

type ShopType = "cafe" | "closed" | "pharmacy";

const SHOP_PAIRS: readonly [ShopType, ShopType][] = [
  ["pharmacy", "closed"],
  ["cafe", "pharmacy"],
  ["closed", "cafe"],
  ["pharmacy", "closed"],
  ["cafe", "closed"],
  ["closed", "pharmacy"],
];

const CAFE_NAMES = [
  "CAFÉ • BRASSERIE",
  "LE BISTROT PARISIEN",
  "CAFÉ DES ARTS",
  "BRASSERIE DU NORD",
] as const;

interface WindowSpec {
  x: number;
  y: number;
  z: number;
  w: number;
  h: number;
  floor: number;
  hasShutters: boolean;
  canAjar: boolean;
}

interface Transform {
  pos: [number, number, number];
  rotY: number;
  scale: [number, number, number];
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hasGeometry(geo: THREE.BufferGeometry): boolean {
  const pos = geo.getAttribute("position");
  return pos !== undefined && pos.count > 0;
}

function applyWorldUVs(geo: THREE.BufferGeometry, uvScale = 0.25): THREE.BufferGeometry {
  if (!geo.getAttribute("normal")) {
    geo.computeVertexNormals();
  }
  const pos = geo.getAttribute("position");
  const norm = geo.getAttribute("normal");
  const uvs = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const nx = Math.abs(norm.getX(i));
    const ny = Math.abs(norm.getY(i));
    const nz = Math.abs(norm.getZ(i));
    if (nz >= nx && nz >= ny) {
      uvs[i * 2] = x * uvScale;
      uvs[i * 2 + 1] = y * uvScale;
    } else if (nx >= ny) {
      uvs[i * 2] = z * uvScale;
      uvs[i * 2 + 1] = y * uvScale;
    } else {
      uvs[i * 2] = x * uvScale;
      uvs[i * 2 + 1] = z * uvScale;
    }
  }
  geo.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));
  return geo;
}

function prepareGeo(geo: THREE.BufferGeometry, withColors: boolean): THREE.BufferGeometry {
  const g = geo.index ? geo.toNonIndexed() : geo.clone();
  if (!g.getAttribute("normal")) {
    g.computeVertexNormals();
  }
  const count = g.getAttribute("position").count;
  if (!g.getAttribute("uv")) {
    g.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(count * 2), 2));
  }
  if (withColors && !g.getAttribute("color")) {
    const cols = new Float32Array(count * 3);
    cols.fill(1);
    g.setAttribute("color", new THREE.BufferAttribute(cols, 3));
  }
  for (const key of Object.keys(g.attributes)) {
    if (
      key !== "position" &&
      key !== "normal" &&
      key !== "uv" &&
      (!withColors || key !== "color")
    ) {
      g.deleteAttribute(key);
    }
  }
  return g;
}

function mergeList(geos: THREE.BufferGeometry[], withColors = false): THREE.BufferGeometry {
  if (geos.length === 0) {
    return new THREE.BufferGeometry();
  }
  const prepared = geos.map((g) => prepareGeo(g, withColors));
  for (const g of geos) {
    g.dispose();
  }
  const merged = mergeGeometries(prepared, false);
  for (const g of prepared) {
    g.dispose();
  }
  return merged ?? new THREE.BufferGeometry();
}

function bakeStoneVertexColors(
  geo: THREE.BufferGeometry,
  options: {
    wetGround: boolean;
    seed: number;
    balconyShadowYs: number[];
    recessOcclude: boolean;
  },
): THREE.BufferGeometry {
  const pos = geo.getAttribute("position");
  if (!pos || pos.count === 0) return geo;
  const cols = new Float32Array(pos.count * 3);

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);

    let r = 1.0;
    let g = 1.0;
    let b = 1.0;

    // Wet rain-splash darkening near the ground
    if (options.wetGround) {
      const wetH =
        1.85 +
        0.24 * Math.sin(x * 0.72 + options.seed * 1.7) +
        0.13 * Math.cos(x * 1.85 - options.seed * 0.9);
      const t = THREE.MathUtils.clamp(y / wetH, 0, 1);
      const s = t * t * (3 - 2 * t);
      const lum = THREE.MathUtils.lerp(0.42, 1.0, s);
      // Damp stone shifts slightly cooler near splash zone
      r *= lum * THREE.MathUtils.lerp(0.93, 1.0, s);
      g *= lum * THREE.MathUtils.lerp(0.96, 1.0, s);
      b *= lum * THREE.MathUtils.lerp(1.03, 1.0, s);

      // Deeper joint / recessed pier crevice darkening on ground floor
      if (options.recessOcclude && y < 4.2 && z < -0.015) {
        const depthT = THREE.MathUtils.clamp((-z - 0.015) / 0.18, 0, 1);
        const occ = THREE.MathUtils.lerp(1.0, 0.74, depthT);
        r *= occ;
        g *= occ;
        b *= occ;
      }
    }

    // Rain runoff & shadow band beneath projecting balconies and cornices
    for (const sy of options.balconyShadowYs) {
      const dy = sy - y;
      if (dy > 0 && dy < 0.72) {
        const band = 1 - dy / 0.72;
        const shade = 1 - band * band * 0.28;
        r *= shade;
        g *= shade;
        b *= shade;
      }
    }

    // Subtle rain darkening inside recessed window reveals
    if (z < -0.1) {
      const rev = THREE.MathUtils.lerp(1.0, 0.82, THREE.MathUtils.clamp((-z - 0.1) / 0.25, 0, 1));
      r *= rev;
      g *= rev;
      b *= rev;
    }

    cols[i * 3] = r;
    cols[i * 3 + 1] = g;
    cols[i * 3 + 2] = b;
  }

  geo.setAttribute("color", new THREE.BufferAttribute(cols, 3));
  return geo;
}

function makeWorldBox(
  w: number,
  h: number,
  d: number,
  cx: number,
  cy: number,
  cz: number,
  uvScale = 0.25,
): THREE.BufferGeometry {
  const geo = new THREE.BoxGeometry(w, h, d);
  geo.translate(cx, cy, cz);
  return applyWorldUVs(geo, uvScale);
}

function makeLocalBox(
  w: number,
  h: number,
  d: number,
  cx: number,
  cy: number,
  cz: number,
): THREE.BufferGeometry {
  const geo = new THREE.BoxGeometry(w, h, d);
  geo.translate(cx, cy, cz);
  return geo;
}

function makeTriangularPediment(
  cx: number,
  baseY: number,
  width: number,
  height: number,
  depth: number,
): THREE.BufferGeometry[] {
  const parts: THREE.BufferGeometry[] = [];
  const hw = width * 0.5;

  // Recessed triangular tympanum
  const shape = new THREE.Shape();
  shape.moveTo(-hw + 0.08, 0);
  shape.lineTo(hw - 0.08, 0);
  shape.lineTo(0, height - 0.05);
  shape.closePath();
  const tymp = new THREE.ExtrudeGeometry(shape, { depth: depth * 0.55, bevelEnabled: false });
  tymp.translate(cx, baseY, 0.01);
  parts.push(applyWorldUVs(tymp, 0.25));

  // Carved central boss inside tympanum
  const boss = new THREE.CylinderGeometry(0.055, 0.065, 0.045, 8);
  boss.rotateX(Math.PI * 0.5);
  boss.translate(cx, baseY + height * 0.34, depth * 0.55 + 0.02);
  parts.push(applyWorldUVs(boss, 0.3));

  // Projecting left & right raking cornice moldings
  const slopeLen = Math.hypot(hw + 0.07, height) + 0.05;
  const angle = Math.atan2(height, hw + 0.07);
  for (const side of [-1, 1]) {
    const bar = new THREE.BoxGeometry(slopeLen, 0.078, depth);
    bar.rotateZ(-side * angle);
    bar.translate(cx + side * (hw * 0.5 + 0.02), baseY + height * 0.5 + 0.025, depth * 0.5);
    parts.push(applyWorldUVs(bar, 0.25));

    const fillet = new THREE.BoxGeometry(slopeLen * 0.96, 0.036, depth * 0.72);
    fillet.rotateZ(-side * angle);
    fillet.translate(cx + side * (hw * 0.5 + 0.01), baseY + height * 0.5 - 0.02, depth * 0.36);
    parts.push(applyWorldUVs(fillet, 0.25));
  }

  return parts;
}

function makeSegmentalPediment(
  cx: number,
  baseY: number,
  width: number,
  height: number,
  depth: number,
): THREE.BufferGeometry[] {
  const parts: THREE.BufferGeometry[] = [];
  const hw = width * 0.5;
  const r = (hw * hw + height * height) / (2 * height);
  const archCy = height - r;
  const a0 = Math.atan2(-archCy, hw);
  const a1 = Math.atan2(-archCy, -hw);

  // Recessed arched tympanum
  const tympShape = new THREE.Shape();
  tympShape.moveTo(-hw + 0.06, 0);
  tympShape.lineTo(hw - 0.06, 0);
  tympShape.absarc(0, archCy, r - 0.03, a0 + 0.04, a1 - 0.04, false);
  tympShape.closePath();
  const tymp = new THREE.ExtrudeGeometry(tympShape, {
    depth: depth * 0.54,
    bevelEnabled: false,
    curveSegments: 12,
  });
  tymp.translate(cx, baseY, 0.01);
  parts.push(applyWorldUVs(tymp, 0.25));

  // Projecting curved hood cornice
  const hoodShape = new THREE.Shape();
  const rOut = r + 0.085;
  const rIn = r - 0.015;
  hoodShape.absarc(0, archCy, rOut, a0 - 0.03, a1 + 0.03, false);
  hoodShape.absarc(0, archCy, rIn, a1 + 0.03, a0 - 0.03, true);
  hoodShape.closePath();
  const hood = new THREE.ExtrudeGeometry(hoodShape, {
    depth,
    bevelEnabled: false,
    curveSegments: 12,
  });
  hood.translate(cx, baseY + 0.01, 0.0);
  parts.push(applyWorldUVs(hood, 0.25));

  // Central sculpted rosette medallion
  const med = new THREE.CylinderGeometry(0.06, 0.07, 0.048, 8);
  med.rotateX(Math.PI * 0.5);
  med.translate(cx, baseY + height * 0.42, depth * 0.54 + 0.02);
  parts.push(applyWorldUVs(med, 0.3));

  return parts;
}

function makeScallopedValance(
  cx: number,
  topY: number,
  z: number,
  width: number,
  height: number,
  scallops: number,
): THREE.BufferGeometry {
  const hw = width * 0.5;
  const step = width / scallops;
  const r = step * 0.5;
  const flatDrop = Math.max(0.04, height - r * 0.55);

  const shape = new THREE.Shape();
  shape.moveTo(-hw, 0);
  shape.lineTo(hw, 0);
  shape.lineTo(hw, -flatDrop);
  for (let i = scallops - 1; i >= 0; i--) {
    const scx = -hw + (i + 0.5) * step;
    shape.absarc(scx, -flatDrop, r * 0.96, 0, Math.PI, true);
  }
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.024,
    bevelEnabled: false,
    curveSegments: 6,
  });
  geo.translate(cx, topY, z - 0.012);
  return applyWorldUVs(geo, 0.7);
}

function makeMansardPrism(
  width: number,
  yBottom: number,
  yShoulder: number,
  yBackTop: number,
  zFrontBottom: number,
  zShoulder: number,
  zBack: number,
): THREE.BufferGeometry {
  const hw = width * 0.5;
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];

  const pushQuad = (
    a: [number, number, number],
    b: [number, number, number],
    c: [number, number, number],
    d: [number, number, number],
    uvA: [number, number],
    uvB: [number, number],
    uvC: [number, number],
    uvD: [number, number],
  ) => {
    const vA = new THREE.Vector3(...a);
    const vB = new THREE.Vector3(...b);
    const vC = new THREE.Vector3(...c);
    const e1 = new THREE.Vector3().subVectors(vB, vA);
    const e2 = new THREE.Vector3().subVectors(vC, vA);
    const n = new THREE.Vector3().crossVectors(e1, e2).normalize();
    const verts = [a, b, c, a, c, d];
    const tcs = [uvA, uvB, uvC, uvA, uvC, uvD];
    for (let i = 0; i < 6; i++) {
      positions.push(verts[i][0], verts[i][1], verts[i][2]);
      normals.push(n.x, n.y, n.z);
      uvs.push(tcs[i][0], tcs[i][1]);
    }
  };

  const slopeLen = Math.hypot(yShoulder - yBottom, zFrontBottom - zShoulder);
  const deckLen = Math.hypot(yBackTop - yShoulder, zShoulder - zBack);

  pushQuad(
    [-hw, yBottom, zFrontBottom],
    [hw, yBottom, zFrontBottom],
    [hw, yShoulder, zShoulder],
    [-hw, yShoulder, zShoulder],
    [0, 0],
    [width * 0.5, 0],
    [width * 0.5, slopeLen * 0.5],
    [0, slopeLen * 0.5],
  );
  pushQuad(
    [-hw, yShoulder, zShoulder],
    [hw, yShoulder, zShoulder],
    [hw, yBackTop, zBack],
    [-hw, yBackTop, zBack],
    [0, 0],
    [width * 0.5, 0],
    [width * 0.5, deckLen * 0.5],
    [0, deckLen * 0.5],
  );
  pushQuad(
    [hw, yBottom, zBack],
    [-hw, yBottom, zBack],
    [-hw, yBackTop, zBack],
    [hw, yBackTop, zBack],
    [0, 0],
    [width * 0.5, 0],
    [width * 0.5, 1.5],
    [0, 1.5],
  );
  pushQuad(
    [-hw, yBottom, zBack],
    [-hw, yBottom, zFrontBottom],
    [-hw, yShoulder, zShoulder],
    [-hw, yBackTop, zBack],
    [0, 0],
    [1, 0],
    [0.8, 1.4],
    [0, 1.4],
  );
  pushQuad(
    [hw, yBottom, zFrontBottom],
    [hw, yBottom, zBack],
    [hw, yBackTop, zBack],
    [hw, yShoulder, zShoulder],
    [0, 0],
    [1, 0],
    [1, 1.4],
    [0.2, 1.4],
  );

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  return geo;
}

function createCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D | null] {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  return [canvas, canvas.getContext("2d")];
}

function createStoneTextures(rusticated: boolean): {
  map: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const size = 512;
  const rng = mulberry32(rusticated ? 7103 : 4219);
  const [cCol, ctx] = createCanvas(size, size);
  const [cRough, rCtx] = createCanvas(size, size);

  if (ctx && rCtx) {
    ctx.fillStyle = rusticated ? "#8b816b" : "#9c9178";
    ctx.fillRect(0, 0, size, size);

    rCtx.fillStyle = rusticated ? "#787878" : "#9a9a9a";
    rCtx.fillRect(0, 0, size, size);

    const rows = rusticated ? 6 : 8;
    const cols = rusticated ? 3 : 4;
    const rowH = size / rows;
    const colW = size / cols;

    for (let r = 0; r < rows; r++) {
      const offset = (r % 2) * (colW * 0.5);
      for (let c = -1; c <= cols; c++) {
        const x = c * colW + offset;
        const y = r * rowH;
        const delta = Math.floor((rng() - 0.5) * 20);
        const baseR = (rusticated ? 140 : 158) + delta;
        const baseG = (rusticated ? 130 : 147) + delta;
        const baseB = (rusticated ? 106 : 122) + delta;
        ctx.fillStyle = `rgb(${baseR},${baseG},${baseB})`;
        ctx.fillRect(x + 1, y + 1, colW - 2, rowH - 2);

        const roughVal = Math.floor((rusticated ? 86 : 118) + rng() * 54);
        rCtx.fillStyle = `rgb(${roughVal},${roughVal},${roughVal})`;
        rCtx.fillRect(x + 1, y + 1, colW - 2, rowH - 2);

        // Deeper shadow joints for rusticated ground floor
        ctx.fillStyle = rusticated ? "rgba(18,16,13,0.78)" : "rgba(42,38,31,0.36)";
        ctx.fillRect(x, y, colW, rusticated ? 9 : 2);
        ctx.fillRect(x, y, rusticated ? 5 : 2, rowH);

        if (rusticated) {
          ctx.fillStyle = "rgba(190,180,156,0.28)";
          ctx.fillRect(x + 4, y + 9, colW - 6, 3);
          rCtx.fillStyle = "rgba(44,44,44,0.65)";
          rCtx.fillRect(x, y, colW, 9);
        }
      }
    }

    // Damp mineral blotches and limestone speckle
    for (let i = 0; i < 720; i++) {
      const x = rng() * size;
      const y = rng() * size;
      const rad = 2 + rng() * 14;
      const dark = rng() > 0.28;
      ctx.fillStyle = dark ? "rgba(26,24,20,0.065)" : "rgba(198,188,162,0.048)";
      ctx.beginPath();
      ctx.arc(x, y, rad, 0, Math.PI * 2);
      ctx.fill();
    }

    // Vertical rain runoff streaks
    const streakCount = rusticated ? 72 : 52;
    for (let i = 0; i < streakCount; i++) {
      const x = rng() * size;
      const w = 2 + rng() * 9;
      const y0 = rng() * size * 0.4;
      const h = size * (0.38 + rng() * 0.62);
      const grad = ctx.createLinearGradient(0, y0, 0, y0 + h);
      grad.addColorStop(0, rusticated ? "rgba(20,18,15,0.22)" : "rgba(24,22,18,0.16)");
      grad.addColorStop(1, "rgba(20,18,15,0.0)");
      ctx.fillStyle = grad;
      ctx.fillRect(x, y0, w, h);

      const rGrad = rCtx.createLinearGradient(0, y0, 0, y0 + h);
      rGrad.addColorStop(0, "rgba(42,42,42,0.62)");
      rGrad.addColorStop(1, "rgba(42,42,42,0.0)");
      rCtx.fillStyle = rGrad;
      rCtx.fillRect(x, y0, w, h);
    }
  }

  const map = new THREE.CanvasTexture(cCol);
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;

  const roughnessMap = new THREE.CanvasTexture(cRough);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.anisotropy = 4;

  return { map, roughnessMap };
}

function createWroughtIronFiligreeTexture(): THREE.CanvasTexture {
  const size = 512;
  const [canvas, ctx] = createCanvas(size, size);
  if (ctx) {
    ctx.clearRect(0, 0, size, size);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    const strokeIron = (
      drawPath: () => void,
      width: number,
      highlight = true,
    ) => {
      ctx.strokeStyle = "#171a1f";
      ctx.lineWidth = width;
      ctx.beginPath();
      drawPath();
      ctx.stroke();

      if (highlight && width >= 6) {
        ctx.strokeStyle = "#3c434d";
        ctx.lineWidth = Math.max(2, width * 0.28);
        ctx.beginPath();
        drawPath();
        ctx.stroke();
      }
    };

    // Top frieze horizontal divider & interlocked Haussmann rings
    strokeIron(() => {
      ctx.moveTo(0, 18);
      ctx.lineTo(size, 18);
      ctx.moveTo(0, 102);
      ctx.lineTo(size, 102);
      ctx.moveTo(0, 488);
      ctx.lineTo(size, 488);
    }, 10);

    for (let i = 0; i < 6; i++) {
      const cx = (i + 0.5) * (size / 6);
      strokeIron(() => {
        ctx.arc(cx, 60, 32, 0, Math.PI * 2);
      }, 8);
      if (i < 5) {
        const ix = (i + 1) * (size / 6);
        strokeIron(() => {
          ctx.arc(ix, 60, 13, 0, Math.PI * 2);
        }, 6, false);
      }
    }

    // Vertical slender pickets across main panel
    const pickets = [44, 106, 174, 256, 338, 406, 468];
    for (const px of pickets) {
      strokeIron(() => {
        ctx.moveTo(px, 102);
        ctx.lineTo(px, 488);
      }, px === 256 ? 9 : 7);
    }

    // Central Parisian lyre / double-volute medallion
    strokeIron(() => {
      ctx.ellipse(256, 294, 72, 118, 0, 0, Math.PI * 2);
    }, 10);
    strokeIron(() => {
      ctx.ellipse(256, 294, 34, 58, 0, 0, Math.PI * 2);
    }, 7);

    // Symmetrical mirrored Parisian C-scrolls & S-volutes
    for (const dir of [-1, 1]) {
      const mx = (offset: number) => 256 + dir * offset;

      // Upper sweeping S-scroll from center medallion to outer pickets
      strokeIron(() => {
        ctx.moveTo(mx(16), 178);
        ctx.bezierCurveTo(mx(78), 114, mx(164), 124, mx(170), 196);
        ctx.bezierCurveTo(mx(174), 246, mx(122), 266, mx(112), 226);
        ctx.bezierCurveTo(mx(106), 198, mx(134), 184, mx(146), 204);
      }, 9);

      // Lower sweeping S-scroll
      strokeIron(() => {
        ctx.moveTo(mx(16), 410);
        ctx.bezierCurveTo(mx(78), 474, mx(164), 464, mx(170), 392);
        ctx.bezierCurveTo(mx(174), 342, mx(122), 322, mx(112), 362);
        ctx.bezierCurveTo(mx(106), 390, mx(134), 404, mx(146), 384);
      }, 9);

      // Outer bay tight C-scrolls
      strokeIron(() => {
        ctx.moveTo(mx(176), 146);
        ctx.bezierCurveTo(mx(228), 138, mx(242), 210, mx(204), 244);
        ctx.bezierCurveTo(mx(174), 270, mx(176), 320, mx(204), 346);
        ctx.bezierCurveTo(mx(242), 380, mx(228), 450, mx(176), 442);
      }, 8);

      // Inner small curling leaves around medallion
      strokeIron(() => {
        ctx.moveTo(mx(72), 294);
        ctx.bezierCurveTo(mx(118), 262, mx(144), 282, mx(142), 294);
        ctx.bezierCurveTo(mx(144), 306, mx(118), 326, mx(72), 294);
      }, 7);

      // Corner decorative rings
      strokeIron(() => {
        ctx.arc(mx(212), 294, 22, 0, Math.PI * 2);
      }, 7);
    }

    // Center floral rosette boss
    ctx.fillStyle = "#20252c";
    ctx.beginPath();
    ctx.arc(256, 294, 20, 0, Math.PI * 2);
    ctx.fill();
    strokeIron(() => {
      ctx.arc(256, 294, 20, 0, Math.PI * 2);
    }, 6);

    // Lower border decorative circles
    for (let i = 0; i < 8; i++) {
      const cx = (i + 0.5) * (size / 8);
      strokeIron(() => {
        ctx.arc(cx, 466, 15, 0, Math.PI * 2);
      }, 6, false);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createZincTextures(): {
  map: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const size = 512;
  const rng = mulberry32(9901);
  const [cCol, ctx] = createCanvas(size, size);
  const [cRough, rCtx] = createCanvas(size, size);

  if (ctx && rCtx) {
    ctx.fillStyle = "#48525b";
    ctx.fillRect(0, 0, size, size);
    rCtx.fillStyle = "#686868";
    rCtx.fillRect(0, 0, size, size);

    const panels = 8;
    const pw = size / panels;
    for (let i = 0; i < panels; i++) {
      const x = i * pw;
      const shade = Math.floor((rng() - 0.5) * 18);
      ctx.fillStyle = `rgb(${72 + shade},${82 + shade},${91 + shade})`;
      ctx.fillRect(x + 3, 0, pw - 6, size);

      ctx.fillStyle = "rgba(18,22,26,0.68)";
      ctx.fillRect(x, 0, 4, size);
      ctx.fillStyle = "rgba(142,156,168,0.38)";
      ctx.fillRect(x + 4, 0, 2, size);

      const lapY = Math.floor(size * (0.33 + (i % 2) * 0.34));
      ctx.fillStyle = "rgba(20,24,28,0.42)";
      ctx.fillRect(x, lapY, pw, 2);

      const rv = Math.floor(62 + rng() * 44);
      rCtx.fillStyle = `rgb(${rv},${rv},${rv})`;
      rCtx.fillRect(x + 2, 0, pw - 4, size);
    }

    for (let i = 0; i < 65; i++) {
      const x = rng() * size;
      const w = 2 + rng() * 6;
      ctx.fillStyle = "rgba(18,22,28,0.14)";
      ctx.fillRect(x, 0, w, size);
      rCtx.fillStyle = "rgba(40,40,40,0.48)";
      rCtx.fillRect(x, 0, w, size);
    }
  }

  const map = new THREE.CanvasTexture(cCol);
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;

  const roughnessMap = new THREE.CanvasTexture(cRough);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.anisotropy = 4;

  return { map, roughnessMap };
}

function createRollerShutterTextures(): {
  map: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const [cCol, ctx] = createCanvas(256, 512);
  const [cRough, rCtx] = createCanvas(256, 512);
  const rng = mulberry32(3109);

  if (ctx && rCtx) {
    ctx.fillStyle = "#282e34";
    ctx.fillRect(0, 0, 256, 512);
    rCtx.fillStyle = "#5c5c5c";
    rCtx.fillRect(0, 0, 256, 512);

    const slatH = 12;
    for (let y = 0; y < 512; y += slatH) {
      const grad = ctx.createLinearGradient(0, y, 0, y + slatH);
      grad.addColorStop(0.0, "#15181c");
      grad.addColorStop(0.28, "#3b434b");
      grad.addColorStop(0.65, "#2b3138");
      grad.addColorStop(1.0, "#121518");
      ctx.fillStyle = grad;
      ctx.fillRect(0, y, 256, slatH);

      rCtx.fillStyle = "#444444";
      rCtx.fillRect(0, y + 2, 256, 4);
      rCtx.fillStyle = "#888888";
      rCtx.fillRect(0, y + 6, 256, 6);
    }

    // Wet rain runoff and lower splash darkening (clean, graffiti-free)
    const grime = ctx.createLinearGradient(0, 310, 0, 512);
    grime.addColorStop(0, "rgba(12,13,14,0)");
    grime.addColorStop(1, "rgba(12,13,14,0.48)");
    ctx.fillStyle = grime;
    ctx.fillRect(0, 310, 256, 202);

    for (let i = 0; i < 28; i++) {
      const x = rng() * 256;
      ctx.fillStyle = "rgba(10,12,14,0.14)";
      ctx.fillRect(x, 0, 2 + rng() * 4, 512);
    }
  }

  const map = new THREE.CanvasTexture(cCol);
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;

  const roughnessMap = new THREE.CanvasTexture(cRough);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;

  return { map, roughnessMap };
}

function createAwningTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256, 256);
  if (ctx) {
    ctx.fillStyle = "#4d1118";
    ctx.fillRect(0, 0, 256, 256);

    // Subtle deep crimson canvas stripes
    for (let x = 0; x < 256; x += 32) {
      ctx.fillStyle = x % 64 === 0 ? "#5c151e" : "#3f0d13";
      ctx.fillRect(x, 0, 32, 256);
      ctx.fillStyle = "rgba(18,6,8,0.28)";
      ctx.fillRect(x, 0, 2, 256);
    }

    // Subtle wet sheen & rain darkening toward lower edge
    const rainGrad = ctx.createLinearGradient(0, 0, 0, 256);
    rainGrad.addColorStop(0, "rgba(0,0,0,0.22)");
    rainGrad.addColorStop(0.55, "rgba(255,220,210,0.04)");
    rainGrad.addColorStop(1, "rgba(0,0,0,0.34)");
    ctx.fillStyle = rainGrad;
    ctx.fillRect(0, 0, 256, 256);

    // Fine gold decorative trim rule near hem
    ctx.fillStyle = "rgba(196,158,86,0.55)";
    ctx.fillRect(0, 224, 256, 5);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createCafeInteriorTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(512, 256);
  if (ctx) {
    // Warm bistro room gradient
    const bg = ctx.createLinearGradient(0, 0, 0, 256);
    bg.addColorStop(0, "#5c2e14");
    bg.addColorStop(0.28, "#c97a32");
    bg.addColorStop(0.68, "#e39c44");
    bg.addColorStop(1, "#3b1c0c");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 512, 256);

    // Soft warm glow halos from three ceiling pendants
    for (const gx of [104, 256, 408]) {
      const halo = ctx.createRadialGradient(gx, 72, 12, gx, 95, 130);
      halo.addColorStop(0, "rgba(255,244,200,0.92)");
      halo.addColorStop(0.45, "rgba(255,186,88,0.48)");
      halo.addColorStop(1, "rgba(255,150,50,0)");
      ctx.fillStyle = halo;
      ctx.fillRect(0, 0, 512, 256);
    }

    // Back-wall bistro mirror & bottle shelves silhouette
    ctx.fillStyle = "rgba(62,30,14,0.68)";
    ctx.fillRect(40, 74, 432, 92);
    ctx.fillStyle = "rgba(255,204,122,0.34)";
    ctx.fillRect(54, 84, 180, 70);
    ctx.fillRect(278, 84, 180, 70);

    // Bottle silhouettes along shelf
    ctx.fillStyle = "rgba(42,20,10,0.78)";
    for (let bx = 56; bx < 452; bx += 18) {
      const bh = 22 + ((bx * 17) % 14);
      ctx.fillRect(bx, 152 - bh, 8, bh);
      ctx.fillRect(bx + 2, 144 - bh, 4, 8);
    }

    // Zinc bar counter & bistro table silhouettes in foreground
    ctx.fillStyle = "rgba(38,20,12,0.88)";
    ctx.fillRect(0, 174, 512, 82);
    ctx.fillStyle = "rgba(196,158,108,0.45)";
    ctx.fillRect(0, 172, 512, 5);

    // Bistro chair backs & table lamps
    for (const tx of [92, 212, 336, 430]) {
      ctx.fillStyle = "rgba(28,14,8,0.84)";
      ctx.beginPath();
      ctx.ellipse(tx, 198, 28, 7, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(tx - 4, 198, 8, 56);

      const lamp = ctx.createRadialGradient(tx, 184, 2, tx, 184, 22);
      lamp.addColorStop(0, "rgba(255,242,196,0.9)");
      lamp.addColorStop(1, "rgba(255,180,70,0)");
      ctx.fillStyle = lamp;
      ctx.fillRect(tx - 24, 160, 48, 48);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createPharmacyInteriorTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256, 256);
  if (ctx) {
    const bg = ctx.createLinearGradient(0, 0, 0, 256);
    bg.addColorStop(0, "#1d3834");
    bg.addColorStop(0.4, "#4b7d72");
    bg.addColorStop(0.85, "#284a43");
    bg.addColorStop(1, "#122420");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 256, 256);

    // Faint apothecary display shelves
    ctx.fillStyle = "rgba(16,32,28,0.58)";
    for (const sy of [68, 122, 176]) {
      ctx.fillRect(16, sy, 224, 7);
      for (let x = 26; x < 224; x += 24) {
        ctx.fillRect(x, sy - 22, 12, 22);
      }
    }

    // Subtle frosted cross emblem in center
    ctx.fillStyle = "rgba(130,245,185,0.22)";
    ctx.fillRect(114, 78, 28, 96);
    ctx.fillRect(80, 112, 96, 28);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createShopSignTexture(
  kind: "cafe" | "pharmacy" | "blank",
  label: string,
): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(512, 128);
  const rng = mulberry32(kind === "cafe" ? 1301 : kind === "pharmacy" ? 2609 : 4409);

  if (ctx) {
    if (kind === "blank") {
      // Clean, graffiti-free dark weathered slate painted sign board
      ctx.fillStyle = "#1d2228";
      ctx.fillRect(0, 0, 512, 128);
      const grad = ctx.createLinearGradient(0, 0, 0, 128);
      grad.addColorStop(0, "rgba(0,0,0,0.34)");
      grad.addColorStop(0.4, "rgba(255,255,255,0.03)");
      grad.addColorStop(1, "rgba(0,0,0,0.28)");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 512, 128);
      for (let i = 0; i < 24; i++) {
        const x = rng() * 512;
        ctx.fillStyle = "rgba(8,10,12,0.14)";
        ctx.fillRect(x, 0, 2 + rng() * 4, 128);
      }
      ctx.strokeStyle = "rgba(120,126,134,0.22)";
      ctx.lineWidth = 3;
      ctx.strokeRect(10, 10, 492, 108);
    } else if (kind === "cafe") {
      ctx.fillStyle = "#2b0d12";
      ctx.fillRect(0, 0, 512, 128);
      ctx.strokeStyle = "#c9a45c";
      ctx.lineWidth = 4;
      ctx.strokeRect(10, 10, 492, 108);
      ctx.lineWidth = 1.5;
      ctx.strokeRect(17, 17, 478, 94);
      ctx.fillStyle = "#ecd396";
      ctx.font = "bold 40px Georgia, serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(label, 256, 66);
    } else {
      ctx.fillStyle = "#0e291f";
      ctx.fillRect(0, 0, 512, 128);
      ctx.strokeStyle = "#5ec98f";
      ctx.lineWidth = 3;
      ctx.strokeRect(10, 10, 492, 108);

      // Small flanking pharmacy cross marks
      ctx.fillStyle = "#3ce682";
      for (const cx of [54, 458]) {
        ctx.fillRect(cx - 6, 44, 12, 40);
        ctx.fillRect(cx - 20, 58, 40, 12);
      }

      ctx.fillStyle = "#e6f5ec";
      ctx.font = "bold 44px Georgia, serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("PHARMACIE", 256, 66);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createEnamelPlaqueTexture(houseNumber: number): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256, 192);
  if (ctx) {
    // Classic Parisian cobalt blue enamel plaque
    ctx.fillStyle = "#102e6b";
    ctx.fillRect(0, 0, 256, 192);

    // Subtle glossy wet enamel gradient
    const sheen = ctx.createLinearGradient(0, 0, 256, 192);
    sheen.addColorStop(0, "rgba(110,165,255,0.22)");
    sheen.addColorStop(0.5, "rgba(16,46,107,0.0)");
    sheen.addColorStop(1, "rgba(6,16,42,0.34)");
    ctx.fillStyle = sheen;
    ctx.fillRect(0, 0, 256, 192);

    // Crisp white inner enamel frame with Parisian corner notches
    ctx.strokeStyle = "#f2f5fa";
    ctx.lineWidth = 8;
    ctx.strokeRect(14, 14, 228, 164);

    ctx.strokeStyle = "#102e6b";
    ctx.lineWidth = 3;
    ctx.strokeRect(22, 22, 212, 148);

    // Corner mounting screw dots
    ctx.fillStyle = "#d4dce8";
    for (const [sx, sy] of [
      [26, 26],
      [230, 26],
      [26, 166],
      [230, 166],
    ]) {
      ctx.beginPath();
      ctx.arc(sx, sy, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Crisp white house number
    ctx.fillStyle = "#f5f8fc";
    ctx.font = "bold 96px Georgia, serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(String(houseNumber), 128, 102);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createPersienneTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(128, 512);
  if (ctx) {
    ctx.fillStyle = "#414850";
    ctx.fillRect(0, 0, 128, 512);

    const drawLouverPanel = (y0: number, h: number) => {
      ctx.fillStyle = "#2d333a";
      ctx.fillRect(14, y0, 100, h);
      for (let y = y0 + 4; y < y0 + h - 4; y += 9) {
        ctx.fillStyle = "#545d66";
        ctx.fillRect(16, y, 96, 3);
        ctx.fillStyle = "#181c20";
        ctx.fillRect(16, y + 3, 96, 4);
      }
      ctx.strokeStyle = "rgba(16,18,22,0.68)";
      ctx.lineWidth = 2;
      ctx.strokeRect(14, y0, 100, h);
    };

    drawLouverPanel(20, 210);
    drawLouverPanel(254, 236);

    // Central iron latch bar hint
    ctx.fillStyle = "#1b1f24";
    ctx.fillRect(108, 224, 12, 24);

    const grad = ctx.createLinearGradient(0, 0, 0, 512);
    grad.addColorStop(0, "rgba(255,255,255,0.06)");
    grad.addColorStop(1, "rgba(0,0,0,0.26)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 512);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createDarkWindowTexture(variant: "curtains" | "blinds"): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256, 512);
  const rng = mulberry32(variant === "curtains" ? 5051 : 6197);
  if (ctx) {
    const bg = ctx.createLinearGradient(0, 0, 0, 512);
    bg.addColorStop(0, "#080d14");
    bg.addColorStop(0.55, "#101924");
    bg.addColorStop(1, "#182330");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 256, 512);

    if (variant === "curtains") {
      // Faint draped curtains behind wet dark night glass
      const drawCurtain = (side: "left" | "right") => {
        ctx.save();
        ctx.beginPath();
        if (side === "left") {
          ctx.moveTo(0, 0);
          ctx.lineTo(94, 0);
          ctx.bezierCurveTo(68, 175, 48, 320, 76, 512);
          ctx.lineTo(0, 512);
        } else {
          ctx.moveTo(256, 0);
          ctx.lineTo(162, 0);
          ctx.bezierCurveTo(188, 175, 208, 320, 180, 512);
          ctx.lineTo(256, 512);
        }
        ctx.closePath();
        ctx.fillStyle = "rgba(62, 70, 82, 0.38)";
        ctx.fill();
        ctx.restore();
      };
      drawCurtain("left");
      drawCurtain("right");
    } else {
      // Half-drawn pleated interior blind across upper 56% of window
      ctx.fillStyle = "rgba(56, 62, 70, 0.56)";
      ctx.fillRect(0, 0, 256, 286);
      for (let y = 10; y < 286; y += 14) {
        ctx.fillStyle = "rgba(18, 22, 28, 0.42)";
        ctx.fillRect(0, y, 256, 4);
      }
      ctx.fillStyle = "rgba(92, 98, 108, 0.45)";
      ctx.fillRect(0, 282, 256, 6);
    }

    // Rain streaks on glass
    for (let i = 0; i < 42; i++) {
      const x = rng() * 256;
      const y = rng() * 440;
      const len = 18 + rng() * 68;
      ctx.fillStyle = "rgba(140, 172, 210, 0.09)";
      ctx.fillRect(x, y, 1.5, len);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createLitWindowTexture(variant: "amber" | "warm"): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256, 512);
  if (ctx) {
    // Warm lit Parisian interior with bright upper ceiling light halo
    const glow = ctx.createRadialGradient(
      variant === "amber" ? 128 : 118,
      variant === "amber" ? 132 : 148,
      14,
      128,
      220,
      275,
    );
    if (variant === "amber") {
      glow.addColorStop(0.0, "#fff2c6");
      glow.addColorStop(0.32, "#f8b454");
      glow.addColorStop(0.72, "#b56122");
      glow.addColorStop(1.0, "#4f260f");
    } else {
      glow.addColorStop(0.0, "#fff8dc");
      glow.addColorStop(0.36, "#f4c87e");
      glow.addColorStop(0.75, "#ad743b");
      glow.addColorStop(1.0, "#4b2e16");
    }
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, 256, 512);

    // Subtle interior ceiling molding & wainscoting
    ctx.fillStyle = "rgba(52, 26, 12, 0.22)";
    ctx.fillRect(0, 0, 256, 40);
    ctx.fillStyle = "rgba(44, 22, 10, 0.34)";
    ctx.fillRect(0, 412, 256, 100);

    if (variant === "amber") {
      // Interior wall picture frame silhouette & pendant halo
      ctx.strokeStyle = "rgba(68, 34, 14, 0.38)";
      ctx.lineWidth = 4;
      ctx.strokeRect(72, 210, 112, 124);
    } else {
      // Translucent sheer voile curtain pleats across lower half
      for (let x = 0; x < 256; x += 20) {
        const fold = ctx.createLinearGradient(x, 0, x + 20, 0);
        fold.addColorStop(0, "rgba(70, 42, 18, 0.16)");
        fold.addColorStop(0.5, "rgba(255, 244, 210, 0.10)");
        fold.addColorStop(1, "rgba(70, 42, 18, 0.16)");
        ctx.fillStyle = fold;
        ctx.fillRect(x, 42, 20, 470);
      }
    }

    // Heavy curtain drape silhouettes flanking left and right
    const leftEdgeTop = variant === "amber" ? 96 : 70;
    const leftPinch = variant === "amber" ? 44 : 54;
    const rightEdgeTop = variant === "amber" ? 160 : 182;
    const rightPinch = variant === "amber" ? 210 : 198;

    const drawDrape = (isLeft: boolean) => {
      ctx.save();
      ctx.beginPath();
      if (isLeft) {
        ctx.moveTo(0, 0);
        ctx.lineTo(leftEdgeTop, 0);
        ctx.bezierCurveTo(leftEdgeTop - 10, 150, leftPinch, 270, leftPinch + 26, 512);
        ctx.lineTo(0, 512);
      } else {
        ctx.moveTo(256, 0);
        ctx.lineTo(rightEdgeTop, 0);
        ctx.bezierCurveTo(rightEdgeTop + 10, 150, rightPinch, 270, rightPinch - 26, 512);
        ctx.lineTo(256, 512);
      }
      ctx.closePath();
      const drapeGrad = ctx.createLinearGradient(isLeft ? 0 : 256, 0, isLeft ? 100 : 156, 0);
      drapeGrad.addColorStop(0, "rgba(28, 16, 9, 0.92)");
      drapeGrad.addColorStop(0.75, "rgba(56, 30, 15, 0.78)");
      drapeGrad.addColorStop(1, "rgba(116, 66, 26, 0.42)");
      ctx.fillStyle = drapeGrad;
      ctx.fill();
      ctx.restore();
    };
    drawDrape(true);
    drawDrape(false);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createBrickTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256, 256);
  const rng = mulberry32(8123);
  if (ctx) {
    ctx.fillStyle = "#342824";
    ctx.fillRect(0, 0, 256, 256);
    const rows = 12;
    const cols = 4;
    const rh = 256 / rows;
    const cw = 256 / cols;
    for (let r = 0; r < rows; r++) {
      const off = (r % 2) * (cw * 0.5);
      for (let c = -1; c <= cols; c++) {
        const d = Math.floor((rng() - 0.5) * 24);
        ctx.fillStyle = `rgb(${94 + d},${52 + Math.floor(d * 0.6)},${42 + Math.floor(d * 0.5)})`;
        ctx.fillRect(c * cw + off + 2, r * rh + 2, cw - 4, rh - 4);
      }
    }
    const soot = ctx.createLinearGradient(0, 0, 0, 256);
    soot.addColorStop(0, "rgba(15,13,12,0.52)");
    soot.addColorStop(0.5, "rgba(15,13,12,0.10)");
    soot.addColorStop(1, "rgba(15,13,12,0.24)");
    ctx.fillStyle = soot;
    ctx.fillRect(0, 0, 256, 256);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildSculptedConsoleUnitGeometry(): THREE.BufferGeometry {
  // Unit carved Haussmann S-scroll stone console:
  // top at y = 0, hangs down to y = -1, wall back at z = 0, projects out to z = +1, width x in [-0.5, +0.5]
  const parts: THREE.BufferGeometry[] = [];

  const profile = new THREE.Shape();
  profile.moveTo(0, 0);
  profile.lineTo(1.0, 0);
  profile.lineTo(1.0, -0.14);
  profile.lineTo(0.92, -0.18);
  profile.bezierCurveTo(0.98, -0.34, 0.86, -0.54, 0.62, -0.58);
  profile.bezierCurveTo(0.45, -0.61, 0.46, -0.78, 0.36, -0.9);
  profile.bezierCurveTo(0.28, -0.99, 0.12, -1.0, 0.0, -0.96);
  profile.closePath();

  const body = new THREE.ExtrudeGeometry(profile, {
    depth: 0.78,
    bevelEnabled: true,
    bevelThickness: 0.055,
    bevelSize: 0.035,
    bevelSegments: 2,
    curveSegments: 8,
  });
  body.translate(0, 0, -0.39);
  body.rotateY(-Math.PI * 0.5);
  parts.push(applyWorldUVs(body, 0.6));

  // Molded top abacus slab
  parts.push(applyWorldUVs(makeLocalBox(1.06, 0.11, 1.04, 0, -0.055, 0.52), 0.6));

  // Upper & lower carved lateral volute scrolls
  const upperVolute = new THREE.CylinderGeometry(0.145, 0.145, 1.02, 10);
  upperVolute.rotateZ(Math.PI * 0.5);
  upperVolute.translate(0, -0.31, 0.72);
  parts.push(applyWorldUVs(upperVolute, 0.6));

  const lowerVolute = new THREE.CylinderGeometry(0.085, 0.085, 0.92, 8);
  lowerVolute.rotateZ(Math.PI * 0.5);
  lowerVolute.translate(0, -0.84, 0.24);
  parts.push(applyWorldUVs(lowerVolute, 0.6));

  // Fluted acanthus relief ribs along the front belly
  for (const rx of [-0.18, 0.18]) {
    const rib = makeLocalBox(0.11, 0.34, 0.12, rx, -0.34, 0.83);
    rib.rotateX(0.28);
    parts.push(applyWorldUVs(rib, 0.6));
  }

  return mergeList(parts, true);
}

function buildRailingFrameUnitGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  // Top molded handrail, upper frieze bar, bottom rail
  parts.push(makeLocalBox(1.02, 0.044, 0.046, 0, 0.978, 0));
  parts.push(makeLocalBox(1.0, 0.022, 0.026, 0, 0.805, 0));
  parts.push(makeLocalBox(1.0, 0.026, 0.028, 0, 0.055, 0));
  // Left, center, right vertical stanchion bars
  parts.push(makeLocalBox(0.026, 0.96, 0.028, -0.49, 0.49, 0));
  parts.push(makeLocalBox(0.026, 0.96, 0.028, 0.49, 0.49, 0));
  parts.push(makeLocalBox(0.018, 0.92, 0.02, 0, 0.51, 0));
  return mergeList(parts);
}

function buildRailingFiligreeUnitGeometry(): THREE.BufferGeometry {
  const geo = new THREE.PlaneGeometry(0.98, 0.92);
  geo.translate(0, 0.515, 0);
  return geo;
}

function buildWindowFrameUnitGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const t = 0.045;
  const d = 0.058;
  parts.push(makeLocalBox(t, 1.0, d, -0.5 + t * 0.5, 0.5, 0));
  parts.push(makeLocalBox(t, 1.0, d, 0.5 - t * 0.5, 0.5, 0));
  parts.push(makeLocalBox(1.0, t * 0.85, d, 0, 1.0 - t * 0.425, 0));
  parts.push(makeLocalBox(1.0, t * 0.85, d, 0, t * 0.425, 0));
  // Central vertical French casement mullion + espagnolette rod hint
  parts.push(makeLocalBox(0.05, 0.96, d * 1.12, 0, 0.5, 0.008));
  // Petits-bois horizontal transoms
  parts.push(makeLocalBox(0.94, 0.022, d * 0.7, 0, 0.34, 0.002));
  parts.push(makeLocalBox(0.94, 0.022, d * 0.7, 0, 0.67, 0.002));
  return mergeList(parts);
}

function buildShutterLeafUnitGeometry(): THREE.BufferGeometry {
  // Hinged along x = 0, extends to x in [0, 1], y in [0, 1]
  const geo = new THREE.BoxGeometry(1.0, 1.0, 0.032);
  geo.translate(0.5, 0.5, 0);
  return geo;
}

function addPiersAndSpandrels(
  target: THREE.BufferGeometry[],
  yBottom: number,
  yTop: number,
  winBottom: number,
  winTop: number,
  winW: number,
  zBack: number,
  zFront: number,
  uvScale: number,
): void {
  const depth = zFront - zBack;
  const zMid = (zFront + zBack) * 0.5;

  if (winBottom > yBottom + 0.005) {
    const h = winBottom - yBottom;
    target.push(makeWorldBox(16.0, h, depth, 0, yBottom + h * 0.5, zMid, uvScale));
  }
  if (yTop > winTop + 0.005) {
    const h = yTop - winTop;
    target.push(makeWorldBox(16.0, h, depth, 0, winTop + h * 0.5, zMid, uvScale));
  }

  const winH = winTop - winBottom;
  const winMidY = (winBottom + winTop) * 0.5;
  const halfW = winW * 0.5;

  let cursor = -8.0;
  for (const bx of BAYS) {
    const leftEdge = bx - halfW;
    if (leftEdge > cursor + 0.005) {
      const pw = leftEdge - cursor;
      target.push(makeWorldBox(pw, winH, depth, cursor + pw * 0.5, winMidY, zMid, uvScale));
    }
    cursor = bx + halfW;
  }
  if (8.0 > cursor + 0.005) {
    const pw = 8.0 - cursor;
    target.push(makeWorldBox(pw, winH, depth, cursor + pw * 0.5, winMidY, zMid, uvScale));
  }
}

function addCastIronDrainpipe(target: THREE.BufferGeometry[], x: number): void {
  const zPipe = 0.075;
  // Upper hopper head under zinc gutter
  const hopper = new THREE.CylinderGeometry(0.11, 0.068, 0.24, 8);
  hopper.translate(x, 18.66, 0.13);
  target.push(hopper);

  // Swan-neck offset from hopper back to facade line
  const neck = new THREE.CylinderGeometry(0.052, 0.052, 0.34, 8);
  neck.rotateX(0.22);
  neck.translate(x, 18.42, 0.105);
  target.push(neck);

  // Main upper cast-iron downpipe (y = 1.9 to 18.28)
  const mainLen = 16.38;
  const shaft = new THREE.CylinderGeometry(0.05, 0.05, mainLen, 8);
  shaft.translate(x, 1.9 + mainLen * 0.5, zPipe);
  target.push(shaft);

  // Heavier cast-iron street-level boot ("dauphin en fonte", y = 0.14 to 1.92)
  const boot = new THREE.CylinderGeometry(0.064, 0.07, 1.78, 8);
  boot.translate(x, 1.03, zPipe);
  target.push(boot);

  // Curved discharge shoe at ground level
  const shoe = new THREE.CylinderGeometry(0.064, 0.068, 0.24, 8);
  shoe.rotateX(0.58);
  shoe.translate(x, 0.13, zPipe + 0.065);
  target.push(shoe);

  // Wall collar brackets & cast-iron pipe socket rings every ~2.2 m
  const collarYs = [1.9, 4.18, 6.72, 8.95, 11.2, 13.45, 15.9, 17.6];
  for (const cy of collarYs) {
    const ring = new THREE.CylinderGeometry(0.068, 0.068, 0.085, 8);
    ring.translate(x, cy, zPipe);
    target.push(ring);
    // Wall tie bracket back to stone facade
    target.push(makeLocalBox(0.055, 0.04, 0.09, x, cy, 0.03));
  }
}

function addTvAntenna(
  target: THREE.BufferGeometry[],
  x: number,
  baseY: number,
  z: number,
  mastHeight: number,
  yaw: number,
): void {
  const parts: THREE.BufferGeometry[] = [];

  // Chimney strapping bands at mast base
  parts.push(makeLocalBox(0.08, 0.05, 0.16, 0, 0.18, -0.05));
  parts.push(makeLocalBox(0.08, 0.05, 0.16, 0, 0.56, -0.05));

  // Vertical galvanized mast
  const mast = new THREE.CylinderGeometry(0.02, 0.024, mastHeight, 6);
  mast.translate(0, mastHeight * 0.5, 0);
  parts.push(mast);

  // Upper UHF Yagi boom + directors + rear reflector grid
  const uhfY = mastHeight - 0.16;
  const uhfBoom = new THREE.CylinderGeometry(0.012, 0.012, 1.28, 6);
  uhfBoom.rotateX(Math.PI * 0.5);
  uhfBoom.translate(0, uhfY, 0.12);
  parts.push(uhfBoom);

  const uhfDirs: [number, number][] = [
    [0.72, 0.34],
    [0.54, 0.38],
    [0.36, 0.42],
    [0.18, 0.46],
    [0.0, 0.5],
    [-0.18, 0.56],
    [-0.36, 0.62],
  ];
  for (const [dz, span] of uhfDirs) {
    const rod = new THREE.CylinderGeometry(0.007, 0.007, span, 5);
    rod.rotateZ(Math.PI * 0.5);
    rod.translate(0, uhfY, dz);
    parts.push(rod);
  }
  // Rear corner reflector bars
  for (const dy of [-0.14, 0.14]) {
    const refBar = new THREE.CylinderGeometry(0.008, 0.008, 0.72, 5);
    refBar.rotateZ(Math.PI * 0.5);
    refBar.translate(0, uhfY + dy, -0.5);
    parts.push(refBar);
  }
  for (const dx of [-0.24, 0.24]) {
    const strut = new THREE.CylinderGeometry(0.007, 0.007, 0.3, 5);
    strut.translate(dx, uhfY, -0.5);
    parts.push(strut);
  }

  // Lower wider VHF dipole array (angled slightly differently)
  const vhfY = mastHeight - 0.74;
  const vhfBoom = new THREE.CylinderGeometry(0.012, 0.012, 0.92, 6);
  vhfBoom.rotateX(Math.PI * 0.5);
  vhfBoom.rotateY(0.35);
  vhfBoom.translate(0, vhfY, 0);
  parts.push(vhfBoom);

  for (const [dz, span] of [
    [0.38, 0.86],
    [0.12, 0.96],
    [-0.14, 1.08],
    [-0.4, 1.18],
  ] as const) {
    const rod = new THREE.CylinderGeometry(0.008, 0.008, span, 5);
    rod.rotateZ(Math.PI * 0.5);
    rod.translate(0, 0, dz);
    rod.rotateY(0.35);
    rod.translate(0, vhfY, 0);
    parts.push(rod);
  }

  for (const p of parts) {
    p.rotateY(yaw);
    p.translate(x, baseY, z);
    target.push(p);
  }
}

interface ShopBuildContext {
  shopWoodDark: THREE.BufferGeometry[];
  shopWoodGreen: THREE.BufferGeometry[];
  shopAwning: THREE.BufferGeometry[];
  cafeInterior: THREE.BufferGeometry[];
  interiorEmissiveLight: THREE.BufferGeometry[];
  shopGlass: THREE.BufferGeometry[];
  rollerShutter: THREE.BufferGeometry[];
  blankSignBoard: THREE.BufferGeometry[];
  cafeSignBoard: THREE.BufferGeometry[];
  pharmacySignBoard: THREE.BufferGeometry[];
  pharmacyInterior: THREE.BufferGeometry[];
  pharmacyCrossGlow: THREE.BufferGeometry[];
  darkPlinth: THREE.BufferGeometry[];
  brassTrim: THREE.BufferGeometry[];
  wroughtIron: THREE.BufferGeometry[];
}

function buildShopFront(
  ctx: ShopBuildContext,
  type: ShopType,
  x0: number,
  x1: number,
): void {
  const w = x1 - x0;
  const cx = (x0 + x1) * 0.5;
  const woodTarget = type === "pharmacy" ? ctx.shopWoodGreen : ctx.shopWoodDark;

  // Common Parisian devanture framing: cornice, fascia frame, pilasters, plinth
  woodTarget.push(makeWorldBox(w + 0.18, 0.13, 0.26, cx, 3.84, 0.07, 0.4)); // shop cornice
  woodTarget.push(makeWorldBox(w + 0.06, 0.72, 0.16, cx, 3.46, 0.01, 0.4)); // fascia backing
  woodTarget.push(makeWorldBox(0.24, 3.12, 0.2, x0 + 0.1, 1.56, -0.01, 0.4)); // left pilaster
  woodTarget.push(makeWorldBox(0.24, 3.12, 0.2, x1 - 0.1, 1.56, -0.01, 0.4)); // right pilaster
  ctx.darkPlinth.push(makeWorldBox(w + 0.04, 0.24, 0.24, cx, 0.12, -0.04, 0.4));

  // Brass or decorative fascia molding rails
  ctx.brassTrim.push(makeLocalBox(w - 0.32, 0.028, 0.024, cx, 3.16, 0.1));
  ctx.brassTrim.push(makeLocalBox(w - 0.32, 0.028, 0.024, cx, 3.74, 0.1));

  // Fascia sign board plane (local UVs 0..1 across sign width)
  const signPlane = new THREE.PlaneGeometry(w - 0.34, 0.54);
  signPlane.translate(cx, 3.45, 0.098);
  if (type === "cafe") {
    ctx.cafeSignBoard.push(signPlane);
  } else if (type === "pharmacy") {
    ctx.pharmacySignBoard.push(signPlane);
  } else {
    ctx.blankSignBoard.push(signPlane);
  }

  if (type === "closed") {
    const midX = cx + 0.52;
    woodTarget.push(makeWorldBox(0.2, 3.12, 0.19, midX, 1.56, -0.02, 0.4)); // divider pilaster
    woodTarget.push(makeWorldBox(w - 0.08, 0.24, 0.2, cx, 2.98, -0.04, 0.4)); // shutter housing

    const leftW = midX - x0 - 0.32;
    const leftCx = (x0 + 0.22 + midX - 0.1) * 0.5;
    const rightW = x1 - midX - 0.32;
    const rightCx = (midX + 0.1 + x1 - 0.22) * 0.5;

    // Corrugated metal roller shutters pulled closed (graffiti-free)
    ctx.rollerShutter.push(makeWorldBox(leftW, 2.66, 0.06, leftCx, 1.56, -0.18, 0.42));
    ctx.rollerShutter.push(makeWorldBox(rightW, 2.66, 0.06, rightCx, 1.56, -0.32, 0.42));
    // Shutter guide rails, bottom T-bars & lock plates
    ctx.wroughtIron.push(makeLocalBox(leftW + 0.04, 0.065, 0.08, leftCx, 0.25, -0.16));
    ctx.wroughtIron.push(makeLocalBox(rightW + 0.04, 0.065, 0.08, rightCx, 0.25, -0.3));
    ctx.wroughtIron.push(makeLocalBox(0.11, 0.14, 0.04, leftCx, 0.72, -0.14));
    ctx.wroughtIron.push(makeLocalBox(0.11, 0.14, 0.04, rightCx, 0.72, -0.28));
    // Recessed door jamb cheeks
    woodTarget.push(makeWorldBox(0.06, 2.86, 0.24, midX + 0.11, 1.54, -0.2, 0.4));
    woodTarget.push(makeWorldBox(0.06, 2.86, 0.24, x1 - 0.23, 1.54, -0.2, 0.4));
  } else if (type === "cafe") {
    // Low timber stallriser under wide bistro display glazing
    const doorW = 1.24;
    const doorCx = x1 - 0.22 - doorW * 0.5;
    const winX0 = x0 + 0.22;
    const winX1 = doorCx - doorW * 0.5 - 0.14;
    const winW = winX1 - winX0;
    const winCx = (winX0 + winX1) * 0.5;

    woodTarget.push(makeWorldBox(0.16, 3.06, 0.18, winX1 + 0.07, 1.54, -0.04, 0.4));
    woodTarget.push(makeWorldBox(winW, 0.52, 0.16, winCx, 0.5, -0.08, 0.4)); // stallriser
    woodTarget.push(makeWorldBox(w - 0.44, 0.16, 0.18, cx, 2.98, -0.05, 0.4)); // transom rail
    // Glass door frame & brass push bar
    woodTarget.push(makeWorldBox(doorW, 0.42, 0.1, doorCx, 0.44, -0.22, 0.4));
    woodTarget.push(makeWorldBox(0.08, 2.7, 0.1, doorCx - doorW * 0.5 + 0.04, 1.56, -0.22, 0.4));
    woodTarget.push(makeWorldBox(0.08, 2.7, 0.1, doorCx + doorW * 0.5 - 0.04, 1.56, -0.22, 0.4));
    woodTarget.push(makeWorldBox(0.06, 2.4, 0.09, doorCx, 1.68, -0.22, 0.4));
    ctx.brassTrim.push(makeLocalBox(winW - 0.12, 0.025, 0.03, winCx, 1.05, -0.03));
    ctx.brassTrim.push(makeLocalBox(0.03, 0.34, 0.05, doorCx - 0.09, 1.28, -0.15));
    ctx.brassTrim.push(makeLocalBox(0.03, 0.34, 0.05, doorCx + 0.09, 1.28, -0.15));
    // Window mullion bars
    woodTarget.push(makeWorldBox(0.06, 2.24, 0.08, winCx, 1.88, -0.12, 0.4));
    woodTarget.push(makeWorldBox(winW, 0.055, 0.08, winCx, 2.48, -0.12, 0.4));

    // Recessed 3D lit cafe interior backdrop (z = -1.12) + warm interior side/ceiling planes
    const backWall = new THREE.PlaneGeometry(w - 0.38, 2.72);
    backWall.translate(cx, 1.58, -1.12);
    ctx.cafeInterior.push(backWall);

    const sideLeft = new THREE.PlaneGeometry(1.04, 2.72);
    sideLeft.rotateY(Math.PI * 0.5);
    sideLeft.translate(x0 + 0.22, 1.58, -0.6);
    ctx.cafeInterior.push(sideLeft);

    const sideRight = new THREE.PlaneGeometry(1.04, 2.72);
    sideRight.rotateY(-Math.PI * 0.5);
    sideRight.translate(x1 - 0.22, 1.58, -0.6);
    ctx.cafeInterior.push(sideRight);

    const ceilPlane = new THREE.PlaneGeometry(w - 0.38, 1.04);
    ceilPlane.rotateX(Math.PI * 0.5);
    ceilPlane.translate(cx, 2.92, -0.6);
    ctx.cafeInterior.push(ceilPlane);

    // Three warm emissive 3D bistro pendant globes hanging inside
    for (let i = 0; i < 3; i++) {
      const px = x0 + 0.9 + i * ((w - 1.8) / 2);
      const cord = new THREE.CylinderGeometry(0.01, 0.01, 0.38, 5);
      cord.translate(px, 2.74, -0.56);
      ctx.wroughtIron.push(cord);

      const globe = new THREE.SphereGeometry(0.115, 10, 8);
      globe.translate(px, 2.5, -0.56);
      ctx.interiorEmissiveLight.push(globe);
    }

    // Wet reflective storefront glass panes
    const mainGlass = new THREE.PlaneGeometry(winW - 0.04, 2.18);
    mainGlass.translate(winCx, 1.86, -0.13);
    ctx.shopGlass.push(mainGlass);

    const doorGlass = new THREE.PlaneGeometry(doorW - 0.14, 2.12);
    doorGlass.translate(doorCx, 1.78, -0.22);
    ctx.shopGlass.push(doorGlass);

    // Dark red sloped canvas cafe awning with scalloped valance & articulated arms
    const awningW = w - 0.16;
    const slopeLen = Math.hypot(1.06, 0.58);
    const tilt = Math.atan2(0.58, 1.06);
    const canopy = new THREE.BoxGeometry(awningW, 0.036, slopeLen);
    canopy.rotateX(tilt);
    canopy.translate(cx, 2.75, 0.56);
    ctx.shopAwning.push(applyWorldUVs(canopy, 0.65));

    // Side triangular fabric gussets
    const gusShape = new THREE.Shape();
    gusShape.moveTo(0, 0.58);
    gusShape.lineTo(1.06, 0);
    gusShape.lineTo(0, 0);
    gusShape.closePath();
    for (const side of [-1, 1]) {
      const gus = new THREE.ExtrudeGeometry(gusShape, { depth: 0.022, bevelEnabled: false });
      gus.rotateY(-Math.PI * 0.5);
      gus.translate(cx + side * (awningW * 0.5 - 0.01), 2.46, 0.03);
      ctx.shopAwning.push(applyWorldUVs(gus, 0.65));
    }

    // Scalloped dark crimson hanging front valance
    ctx.shopAwning.push(makeScallopedValance(cx, 2.46, 1.08, awningW, 0.24, 14));

    // Wrought-iron awning front roller bar & support arms
    const rollerBar = new THREE.CylinderGeometry(0.022, 0.022, awningW + 0.04, 6);
    rollerBar.rotateZ(Math.PI * 0.5);
    rollerBar.translate(cx, 2.46, 1.07);
    ctx.wroughtIron.push(rollerBar);

    for (const armX of [cx - awningW * 0.45, cx + awningW * 0.45]) {
      const arm = new THREE.BoxGeometry(0.032, 0.032, 1.04);
      arm.rotateX(-0.24);
      arm.translate(armX, 2.34, 0.52);
      ctx.wroughtIron.push(arm);
      ctx.wroughtIron.push(makeLocalBox(0.08, 0.18, 0.06, armX, 2.22, 0.05));
    }
  } else {
    // PHARMACY: bottle-green storefront, frosted apothecary window, closed side shutter, glowing green cross
    const midX = cx + 0.66;
    woodTarget.push(makeWorldBox(0.22, 3.12, 0.19, midX, 1.56, -0.02, 0.4));
    woodTarget.push(makeWorldBox(w - 0.08, 0.2, 0.2, cx, 2.98, -0.04, 0.4));

    const winX0 = x0 + 0.22;
    const winX1 = midX - 0.11;
    const winW = winX1 - winX0;
    const winCx = (winX0 + winX1) * 0.5;
    const doorW = x1 - midX - 0.33;
    const doorCx = (midX + 0.11 + x1 - 0.22) * 0.5;

    // Stallriser under pharmacy vitrine
    ctx.darkPlinth.push(makeWorldBox(winW, 0.56, 0.18, winCx, 0.52, -0.07, 0.4));
    woodTarget.push(makeWorldBox(winW, 0.08, 0.2, winCx, 0.82, -0.05, 0.4));

    // Dimly backlit apothecary interior & reflective glass
    const pharmBack = new THREE.PlaneGeometry(winW - 0.04, 2.04);
    pharmBack.translate(winCx, 1.86, -0.44);
    ctx.pharmacyInterior.push(pharmBack);

    const pharmGlass = new THREE.PlaneGeometry(winW - 0.04, 2.04);
    pharmGlass.translate(winCx, 1.86, -0.14);
    ctx.shopGlass.push(pharmGlass);

    // Protective wrought-iron storefront security bars across pharmacy vitrine
    for (let gx = winX0 + 0.26; gx < winX1 - 0.18; gx += 0.28) {
      ctx.wroughtIron.push(makeLocalBox(0.016, 2.04, 0.016, gx, 1.86, -0.1));
    }
    ctx.wroughtIron.push(makeLocalBox(winW - 0.04, 0.024, 0.02, winCx, 1.38, -0.1));
    ctx.wroughtIron.push(makeLocalBox(winW - 0.04, 0.024, 0.02, winCx, 2.34, -0.1));

    // Closed metal shutter on recessed side entrance door
    ctx.rollerShutter.push(makeWorldBox(doorW, 2.66, 0.06, doorCx, 1.56, -0.3, 0.42));
    woodTarget.push(makeWorldBox(0.06, 2.86, 0.24, midX + 0.11, 1.54, -0.2, 0.4));
    woodTarget.push(makeWorldBox(0.06, 2.86, 0.24, x1 - 0.23, 1.54, -0.2, 0.4));

    // Iconic perpendicularly projecting Parisian glowing green emissive pharmacy cross!
    const crossX = x1 - 0.08;
    const crossY = 3.28;
    const crossZ = 0.56;
    // Mounting plate & twin support struts projecting out along +z
    ctx.wroughtIron.push(makeLocalBox(0.12, 0.42, 0.05, crossX, crossY, 0.06));
    ctx.wroughtIron.push(makeLocalBox(0.036, 0.036, 0.48, crossX, crossY + 0.13, 0.26));
    ctx.wroughtIron.push(makeLocalBox(0.036, 0.036, 0.48, crossX, crossY - 0.13, 0.26));

    // Outer dark iron cross housing
    ctx.wroughtIron.push(makeLocalBox(0.075, 0.62, 0.22, crossX, crossY, crossZ));
    ctx.wroughtIron.push(makeLocalBox(0.075, 0.22, 0.62, crossX, crossY, crossZ));

    // Double-sided glowing emerald-green emissive cross faces (protruding on both +x and -x!)
    ctx.pharmacyCrossGlow.push(makeLocalBox(0.095, 0.54, 0.15, crossX, crossY, crossZ));
    ctx.pharmacyCrossGlow.push(makeLocalBox(0.095, 0.15, 0.54, crossX, crossY, crossZ));
  }
}

function buildStaticScene(seed: number) {
  const rng = mulberry32(seed ^ 0x51a7c3);
  const pairIdx = ((seed % SHOP_PAIRS.length) + SHOP_PAIRS.length) % SHOP_PAIRS.length;
  const [leftShopType, midShopType] = SHOP_PAIRS[pairIdx];

  const upperStone: THREE.BufferGeometry[] = [];
  const rusticatedStone: THREE.BufferGeometry[] = [];
  const darkPlinth: THREE.BufferGeometry[] = [];
  const shopWoodDark: THREE.BufferGeometry[] = [];
  const shopWoodGreen: THREE.BufferGeometry[] = [];
  const shopAwning: THREE.BufferGeometry[] = [];
  const cafeInterior: THREE.BufferGeometry[] = [];
  const interiorEmissiveLight: THREE.BufferGeometry[] = [];
  const shopGlass: THREE.BufferGeometry[] = [];
  const rollerShutter: THREE.BufferGeometry[] = [];
  const blankSignBoard: THREE.BufferGeometry[] = [];
  const cafeSignBoard: THREE.BufferGeometry[] = [];
  const pharmacySignBoard: THREE.BufferGeometry[] = [];
  const pharmacyInterior: THREE.BufferGeometry[] = [];
  const pharmacyCrossGlow: THREE.BufferGeometry[] = [];
  const porteCochere: THREE.BufferGeometry[] = [];
  const brassTrim: THREE.BufferGeometry[] = [];
  const zincRoof: THREE.BufferGeometry[] = [];
  const brickChimney: THREE.BufferGeometry[] = [];
  const terracottaPot: THREE.BufferGeometry[] = [];
  const wroughtIron: THREE.BufferGeometry[] = [];
  const lanternGlass: THREE.BufferGeometry[] = [];
  const enamelPlaque: THREE.BufferGeometry[] = [];

  const windows: WindowSpec[] = [];
  const railingTransforms: Transform[] = [];
  const consoleTransforms: Transform[] = [];

  // ---------------------------------------------------------------------------
  // 1. GROUND FLOOR (y = 0.0 to 4.2) — DEEP RUSTICATION & VARIED SHOPFRONTS
  // ---------------------------------------------------------------------------
  // Deep backing mass (behind shops & carriage door)
  rusticatedStone.push(makeWorldBox(16.0, 4.2, 0.84, 0, 2.1, -1.58, 0.25));
  // Pier interior dividers between shop bays so lit cafes stay enclosed
  rusticatedStone.push(makeWorldBox(0.5, 4.2, 1.18, -2.6, 2.1, -0.92, 0.25));
  rusticatedStone.push(makeWorldBox(1.6, 4.2, 1.18, 3.15, 2.1, -0.92, 0.25));
  rusticatedStone.push(makeWorldBox(0.65, 4.2, 1.18, -7.675, 2.1, -0.92, 0.25));
  rusticatedStone.push(makeWorldBox(1.55, 4.2, 1.18, 7.225, 2.1, -0.92, 0.25));

  // Front rusticated stone piers with deep recessed ashlar bossage joints
  const gfPiers: [number, number][] = [
    [-8.0, -7.35],
    [-2.85, -2.35],
    [2.35, 3.95],
    [6.45, 8.0],
  ];
  for (const [x0, x1] of gfPiers) {
    const w = x1 - x0;
    const cx = (x0 + x1) * 0.5;
    // Recessed mortar backing plane (z from -0.48 to -0.028)
    rusticatedStone.push(makeWorldBox(w, 4.2, 0.452, cx, 2.1, -0.254, 0.25));

    // Deeply projecting rusticated bossage courses (0.048 m proud, 0.058 m horizontal shadow channels)
    let rowIdx = 0;
    for (let y = 0.54; y < 3.92; y += 0.42) {
      const courseH = 0.362;
      const cy = y + courseH * 0.5;
      if (w > 1.1) {
        // Staggered vertical ashlar blocks with deep vertical joint
        const splitOffset = rowIdx % 2 === 0 ? -0.14 : 0.14;
        const splitX = cx + splitOffset;
        const leftW = splitX - x0 - 0.036;
        const rightW = x1 - splitX - 0.036;
        if (leftW > 0.15) {
          rusticatedStone.push(makeWorldBox(leftW, courseH, 0.052, x0 + 0.016 + leftW * 0.5, cy, -0.002, 0.25));
        }
        if (rightW > 0.15) {
          rusticatedStone.push(makeWorldBox(rightW, courseH, 0.052, splitX + 0.02 + rightW * 0.5, cy, -0.002, 0.25));
        }
      } else {
        rusticatedStone.push(makeWorldBox(w - 0.024, courseH, 0.052, cx, cy, -0.002, 0.25));
      }
      rowIdx++;
    }

    // Wet dark granite plinth & chamfered water-table molding at pier base
    darkPlinth.push(makeWorldBox(w + 0.03, 0.48, 0.072, cx, 0.24, 0.026, 0.35));
    darkPlinth.push(makeWorldBox(w + 0.015, 0.06, 0.052, cx, 0.51, 0.014, 0.35));
  }

  // Ground floor rusticated lintel spandrel above shops and carriage arch
  rusticatedStone.push(makeWorldBox(4.5, 0.36, 0.48, -5.1, 4.02, -0.24, 0.25));
  rusticatedStone.push(makeWorldBox(4.7, 0.36, 0.48, 0.0, 4.02, -0.24, 0.25));
  rusticatedStone.push(makeWorldBox(2.5, 0.36, 0.48, 5.2, 4.02, -0.24, 0.25));
  // Splayed bossage blocks above the shopfront cornices
  for (let bx = -7.2; bx <= 2.2; bx += 0.62) {
    if (bx > -2.95 && bx < -2.25) continue;
    rusticatedStone.push(makeWorldBox(0.56, 0.3, 0.044, bx, 4.01, 0.012, 0.25));
  }
  // Stepped ground/entresol stringcourse
  rusticatedStone.push(makeWorldBox(16.08, 0.15, 0.15, 0, 4.2, 0.05, 0.25));
  rusticatedStone.push(makeWorldBox(16.04, 0.07, 0.1, 0, 4.09, 0.03, 0.25));

  // Build the two varied Parisian shopfronts
  const shopCtx: ShopBuildContext = {
    shopWoodDark,
    shopWoodGreen,
    shopAwning,
    cafeInterior,
    interiorEmissiveLight,
    shopGlass,
    rollerShutter,
    blankSignBoard,
    cafeSignBoard,
    pharmacySignBoard,
    pharmacyInterior,
    pharmacyCrossGlow,
    darkPlinth,
    brassTrim,
    wroughtIron,
  };
  buildShopFront(shopCtx, leftShopType, -7.35, -2.85);
  buildShopFront(shopCtx, midShopType, -2.35, 2.35);

  // --- PORTE COCHÈRE (x in [3.95, 6.45], center = 5.20, y in [0, 3.84]) ---
  const pcX = 5.2;
  rusticatedStone.push(makeWorldBox(0.16, 3.84, 0.48, 4.03, 1.92, -0.21, 0.25));
  rusticatedStone.push(makeWorldBox(0.16, 3.84, 0.48, 6.37, 1.92, -0.21, 0.25));
  // Molded arch impost blocks at springing line
  rusticatedStone.push(makeWorldBox(0.28, 0.14, 0.56, 4.03, 2.94, -0.18, 0.25));
  rusticatedStone.push(makeWorldBox(0.28, 0.14, 0.56, 6.37, 2.94, -0.18, 0.25));
  // Arch spandrel fill corners & 11 radiating rusticated voussoirs + oversized keystone
  rusticatedStone.push(makeWorldBox(0.48, 0.44, 0.46, 4.32, 3.64, -0.22, 0.25));
  rusticatedStone.push(makeWorldBox(0.48, 0.44, 0.46, 6.08, 3.64, -0.22, 0.25));
  const archSegs = 11;
  for (let i = 0; i < archSegs; i++) {
    const t = (i + 0.5) / archSegs;
    const angle = 0.06 * Math.PI + t * 0.88 * Math.PI;
    const isKey = i === Math.floor(archSegs / 2);
    const vx = pcX - Math.cos(angle) * 1.18;
    const vy = 2.94 + Math.sin(angle) * 0.72;
    const vGeo = makeWorldBox(
      isKey ? 0.34 : 0.24,
      isKey ? 0.5 : 0.32,
      isKey ? 0.58 : 0.5,
      0,
      0,
      0,
      0.3,
    );
    vGeo.rotateZ(angle - Math.PI * 0.5);
    vGeo.translate(vx, vy, isKey ? -0.15 : -0.19);
    rusticatedStone.push(vGeo);
  }
  // Stone wheel guards (chasse-roues) & threshold
  darkPlinth.push(makeWorldBox(0.22, 0.54, 0.36, 4.14, 0.27, -0.1, 0.35));
  darkPlinth.push(makeWorldBox(0.22, 0.54, 0.36, 6.26, 0.27, -0.1, 0.35));
  darkPlinth.push(makeWorldBox(2.26, 0.09, 0.46, pcX, 0.045, -0.24, 0.35));

  // Recessed Parisian dark-green double carriage doors
  porteCochere.push(makeWorldBox(2.22, 2.94, 0.08, pcX, 1.52, -0.4, 0.4));
  porteCochere.push(makeWorldBox(0.09, 2.94, 0.055, pcX, 1.52, -0.35, 0.4));
  porteCochere.push(makeWorldBox(2.24, 0.14, 0.09, pcX, 2.96, -0.36, 0.4));
  const panelTiers: [number, number][] = [
    [0.52, 0.62],
    [1.46, 0.92],
    [2.42, 0.66],
  ];
  for (const side of [-1, 1]) {
    const lx = pcX + side * 0.54;
    for (const [py, ph] of panelTiers) {
      porteCochere.push(makeWorldBox(0.76, ph, 0.04, lx, py, -0.355, 0.5));
      porteCochere.push(makeWorldBox(0.62, ph - 0.12, 0.025, lx, py, -0.33, 0.5));
    }
  }
  // Brass door knockers & escutcheon plates
  for (const side of [-1, 1]) {
    const kx = pcX + side * 0.18;
    brassTrim.push(makeLocalBox(0.06, 0.17, 0.022, kx, 1.48, -0.34));
    const ring = new THREE.TorusGeometry(0.056, 0.013, 6, 12);
    ring.translate(kx, 1.43, -0.318);
    brassTrim.push(ring);
  }

  // Fanlight backing & ornamental wrought-iron grille
  darkPlinth.push(makeLocalBox(2.2, 0.72, 0.04, pcX, 3.34, -0.4));
  for (let i = -4; i <= 4; i++) {
    wroughtIron.push(makeLocalBox(0.02, 0.64, 0.02, pcX + i * 0.24, 3.32, -0.34));
  }
  wroughtIron.push(makeLocalBox(2.14, 0.024, 0.024, pcX, 3.24, -0.34));
  const fanRing = new THREE.TorusGeometry(0.24, 0.015, 6, 14);
  fanRing.translate(pcX, 3.28, -0.335);
  wroughtIron.push(fanRing);

  // Parisian wrought-iron wall lantern beside carriage door
  const lampX = 3.52;
  const lampY = 2.94;
  wroughtIron.push(makeLocalBox(0.065, 0.26, 0.045, lampX, lampY, 0.03));
  wroughtIron.push(makeLocalBox(0.032, 0.032, 0.28, lampX, lampY + 0.06, 0.15));
  wroughtIron.push(makeLocalBox(0.18, 0.04, 0.18, lampX, lampY - 0.01, 0.26));
  wroughtIron.push(makeLocalBox(0.14, 0.04, 0.14, lampX, lampY - 0.24, 0.26));
  const lanternCap = new THREE.ConeGeometry(0.125, 0.13, 4);
  lanternCap.rotateY(Math.PI * 0.25);
  lanternCap.translate(lampX, lampY + 0.065, 0.26);
  wroughtIron.push(lanternCap);
  lanternGlass.push(makeLocalBox(0.115, 0.19, 0.115, lampX, lampY - 0.125, 0.26));

  // Numbered Parisian blue enamel plaque right beside carriage door (under wall lantern)
  const plaqueX = 3.52;
  const plaqueY = 2.36;
  wroughtIron.push(makeLocalBox(0.32, 0.24, 0.02, plaqueX, plaqueY, 0.034));
  const plaqueFace = new THREE.PlaneGeometry(0.3, 0.22);
  plaqueFace.translate(plaqueX, plaqueY, 0.046);
  enamelPlaque.push(plaqueFace);

  // ---------------------------------------------------------------------------
  // 2. ENTRESOL (y = 4.2 to 6.8, h = 2.6 m) — RUSTICATED PIERS & KEYSTONES
  // ---------------------------------------------------------------------------
  rusticatedStone.push(makeWorldBox(16.0, 2.6, 1.58, 0, 5.5, -1.21, 0.25));
  addPiersAndSpandrels(rusticatedStone, 4.2, 6.8, 4.74, 6.26, 1.1, -0.42, 0.0, 0.25);
  // Deep rustication bands along all entresol piers
  for (let y = 4.38; y < 6.42; y += 0.42) {
    for (const px of [-7.55, -5.2, -2.6, 0.0, 2.6, 5.2, 7.55]) {
      const pw = Math.abs(px) > 7 ? 0.88 : 1.44;
      rusticatedStone.push(makeWorldBox(pw, 0.34, 0.034, px, y + 0.17, 0.015, 0.25));
    }
  }
  for (const bx of BAYS) {
    rusticatedStone.push(makeWorldBox(1.28, 0.1, 0.12, bx, 4.7, 0.045, 0.25)); // sill
    rusticatedStone.push(makeWorldBox(1.26, 0.12, 0.09, bx, 6.32, 0.035, 0.25)); // lintel
    // Prominent entresol keystone
    rusticatedStone.push(makeWorldBox(0.22, 0.26, 0.12, bx, 6.35, 0.055, 0.25));
    windows.push({
      x: bx,
      y: 4.74,
      z: -0.16,
      w: 1.08,
      h: 1.5,
      floor: 1,
      hasShutters: false,
      canAjar: false,
    });
    railingTransforms.push({
      pos: [bx, 4.76, -0.01],
      rotY: 0,
      scale: [1.08, 0.56, 1],
    });
  }

  // ---------------------------------------------------------------------------
  // 3. 2ND FLOOR — ÉTAGE NOBLE (y = 6.8 to 10.0, h = 3.2 m)
  // ---------------------------------------------------------------------------
  // Molded continuous 2nd-floor balcony slab & soffit dentil fascia
  upperStone.push(makeWorldBox(15.96, 0.18, 0.62, 0, 6.77, 0.29, 0.25));
  upperStone.push(makeWorldBox(16.04, 0.07, 0.68, 0, 6.84, 0.32, 0.25)); // nosing lip
  upperStone.push(makeWorldBox(15.88, 0.12, 0.4, 0, 6.62, 0.19, 0.25));

  // Carved S-scroll stone consoles under 2nd-floor continuous balcony
  const pairedPierXs = [-5.2, -2.6, 0.0, 2.6, 5.2];
  for (const px of pairedPierXs) {
    consoleTransforms.push({ pos: [px - 0.2, 6.68, 0.0], rotY: 0, scale: [0.22, 0.56, 0.54] });
    consoleTransforms.push({ pos: [px + 0.2, 6.68, 0.0], rotY: 0, scale: [0.22, 0.56, 0.54] });
  }
  consoleTransforms.push({ pos: [-7.55, 6.68, 0.0], rotY: 0, scale: [0.25, 0.56, 0.54] });
  consoleTransforms.push({ pos: [7.55, 6.68, 0.0], rotY: 0, scale: [0.25, 0.56, 0.54] });
  // Intermediate consoles beneath each bay center
  for (const bx of BAYS) {
    consoleTransforms.push({ pos: [bx, 6.68, 0.0], rotY: 0, scale: [0.2, 0.46, 0.48] });
  }

  upperStone.push(makeWorldBox(16.0, 3.2, 1.58, 0, 8.4, -1.21, 0.25));
  addPiersAndSpandrels(upperStone, 6.8, 10.0, 6.86, 9.2, 1.12, -0.42, 0.0, 0.25);

  for (let i = 0; i < BAYS.length; i++) {
    const bx = BAYS[i];
    // Stepped molded stone architrave jambs + eared crossettes
    upperStone.push(makeWorldBox(0.13, 2.4, 0.07, bx - 0.62, 8.06, 0.025, 0.25));
    upperStone.push(makeWorldBox(0.13, 2.4, 0.07, bx + 0.62, 8.06, 0.025, 0.25));
    upperStone.push(makeWorldBox(0.055, 2.34, 0.09, bx - 0.57, 8.03, 0.035, 0.25));
    upperStone.push(makeWorldBox(0.055, 2.34, 0.09, bx + 0.57, 8.03, 0.035, 0.25));
    // Lintel frieze + carved central projecting keystone (agrafe)
    upperStone.push(makeWorldBox(1.4, 0.18, 0.09, bx, 9.31, 0.035, 0.25));
    upperStone.push(makeWorldBox(0.24, 0.28, 0.14, bx, 9.3, 0.06, 0.25));
    upperStone.push(makeWorldBox(0.28, 0.07, 0.16, bx, 9.41, 0.07, 0.25));
    // Projecting horizontal hood cornice
    upperStone.push(makeWorldBox(1.58, 0.11, 0.26, bx, 9.46, 0.12, 0.25));

    // Carved flanking brackets supporting 2nd-floor window cornices
    consoleTransforms.push({ pos: [bx - 0.64, 9.42, 0.01], rotY: 0, scale: [0.13, 0.28, 0.22] });
    consoleTransforms.push({ pos: [bx + 0.64, 9.42, 0.01], rotY: 0, scale: [0.13, 0.28, 0.22] });

    // Classic Haussmann pediments (segmental arched on bays 1 & 4, triangular on others)
    const isSegmental = i === 1 || i === 4;
    const pedParts = isSegmental
      ? makeSegmentalPediment(bx, 9.51, 1.48, 0.3, 0.22)
      : makeTriangularPediment(bx, 9.51, 1.52, 0.34, 0.22);
    for (const p of pedParts) {
      upperStone.push(p);
    }

    windows.push({
      x: bx,
      y: 6.86,
      z: -0.16,
      w: 1.1,
      h: 2.32,
      floor: 2,
      hasShutters: true,
      canAjar: true,
    });
  }

  // Continuous 2nd-floor wrought-iron balcony railing
  const balcPanelCount = 16;
  const balcSpan = 15.72;
  const balcStep = balcSpan / balcPanelCount;
  for (let i = 0; i < balcPanelCount; i++) {
    const px = -balcSpan * 0.5 + (i + 0.5) * balcStep;
    railingTransforms.push({
      pos: [px, 6.87, 0.55],
      rotY: 0,
      scale: [balcStep, 0.94, 1],
    });
  }
  railingTransforms.push({ pos: [-balcSpan * 0.5, 6.87, 0.275], rotY: Math.PI * 0.5, scale: [0.55, 0.94, 1] });
  railingTransforms.push({ pos: [balcSpan * 0.5, 6.87, 0.275], rotY: Math.PI * 0.5, scale: [0.55, 0.94, 1] });

  // Molded stringcourse between 2nd and 3rd floor
  upperStone.push(makeWorldBox(16.08, 0.12, 0.14, 0, 9.98, 0.06, 0.25));

  // ---------------------------------------------------------------------------
  // 4. 3RD FLOOR (y = 10.0 to 13.0, h = 3.0 m)
  // ---------------------------------------------------------------------------
  upperStone.push(makeWorldBox(16.0, 3.0, 1.58, 0, 11.5, -1.21, 0.25));
  addPiersAndSpandrels(upperStone, 10.0, 13.0, 10.18, 12.38, 1.1, -0.42, 0.0, 0.25);

  for (const bx of BAYS) {
    // Balconet slab + carved brackets + surround + keystone + dentiled cornice
    upperStone.push(makeWorldBox(1.46, 0.13, 0.26, bx, 10.12, 0.12, 0.25));
    consoleTransforms.push({ pos: [bx - 0.54, 10.07, 0.0], rotY: 0, scale: [0.15, 0.26, 0.22] });
    consoleTransforms.push({ pos: [bx + 0.54, 10.07, 0.0], rotY: 0, scale: [0.15, 0.26, 0.22] });

    upperStone.push(makeWorldBox(0.11, 2.24, 0.06, bx - 0.595, 11.29, 0.02, 0.25));
    upperStone.push(makeWorldBox(0.11, 2.24, 0.06, bx + 0.595, 11.29, 0.02, 0.25));
    upperStone.push(makeWorldBox(1.34, 0.12, 0.075, bx, 12.44, 0.03, 0.25));
    upperStone.push(makeWorldBox(0.2, 0.24, 0.11, bx, 12.46, 0.05, 0.25)); // keystone
    upperStone.push(makeWorldBox(1.48, 0.1, 0.2, bx, 12.58, 0.09, 0.25)); // cornice cap

    windows.push({
      x: bx,
      y: 10.18,
      z: -0.16,
      w: 1.08,
      h: 2.18,
      floor: 3,
      hasShutters: true,
      canAjar: false,
    });
    railingTransforms.push({ pos: [bx, 10.18, 0.19], rotY: 0, scale: [1.36, 0.88, 1] });
    railingTransforms.push({ pos: [bx - 0.68, 10.18, 0.095], rotY: Math.PI * 0.5, scale: [0.19, 0.88, 1] });
    railingTransforms.push({ pos: [bx + 0.68, 10.18, 0.095], rotY: Math.PI * 0.5, scale: [0.19, 0.88, 1] });
  }
  upperStone.push(makeWorldBox(16.06, 0.11, 0.11, 0, 12.98, 0.045, 0.25));

  // ---------------------------------------------------------------------------
  // 5. 4TH FLOOR (y = 13.0 to 16.0, h = 3.0 m) + HEAVY 5TH-FLOOR ENTABLATURE
  // ---------------------------------------------------------------------------
  upperStone.push(makeWorldBox(16.0, 3.0, 1.58, 0, 14.5, -1.21, 0.25));
  addPiersAndSpandrels(upperStone, 13.0, 16.0, 13.18, 15.3, 1.1, -0.42, 0.0, 0.25);

  for (const bx of BAYS) {
    upperStone.push(makeWorldBox(1.44, 0.12, 0.24, bx, 13.12, 0.11, 0.25));
    consoleTransforms.push({ pos: [bx - 0.54, 13.07, 0.0], rotY: 0, scale: [0.14, 0.24, 0.2] });
    consoleTransforms.push({ pos: [bx + 0.54, 13.07, 0.0], rotY: 0, scale: [0.14, 0.24, 0.2] });

    upperStone.push(makeWorldBox(0.095, 2.16, 0.05, bx - 0.59, 14.24, 0.02, 0.25));
    upperStone.push(makeWorldBox(0.095, 2.16, 0.05, bx + 0.59, 14.24, 0.02, 0.25));
    upperStone.push(makeWorldBox(1.32, 0.1, 0.11, bx, 15.36, 0.045, 0.25));
    upperStone.push(makeWorldBox(0.19, 0.2, 0.1, bx, 15.37, 0.05, 0.25)); // keystone

    windows.push({
      x: bx,
      y: 13.18,
      z: -0.16,
      w: 1.08,
      h: 2.1,
      floor: 4,
      hasShutters: true,
      canAjar: false,
    });
    railingTransforms.push({ pos: [bx, 13.18, 0.18], rotY: 0, scale: [1.34, 0.86, 1] });
    railingTransforms.push({ pos: [bx - 0.67, 13.18, 0.09], rotY: Math.PI * 0.5, scale: [0.18, 0.86, 1] });
    railingTransforms.push({ pos: [bx + 0.67, 13.18, 0.09], rotY: Math.PI * 0.5, scale: [0.18, 0.86, 1] });
  }

  // Heavy projecting classical entablature cornice under 5th-floor continuous balcony
  upperStone.push(makeWorldBox(16.08, 0.11, 0.16, 0, 15.5, 0.07, 0.25)); // architrave fillet
  upperStone.push(makeWorldBox(16.06, 0.24, 0.12, 0, 15.68, 0.05, 0.25)); // frieze band
  upperStone.push(makeWorldBox(16.12, 0.1, 0.44, 0, 15.84, 0.21, 0.25)); // dentil bed
  upperStone.push(makeWorldBox(16.16, 0.2, 0.68, 0, 15.97, 0.32, 0.25)); // balcony slab

  // Row of 24 sculpted stone modillion consoles along the 5th-floor cornice
  const modCount = 24;
  for (let i = 0; i < modCount; i++) {
    const mx = -7.65 + (i / (modCount - 1)) * 15.3;
    consoleTransforms.push({ pos: [mx, 15.87, 0.0], rotY: 0, scale: [0.17, 0.37, 0.54] });
  }

  // ---------------------------------------------------------------------------
  // 6. 5TH FLOOR (y = 16.0 to 18.8, h = 2.8 m)
  // ---------------------------------------------------------------------------
  upperStone.push(makeWorldBox(16.0, 2.8, 1.58, 0, 17.4, -1.21, 0.25));
  addPiersAndSpandrels(upperStone, 16.0, 18.8, 16.06, 18.12, 1.08, -0.42, 0.0, 0.25);

  for (const bx of BAYS) {
    upperStone.push(makeWorldBox(0.09, 2.08, 0.05, bx - 0.575, 17.1, 0.02, 0.25));
    upperStone.push(makeWorldBox(0.09, 2.08, 0.05, bx + 0.575, 17.1, 0.02, 0.25));
    upperStone.push(makeWorldBox(1.26, 0.09, 0.09, bx, 18.18, 0.035, 0.25));
    upperStone.push(makeWorldBox(0.18, 0.18, 0.09, bx, 18.2, 0.045, 0.25)); // keystone
    windows.push({
      x: bx,
      y: 16.06,
      z: -0.16,
      w: 1.06,
      h: 2.04,
      floor: 5,
      hasShutters: true,
      canAjar: true,
    });
  }

  // Second continuous wrought-iron balcony along 5th floor
  for (let i = 0; i < balcPanelCount; i++) {
    const px = -balcSpan * 0.5 + (i + 0.5) * balcStep;
    railingTransforms.push({
      pos: [px, 16.07, 0.56],
      rotY: 0,
      scale: [balcStep, 0.9, 1],
    });
  }
  railingTransforms.push({ pos: [-balcSpan * 0.5, 16.07, 0.28], rotY: Math.PI * 0.5, scale: [0.56, 0.9, 1] });
  railingTransforms.push({ pos: [balcSpan * 0.5, 16.07, 0.28], rotY: Math.PI * 0.5, scale: [0.56, 0.9, 1] });

  // Top eaves stone cornice & hanging zinc half-round gutter
  upperStone.push(makeWorldBox(16.12, 0.2, 0.26, 0, 18.7, 0.11, 0.25));
  const gutter = new THREE.CylinderGeometry(0.075, 0.075, 16.18, 8, 1, false, Math.PI, Math.PI);
  gutter.rotateZ(Math.PI * 0.5);
  gutter.translate(0, 18.84, 0.18);
  zincRoof.push(gutter);
  zincRoof.push(makeWorldBox(16.16, 0.06, 0.12, 0, 18.85, 0.12, 0.4));

  // Two detailed cast-iron drainpipes on extreme facade flanks
  addCastIronDrainpipe(wroughtIron, -7.84);
  addCastIronDrainpipe(wroughtIron, 7.84);

  // ---------------------------------------------------------------------------
  // 7. ZINC MANSARD ROOF + DORMERS + BRICK CHIMNEYS + TERRACOTTA POTS + TV ANTENNAS
  // ---------------------------------------------------------------------------
  const roofY0 = 18.8;
  const roofY1 = 21.4;
  const roofZ0 = 0.02;
  const roofZ1 = -1.55;
  zincRoof.push(makeMansardPrism(16.04, roofY0, roofY1, 21.54, roofZ0, roofZ1, -2.0));

  // Brisis shoulder crest flashing & decorative trim bar
  zincRoof.push(makeWorldBox(16.08, 0.12, 0.16, 0, roofY1 + 0.04, roofZ1 + 0.02, 0.4));

  // Standing-seam zinc batten ribs along mansard slope
  const slopeAngle = Math.atan2(roofZ0 - roofZ1, roofY1 - roofY0);
  const slopeLen = Math.hypot(roofY1 - roofY0, roofZ0 - roofZ1);
  const ribMidY = (roofY0 + roofY1) * 0.5;
  const ribMidZ = (roofZ0 + roofZ1) * 0.5 + 0.02;
  for (let rx = -7.8; rx <= 7.81; rx += 0.65) {
    const hitsDormer = BAYS.some((bx) => Math.abs(rx - bx) < 0.6);
    if (hitsDormer) continue;
    const rib = new THREE.BoxGeometry(0.04, slopeLen, 0.048);
    rib.rotateX(-slopeAngle);
    rib.translate(rx, ribMidY, ribMidZ);
    zincRoof.push(rib);
  }

  // 6 Parisian zinc dormers ("lucarnes cintrées")
  for (const bx of BAYS) {
    zincRoof.push(makeWorldBox(1.2, 0.11, 0.3, bx, 18.96, -0.01, 0.4)); // sill
    zincRoof.push(makeWorldBox(0.12, 1.34, 1.14, bx - 0.52, 19.65, -0.5, 0.4)); // left cheek
    zincRoof.push(makeWorldBox(0.12, 1.34, 1.14, bx + 0.52, 19.65, -0.5, 0.4)); // right cheek
    // Side decorative zinc cheek scrolls (ailerons)
    zincRoof.push(makeWorldBox(0.08, 0.56, 0.14, bx - 0.58, 19.28, 0.01, 0.4));
    zincRoof.push(makeWorldBox(0.08, 0.56, 0.14, bx + 0.58, 19.28, 0.01, 0.4));
    // Front surround trim & molded arch cornice
    zincRoof.push(makeWorldBox(0.1, 1.32, 0.09, bx - 0.49, 19.65, 0.04, 0.4));
    zincRoof.push(makeWorldBox(0.1, 1.32, 0.09, bx + 0.49, 19.65, 0.04, 0.4));
    zincRoof.push(makeWorldBox(1.18, 0.09, 0.14, bx, 20.32, 0.045, 0.4));

    // Curved arched zinc hood & molded front tympanum
    const hood = new THREE.CylinderGeometry(0.57, 0.57, 1.32, 10, 1, false, 0, Math.PI);
    hood.rotateZ(Math.PI * 0.5);
    hood.rotateY(Math.PI * 0.5);
    hood.scale(1, 0.72, 1);
    hood.translate(bx, 20.32, -0.56);
    zincRoof.push(hood);

    const tymp = new THREE.CylinderGeometry(0.53, 0.53, 0.09, 10, 1, false, 0, Math.PI);
    tymp.rotateZ(Math.PI * 0.5);
    tymp.rotateY(Math.PI * 0.5);
    tymp.scale(1, 0.68, 1);
    tymp.translate(bx, 20.32, 0.045);
    zincRoof.push(tymp);

    // Finial spike & low dormer safety guard bar
    const finial = new THREE.ConeGeometry(0.036, 0.25, 6);
    finial.translate(bx, 20.84, 0.045);
    wroughtIron.push(finial);
    wroughtIron.push(makeLocalBox(0.92, 0.022, 0.022, bx, 19.26, 0.06));
    wroughtIron.push(makeLocalBox(0.92, 0.022, 0.022, bx, 19.42, 0.06));

    windows.push({
      x: bx,
      y: 19.04,
      z: -0.05,
      w: 0.88,
      h: 1.24,
      floor: 6,
      hasShutters: false,
      canAjar: false,
    });
  }

  // Brick chimney stacks with stone coping, terracotta pots & galvanized rain cowls
  const stacks: { x: number; z: number; w: number; d: number; topY: number; pots: number }[] = [
    { x: -4.85, z: -1.46, w: 1.72, d: 0.64, topY: 22.85, pots: 5 },
    { x: 0.15, z: -1.56, w: 1.18, d: 0.56, topY: 22.45, pots: 3 },
    { x: 4.4, z: -1.46, w: 1.98, d: 0.64, topY: 23.0, pots: 6 },
  ];
  for (let si = 0; si < stacks.length; si++) {
    const st = stacks[si];
    const baseY = 20.35;
    const h = st.topY - baseY;
    brickChimney.push(makeWorldBox(st.w, h, st.d, st.x, baseY + h * 0.5, st.z, 0.5));
    // Stepped stone coping cap
    upperStone.push(makeWorldBox(st.w + 0.12, 0.08, st.d + 0.12, st.x, st.topY + 0.04, st.z, 0.35));
    upperStone.push(makeWorldBox(st.w + 0.2, 0.1, st.d + 0.2, st.x, st.topY + 0.12, st.z, 0.35));

    for (let p = 0; p < st.pots; p++) {
      const px = st.x - st.w * 0.38 + (st.pots > 1 ? (p / (st.pots - 1)) * (st.w * 0.76) : 0);
      const potH = 0.42 + rng() * 0.14;
      const pot = new THREE.CylinderGeometry(0.082, 0.115, potH, 8);
      pot.translate(px, st.topY + 0.17 + potH * 0.5, st.z);
      terracottaPot.push(pot);

      const collar = new THREE.CylinderGeometry(0.098, 0.098, 0.048, 8);
      collar.translate(px, st.topY + 0.17 + potH - 0.02, st.z);
      terracottaPot.push(collar);

      // Occasional galvanized metal rain cowl ("chapeau chinois") atop terracotta pot
      if ((si + p + seed) % 4 === 0) {
        const cowl = new THREE.ConeGeometry(0.14, 0.08, 8);
        cowl.translate(px, st.topY + 0.17 + potH + 0.12, st.z);
        zincRoof.push(cowl);
        const cowlStem = new THREE.CylinderGeometry(0.015, 0.015, 0.1, 5);
        cowlStem.translate(px, st.topY + 0.17 + potH + 0.05, st.z);
        zincRoof.push(cowlStem);
      }
    }
  }

  // Two classic French rooftop Yagi TV antennas strapped to the chimneys
  const ant1Yaw = -0.35 + rng() * 0.9;
  const ant2Yaw = 0.25 + rng() * 0.85;
  addTvAntenna(zincRoof, stacks[0].x + 0.55, stacks[0].topY - 0.45, stacks[0].z + 0.34, 2.35, ant1Yaw);
  addTvAntenna(zincRoof, stacks[2].x - 0.62, stacks[2].topY - 0.5, stacks[2].z + 0.34, 2.05, ant2Yaw);

  // ---------------------------------------------------------------------------
  // 8. WINDOW LIGHTING, INTERIOR 3D CEILING LIGHTS, CURTAINS & SHUTTERS
  // ---------------------------------------------------------------------------
  const winRng = mulberry32(seed);
  const darkWindowsCurtains: Transform[] = [];
  const darkWindowsBlinds: Transform[] = [];
  const litAmberWindows: Transform[] = [];
  const litWarmWindows: Transform[] = [];
  const frameTransforms: Transform[] = [];
  const shutterTransforms: Transform[] = [];

  for (const win of windows) {
    const isLit = winRng() < 0.22;

    if (isLit) {
      // Recessed warm lit interior backdrop + 3D glowing emissive ceiling light fixture inside!
      const litZ = win.floor === 6 ? win.z - 0.08 : -0.38;
      const paneTransform: Transform = {
        pos: [win.x, win.y, litZ],
        rotY: 0,
        scale: [win.w * 1.02, win.h * 1.01, 1],
      };
      if (winRng() < 0.54) {
        litAmberWindows.push(paneTransform);
      } else {
        litWarmWindows.push(paneTransform);
      }

      // 3D emissive ceiling lamp hanging inside the upper reveal (clearly visible from street level)
      if (win.floor < 6) {
        const lampZ = -0.26;
        const dropLen = Math.min(0.32, win.h * 0.18);
        const bulbY = win.y + win.h - dropLen;
        const cord = new THREE.CylinderGeometry(0.01, 0.01, dropLen, 5);
        cord.translate(win.x, win.y + win.h - dropLen * 0.5, lampZ);
        wroughtIron.push(cord);

        const shade = new THREE.SphereGeometry(0.11, 8, 6);
        shade.scale(1.15, 0.72, 1.15);
        shade.translate(win.x, bulbY, lampZ);
        interiorEmissiveLight.push(shade);
      }
    } else {
      const darkTransform: Transform = {
        pos: [win.x, win.y, win.z - 0.02],
        rotY: 0,
        scale: [win.w, win.h, 1],
      };
      if (winRng() < 0.58) {
        darkWindowsCurtains.push(darkTransform);
      } else {
        darkWindowsBlinds.push(darkTransform);
      }
    }

    frameTransforms.push({
      pos: [win.x, win.y, win.z + 0.028],
      rotY: 0,
      scale: [win.w, win.h, 1],
    });

    if (win.hasShutters) {
      const leafW = win.w * 0.505;
      const hingeZ = 0.018;
      const roll = winRng();

      let leftAngle = -Math.PI + 0.1; // folded open against left pier
      let rightAngle = -0.1; // folded open against right pier

      if (!isLit) {
        if (roll < 0.34) {
          leftAngle = 0;
          rightAngle = -Math.PI;
        } else if (roll < 0.5) {
          if (winRng() < 0.5) {
            leftAngle = 0;
          } else {
            rightAngle = -Math.PI;
          }
        } else if (win.canAjar && roll < 0.68) {
          leftAngle = -Math.PI * (0.2 + winRng() * 0.55);
          rightAngle = -Math.PI * (0.24 + winRng() * 0.52);
        }
      } else if (win.canAjar && roll < 0.3) {
        leftAngle = -Math.PI * (0.7 + winRng() * 0.2);
        rightAngle = -Math.PI * (0.1 + winRng() * 0.18);
      }

      shutterTransforms.push({
        pos: [win.x - win.w * 0.5, win.y, hingeZ],
        rotY: leftAngle,
        scale: [leafW, win.h, 1],
      });
      shutterTransforms.push({
        pos: [win.x + win.w * 0.5, win.y, hingeZ],
        rotY: rightAngle,
        scale: [leafW, win.h, 1],
      });
    }
  }

  // Merge stone geometries & bake wet ground darkening + balcony soffit occlusion into vertex colors
  const mergedUpperStone = bakeStoneVertexColors(mergeList(upperStone, true), {
    wetGround: false,
    seed,
    balconyShadowYs: [6.77, 15.95, 18.7],
    recessOcclude: false,
  });
  const mergedRusticatedStone = bakeStoneVertexColors(mergeList(rusticatedStone, true), {
    wetGround: true,
    seed,
    balconyShadowYs: [4.2, 6.77],
    recessOcclude: true,
  });

  const windowPane = new THREE.PlaneGeometry(1, 1);
  windowPane.translate(0, 0.5, 0);

  return {
    geometries: {
      upperStone: mergedUpperStone,
      rusticatedStone: mergedRusticatedStone,
      darkPlinth: mergeList(darkPlinth),
      shopWoodDark: mergeList(shopWoodDark),
      shopWoodGreen: mergeList(shopWoodGreen),
      shopAwning: mergeList(shopAwning),
      cafeInterior: mergeList(cafeInterior),
      interiorEmissiveLight: mergeList(interiorEmissiveLight),
      shopGlass: mergeList(shopGlass),
      rollerShutter: mergeList(rollerShutter),
      blankSignBoard: mergeList(blankSignBoard),
      cafeSignBoard: mergeList(cafeSignBoard),
      pharmacySignBoard: mergeList(pharmacySignBoard),
      pharmacyInterior: mergeList(pharmacyInterior),
      pharmacyCrossGlow: mergeList(pharmacyCrossGlow),
      porteCochere: mergeList(porteCochere),
      brassTrim: mergeList(brassTrim),
      zincRoof: mergeList(zincRoof),
      brickChimney: mergeList(brickChimney),
      terracottaPot: mergeList(terracottaPot),
      wroughtIron: mergeList(wroughtIron),
      lanternGlass: mergeList(lanternGlass),
      enamelPlaque: mergeList(enamelPlaque),
      windowPane,
      windowFrame: buildWindowFrameUnitGeometry(),
      shutterLeaf: buildShutterLeafUnitGeometry(),
      railingFrameUnit: buildRailingFrameUnitGeometry(),
      railingFiligreeUnit: buildRailingFiligreeUnitGeometry(),
      consoleUnit: buildSculptedConsoleUnitGeometry(),
    },
    instances: {
      darkWindowsCurtains,
      darkWindowsBlinds,
      litAmberWindows,
      litWarmWindows,
      frameTransforms,
      shutterTransforms,
      railingTransforms,
      consoleTransforms,
    },
  };
}

function applyTransforms(mesh: THREE.InstancedMesh | null, list: Transform[]): void {
  if (!mesh) return;
  const dummy = new THREE.Object3D();
  for (let i = 0; i < list.length; i++) {
    const t = list[i];
    dummy.position.set(t.pos[0], t.pos[1], t.pos[2]);
    dummy.rotation.set(0, t.rotY, 0);
    dummy.scale.set(t.scale[0], t.scale[1], t.scale[2]);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
  }
  mesh.instanceMatrix.needsUpdate = true;
  mesh.computeBoundingSphere();
}

export function HaussmannFacade({
  seed = 1,
  ...props
}: { seed?: number } & ThreeElements["group"]) {
  const sharedResources = useMemo(() => {
    const stoneUpperTex = createStoneTextures(false);
    const stoneRustTex = createStoneTextures(true);
    const zincTex = createZincTextures();
    const rollerTex = createRollerShutterTextures();
    const awningTex = createAwningTexture();
    const cafeIntTex = createCafeInteriorTexture();
    const pharmIntTex = createPharmacyInteriorTexture();
    const blankSignTex = createShopSignTexture("blank", "");
    const pharmSignTex = createShopSignTexture("pharmacy", "PHARMACIE");
    const persienneTex = createPersienneTexture();
    const filigreeTex = createWroughtIronFiligreeTexture();
    const darkWinCurtainsTex = createDarkWindowTexture("curtains");
    const darkWinBlindsTex = createDarkWindowTexture("blinds");
    const litAmberTex = createLitWindowTexture("amber");
    const litWarmTex = createLitWindowTexture("warm");
    const brickTex = createBrickTexture();

    const materials = {
      upperStone: new THREE.MeshStandardMaterial({
        map: stoneUpperTex.map,
        roughnessMap: stoneUpperTex.roughnessMap,
        color: "#cfc5ae",
        roughness: 0.7,
        metalness: 0.04,
        vertexColors: true,
      }),
      rusticatedStone: new THREE.MeshStandardMaterial({
        map: stoneRustTex.map,
        roughnessMap: stoneRustTex.roughnessMap,
        color: "#c6bca5",
        roughness: 0.44,
        metalness: 0.06,
        vertexColors: true,
      }),
      darkPlinth: new THREE.MeshStandardMaterial({
        color: "#1c1f23",
        roughness: 0.22,
        metalness: 0.14,
      }),
      shopWoodDark: new THREE.MeshStandardMaterial({
        color: "#181d23",
        roughness: 0.3,
        metalness: 0.14,
      }),
      shopWoodGreen: new THREE.MeshStandardMaterial({
        color: "#102c21",
        roughness: 0.28,
        metalness: 0.12,
      }),
      shopAwning: new THREE.MeshStandardMaterial({
        map: awningTex,
        color: "#a8333e",
        roughness: 0.36,
        metalness: 0.04,
      }),
      cafeInterior: new THREE.MeshStandardMaterial({
        map: cafeIntTex,
        emissiveMap: cafeIntTex,
        emissive: new THREE.Color("#ffb65c"),
        emissiveIntensity: 1.55,
        roughness: 0.65,
        metalness: 0.02,
      }),
      interiorEmissiveLight: new THREE.MeshStandardMaterial({
        color: "#fff4d6",
        emissive: new THREE.Color("#ffd488"),
        emissiveIntensity: 3.1,
        roughness: 0.18,
        metalness: 0.0,
      }),
      shopGlass: new THREE.MeshStandardMaterial({
        color: "#8eb0cc",
        roughness: 0.08,
        metalness: 0.24,
        transparent: true,
        opacity: 0.24,
        depthWrite: false,
      }),
      rollerShutter: new THREE.MeshStandardMaterial({
        map: rollerTex.map,
        roughnessMap: rollerTex.roughnessMap,
        color: "#8c939c",
        roughness: 0.38,
        metalness: 0.58,
      }),
      blankSignBoard: new THREE.MeshStandardMaterial({
        map: blankSignTex,
        color: "#a2a8b0",
        roughness: 0.34,
        metalness: 0.12,
      }),
      pharmacySignBoard: new THREE.MeshStandardMaterial({
        map: pharmSignTex,
        color: "#dce8e0",
        emissiveMap: pharmSignTex,
        emissive: new THREE.Color("#296645"),
        emissiveIntensity: 0.35,
        roughness: 0.28,
        metalness: 0.1,
      }),
      pharmacyInterior: new THREE.MeshStandardMaterial({
        map: pharmIntTex,
        emissiveMap: pharmIntTex,
        emissive: new THREE.Color("#7de0ba"),
        emissiveIntensity: 0.48,
        roughness: 0.4,
        metalness: 0.05,
      }),
      pharmacyCrossGlow: new THREE.MeshStandardMaterial({
        color: "#38ff8c",
        emissive: new THREE.Color("#14f56b"),
        emissiveIntensity: 3.2,
        roughness: 0.2,
        metalness: 0.05,
      }),
      porteCochere: new THREE.MeshStandardMaterial({
        color: "#142a1f",
        roughness: 0.32,
        metalness: 0.08,
      }),
      brassTrim: new THREE.MeshStandardMaterial({
        color: "#856c3b",
        roughness: 0.28,
        metalness: 0.8,
      }),
      zincRoof: new THREE.MeshStandardMaterial({
        map: zincTex.map,
        roughnessMap: zincTex.roughnessMap,
        color: "#8e9ca6",
        roughness: 0.34,
        metalness: 0.64,
      }),
      brickChimney: new THREE.MeshStandardMaterial({
        map: brickTex,
        color: "#9a766a",
        roughness: 0.66,
        metalness: 0.04,
      }),
      terracottaPot: new THREE.MeshStandardMaterial({
        color: "#6e3a2b",
        roughness: 0.6,
        metalness: 0.04,
      }),
      wroughtIron: new THREE.MeshStandardMaterial({
        color: "#14171b",
        roughness: 0.28,
        metalness: 0.74,
      }),
      railingFiligree: new THREE.MeshStandardMaterial({
        map: filigreeTex,
        color: "#c6ccd4",
        roughness: 0.3,
        metalness: 0.72,
        alphaTest: 0.45,
        side: THREE.DoubleSide,
      }),
      lanternGlass: new THREE.MeshStandardMaterial({
        color: "#ffd48e",
        emissive: new THREE.Color("#ffa03e"),
        emissiveIntensity: 2.4,
        roughness: 0.2,
        metalness: 0.0,
      }),
      darkWindowCurtains: new THREE.MeshStandardMaterial({
        map: darkWinCurtainsTex,
        color: "#b8c8dc",
        roughness: 0.11,
        metalness: 0.2,
      }),
      darkWindowBlinds: new THREE.MeshStandardMaterial({
        map: darkWinBlindsTex,
        color: "#b6c4d6",
        roughness: 0.12,
        metalness: 0.18,
      }),
      litWindowAmber: new THREE.MeshStandardMaterial({
        map: litAmberTex,
        emissiveMap: litAmberTex,
        emissive: new THREE.Color("#ffab4c"),
        emissiveIntensity: 1.65,
        roughness: 0.18,
        metalness: 0.04,
      }),
      litWindowWarm: new THREE.MeshStandardMaterial({
        map: litWarmTex,
        emissiveMap: litWarmTex,
        emissive: new THREE.Color("#ffd28a"),
        emissiveIntensity: 1.5,
        roughness: 0.18,
        metalness: 0.04,
      }),
      windowFrame: new THREE.MeshStandardMaterial({
        color: "#7b7870",
        roughness: 0.46,
        metalness: 0.08,
      }),
      shutter: new THREE.MeshStandardMaterial({
        map: persienneTex,
        color: "#848c96",
        roughness: 0.42,
        metalness: 0.1,
      }),
    };

    const textures: THREE.Texture[] = [
      stoneUpperTex.map,
      stoneUpperTex.roughnessMap,
      stoneRustTex.map,
      stoneRustTex.roughnessMap,
      zincTex.map,
      zincTex.roughnessMap,
      rollerTex.map,
      rollerTex.roughnessMap,
      awningTex,
      cafeIntTex,
      pharmIntTex,
      blankSignTex,
      pharmSignTex,
      persienneTex,
      filigreeTex,
      darkWinCurtainsTex,
      darkWinBlindsTex,
      litAmberTex,
      litWarmTex,
      brickTex,
    ];

    return { materials, textures };
  }, []);

  const seedResources = useMemo(() => {
    const houseNumber = 12 + (Math.abs(seed * 7 + 5) % 42) * 2;
    const cafeLabel = CAFE_NAMES[Math.abs(seed) % CAFE_NAMES.length];
    const plaqueTex = createEnamelPlaqueTexture(houseNumber);
    const cafeSignTex = createShopSignTexture("cafe", cafeLabel);

    const materials = {
      enamelPlaque: new THREE.MeshStandardMaterial({
        map: plaqueTex,
        color: "#e6ecf6",
        roughness: 0.16,
        metalness: 0.15,
      }),
      cafeSignBoard: new THREE.MeshStandardMaterial({
        map: cafeSignTex,
        color: "#f0e6d2",
        emissiveMap: cafeSignTex,
        emissive: new THREE.Color("#733b1a"),
        emissiveIntensity: 0.42,
        roughness: 0.28,
        metalness: 0.12,
      }),
    };

    return {
      materials,
      textures: [plaqueTex, cafeSignTex] as THREE.Texture[],
    };
  }, [seed]);

  const built = useMemo(() => buildStaticScene(seed), [seed]);

  useEffect(() => {
    return () => {
      for (const mat of Object.values(sharedResources.materials)) {
        mat.dispose();
      }
      for (const tex of sharedResources.textures) {
        tex.dispose();
      }
    };
  }, [sharedResources]);

  useEffect(() => {
    return () => {
      for (const mat of Object.values(seedResources.materials)) {
        mat.dispose();
      }
      for (const tex of seedResources.textures) {
        tex.dispose();
      }
    };
  }, [seedResources]);

  useEffect(() => {
    return () => {
      for (const geo of Object.values(built.geometries)) {
        geo.dispose();
      }
    };
  }, [built]);

  const darkCurtainsRef = useRef<THREE.InstancedMesh>(null);
  const darkBlindsRef = useRef<THREE.InstancedMesh>(null);
  const litAmberRef = useRef<THREE.InstancedMesh>(null);
  const litWarmRef = useRef<THREE.InstancedMesh>(null);
  const frameRef = useRef<THREE.InstancedMesh>(null);
  const shutterRef = useRef<THREE.InstancedMesh>(null);
  const railingFrameRef = useRef<THREE.InstancedMesh>(null);
  const railingFiligreeRef = useRef<THREE.InstancedMesh>(null);
  const consoleRef = useRef<THREE.InstancedMesh>(null);

  useLayoutEffect(() => {
    const inst = built.instances;
    applyTransforms(darkCurtainsRef.current, inst.darkWindowsCurtains);
    applyTransforms(darkBlindsRef.current, inst.darkWindowsBlinds);
    applyTransforms(litAmberRef.current, inst.litAmberWindows);
    applyTransforms(litWarmRef.current, inst.litWarmWindows);
    applyTransforms(frameRef.current, inst.frameTransforms);
    applyTransforms(shutterRef.current, inst.shutterTransforms);
    applyTransforms(railingFrameRef.current, inst.railingTransforms);
    applyTransforms(railingFiligreeRef.current, inst.railingTransforms);
    applyTransforms(consoleRef.current, inst.consoleTransforms);
  }, [built]);

  const { geometries: geo, instances: inst } = built;
  const { materials: mat } = sharedResources;
  const { materials: sMat } = seedResources;

  return (
    <group {...props}>
      <mesh geometry={geo.upperStone} material={mat.upperStone} castShadow={false} receiveShadow={false} />
      <mesh geometry={geo.rusticatedStone} material={mat.rusticatedStone} castShadow={false} receiveShadow={false} />
      <mesh geometry={geo.darkPlinth} material={mat.darkPlinth} castShadow={false} receiveShadow={false} />
      {hasGeometry(geo.shopWoodDark) && (
        <mesh geometry={geo.shopWoodDark} material={mat.shopWoodDark} castShadow={false} receiveShadow={false} />
      )}
      {hasGeometry(geo.shopWoodGreen) && (
        <mesh geometry={geo.shopWoodGreen} material={mat.shopWoodGreen} castShadow={false} receiveShadow={false} />
      )}
      {hasGeometry(geo.shopAwning) && (
        <mesh geometry={geo.shopAwning} material={mat.shopAwning} castShadow={false} receiveShadow={false} />
      )}
      {hasGeometry(geo.cafeInterior) && (
        <mesh geometry={geo.cafeInterior} material={mat.cafeInterior} castShadow={false} receiveShadow={false} />
      )}
      {hasGeometry(geo.interiorEmissiveLight) && (
        <mesh
          geometry={geo.interiorEmissiveLight}
          material={mat.interiorEmissiveLight}
          castShadow={false}
          receiveShadow={false}
        />
      )}
      {hasGeometry(geo.shopGlass) && (
        <mesh geometry={geo.shopGlass} material={mat.shopGlass} castShadow={false} receiveShadow={false} />
      )}
      {hasGeometry(geo.rollerShutter) && (
        <mesh geometry={geo.rollerShutter} material={mat.rollerShutter} castShadow={false} receiveShadow={false} />
      )}
      {hasGeometry(geo.blankSignBoard) && (
        <mesh geometry={geo.blankSignBoard} material={mat.blankSignBoard} castShadow={false} receiveShadow={false} />
      )}
      {hasGeometry(geo.cafeSignBoard) && (
        <mesh geometry={geo.cafeSignBoard} material={sMat.cafeSignBoard} castShadow={false} receiveShadow={false} />
      )}
      {hasGeometry(geo.pharmacySignBoard) && (
        <mesh
          geometry={geo.pharmacySignBoard}
          material={mat.pharmacySignBoard}
          castShadow={false}
          receiveShadow={false}
        />
      )}
      {hasGeometry(geo.pharmacyInterior) && (
        <mesh
          geometry={geo.pharmacyInterior}
          material={mat.pharmacyInterior}
          castShadow={false}
          receiveShadow={false}
        />
      )}
      {hasGeometry(geo.pharmacyCrossGlow) && (
        <mesh
          geometry={geo.pharmacyCrossGlow}
          material={mat.pharmacyCrossGlow}
          castShadow={false}
          receiveShadow={false}
        />
      )}
      <mesh geometry={geo.porteCochere} material={mat.porteCochere} castShadow={false} receiveShadow={false} />
      <mesh geometry={geo.brassTrim} material={mat.brassTrim} castShadow={false} receiveShadow={false} />
      <mesh geometry={geo.zincRoof} material={mat.zincRoof} castShadow={false} receiveShadow={false} />
      <mesh geometry={geo.brickChimney} material={mat.brickChimney} castShadow={false} receiveShadow={false} />
      <mesh geometry={geo.terracottaPot} material={mat.terracottaPot} castShadow={false} receiveShadow={false} />
      <mesh geometry={geo.wroughtIron} material={mat.wroughtIron} castShadow={false} receiveShadow={false} />
      <mesh geometry={geo.lanternGlass} material={mat.lanternGlass} castShadow={false} receiveShadow={false} />
      <mesh geometry={geo.enamelPlaque} material={sMat.enamelPlaque} castShadow={false} receiveShadow={false} />

      {inst.consoleTransforms.length > 0 && (
        <instancedMesh
          key={`consoles-${seed}-${inst.consoleTransforms.length}`}
          ref={consoleRef}
          args={[geo.consoleUnit, mat.upperStone, inst.consoleTransforms.length]}
          castShadow={false}
          receiveShadow={false}
        />
      )}
      {inst.darkWindowsCurtains.length > 0 && (
        <instancedMesh
          key={`dark-curtains-${seed}-${inst.darkWindowsCurtains.length}`}
          ref={darkCurtainsRef}
          args={[geo.windowPane, mat.darkWindowCurtains, inst.darkWindowsCurtains.length]}
          castShadow={false}
          receiveShadow={false}
        />
      )}
      {inst.darkWindowsBlinds.length > 0 && (
        <instancedMesh
          key={`dark-blinds-${seed}-${inst.darkWindowsBlinds.length}`}
          ref={darkBlindsRef}
          args={[geo.windowPane, mat.darkWindowBlinds, inst.darkWindowsBlinds.length]}
          castShadow={false}
          receiveShadow={false}
        />
      )}
      {inst.litAmberWindows.length > 0 && (
        <instancedMesh
          key={`amber-${seed}-${inst.litAmberWindows.length}`}
          ref={litAmberRef}
          args={[geo.windowPane, mat.litWindowAmber, inst.litAmberWindows.length]}
          castShadow={false}
          receiveShadow={false}
        />
      )}
      {inst.litWarmWindows.length > 0 && (
        <instancedMesh
          key={`warm-${seed}-${inst.litWarmWindows.length}`}
          ref={litWarmRef}
          args={[geo.windowPane, mat.litWindowWarm, inst.litWarmWindows.length]}
          castShadow={false}
          receiveShadow={false}
        />
      )}
      {inst.frameTransforms.length > 0 && (
        <instancedMesh
          key={`frames-${seed}-${inst.frameTransforms.length}`}
          ref={frameRef}
          args={[geo.windowFrame, mat.windowFrame, inst.frameTransforms.length]}
          castShadow={false}
          receiveShadow={false}
        />
      )}
      {inst.shutterTransforms.length > 0 && (
        <instancedMesh
          key={`shutters-${seed}-${inst.shutterTransforms.length}`}
          ref={shutterRef}
          args={[geo.shutterLeaf, mat.shutter, inst.shutterTransforms.length]}
          castShadow={false}
          receiveShadow={false}
        />
      )}
      {inst.railingTransforms.length > 0 && (
        <instancedMesh
          key={`rail-frame-${seed}-${inst.railingTransforms.length}`}
          ref={railingFrameRef}
          args={[geo.railingFrameUnit, mat.wroughtIron, inst.railingTransforms.length]}
          castShadow={false}
          receiveShadow={false}
        />
      )}
      {inst.railingTransforms.length > 0 && (
        <instancedMesh
          key={`rail-filigree-${seed}-${inst.railingTransforms.length}`}
          ref={railingFiligreeRef}
          args={[geo.railingFiligreeUnit, mat.railingFiligree, inst.railingTransforms.length]}
          castShadow={false}
          receiveShadow={false}
        />
      )}
    </group>
  );
}
