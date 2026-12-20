/* Feux à éclats de calandre : deux têtes LED (strobe-grille-L / strobe-grille-R) (modèle conçu avec Gemini) */
import { useEffect, useMemo } from "react";
import * as THREE from "three";
import type { ThreeElements } from "@react-three/fiber";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

const LED_COUNT = 6;
const LED_PITCH = 0.0146;
const LED_Z = Array.from({ length: LED_COUNT }, (_, i) => (i - 2.5) * LED_PITCH);

function roundedRectShape(w: number, h: number, r: number): THREE.Shape {
  const hw = w / 2;
  const hh = h / 2;
  const s = new THREE.Shape();
  s.moveTo(-hw + r, -hh);
  s.lineTo(hw - r, -hh);
  s.quadraticCurveTo(hw, -hh, hw, -hh + r);
  s.lineTo(hw, hh - r);
  s.quadraticCurveTo(hw, hh, hw - r, hh);
  s.lineTo(-hw + r, hh);
  s.quadraticCurveTo(-hw, hh, -hw, hh - r);
  s.lineTo(-hw, -hh + r);
  s.quadraticCurveTo(-hw, -hh, -hw + r, -hh);
  return s;
}

function roundedRectHole(w: number, h: number, r: number): THREE.Path {
  const hw = w / 2;
  const hh = h / 2;
  const p = new THREE.Path();
  p.moveTo(-hw + r, -hh);
  p.quadraticCurveTo(-hw, -hh, -hw, -hh + r);
  p.lineTo(-hw, hh - r);
  p.quadraticCurveTo(-hw, hh, -hw + r, hh);
  p.lineTo(hw - r, hh);
  p.quadraticCurveTo(hw, hh, hw, hh - r);
  p.lineTo(hw, -hh + r);
  p.quadraticCurveTo(hw, -hh, hw - r, -hh);
  p.lineTo(-hw + r, -hh);
  return p;
}

function mergeParts(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const normalized: THREE.BufferGeometry[] = [];
  for (const raw of parts) {
    const g = raw.index ? raw.toNonIndexed() : raw.clone();
    raw.dispose();
    if (!g.getAttribute("normal")) g.computeVertexNormals();
    if (!g.getAttribute("uv")) {
      const count = g.getAttribute("position").count;
      g.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(count * 2), 2));
    }
    for (const key of Object.keys(g.attributes)) {
      if (key !== "position" && key !== "normal" && key !== "uv") {
        g.deleteAttribute(key);
      }
    }
    g.clearGroups();
    normalized.push(g);
  }
  const merged = mergeGeometries(normalized, false);
  for (const g of normalized) g.dispose();
  if (!merged) throw new Error("Failed to merge GrilleStrobes geometries");
  return merged;
}

function makeHousingRoughTex(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.fillStyle = "rgb(122,122,122)";
    ctx.fillRect(0, 0, 256, 256);
    let seed = 4173;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };
    for (let i = 0; i < 1800; i++) {
      const v = 104 + Math.floor(rand() * 34);
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(rand() * 256, rand() * 256, 2, 2);
    }
    // Wet rain streaks & beads (smoother dark patches in roughness map)
    for (let i = 0; i < 65; i++) {
      const x = rand() * 256;
      const y = rand() * 256;
      const r = 2 + rand() * 7;
      const grad = ctx.createRadialGradient(x, y, 0.5, x, y, r);
      grad.addColorStop(0, "rgba(22,22,22,0.85)");
      grad.addColorStop(1, "rgba(122,122,122,0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}

function makeLensTextures(): { bump: THREE.CanvasTexture; rough: THREE.CanvasTexture } {
  const w = 512;
  const h = 128;

  const bumpCanvas = document.createElement("canvas");
  bumpCanvas.width = w;
  bumpCanvas.height = h;
  const bctx = bumpCanvas.getContext("2d");
  if (bctx) {
    const img = bctx.createImageData(w, h);
    const data = img.data;
    for (let y = 0; y < h; y++) {
      const ny = (y / (h - 1)) * 2 - 1;
      for (let x = 0; x < w; x++) {
        const u = x / (w - 1);
        const rib = 0.5 + 0.5 * Math.cos(u * 48 * Math.PI * 2);
        const cellU = ((u * LED_COUNT) % 1) * 2 - 1;
        const dist = Math.hypot(cellU * 0.9, ny * 1.15);
        const fresnel = 0.5 + 0.5 * Math.cos(Math.min(dist, 1) * 16);
        const border = Math.max(Math.abs(u * 2 - 1), Math.abs(ny)) > 0.93 ? 0.25 : 1;
        const val = Math.round((0.18 + 0.62 * rib + 0.2 * fresnel) * border * 255);
        const idx = (y * w + x) * 4;
        data[idx] = val;
        data[idx + 1] = val;
        data[idx + 2] = val;
        data[idx + 3] = 255;
      }
    }
    bctx.putImageData(img, 0, 0);
  }

  const roughCanvas = document.createElement("canvas");
  roughCanvas.width = w;
  roughCanvas.height = h;
  const rctx = roughCanvas.getContext("2d");
  if (rctx) {
    rctx.fillStyle = "rgb(26,26,26)";
    rctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 48; i++) {
      const gx = (i / 48) * w;
      rctx.fillStyle = "rgba(72,72,72,0.55)";
      rctx.fillRect(gx, 0, 2, h);
    }
    rctx.strokeStyle = "rgb(95,95,95)";
    rctx.lineWidth = 8;
    rctx.strokeRect(2, 2, w - 4, h - 4);
    let seed = 9187;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };
    for (let i = 0; i < 90; i++) {
      rctx.fillStyle = "rgba(8,8,8,0.8)";
      rctx.beginPath();
      rctx.arc(rand() * w, rand() * h, 1.5 + rand() * 3.5, 0, Math.PI * 2);
      rctx.fill();
    }
  }

  const bump = new THREE.CanvasTexture(bumpCanvas);
  bump.needsUpdate = true;
  const rough = new THREE.CanvasTexture(roughCanvas);
  rough.needsUpdate = true;
  return { bump, rough };
}

function makePcbTex(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.fillStyle = "#101716";
    ctx.fillRect(0, 0, 512, 128);
    ctx.strokeStyle = "#1b2824";
    ctx.lineWidth = 2;
    for (let y = 20; y <= 108; y += 22) {
      ctx.beginPath();
      ctx.moveTo(16, y);
      ctx.lineTo(496, y);
      ctx.stroke();
    }
    for (let i = 0; i < LED_COUNT; i++) {
      const cx = (0.5 + ((i - 2.5) * LED_PITCH) / 0.0902) * 512;
      ctx.strokeStyle = "#394844";
      ctx.lineWidth = 1.5;
      ctx.strokeRect(cx - 18, 42, 36, 44);
      ctx.fillStyle = "#8e9699";
      ctx.fillRect(cx - 14, 52, 6, 24);
      ctx.fillRect(cx + 8, 52, 6, 24);
      ctx.fillStyle = "#aeb49d";
      ctx.fillRect(cx - 6, 16, 12, 6);
      ctx.fillRect(cx - 6, 106, 12, 6);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function buildHousingGeo(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const bs = 0.0014;
  const bt = 0.0014;

  // Main rear housing body (0.110 m wide Z x 0.034 m tall Y)
  const rearShape = roundedRectShape(0.11 - 2 * bs, 0.034 - 2 * bs, 0.0045);
  const rearGeo = new THREE.ExtrudeGeometry(rearShape, {
    depth: 0.008,
    bevelEnabled: true,
    bevelThickness: bt,
    bevelSize: bs,
    bevelSegments: 2,
    curveSegments: 8,
  });
  rearGeo.rotateY(Math.PI / 2);
  rearGeo.translate(-0.0096 + bt, 0, 0);
  parts.push(rearGeo);

  // Front chamfered bezel frame with optical cavity cutout
  const bezelShape = roundedRectShape(0.11 - 2 * bs, 0.034 - 2 * bs, 0.0045);
  bezelShape.holes.push(roundedRectHole(0.091 + 2 * bs, 0.0216 + 2 * bs, 0.003));
  const bezelGeo = new THREE.ExtrudeGeometry(bezelShape, {
    depth: 0.0096,
    bevelEnabled: true,
    bevelThickness: bt,
    bevelSize: bs,
    bevelSegments: 2,
    curveSegments: 8,
  });
  bezelGeo.rotateY(Math.PI / 2);
  bezelGeo.translate(0.0006 + bt, 0, 0);
  parts.push(bezelGeo);

  // Rear heatsink backplate & 11 vertical cooling fins
  const plate = new THREE.BoxGeometry(0.0022, 0.0285, 0.101);
  plate.translate(-0.0099, 0, 0);
  parts.push(plate);

  for (let i = 0; i < 11; i++) {
    const fin = new THREE.BoxGeometry(0.0048, 0.0265, 0.0022);
    fin.translate(-0.0124, 0, -0.044 + i * 0.0088);
    parts.push(fin);
  }

  // Black steel behind-grille L/U mounting bracket
  const topBar = new THREE.BoxGeometry(0.012, 0.0024, 0.118);
  topBar.translate(-0.003, 0.0192, 0);
  parts.push(topBar);

  const rearFoot = new THREE.BoxGeometry(0.022, 0.0024, 0.068);
  rearFoot.translate(-0.019, 0.0192, 0);
  parts.push(rearFoot);

  const gusset = new THREE.BoxGeometry(0.0024, 0.012, 0.056);
  gusset.translate(-0.0162, 0.0125, 0);
  parts.push(gusset);

  for (const side of [-1, 1]) {
    const cheek = new THREE.BoxGeometry(0.011, 0.021, 0.0024);
    cheek.translate(-0.003, 0.009, side * 0.0578);
    parts.push(cheek);
  }

  // Rubber strain-relief grommet & short sealed cable pigtail
  const boot = new THREE.CylinderGeometry(0.0032, 0.0044, 0.0065, 10);
  boot.rotateZ(Math.PI / 2);
  boot.translate(-0.0175, -0.0045, 0);
  parts.push(boot);

  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.02, -0.0045, 0),
    new THREE.Vector3(-0.028, -0.0065, 0),
    new THREE.Vector3(-0.034, -0.012, 0),
  ]);
  parts.push(new THREE.TubeGeometry(curve, 10, 0.0021, 8, false));

  return mergeParts(parts);
}

function buildPcbGeo(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const board = new THREE.BoxGeometry(0.0014, 0.021, 0.0902);
  board.translate(0.0019, 0, 0);
  parts.push(board);

  for (const z of LED_Z) {
    for (const ySign of [-1, 1]) {
      const smd = new THREE.BoxGeometry(0.0008, 0.0014, 0.0024);
      smd.translate(0.0029, ySign * 0.0086, z);
      parts.push(smd);
    }
  }
  return mergeParts(parts);
}

function buildReflectorGeo(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];

  // Parabolic cup points ordered front-to-back so LatheGeometry normals point inward
  const cupPoints = [
    new THREE.Vector2(0.0067, 0.0076),
    new THREE.Vector2(0.0061, 0.0052),
    new THREE.Vector2(0.0051, 0.0028),
    new THREE.Vector2(0.0033, 0.0),
  ];

  for (const z of LED_Z) {
    const cup = new THREE.LatheGeometry(cupPoints, 12);
    cup.rotateZ(-Math.PI / 2);
    cup.scale(1, 1.32, 0.98);
    cup.translate(0.0026, 0, z);
    parts.push(cup);
  }

  // Shiny silver inter-cell separator baffles & top/bottom optical frame rails
  for (let i = 0; i < LED_COUNT - 1; i++) {
    const zMid = (LED_Z[i] + LED_Z[i + 1]) / 2;
    const baffle = new THREE.BoxGeometry(0.0074, 0.02, 0.0009);
    baffle.translate(0.0063, 0, zMid);
    parts.push(baffle);
  }
  for (const ySign of [-1, 1]) {
    const rail = new THREE.BoxGeometry(0.0072, 0.0012, 0.089);
    rail.translate(0.0064, ySign * 0.0098, 0);
    parts.push(rail);
  }

  return mergeParts(parts);
}

function buildHardwareGeo(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];

  // 4 stainless front bezel socket-cap screws
  for (const zSign of [-1, 1]) {
    for (const ySign of [-1, 1]) {
      const head = new THREE.CylinderGeometry(0.0019, 0.0019, 0.0014, 10);
      head.rotateZ(Math.PI / 2);
      head.translate(0.0128, ySign * 0.0096, zSign * 0.0504);
      parts.push(head);
    }
  }

  // 2 side bracket pivot hex bolts + washers
  for (const zSign of [-1, 1]) {
    const bolt = new THREE.CylinderGeometry(0.0028, 0.0028, 0.0022, 6);
    bolt.rotateX(Math.PI / 2);
    bolt.translate(-0.003, 0.001, zSign * 0.06);
    parts.push(bolt);

    const washer = new THREE.CylinderGeometry(0.0038, 0.0038, 0.0008, 12);
    washer.rotateX(Math.PI / 2);
    washer.translate(-0.003, 0.001, zSign * 0.0592);
    parts.push(washer);
  }

  // 2 top grille-mounting hex bolts & nuts on bracket foot
  for (const zSign of [-1, 1]) {
    const boltHead = new THREE.CylinderGeometry(0.0032, 0.0032, 0.0024, 6);
    boltHead.translate(-0.021, 0.0216, zSign * 0.021);
    parts.push(boltHead);

    const nut = new THREE.CylinderGeometry(0.003, 0.003, 0.0024, 6);
    nut.translate(-0.021, 0.0168, zSign * 0.021);
    parts.push(nut);
  }

  return mergeParts(parts);
}

function buildEmitterGeo(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  for (const z of LED_Z) {
    // SMD LED die package slightly in front of PCB
    const die = new THREE.BoxGeometry(0.0016, 0.0046, 0.0046);
    die.translate(0.0034, 0, z);
    parts.push(die);

    // Primary TIR emitter optic pillow inside the reflector cup, behind the lens
    const dome = new THREE.SphereGeometry(0.0044, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.56);
    dome.rotateZ(-Math.PI / 2);
    dome.scale(1.02, 1.18, 0.98);
    dome.translate(0.0042, 0, z);
    parts.push(dome);
  }
  return mergeParts(parts);
}

function buildLensGeo(): THREE.BufferGeometry {
  const lens = new THREE.BoxGeometry(0.0026, 0.0216, 0.091, 1, 8, 48);
  const pos = lens.getAttribute("position");
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    if (x > 0) {
      const ny = pos.getY(i) / 0.0108;
      const nz = pos.getZ(i) / 0.0455;
      const crown = 0.0014 * Math.cos(ny * Math.PI * 0.46) * Math.cos(nz * Math.PI * 0.46);
      const flute = 0.00018 * Math.cos(nz * 24 * Math.PI * 2);
      pos.setX(i, x + crown + flute);
    }
  }
  pos.needsUpdate = true;
  lens.computeVertexNormals();
  lens.translate(0.0119, 0, 0);
  return lens;
}

export function GrilleStrobes({
  spread = 0.48,
  ...props
}: { spread?: number } & ThreeElements["group"]) {
  const assets = useMemo(() => {
    const housingGeo = buildHousingGeo();
    const pcbGeo = buildPcbGeo();
    const reflectorGeo = buildReflectorGeo();
    const hardwareGeo = buildHardwareGeo();
    const emitterGeo = buildEmitterGeo();
    const lensGeo = buildLensGeo();

    const housingRoughTex = makeHousingRoughTex();
    const { bump: lensBumpTex, rough: lensRoughTex } = makeLensTextures();
    const pcbColorTex = makePcbTex();

    const housingMat = new THREE.MeshStandardMaterial({
      color: "#15171b",
      roughness: 0.48,
      metalness: 0.14,
      roughnessMap: housingRoughTex,
      bumpMap: housingRoughTex,
      bumpScale: 0.00035,
    });

    const pcbMat = new THREE.MeshStandardMaterial({
      map: pcbColorTex,
      roughness: 0.58,
      metalness: 0.25,
    });

    const reflectorMat = new THREE.MeshStandardMaterial({
      color: "#e6ecf5",
      roughness: 0.11,
      metalness: 0.96,
      side: THREE.DoubleSide,
    });

    const hardwareMat = new THREE.MeshStandardMaterial({
      color: "#c4cbd4",
      roughness: 0.28,
      metalness: 0.88,
    });

    const makeEmitterMat = () =>
      new THREE.MeshStandardMaterial({
        color: "#d4e3ff",
        emissive: new THREE.Color("#2a6dff"),
        emissiveIntensity: 0,
        roughness: 0.22,
        metalness: 0.08,
      });

    const emitterMatL = makeEmitterMat();
    const emitterMatR = makeEmitterMat();

    const lensMat = new THREE.MeshStandardMaterial({
      color: "#dce8f5",
      transparent: true,
      opacity: 0.28,
      roughness: 0.14,
      metalness: 0.16,
      bumpMap: lensBumpTex,
      bumpScale: 0.0018,
      roughnessMap: lensRoughTex,
      depthWrite: false,
    });

    return {
      geos: [housingGeo, pcbGeo, reflectorGeo, hardwareGeo, emitterGeo, lensGeo],
      textures: [housingRoughTex, lensBumpTex, lensRoughTex, pcbColorTex],
      mats: [housingMat, pcbMat, reflectorMat, hardwareMat, emitterMatL, emitterMatR, lensMat],
      housingGeo,
      pcbGeo,
      reflectorGeo,
      hardwareGeo,
      emitterGeo,
      lensGeo,
      housingMat,
      pcbMat,
      reflectorMat,
      hardwareMat,
      emitterMatL,
      emitterMatR,
      lensMat,
    };
  }, []);

  useEffect(() => {
    return () => {
      for (const g of assets.geos) g.dispose();
      for (const m of assets.mats) m.dispose();
      for (const t of assets.textures) t.dispose();
    };
  }, [assets]);

  const heads = [
    { key: "L", z: -spread / 2, name: "strobe-grille-L", emitterMat: assets.emitterMatL },
    { key: "R", z: spread / 2, name: "strobe-grille-R", emitterMat: assets.emitterMatR },
  ] as const;

  return (
    <group {...props}>
      {heads.map((head) => (
        <group key={head.key} position={[0, 0, head.z]}>
          <mesh
            geometry={assets.housingGeo}
            material={assets.housingMat}
            castShadow
            receiveShadow
          />
          <mesh
            geometry={assets.pcbGeo}
            material={assets.pcbMat}
            castShadow
            receiveShadow
          />
          <mesh
            geometry={assets.reflectorGeo}
            material={assets.reflectorMat}
            castShadow
            receiveShadow
          />
          <mesh
            geometry={assets.hardwareGeo}
            material={assets.hardwareMat}
            castShadow
            receiveShadow
          />
          <mesh
            name={head.name}
            geometry={assets.emitterGeo}
            material={head.emitterMat}
          />
          <mesh geometry={assets.lensGeo} material={assets.lensMat} />
        </group>
      ))}
    </group>
  );
}
