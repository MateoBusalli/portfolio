/* Stroboscope LED de tableau de bord, au bas du pare-brise (strobe-ws-L / strobe-ws-R) (modèle conçu avec Gemini) */
import { useEffect, useMemo } from "react";
import * as THREE from "three";
import type { ThreeElements } from "@react-three/fiber";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

const TILT_RAD = (25 * Math.PI) / 180;
const PIVOT_X = 0.005;
const PIVOT_Y = 0.0115;
const HEAD_Z_OFFSET = 0.09;

function normalizeGeometry(source: THREE.BufferGeometry): THREE.BufferGeometry {
  const geo = source.index ? source.toNonIndexed() : source.clone();
  if (!geo.getAttribute("normal")) {
    geo.computeVertexNormals();
  }
  const posAttr = geo.getAttribute("position");
  if (!geo.getAttribute("uv")) {
    const uvs = new Float32Array(posAttr.count * 2);
    geo.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));
  }
  for (const key of Object.keys(geo.attributes)) {
    if (key !== "position" && key !== "normal" && key !== "uv") {
      geo.deleteAttribute(key);
    }
  }
  source.dispose();
  return geo;
}

function mergeParts(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const normalized = parts.map((p) => normalizeGeometry(p));
  const merged = mergeGeometries(normalized, false);
  for (const g of normalized) {
    g.dispose();
  }
  if (!merged) {
    throw new Error("Failed to merge DashStrobe geometries");
  }
  return merged;
}

function makeBox(
  sx: number,
  sy: number,
  sz: number,
  px = 0,
  py = 0,
  pz = 0,
  rx = 0,
  ry = 0,
  rz = 0,
): THREE.BufferGeometry {
  const geo = new THREE.BoxGeometry(sx, sy, sz);
  if (rx !== 0) geo.rotateX(rx);
  if (ry !== 0) geo.rotateY(ry);
  if (rz !== 0) geo.rotateZ(rz);
  if (px !== 0 || py !== 0 || pz !== 0) geo.translate(px, py, pz);
  return geo;
}

function makeRoundedRectShape(width: number, height: number, radius: number): THREE.Shape {
  const hw = width * 0.5;
  const hh = height * 0.5;
  const r = Math.min(radius, hw, hh);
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
  return shape;
}

function setPlanarZYUVs(
  geo: THREE.BufferGeometry,
  zMin: number,
  zMax: number,
  yMin: number,
  yMax: number,
): void {
  const pos = geo.getAttribute("position");
  const uvs = new Float32Array(pos.count * 2);
  const zSpan = Math.max(1e-6, zMax - zMin);
  const ySpan = Math.max(1e-6, yMax - yMin);
  for (let i = 0; i < pos.count; i++) {
    const z = pos.getZ(i);
    const y = pos.getY(i);
    uvs[i * 2] = THREE.MathUtils.clamp((z - zMin) / zSpan, 0, 1);
    uvs[i * 2 + 1] = THREE.MathUtils.clamp((y - yMin) / ySpan, 0, 1);
  }
  geo.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));
}

function createRibbedLensGeometry(
  widthZ: number,
  heightY: number,
  baseDepthX: number,
  ribDepthX: number,
  ribCount: number,
): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  const hw = widthZ * 0.5;
  const backV = -baseDepthX * 0.5;
  const frontV = baseDepthX * 0.5;
  const margin = 0.003;
  const activeWidth = widthZ - margin * 2;
  const samples = ribCount * 6;

  shape.moveTo(-hw, backV);
  shape.lineTo(hw, backV);
  shape.lineTo(hw, frontV);
  shape.lineTo(hw - margin, frontV);

  for (let i = 0; i <= samples; i++) {
    const t = i / samples;
    const u = hw - margin - t * activeWidth;
    const flute = Math.abs(Math.sin(t * ribCount * Math.PI));
    const v = frontV + ribDepthX * Math.pow(flute, 0.72);
    shape.lineTo(u, v);
  }

  shape.lineTo(-hw + margin, frontV);
  shape.lineTo(-hw, frontV);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: heightY,
    bevelEnabled: false,
    curveSegments: 2,
  });
  geo.translate(0, 0, -heightY * 0.5);
  // Map (shapeX, shapeY, extrudeZ) -> (worldX = shapeY, worldY = extrudeZ, worldZ = shapeX)
  geo.rotateX(-Math.PI * 0.5);
  geo.rotateY(-Math.PI * 0.5);
  geo.computeVertexNormals();
  setPlanarZYUVs(geo, -hw, hw, -heightY * 0.5, heightY * 0.5);
  return geo;
}

function createHousingExtrusionGeometry(): THREE.BufferGeometry {
  const s = new THREE.Shape();
  const yBot = 0.0035;
  const yTop = 0.0295;
  const yBayBot = 0.0068;
  const yBayTop = 0.0262;
  const xFront = 0.018;
  const xBayBack = 0.002;
  const xBodyBack = -0.014;
  const xFinTip = -0.0185;
  const chamfer = 0.0014;

  // Counter-clockwise outline in (lx, ly)
  s.moveTo(xBodyBack + chamfer, yBot);
  s.lineTo(xFront - chamfer, yBot);
  s.lineTo(xFront, yBot + chamfer);
  s.lineTo(xFront, yBayBot);
  s.lineTo(xBayBack, yBayBot);
  s.lineTo(xBayBack, yBayTop);
  s.lineTo(xFront, yBayTop);
  s.lineTo(xFront, yTop - chamfer);
  s.lineTo(xFront - chamfer, yTop);
  s.lineTo(xBodyBack + chamfer, yTop);
  s.lineTo(xBodyBack, yTop - chamfer);

  // Rear horizontal heatsink cooling fins (6 fins from top to bottom)
  const finCount = 6;
  const finRegionTop = yTop - 0.0022;
  const finRegionBot = yBot + 0.0022;
  const finPitch = (finRegionTop - finRegionBot) / finCount;
  const finHalfThick = finPitch * 0.24;

  for (let i = 0; i < finCount; i++) {
    const cy = finRegionTop - (i + 0.5) * finPitch;
    s.lineTo(xBodyBack, cy + finHalfThick);
    s.lineTo(xFinTip, cy + finHalfThick * 0.8);
    s.lineTo(xFinTip, cy - finHalfThick * 0.8);
    s.lineTo(xBodyBack, cy - finHalfThick);
  }

  s.lineTo(xBodyBack, yBot + chamfer);
  s.closePath();

  const bodyLenZ = 0.348;
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: bodyLenZ,
    bevelEnabled: false,
  });
  geo.translate(0, 0, -bodyLenZ * 0.5);
  geo.computeVertexNormals();
  return geo;
}

function createShroudSideWingGeometry(sideSign: number): THREE.BufferGeometry {
  const s = new THREE.Shape();
  s.moveTo(-0.0205, 0.003);
  s.lineTo(0.0215, 0.003);
  s.lineTo(0.0245, 0.0322);
  s.lineTo(-0.0205, 0.0322);
  s.closePath();

  const thickness = 0.0024;
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: thickness,
    bevelEnabled: false,
  });
  const zOffset = sideSign > 0 ? 0.1798 : -0.1798 - thickness;
  geo.translate(0, 0, zOffset);
  geo.computeVertexNormals();
  return geo;
}

function createBracketArmGeometry(zPos: number): THREE.BufferGeometry {
  const s = new THREE.Shape();
  const ax = PIVOT_X;
  const ay = PIVOT_Y;
  const r = 0.0062;

  s.moveTo(ax - 0.0115, 0.0052);
  s.lineTo(ax + 0.0115, 0.0052);
  s.lineTo(ax + r, ay);
  s.absarc(ax, ay, r, 0, Math.PI, false);
  s.lineTo(ax - 0.0115, 0.0052);

  const thick = 0.003;
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: thick,
    bevelEnabled: false,
    curveSegments: 14,
  });
  geo.translate(0, 0, zPos - thick * 0.5);
  geo.computeVertexNormals();
  return geo;
}

function createKnurledKnobGeometry(zCenter: number): THREE.BufferGeometry {
  const teeth = 16;
  const rOuter = 0.0054;
  const rInner = 0.0048;
  const shape = new THREE.Shape();
  for (let i = 0; i < teeth * 2; i++) {
    const angle = (i / (teeth * 2)) * Math.PI * 2;
    const r = i % 2 === 0 ? rOuter : rInner;
    const x = Math.cos(angle) * r;
    const y = Math.sin(angle) * r;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();

  const depth = 0.0046;
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.0005,
    bevelSize: 0.0004,
    bevelSegments: 1,
  });
  geo.translate(PIVOT_X, PIVOT_Y, zCenter - depth * 0.5);
  geo.computeVertexNormals();
  return geo;
}

function createEmitterGridGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const colPositions = [-0.042, 0, 0.042];
  const rowPositions = [0.0165 - 0.0045, 0.0165 + 0.0045];

  for (const cz of colPositions) {
    for (const cy of rowPositions) {
      // Main TIR collimator optic cell
      const cellW = 0.0365;
      const cellH = 0.0072;
      const cellD = 0.0034;
      const cell = makeBox(cellD, cellH, cellW, 0.0082, cy, cz);
      setPlanarZYUVs(
        cell,
        cz - cellW * 0.5,
        cz + cellW * 0.5,
        cy - cellH * 0.5,
        cy + cellH * 0.5,
      );
      parts.push(cell);

      // Raised central SMD LED chip package
      const chipW = 0.0078;
      const chipH = 0.0044;
      const chipD = 0.0022;
      const chip = makeBox(chipD, chipH, chipW, 0.0106, cy, cz);
      setPlanarZYUVs(
        chip,
        cz - cellW * 0.5,
        cz + cellW * 0.5,
        cy - cellH * 0.5,
        cy + cellH * 0.5,
      );
      parts.push(chip);

      // Silicone micro-dome lens directly over the LED die
      const dome = new THREE.SphereGeometry(0.0021, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.55);
      dome.rotateZ(-Math.PI * 0.5);
      dome.scale(0.65, 0.9, 1.15);
      dome.translate(0.0114, cy, cz);
      setPlanarZYUVs(
        dome,
        cz - cellW * 0.5,
        cz + cellW * 0.5,
        cy - cellH * 0.5,
        cy + cellH * 0.5,
      );
      parts.push(dome);
    }
  }

  return mergeParts(parts);
}

function createBrushedBumpTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.fillStyle = "#808080";
    ctx.fillRect(0, 0, 256, 256);
    let seed = 1337;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };
    for (let y = 0; y < 256; y++) {
      const lum = Math.floor(110 + rand() * 36);
      ctx.fillStyle = `rgb(${lum},${lum},${lum})`;
      ctx.fillRect(0, y, 256, 1);
    }
    for (let i = 0; i < 420; i++) {
      const y = Math.floor(rand() * 256);
      const x = Math.floor(rand() * 256);
      const len = 18 + Math.floor(rand() * 90);
      const lum = Math.floor(90 + rand() * 75);
      ctx.fillStyle = `rgba(${lum},${lum},${lum},0.45)`;
      ctx.fillRect(x, y, len, 1);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 8);
  tex.needsUpdate = true;
  return tex;
}

function createStippleTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.fillStyle = "#808080";
    ctx.fillRect(0, 0, 256, 256);
    let seed = 4242;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };
    for (let i = 0; i < 9000; i++) {
      const x = Math.floor(rand() * 256);
      const y = Math.floor(rand() * 256);
      const lum = Math.floor(72 + rand() * 112);
      ctx.fillStyle = `rgb(${lum},${lum},${lum})`;
      ctx.fillRect(x, y, 2, 2);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(14, 14);
  tex.needsUpdate = true;
  return tex;
}

function createPcbTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.fillStyle = "#161d24";
    ctx.fillRect(0, 0, 512, 128);

    // Subtle copper trace routing under dark soldermask
    ctx.strokeStyle = "#263340";
    ctx.lineWidth = 3;
    for (let row = 0; row < 2; row++) {
      const y = row === 0 ? 34 : 94;
      ctx.beginPath();
      ctx.moveTo(18, y);
      ctx.lineTo(494, y);
      ctx.stroke();
    }

    // 3x2 LED mounting footprints and SMD resistors
    const cols = [92, 256, 420];
    const rows = [34, 94];
    for (const cx of cols) {
      for (const cy of rows) {
        ctx.strokeStyle = "#7d8a96";
        ctx.lineWidth = 1.5;
        ctx.strokeRect(cx - 26, cy - 18, 52, 36);

        // Gold solder pads
        ctx.fillStyle = "#b8964e";
        ctx.fillRect(cx - 34, cy - 8, 6, 16);
        ctx.fillRect(cx + 28, cy - 8, 6, 16);

        // Tiny SMD resistor beside each cell
        ctx.fillStyle = "#0e1116";
        ctx.fillRect(cx + 42, cy - 5, 10, 10);
        ctx.fillStyle = "#c0c8d2";
        ctx.fillRect(cx + 40, cy - 5, 2, 10);
        ctx.fillRect(cx + 52, cy - 5, 2, 10);
      }
    }

    // Silkscreen polarity markings
    ctx.fillStyle = "#9aa7b4";
    ctx.font = "bold 12px monospace";
    ctx.fillText("+12V", 12, 22);
    ctx.fillText("GND", 12, 114);
    ctx.fillText("MCPCB-LED6", 422, 118);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createLedTextures(): {
  colorTex: THREE.CanvasTexture;
  emissiveTex: THREE.CanvasTexture;
} {
  // Albedo map (unlit appearance of a clear TIR optic + SMD LED chip)
  const colorCanvas = document.createElement("canvas");
  colorCanvas.width = 256;
  colorCanvas.height = 128;
  const cCtx = colorCanvas.getContext("2d");
  if (cCtx) {
    const grad = cCtx.createRadialGradient(128, 64, 8, 128, 64, 132);
    grad.addColorStop(0, "#eef5ff");
    grad.addColorStop(0.28, "#b7c9df");
    grad.addColorStop(0.65, "#748ca8");
    grad.addColorStop(1, "#334357");
    cCtx.fillStyle = grad;
    cCtx.fillRect(0, 0, 256, 128);

    // Concentric TIR collimator facet rings
    cCtx.strokeStyle = "rgba(235,244,255,0.45)";
    cCtx.lineWidth = 2;
    for (let r = 24; r <= 108; r += 16) {
      cCtx.beginPath();
      cCtx.ellipse(128, 64, r, r * 0.52, 0, 0, Math.PI * 2);
      cCtx.stroke();
    }

    // Subtle vertical micro-flutes inside optic
    cCtx.strokeStyle = "rgba(255,255,255,0.14)";
    cCtx.lineWidth = 1;
    for (let x = 16; x < 256; x += 12) {
      cCtx.beginPath();
      cCtx.moveTo(x, 6);
      cCtx.lineTo(x, 122);
      cCtx.stroke();
    }

    // Dark bezel perimeter
    cCtx.strokeStyle = "#1c242e";
    cCtx.lineWidth = 8;
    cCtx.strokeRect(4, 4, 248, 120);

    // Central high-power SMD ceramic LED package
    cCtx.fillStyle = "#d5dce6";
    cCtx.fillRect(102, 36, 52, 56);
    cCtx.strokeStyle = "#5a6674";
    cCtx.lineWidth = 2;
    cCtx.strokeRect(102, 36, 52, 56);

    // Pale crystalline phosphor die + gold bond pad
    cCtx.fillStyle = "#d8e6fa";
    cCtx.fillRect(113, 46, 30, 36);
    cCtx.fillStyle = "#c8a962";
    cCtx.fillRect(106, 56, 5, 16);
    cCtx.fillRect(145, 56, 5, 16);
  }
  const colorTex = new THREE.CanvasTexture(colorCanvas);
  colorTex.colorSpace = THREE.SRGBColorSpace;
  colorTex.needsUpdate = true;

  // Emissive intensity map (drives electric-blue glow across the 3x2 TIR optics)
  const emCanvas = document.createElement("canvas");
  emCanvas.width = 256;
  emCanvas.height = 128;
  const eCtx = emCanvas.getContext("2d");
  if (eCtx) {
    const grad = eCtx.createRadialGradient(128, 64, 10, 128, 64, 130);
    grad.addColorStop(0, "#ffffff");
    grad.addColorStop(0.25, "#f0f0f0");
    grad.addColorStop(0.58, "#bcbcbc");
    grad.addColorStop(0.88, "#7e7e7e");
    grad.addColorStop(1, "#383838");
    eCtx.fillStyle = grad;
    eCtx.fillRect(0, 0, 256, 128);

    // Bright collimator rings
    eCtx.strokeStyle = "rgba(255,255,255,0.4)";
    eCtx.lineWidth = 2.5;
    for (let r = 28; r <= 96; r += 22) {
      eCtx.beginPath();
      eCtx.ellipse(128, 64, r, r * 0.52, 0, 0, Math.PI * 2);
      eCtx.stroke();
    }

    // Hottest core directly at the LED chip die
    eCtx.fillStyle = "#ffffff";
    eCtx.fillRect(108, 42, 40, 44);

    // Subtle cell border separation so the 3x2 grid stays distinct even at high intensity
    eCtx.strokeStyle = "#181818";
    eCtx.lineWidth = 7;
    eCtx.strokeRect(3, 3, 250, 122);
  }
  const emissiveTex = new THREE.CanvasTexture(emCanvas);
  emissiveTex.needsUpdate = true;

  return { colorTex, emissiveTex };
}

function createLensBumpTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.fillStyle = "#808080";
    ctx.fillRect(0, 0, 256, 128);

    // Vertical micro-flute modulation
    for (let x = 0; x < 256; x++) {
      const wave = 0.5 + 0.5 * Math.sin((x / 256) * 28 * Math.PI * 2);
      const lum = Math.floor(96 + wave * 64);
      ctx.fillStyle = `rgb(${lum},${lum},${lum})`;
      ctx.fillRect(x, 6, 1, 116);
    }

    // Subtle horizontal Fresnel banding
    ctx.strokeStyle = "rgba(180,180,180,0.35)";
    ctx.lineWidth = 1;
    for (let y = 16; y < 120; y += 16) {
      ctx.beginPath();
      ctx.moveTo(6, y);
      ctx.lineTo(250, y);
      ctx.stroke();
    }

    // Moulded gasket frame edge
    ctx.strokeStyle = "#505050";
    ctx.lineWidth = 8;
    ctx.strokeRect(4, 4, 248, 120);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

function createCenterPlateTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.fillStyle = "#14171c";
    ctx.fillRect(0, 0, 256, 128);

    ctx.strokeStyle = "#39414d";
    ctx.lineWidth = 4;
    ctx.strokeRect(8, 8, 240, 112);

    // Subtle French police tricolour accent bar
    ctx.fillStyle = "#0e4ea8";
    ctx.fillRect(24, 22, 69, 10);
    ctx.fillStyle = "#dce3ec";
    ctx.fillRect(93, 22, 70, 10);
    ctx.fillStyle = "#c82d32";
    ctx.fillRect(163, 22, 69, 10);

    // Technical equipment legends
    ctx.fillStyle = "#9aa5b4";
    ctx.font = "bold 20px monospace";
    ctx.textAlign = "center";
    ctx.fillText("R65 CL.2", 128, 66);

    ctx.fillStyle = "#6c7786";
    ctx.font = "bold 14px monospace";
    ctx.fillText("12V DC • IP67", 128, 96);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function DashStrobe(props: ThreeElements["group"]) {
  const resources = useMemo(() => {
    // 1. Procedural textures
    const brushedBumpTex = createBrushedBumpTexture();
    const stippleTex = createStippleTexture();
    const pcbTex = createPcbTexture();
    const { colorTex: ledColorTex, emissiveTex: ledEmissiveTex } = createLedTextures();
    const lensBumpTex = createLensBumpTexture();
    const centerPlateTex = createCenterPlateTexture();

    // 2. Materials (meshStandardMaterial only)
    const anodizedAlumMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color("#1a1e25"),
      roughness: 0.34,
      metalness: 0.78,
      bumpMap: brushedBumpTex,
      bumpScale: 0.00025,
    });

    const shroudMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color("#111317"),
      roughness: 0.88,
      metalness: 0.05,
      bumpMap: stippleTex,
      bumpScale: 0.00035,
    });

    const rubberMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color("#131518"),
      roughness: 0.94,
      metalness: 0.02,
      bumpMap: stippleTex,
      bumpScale: 0.00045,
    });

    const bracketMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color("#1c2026"),
      roughness: 0.56,
      metalness: 0.55,
      bumpMap: stippleTex,
      bumpScale: 0.0002,
    });

    const steelMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color("#bcc4ce"),
      roughness: 0.24,
      metalness: 0.92,
    });

    const pcbMat = new THREE.MeshStandardMaterial({
      map: pcbTex,
      roughness: 0.52,
      metalness: 0.22,
    });

    const reflectorMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color("#d5dde8"),
      roughness: 0.14,
      metalness: 0.94,
    });

    // Dedicated independent material for left emitter ("strobe-ws-L")
    const emitterMatL = new THREE.MeshStandardMaterial({
      map: ledColorTex,
      emissiveMap: ledEmissiveTex,
      color: new THREE.Color("#dce8f6"),
      emissive: new THREE.Color("#2a6dff"),
      emissiveIntensity: 0,
      roughness: 0.22,
      metalness: 0.14,
    });

    // Dedicated independent material for right emitter ("strobe-ws-R")
    const emitterMatR = new THREE.MeshStandardMaterial({
      map: ledColorTex,
      emissiveMap: ledEmissiveTex,
      color: new THREE.Color("#dce8f6"),
      emissive: new THREE.Color("#2a6dff"),
      emissiveIntensity: 0,
      roughness: 0.22,
      metalness: 0.14,
    });

    const lensMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color("#e6f1fc"),
      bumpMap: lensBumpTex,
      bumpScale: 0.00055,
      roughness: 0.09,
      metalness: 0.08,
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
    });

    const centerPlateMat = new THREE.MeshStandardMaterial({
      map: centerPlateTex,
      roughness: 0.42,
      metalness: 0.45,
    });

    // 3. Geometries

    // 3a. Non-slip dashboard pad + short 12V power cable pigtail (base group, rests at y = 0)
    const padParts: THREE.BufferGeometry[] = [];
    const padShape = makeRoundedRectShape(0.044, 0.132, 0.006);
    const padMain = new THREE.ExtrudeGeometry(padShape, {
      depth: 0.0028,
      bevelEnabled: true,
      bevelThickness: 0.0004,
      bevelSize: 0.0005,
      bevelSegments: 2,
      curveSegments: 10,
    });
    // ExtrudeGeometry spans z in [-0.0004, +0.0032]; rotateX(-PI/2) puts bottom cleanly at y = 0
    padMain.rotateX(-Math.PI * 0.5);
    padMain.translate(0.003, 0.0004, 0);
    padParts.push(padMain);

    // Micro grip ribs along pad perimeter
    for (let i = -5; i <= 5; i++) {
      padParts.push(makeBox(0.041, 0.0008, 0.0022, 0.003, 0.0034, i * 0.011));
    }

    // Power cable strain-relief grommet & short coiled dash stub tucked at rear right
    const cableCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.014, 0.0135, 0.125),
      new THREE.Vector3(-0.022, 0.011, 0.133),
      new THREE.Vector3(-0.025, 0.005, 0.143),
      new THREE.Vector3(-0.023, 0.0024, 0.158),
    ]);
    padParts.push(new THREE.TubeGeometry(cableCurve, 14, 0.0021, 8, false));

    const padGeo = mergeParts(padParts);

    // 3b. Adjustable steel U-bracket + knurled tilt-lock thumbwheels (base group)
    const bracketParts: THREE.BufferGeometry[] = [];
    // Base plate sitting atop rubber pad
    const basePlateShape = makeRoundedRectShape(0.032, 0.114, 0.004);
    const basePlate = new THREE.ExtrudeGeometry(basePlateShape, {
      depth: 0.0024,
      bevelEnabled: false,
      curveSegments: 8,
    });
    basePlate.rotateX(-Math.PI * 0.5);
    basePlate.translate(0.004, 0.0032, 0);
    bracketParts.push(basePlate);

    // Left and right yoke arms rising to pivot hinge
    bracketParts.push(createBracketArmGeometry(-0.053));
    bracketParts.push(createBracketArmGeometry(0.053));

    // Reinforcing cross rib on bracket base
    bracketParts.push(makeBox(0.005, 0.003, 0.102, PIVOT_X - 0.008, 0.0068, 0));

    // Knurled adjustment thumbwheels on outer ends of pivot hinge
    bracketParts.push(createKnurledKnobGeometry(-0.058));
    bracketParts.push(createKnurledKnobGeometry(0.058));

    const bracketGeo = mergeParts(bracketParts);

    // 3c. Base stainless fasteners (rivets + pivot axle washers)
    const baseHardwareParts: THREE.BufferGeometry[] = [];
    for (const sx of [-0.007, 0.014]) {
      for (const sz of [-0.042, 0.042]) {
        const rivet = new THREE.CylinderGeometry(0.0022, 0.0022, 0.0012, 10);
        rivet.translate(sx, 0.006, sz);
        baseHardwareParts.push(rivet);
      }
    }
    for (const sz of [-0.0552, 0.0552]) {
      const washer = new THREE.CylinderGeometry(0.0044, 0.0044, 0.001, 14);
      washer.rotateX(Math.PI * 0.5);
      washer.translate(PIVOT_X, PIVOT_Y, sz);
      baseHardwareParts.push(washer);
    }
    for (const sz of [-0.0608, 0.0608]) {
      const cap = new THREE.CylinderGeometry(0.0024, 0.0024, 0.0012, 6);
      cap.rotateX(Math.PI * 0.5);
      cap.translate(PIVOT_X, PIVOT_Y, sz);
      baseHardwareParts.push(cap);
    }
    const baseHardwareGeo = mergeParts(baseHardwareParts);

    // 3d. Black anodised aluminium main housing (tilted group)
    const housingParts: THREE.BufferGeometry[] = [];
    housingParts.push(createHousingExtrusionGeometry());

    // Centre bridge dividing left and right optical bays
    housingParts.push(makeBox(0.0168, 0.0226, 0.044, 0.0098, 0.0165, 0));

    // Outer optical bay cheek walls
    housingParts.push(makeBox(0.0166, 0.0226, 0.017, 0.0097, 0.0165, -0.1655));
    housingParts.push(makeBox(0.0166, 0.0226, 0.017, 0.0097, 0.0165, 0.1655));

    // Die-cast stepped end caps at z = ±0.177 (total aluminium width = 0.360 m)
    for (const side of [-1, 1]) {
      housingParts.push(makeBox(0.036, 0.0262, 0.006, 0, 0.0165, side * 0.177));
      // Subtle recessed flange collar
      housingParts.push(makeBox(0.031, 0.021, 0.0015, 0.001, 0.0165, side * 0.1802));
    }

    // Underside mounting rail & dual pivot clevis lugs engaging the bracket at local (0, 0)
    housingParts.push(makeBox(0.018, 0.0032, 0.104, 0, 0.0022, 0));
    for (const sz of [-0.048, 0.048]) {
      housingParts.push(makeBox(0.012, 0.0065, 0.0065, 0, 0.0012, sz));
      const boss = new THREE.CylinderGeometry(0.0046, 0.0046, 0.0065, 14);
      boss.rotateX(Math.PI * 0.5);
      boss.translate(0, 0, sz);
      housingParts.push(boss);
    }
    // Pivot axle bar spanning between clevis lugs
    const pivotBar = new THREE.CylinderGeometry(0.0026, 0.0026, 0.106, 12);
    pivotBar.rotateX(Math.PI * 0.5);
    housingParts.push(pivotBar);

    const housingGeo = mergeParts(housingParts);

    // 3e. Matte-black anti-glare flashback shroud (top, back, side wings, centre baffle)
    const shroudParts: THREE.BufferGeometry[] = [];
    // Top anti-glare hood overhanging forward over lenses and rearward over back edge
    shroudParts.push(makeBox(0.045, 0.0026, 0.364, 0.002, 0.0308, 0));
    // Rear driver-facing upper glare baffle (blocks stray light toward cabin)
    shroudParts.push(makeBox(0.0024, 0.0155, 0.364, -0.0193, 0.0235, 0));
    // Rear lower outer corners & centre control housing shroud
    shroudParts.push(makeBox(0.0024, 0.012, 0.056, -0.0193, 0.01, 0));
    shroudParts.push(makeBox(0.0024, 0.012, 0.036, -0.0193, 0.01, -0.164));
    shroudParts.push(makeBox(0.0024, 0.012, 0.036, -0.0193, 0.01, 0.164));
    // Side cheek blinders framing left/right edges toward windscreen
    shroudParts.push(createShroudSideWingGeometry(-1));
    shroudParts.push(createShroudSideWingGeometry(1));
    // Bottom anti-glare flashback lip preventing dash bounce reflections
    shroudParts.push(makeBox(0.010, 0.0018, 0.364, 0.0165, 0.0027, 0));
    // Centre divider fin between left and right strobe heads
    shroudParts.push(makeBox(0.0062, 0.0275, 0.0024, 0.0205, 0.0165, 0));
    // Rear recessed pattern-selector button surround
    shroudParts.push(makeBox(0.003, 0.008, 0.014, -0.0202, 0.0125, 0));

    const shroudGeo = mergeParts(shroudParts);

    // 3f. Soft rubber leading-edge windscreen contact gasket + rear tactile mode button
    const shroudTrimParts: THREE.BufferGeometry[] = [];
    // Top leading gasket
    const topBead = new THREE.CylinderGeometry(0.0015, 0.0015, 0.364, 8);
    topBead.rotateX(Math.PI * 0.5);
    topBead.translate(0.0246, 0.031, 0);
    shroudTrimParts.push(topBead);
    // Bottom leading gasket
    const botBead = new THREE.CylinderGeometry(0.0012, 0.0012, 0.364, 8);
    botBead.rotateX(Math.PI * 0.5);
    botBead.translate(0.0216, 0.0028, 0);
    shroudTrimParts.push(botBead);
    // Side leading gaskets along windscreen rake
    for (const side of [-1, 1]) {
      const sideBead = new THREE.CylinderGeometry(0.0014, 0.0014, 0.029, 8);
      sideBead.rotateZ(-0.105);
      sideBead.translate(0.023, 0.017, side * 0.181);
      shroudTrimParts.push(sideBead);
    }
    // Rear tactile flash-pattern pushbutton + grommet collar
    const modeBtn = new THREE.CylinderGeometry(0.0024, 0.0026, 0.0024, 12);
    modeBtn.rotateZ(Math.PI * 0.5);
    modeBtn.translate(-0.0218, 0.0125, 0);
    shroudTrimParts.push(modeBtn);

    const grommet = new THREE.CylinderGeometry(0.0036, 0.0032, 0.005, 10);
    grommet.rotateZ(Math.PI * 0.5);
    grommet.translate(-0.0195, 0.011, 0.125);
    shroudTrimParts.push(grommet);

    const shroudTrimGeo = mergeParts(shroudTrimParts);

    // 3g. Internal LED MCPCB substrates for both lens bays
    const pcbParts: THREE.BufferGeometry[] = [];
    for (const headZ of [-HEAD_Z_OFFSET, HEAD_Z_OFFSET]) {
      const board = makeBox(0.0016, 0.0188, 0.132, 0.003, 0.0165, headZ);
      setPlanarZYUVs(board, headZ - 0.066, headZ + 0.066, 0.0165 - 0.0094, 0.0165 + 0.0094);
      pcbParts.push(board);
    }
    const pcbGeo = mergeParts(pcbParts);

    // 3h. Chrome parabolic 3x2 reflector grids + front stainless bezel screws
    const reflectorParts: THREE.BufferGeometry[] = [];
    for (const headZ of [-HEAD_Z_OFFSET, HEAD_Z_OFFSET]) {
      // Top and bottom sloped reflector rails
      reflectorParts.push(
        makeBox(0.010, 0.0016, 0.133, 0.0088, 0.0252, headZ, 0, 0, -0.14),
      );
      reflectorParts.push(
        makeBox(0.010, 0.0016, 0.133, 0.0088, 0.0078, headZ, 0, 0, 0.14),
      );
      // Horizontal mid-row divider bar
      reflectorParts.push(makeBox(0.0092, 0.0014, 0.132, 0.0085, 0.0165, headZ));

      // Vertical outer & internal column dividers (4 bars creating 3 columns)
      for (const dz of [-0.065, -0.021, 0.021, 0.065]) {
        reflectorParts.push(makeBox(0.0096, 0.0188, 0.0018, 0.0086, 0.0165, headZ + dz));
      }
    }

    // End-cap and front-bezel stainless hex screws
    for (const side of [-1, 1]) {
      for (const sy of [0.009, 0.024]) {
        const endScrew = new THREE.CylinderGeometry(0.0017, 0.0017, 0.0014, 6);
        endScrew.rotateX(Math.PI * 0.5);
        endScrew.translate(0.001, sy, side * 0.181);
        reflectorParts.push(endScrew);
      }
      for (const sy of [0.0095, 0.0235]) {
        const frontScrew = new THREE.CylinderGeometry(0.0014, 0.0014, 0.0012, 6);
        frontScrew.rotateZ(Math.PI * 0.5);
        frontScrew.translate(0.0182, sy, side * 0.166);
        reflectorParts.push(frontScrew);
      }
    }

    const reflectorGeo = mergeParts(reflectorParts);

    // 3i. Shared 3x2 LED emitter geometry (used by strobe-ws-L and strobe-ws-R with separate materials)
    const emitterGeo = createEmitterGridGeometry();

    // 3j. Clear ribbed polycarbonate lenses for both heads
    const lensParts: THREE.BufferGeometry[] = [];
    for (const headZ of [-HEAD_Z_OFFSET, HEAD_Z_OFFSET]) {
      const lens = createRibbedLensGeometry(0.134, 0.0192, 0.0028, 0.0012, 24);
      lens.translate(0.0162, 0.0165, headZ);
      lensParts.push(lens);
    }
    const lensGeo = mergeParts(lensParts);

    // 3k. Front centre technical identification plate
    const centerPlateGeo = makeBox(0.0012, 0.017, 0.036, 0.0183, 0.0165, 0);
    setPlanarZYUVs(centerPlateGeo, -0.018, 0.018, 0.0165 - 0.0085, 0.0165 + 0.0085);

    const geometries = {
      padGeo,
      bracketGeo,
      baseHardwareGeo,
      housingGeo,
      shroudGeo,
      shroudTrimGeo,
      pcbGeo,
      reflectorGeo,
      emitterGeo,
      lensGeo,
      centerPlateGeo,
    };

    const materials = {
      anodizedAlumMat,
      shroudMat,
      rubberMat,
      bracketMat,
      steelMat,
      pcbMat,
      reflectorMat,
      emitterMatL,
      emitterMatR,
      lensMat,
      centerPlateMat,
    };

    const textures = [
      brushedBumpTex,
      stippleTex,
      pcbTex,
      ledColorTex,
      ledEmissiveTex,
      lensBumpTex,
      centerPlateTex,
    ];

    return { geometries, materials, textures };
  }, []);

  useEffect(() => {
    return () => {
      for (const geo of Object.values(resources.geometries)) {
        geo.dispose();
      }
      for (const mat of Object.values(resources.materials)) {
        mat.dispose();
      }
      for (const tex of resources.textures) {
        tex.dispose();
      }
    };
  }, [resources]);

  const { geometries: g, materials: m } = resources;

  return (
    <group {...props}>
      {/* Dashboard non-slip rubber pad & 12V cable stub (bottom rests at y = 0) */}
      <mesh geometry={g.padGeo} material={m.rubberMat} castShadow receiveShadow />

      {/* Adjustable mounting bracket & knurled tilt-lock knobs */}
      <mesh geometry={g.bracketGeo} material={m.bracketMat} castShadow receiveShadow />
      <mesh geometry={g.baseHardwareGeo} material={m.steelMat} castShadow receiveShadow />

      {/* Housing assembly angled up 25 degrees to follow windscreen rake */}
      <group position={[PIVOT_X, PIVOT_Y, 0]} rotation={[0, 0, TILT_RAD]}>
        {/* Extruded black anodised aluminium body with heatsink fins & end caps */}
        <mesh geometry={g.housingGeo} material={m.anodizedAlumMat} castShadow receiveShadow />

        {/* Matte-black anti-glare top/back shroud & windscreen rubber trim */}
        <mesh geometry={g.shroudGeo} material={m.shroudMat} castShadow receiveShadow />
        <mesh geometry={g.shroudTrimGeo} material={m.rubberMat} castShadow receiveShadow />

        {/* Front centre technical specification plate */}
        <mesh geometry={g.centerPlateGeo} material={m.centerPlateMat} castShadow receiveShadow />

        {/* Internal LED PCBs & chrome 3x2 reflector grids */}
        <mesh geometry={g.pcbGeo} material={m.pcbMat} castShadow receiveShadow />
        <mesh geometry={g.reflectorGeo} material={m.reflectorMat} castShadow receiveShadow />

        {/* Left lens head 3x2 LED emitter (z = -0.09, own material) */}
        <mesh
          name="strobe-ws-L"
          position={[0, 0, -HEAD_Z_OFFSET]}
          geometry={g.emitterGeo}
          material={m.emitterMatL}
          castShadow
        />

        {/* Right lens head 3x2 LED emitter (z = +0.09, own material) */}
        <mesh
          name="strobe-ws-R"
          position={[0, 0, HEAD_Z_OFFSET]}
          geometry={g.emitterGeo}
          material={m.emitterMatR}
          castShadow
        />

        {/* Clear vertically ribbed polycarbonate lenses */}
        <mesh geometry={g.lensGeo} material={m.lensMat} castShadow={false} receiveShadow />
      </group>
    </group>
  );
}
