/* Réverbère parisien en fonte (candélabre), lanterne allumée : lamp-glass / lamp-bulb (modèle conçu avec Gemini) */
import { useEffect, useMemo } from "react";
import * as THREE from "three";
import type { ThreeElements } from "@react-three/fiber";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

const UP = new THREE.Vector3(0, 1, 0);
const HEX_SIDES = 6;
const HEX_APOTHEM_FACTOR = Math.cos(Math.PI / HEX_SIDES);

function sanitizeGeometry(raw: THREE.BufferGeometry): THREE.BufferGeometry {
  const src = raw.index ? raw.toNonIndexed() : raw.clone();
  raw.dispose();

  if (!src.getAttribute("normal")) {
    src.computeVertexNormals();
  }

  const posAttr = src.getAttribute("position");
  const normAttr = src.getAttribute("normal");
  const uvAttr = src.getAttribute("uv");

  const outPos: number[] = [];
  const outNorm: number[] = [];
  const outUv: number[] = [];

  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  const ab = new THREE.Vector3();
  const ac = new THREE.Vector3();
  const cross = new THREE.Vector3();
  const vNorm = new THREE.Vector3();

  for (let i = 0; i + 2 < posAttr.count; i += 3) {
    a.fromBufferAttribute(posAttr, i);
    b.fromBufferAttribute(posAttr, i + 1);
    c.fromBufferAttribute(posAttr, i + 2);

    if (
      !Number.isFinite(a.x) ||
      !Number.isFinite(a.y) ||
      !Number.isFinite(a.z) ||
      !Number.isFinite(b.x) ||
      !Number.isFinite(b.y) ||
      !Number.isFinite(b.z) ||
      !Number.isFinite(c.x) ||
      !Number.isFinite(c.y) ||
      !Number.isFinite(c.z)
    ) {
      continue;
    }

    ab.subVectors(b, a);
    ac.subVectors(c, a);
    cross.crossVectors(ab, ac);
    const lenSq = cross.lengthSq();
    if (!Number.isFinite(lenSq) || lenSq < 1e-12) {
      continue;
    }
    cross.divideScalar(Math.sqrt(lenSq));

    for (let k = 0; k < 3; k++) {
      const idx = i + k;
      const vx = posAttr.getX(idx);
      const vy = posAttr.getY(idx);
      const vz = posAttr.getZ(idx);
      outPos.push(vx, vy, vz);

      let nx = cross.x;
      let ny = cross.y;
      let nz = cross.z;
      if (normAttr) {
        vNorm.fromBufferAttribute(normAttr, idx);
        const nLenSq = vNorm.lengthSq();
        if (
          Number.isFinite(vNorm.x) &&
          Number.isFinite(vNorm.y) &&
          Number.isFinite(vNorm.z) &&
          nLenSq > 1e-10
        ) {
          vNorm.divideScalar(Math.sqrt(nLenSq));
          nx = vNorm.x;
          ny = vNorm.y;
          nz = vNorm.z;
        }
      }
      outNorm.push(nx, ny, nz);

      let u = vx * 2.5 + vz * 2.5;
      let v = vy * 2.5;
      if (uvAttr) {
        const ru = uvAttr.getX(idx);
        const rv = uvAttr.getY(idx);
        if (Number.isFinite(ru) && Number.isFinite(rv)) {
          u = ru;
          v = rv;
        }
      }
      outUv.push(u, v);
    }
  }

  src.dispose();

  const out = new THREE.BufferGeometry();
  out.setAttribute("position", new THREE.Float32BufferAttribute(outPos, 3));
  out.setAttribute("normal", new THREE.Float32BufferAttribute(outNorm, 3));
  out.setAttribute("uv", new THREE.Float32BufferAttribute(outUv, 2));
  return out;
}

function mergeParts(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const normalized: THREE.BufferGeometry[] = [];
  for (const raw of parts) {
    const clean = sanitizeGeometry(raw);
    if (clean.getAttribute("position").count >= 3) {
      normalized.push(clean);
    } else {
      clean.dispose();
    }
  }
  const merged = mergeGeometries(normalized, false);
  for (const g of normalized) g.dispose();
  if (!merged) throw new Error("Failed to merge ParisLamp geometries");
  return merged;
}

function buildSafeLathe(
  profile: ReadonlyArray<readonly [number, number]>,
  segments: number,
): THREE.BufferGeometry {
  const pts: THREE.Vector2[] = [];
  for (const [rawR, y] of profile) {
    const r = Math.max(rawR, 0.0018);
    const prev = pts[pts.length - 1];
    if (prev && Math.hypot(r - prev.x, y - prev.y) < 1e-5) {
      continue;
    }
    pts.push(new THREE.Vector2(r, y));
  }
  const geo = new THREE.LatheGeometry(pts, segments);
  geo.computeVertexNormals();
  return geo;
}

function buildFlutedShaft(
  yBottom: number,
  yTop: number,
  rBottom: number,
  rTop: number,
  flutes: number,
  fluteDepth: number,
  stepsPerFlute: number,
): THREE.BufferGeometry {
  const radialSegs = flutes * stepsPerFlute;
  const vSteps = [
    0.0, 0.014, 0.032, 0.06, 0.14, 0.3, 0.5, 0.7, 0.86, 0.94, 0.968, 0.986, 1.0,
  ];
  const height = yTop - yBottom;
  const margin = 0.06;

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let j = 0; j < vSteps.length; j++) {
    const v = vSteps[j];
    const y = yBottom + v * height;
    const baseR = rBottom + (rTop - rBottom) * v;

    let env = 1;
    if (v < margin) {
      env = Math.sin((v / margin) * (Math.PI * 0.5));
    } else if (v > 1 - margin) {
      env = Math.sin(((1 - v) / margin) * (Math.PI * 0.5));
    }

    for (let i = 0; i <= radialSegs; i++) {
      const u = i / radialSegs;
      const theta = u * Math.PI * 2;
      const phase = ((i % stepsPerFlute) / stepsPerFlute + 1) % 1;

      let fluteCut = 0;
      if (phase > 0.16 && phase < 0.84) {
        const t = (phase - 0.16) / 0.68;
        fluteCut = Math.pow(Math.sin(t * Math.PI), 0.78);
      }

      const r = Math.max(0.004, baseR - fluteDepth * env * fluteCut);
      positions.push(r * Math.sin(theta), y, r * Math.cos(theta));
      uvs.push(u * 2, v * height * 2.2);
    }
  }

  const rowLen = radialSegs + 1;
  for (let j = 0; j < vSteps.length - 1; j++) {
    for (let i = 0; i < radialSegs; i++) {
      const a = j * rowLen + i;
      const b = a + 1;
      const c = a + rowLen;
      const d = c + 1;
      indices.push(a, b, d, a, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();

  // Blend seam normals between first and last radial column
  const norm = geo.getAttribute("normal");
  const n0 = new THREE.Vector3();
  const n1 = new THREE.Vector3();
  for (let j = 0; j < vSteps.length; j++) {
    const idx0 = j * rowLen;
    const idx1 = j * rowLen + radialSegs;
    n0.fromBufferAttribute(norm, idx0);
    n1.fromBufferAttribute(norm, idx1);
    n0.add(n1).normalize();
    norm.setXYZ(idx0, n0.x, n0.y, n0.z);
    norm.setXYZ(idx1, n0.x, n0.y, n0.z);
  }
  norm.needsUpdate = true;

  return geo;
}

function buildHexProfile(
  profile: ReadonlyArray<readonly [number, number]>,
  smoothVertical: boolean,
): THREE.BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];

  const nPts = profile.length;
  const segNormals: Array<[number, number]> = [];
  for (let p = 0; p < nPts - 1; p++) {
    const dr = (profile[p + 1][0] - profile[p][0]) * HEX_APOTHEM_FACTOR;
    const dy = profile[p + 1][1] - profile[p][1];
    const len = Math.hypot(dr, dy);
    if (len < 1e-6) {
      segNormals.push([1, 0]);
    } else {
      segNormals.push([dy / len, -dr / len]);
    }
  }

  const vertNormals: Array<[number, number]> = [];
  if (smoothVertical) {
    for (let p = 0; p < nPts; p++) {
      let nh = 0;
      let ny = 0;
      if (p > 0) {
        nh += segNormals[p - 1][0];
        ny += segNormals[p - 1][1];
      }
      if (p < nPts - 1) {
        nh += segNormals[p][0];
        ny += segNormals[p][1];
      }
      const len = Math.hypot(nh, ny);
      vertNormals.push(len > 1e-6 ? [nh / len, ny / len] : [1, 0]);
    }
  }

  const yMin = profile[0][1];
  const ySpan = Math.max(1e-4, profile[nPts - 1][1] - yMin);

  for (let f = 0; f < HEX_SIDES; f++) {
    const a0 = (f * Math.PI * 2) / HEX_SIDES;
    const a1 = ((f + 1) * Math.PI * 2) / HEX_SIDES;
    const aMid = (a0 + a1) * 0.5;
    const s0 = Math.sin(a0);
    const c0 = Math.cos(a0);
    const s1 = Math.sin(a1);
    const c1 = Math.cos(a1);
    const nxH = Math.sin(aMid);
    const nzH = Math.cos(aMid);

    for (let p = 0; p < nPts - 1; p++) {
      const [r0, y0] = profile[p];
      const [r1, y1] = profile[p + 1];
      if (Math.hypot(r1 - r0, y1 - y0) < 1e-6) continue;

      const v0 = (y0 - yMin) / ySpan;
      const v1 = (y1 - yMin) / ySpan;

      const [nh0, ny0] = smoothVertical ? vertNormals[p] : segNormals[p];
      const [nh1, ny1] = smoothVertical ? vertNormals[p + 1] : segNormals[p];

      const p00: [number, number, number] = [r0 * s0, y0, r0 * c0];
      const p10: [number, number, number] = [r0 * s1, y0, r0 * c1];
      const p01: [number, number, number] = [r1 * s0, y1, r1 * c0];
      const p11: [number, number, number] = [r1 * s1, y1, r1 * c1];

      const nBot: [number, number, number] = [nh0 * nxH, ny0, nh0 * nzH];
      const nTop: [number, number, number] = [nh1 * nxH, ny1, nh1 * nzH];

      // Triangle 1: p00, p10, p11
      positions.push(...p00, ...p10, ...p11);
      normals.push(...nBot, ...nBot, ...nTop);
      uvs.push(0, v0, 1, v0, 1, v1);

      // Triangle 2: p00, p11, p01
      positions.push(...p00, ...p11, ...p01);
      normals.push(...nBot, ...nTop, ...nTop);
      uvs.push(0, v0, 1, v1, 0, v1);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  return geo;
}

function makeStrut(
  p0: THREE.Vector3,
  p1: THREE.Vector3,
  rBottom: number,
  rTop: number,
  radialSegments = 6,
): THREE.BufferGeometry {
  const dir = new THREE.Vector3().subVectors(p1, p0);
  const len = dir.length();
  const mid = new THREE.Vector3().addVectors(p0, p1).multiplyScalar(0.5);
  const geo = new THREE.CylinderGeometry(
    Math.max(rTop, 0.0015),
    Math.max(rBottom, 0.0015),
    Math.max(len, 0.002),
    radialSegments,
    1,
    false,
  );
  const quat = new THREE.Quaternion().setFromUnitVectors(UP, dir.normalize());
  geo.applyQuaternion(quat);
  geo.translate(mid.x, mid.y, mid.z);
  return geo;
}

function makeTube(
  points: THREE.Vector3[],
  tubularSegments: number,
  radius: number,
  radialSegments = 7,
): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(points);
  return new THREE.TubeGeometry(curve, tubularSegments, radius, radialSegments, false);
}

function makeCastIronBumpTex(): THREE.CanvasTexture | null {
  if (typeof document === "undefined") return null;
  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  ctx.fillStyle = "rgb(128,128,128)";
  ctx.fillRect(0, 0, size, size);

  let seed = 7919;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  // Fine sand-cast iron stipple
  for (let i = 0; i < 4200; i++) {
    const v = 96 + Math.floor(rand() * 64);
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(rand() * size, rand() * size, 2, 2);
  }

  // Subtle vertical rain streaks & aged paint undulations
  for (let i = 0; i < 70; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const w = 1.5 + rand() * 3.5;
    const h = 14 + rand() * 36;
    const v = rand() > 0.5 ? 148 : 108;
    ctx.fillStyle = `rgba(${v},${v},${v},0.35)`;
    ctx.fillRect(x, y, w, h);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 6);
  tex.needsUpdate = true;
  return tex;
}

function buildIronGeo(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];

  // 1. Ground-anchored octagonal footing plinth (y = 0.00 .. 0.095, diam ~0.39 m)
  const plinthBase = new THREE.CylinderGeometry(0.194, 0.198, 0.052, 8);
  plinthBase.rotateY(Math.PI / 8);
  plinthBase.translate(0, 0.026, 0);
  parts.push(plinthBase);

  const plinthStep = new THREE.CylinderGeometry(0.178, 0.191, 0.044, 8);
  plinthStep.rotateY(Math.PI / 8);
  plinthStep.translate(0, 0.073, 0);
  parts.push(plinthStep);

  // 2. Lower torus / cavetto pedestal molding (y = 0.095 .. 0.225)
  parts.push(
    buildSafeLathe(
      [
        [0.178, 0.094],
        [0.181, 0.112],
        [0.176, 0.132],
        [0.161, 0.148],
        [0.164, 0.162],
        [0.152, 0.184],
        [0.149, 0.205],
        [0.155, 0.214],
        [0.146, 0.226],
      ],
      28,
    ),
  );

  // 3. Ornate fluted cast-iron pedestal drum (y = 0.222 .. 0.790)
  parts.push(buildFlutedShaft(0.222, 0.79, 0.145, 0.123, 12, 0.0095, 5));

  // Decorative cast-iron inspection access door on +Z face (y = 0.27 .. 0.67)
  const doorFrame = new THREE.BoxGeometry(0.118, 0.405, 0.024);
  doorFrame.translate(0, 0.47, 0.133);
  parts.push(doorFrame);

  const doorPanel = new THREE.BoxGeometry(0.094, 0.376, 0.014);
  doorPanel.translate(0, 0.47, 0.142);
  parts.push(doorPanel);

  const doorBoss = new THREE.BoxGeometry(0.068, 0.285, 0.008);
  doorBoss.translate(0, 0.47, 0.149);
  parts.push(doorBoss);

  for (const sx of [-1, 1]) {
    for (const sy of [-1, 1]) {
      const hingePin = new THREE.CylinderGeometry(0.0055, 0.0055, 0.012, 8);
      hingePin.rotateX(Math.PI / 2);
      hingePin.translate(sx * 0.047, 0.47 + sy * 0.17, 0.147);
      parts.push(hingePin);
    }
  }

  // 4. Pedestal cornice & bell-shaped transition (y = 0.785 .. 1.145)
  parts.push(
    buildSafeLathe(
      [
        [0.123, 0.782],
        [0.135, 0.794],
        [0.132, 0.806],
        [0.152, 0.822],
        [0.156, 0.838],
        [0.151, 0.854],
        [0.136, 0.868],
        [0.129, 0.895],
        [0.116, 0.935],
        [0.103, 0.985],
        [0.095, 1.028],
        [0.104, 1.045],
        [0.107, 1.062],
        [0.096, 1.084],
        [0.089, 1.106],
        [0.094, 1.124],
        [0.086, 1.145],
      ],
      28,
    ),
  );

  // 8 sculpted acanthus-style ribs hugging the pedestal bell (y = 0.85 .. 1.06)
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI * 2) / 8 + Math.PI / 8;
    const sa = Math.sin(a);
    const ca = Math.cos(a);
    parts.push(
      makeTube(
        [
          new THREE.Vector3(0.144 * sa, 0.852, 0.144 * ca),
          new THREE.Vector3(0.134 * sa, 0.91, 0.134 * ca),
          new THREE.Vector3(0.114 * sa, 0.975, 0.114 * ca),
          new THREE.Vector3(0.106 * sa, 1.042, 0.106 * ca),
          new THREE.Vector3(0.096 * sa, 1.07, 0.096 * ca),
        ],
        8,
        0.011,
        6,
      ),
    );
  }

  // 5. Main fluted tapering column (y = 1.140 .. 2.725)
  parts.push(buildFlutedShaft(1.14, 2.725, 0.085, 0.058, 12, 0.0062, 5));

  // Mid-column ornamental ring (y = 1.90 .. 1.97)
  parts.push(
    buildSafeLathe(
      [
        [0.071, 1.895],
        [0.079, 1.908],
        [0.082, 1.922],
        [0.077, 1.938],
        [0.081, 1.952],
        [0.071, 1.966],
      ],
      24,
    ),
  );

  // 6. Decorative collar near y = 2.80 m (y = 2.720 .. 2.950)
  parts.push(
    buildSafeLathe(
      [
        [0.058, 2.718],
        [0.068, 2.732],
        [0.065, 2.748],
        [0.082, 2.772],
        [0.091, 2.796],
        [0.091, 2.816],
        [0.081, 2.842],
        [0.072, 2.87],
        [0.077, 2.888],
        [0.068, 2.912],
        [0.062, 2.95],
      ],
      24,
    ),
  );

  // Classic Parisian lamplighter's ladder bar at y = 2.80 m (along X, +/-0.34 m)
  const ladderBar = new THREE.CylinderGeometry(0.0115, 0.0115, 0.67, 12);
  ladderBar.rotateZ(Math.PI / 2);
  ladderBar.translate(0, 2.8, 0);
  parts.push(ladderBar);

  for (const side of [-1, 1]) {
    // Stepped collar ring & turned acorn finial at each ladder bar end
    const endSleeve = new THREE.CylinderGeometry(0.0165, 0.0165, 0.022, 12);
    endSleeve.rotateZ(Math.PI / 2);
    endSleeve.translate(side * 0.315, 2.8, 0);
    parts.push(endSleeve);

    const endOrb = new THREE.SphereGeometry(0.021, 12, 10);
    endOrb.scale(1.18, 1, 1);
    endOrb.translate(side * 0.348, 2.8, 0);
    parts.push(endOrb);

    const endTip = new THREE.CylinderGeometry(0.0025, 0.01, 0.024, 10);
    endTip.rotateZ(side * -Math.PI / 2);
    endTip.translate(side * 0.376, 2.8, 0);
    parts.push(endTip);

    // Curved S-scroll cast-iron bracket supporting ladder bar
    parts.push(
      makeTube(
        [
          new THREE.Vector3(side * 0.056, 2.575, 0),
          new THREE.Vector3(side * 0.098, 2.615, 0),
          new THREE.Vector3(side * 0.118, 2.695, 0),
          new THREE.Vector3(side * 0.168, 2.755, 0),
          new THREE.Vector3(side * 0.228, 2.792, 0),
        ],
        12,
        0.0085,
        7,
      ),
    );

    // Inner curl scroll & decorative boss rosette inside bracket
    parts.push(
      makeTube(
        [
          new THREE.Vector3(side * 0.116, 2.685, 0),
          new THREE.Vector3(side * 0.088, 2.725, 0),
          new THREE.Vector3(side * 0.105, 2.756, 0),
          new THREE.Vector3(side * 0.138, 2.742, 0),
        ],
        8,
        0.006,
        6,
      ),
    );

    const rosette = new THREE.SphereGeometry(0.013, 10, 8);
    rosette.scale(1, 1, 0.65);
    rosette.translate(side * 0.115, 2.732, 0);
    parts.push(rosette);
  }

  // 7. Upper fluted neck & flared lantern capital (y = 2.945 .. 3.795)
  parts.push(buildFlutedShaft(2.945, 3.51, 0.061, 0.052, 12, 0.0042, 4));

  // Neck astragal collar at y = 3.24
  parts.push(
    buildSafeLathe(
      [
        [0.056, 3.225],
        [0.065, 3.238],
        [0.065, 3.25],
        [0.056, 3.264],
      ],
      20,
    ),
  );

  // Flared Corinthian/Rambuteau lantern capital (y = 3.505 .. 3.785)
  parts.push(
    buildSafeLathe(
      [
        [0.052, 3.504],
        [0.064, 3.52],
        [0.061, 3.542],
        [0.072, 3.588],
        [0.088, 3.645],
        [0.108, 3.702],
        [0.122, 3.742],
        [0.118, 3.764],
        [0.132, 3.785],
      ],
      24,
    ),
  );

  // 6 ornate radial S-scroll frog-brackets supporting hexagonal lantern corners
  for (let k = 0; k < HEX_SIDES; k++) {
    const a = (k * Math.PI * 2) / HEX_SIDES;
    const sa = Math.sin(a);
    const ca = Math.cos(a);

    parts.push(
      makeTube(
        [
          new THREE.Vector3(0.058 * sa, 3.525, 0.058 * ca),
          new THREE.Vector3(0.098 * sa, 3.57, 0.098 * ca),
          new THREE.Vector3(0.118 * sa, 3.65, 0.118 * ca),
          new THREE.Vector3(0.158 * sa, 3.715, 0.158 * ca),
          new THREE.Vector3(0.154 * sa, 3.788, 0.154 * ca),
        ],
        12,
        0.0085,
        7,
      ),
    );

    const volute = new THREE.SphereGeometry(0.012, 8, 6);
    volute.translate(0.134 * sa, 3.688, 0.134 * ca);
    parts.push(volute);

    // Hanging corner acorn drop pendant under each hexagonal sill corner
    const drop = new THREE.CylinderGeometry(0.011, 0.0025, 0.044, 8);
    drop.translate(0.154 * sa, 3.756, 0.154 * ca);
    parts.push(drop);
  }

  // 8. Hexagonal lantern lower sill & solid floor plate (y = 3.775 .. 3.816)
  parts.push(
    buildHexProfile(
      [
        [0.128, 3.776],
        [0.16, 3.786],
        [0.164, 3.8],
        [0.152, 3.814],
        [0.144, 3.814],
      ],
      false,
    ),
  );

  const lanternFloor = new THREE.CylinderGeometry(0.148, 0.146, 0.016, HEX_SIDES);
  lanternFloor.translate(0, 3.794, 0);
  parts.push(lanternFloor);

  // 9. Six slanted cast-iron corner mullions & upper filigree corner arches (y = 3.80 .. 4.355)
  const rMullionBot = 0.151;
  const rMullionTop = 0.221;
  for (let k = 0; k < HEX_SIDES; k++) {
    const a0 = (k * Math.PI * 2) / HEX_SIDES;
    const a1 = ((k + 1) * Math.PI * 2) / HEX_SIDES;
    const s0 = Math.sin(a0);
    const c0 = Math.cos(a0);
    const s1 = Math.sin(a1);
    const c1 = Math.cos(a1);

    const pBot = new THREE.Vector3(rMullionBot * s0, 3.796, rMullionBot * c0);
    const pTop = new THREE.Vector3(rMullionTop * s0, 4.356, rMullionTop * c0);
    parts.push(makeStrut(pBot, pTop, 0.0085, 0.0095, 6));

    // Upper gothic/Haussmann corner filigree arch along top of each pane
    const pEdgeL = new THREE.Vector3(0.21 * s0, 4.265, 0.21 * c0);
    const pEdgeR = new THREE.Vector3(0.21 * s1, 4.265, 0.21 * c1);
    const pTopL = new THREE.Vector3(0.219 * s0, 4.342, 0.219 * c0);
    const pTopR = new THREE.Vector3(0.219 * s1, 4.342, 0.219 * c1);
    const pMidTop = new THREE.Vector3().lerpVectors(pTopL, pTopR, 0.5);
    const pArchL = new THREE.Vector3()
      .lerpVectors(pEdgeL, pMidTop, 0.45)
      .add(new THREE.Vector3(0, 0.02, 0));
    const pArchR = new THREE.Vector3()
      .lerpVectors(pEdgeR, pMidTop, 0.45)
      .add(new THREE.Vector3(0, 0.02, 0));

    parts.push(makeTube([pEdgeL, pArchL, pMidTop], 6, 0.0042, 5));
    parts.push(makeTube([pEdgeR, pArchR, pMidTop], 6, 0.0042, 5));
  }

  // 10. Hexagonal upper cornice gallery & cresting (y = 4.342 .. 4.435)
  parts.push(
    buildHexProfile(
      [
        [0.214, 4.342],
        [0.228, 4.354],
        [0.244, 4.37],
        [0.246, 4.384],
        [0.232, 4.394],
        [0.224, 4.394],
      ],
      false,
    ),
  );

  // Corner acroteria finials & pierced Parisian gallery cresting points
  for (let k = 0; k < HEX_SIDES; k++) {
    const a0 = (k * Math.PI * 2) / HEX_SIDES;
    const a1 = ((k + 1) * Math.PI * 2) / HEX_SIDES;
    const s0 = Math.sin(a0);
    const c0 = Math.cos(a0);
    const s1 = Math.sin(a1);
    const c1 = Math.cos(a1);

    // Corner acroterion spire
    const cornerFinial = new THREE.CylinderGeometry(0.0022, 0.011, 0.056, 6);
    cornerFinial.translate(0.237 * s0, 4.418, 0.237 * c0);
    parts.push(cornerFinial);

    const cornerBall = new THREE.SphereGeometry(0.009, 8, 6);
    cornerBall.translate(0.237 * s0, 4.402, 0.237 * c0);
    parts.push(cornerBall);

    // 3 decorative cresting spikes along each gallery edge
    for (let m = 1; m <= 3; m++) {
      const t = m / 4;
      const x = 0.236 * (s0 * (1 - t) + s1 * t);
      const z = 0.236 * (c0 * (1 - t) + c1 * t);
      const spike = new THREE.CylinderGeometry(0.0018, 0.0065, 0.032, 4);
      spike.translate(x, 4.406, z);
      parts.push(spike);
    }
  }

  // 11. Curved hexagonal ogee crown roof (y = 4.388 .. 4.532)
  const roofProfile: Array<[number, number]> = [
    [0.226, 4.388],
    [0.205, 4.404],
    [0.175, 4.426],
    [0.142, 4.454],
    [0.112, 4.482],
    [0.084, 4.506],
    [0.06, 4.524],
    [0.052, 4.534],
  ];
  parts.push(buildHexProfile(roofProfile, true));

  // 6 raised cast-iron hip ridges along the roof corners
  for (let k = 0; k < HEX_SIDES; k++) {
    const a = (k * Math.PI * 2) / HEX_SIDES;
    const sa = Math.sin(a);
    const ca = Math.cos(a);
    const ribPts = roofProfile.map(
      ([r, y]) => new THREE.Vector3((r + 0.003) * sa, y, (r + 0.003) * ca),
    );
    parts.push(makeTube(ribPts, 8, 0.006, 5));
  }

  // 12. Pierced cupola vent & stepped Parisian spire finial (y = 4.530 .. 4.655)
  const cupolaCore = new THREE.CylinderGeometry(0.034, 0.038, 0.052, 12);
  cupolaCore.translate(0, 4.556, 0);
  parts.push(cupolaCore);

  for (let k = 0; k < HEX_SIDES; k++) {
    const a = (k * Math.PI * 2) / HEX_SIDES;
    const strut = new THREE.CylinderGeometry(0.0045, 0.005, 0.05, 6);
    strut.translate(0.048 * Math.sin(a), 4.556, 0.048 * Math.cos(a));
    parts.push(strut);
  }

  // Overhanging cupola cap & finial spire to y = 4.655 m
  parts.push(
    buildSafeLathe(
      [
        [0.052, 4.572],
        [0.072, 4.576],
        [0.07, 4.586],
        [0.044, 4.594],
        [0.022, 4.602],
        [0.024, 4.614],
        [0.015, 4.624],
        [0.009, 4.636],
        [0.0022, 4.655],
      ],
      16,
    ),
  );

  // Solid underside closure disc for finial tip & roof ceiling
  const roofCeiling = new THREE.CylinderGeometry(0.18, 0.18, 0.012, HEX_SIDES);
  roofCeiling.translate(0, 4.358, 0);
  parts.push(roofCeiling);

  return mergeParts(parts);
}

function buildBrassGeo(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];

  // Internal vertical gas/electric brass riser stem & burner socket (y = 3.80 .. 3.97)
  parts.push(
    buildSafeLathe(
      [
        [0.034, 3.8],
        [0.032, 3.816],
        [0.014, 3.828],
        [0.012, 3.918],
        [0.024, 3.932],
        [0.026, 3.952],
        [0.021, 3.97],
      ],
      16,
    ),
  );

  // Brass hex nut near socket base
  const hexNut = new THREE.CylinderGeometry(0.021, 0.021, 0.016, 6);
  hexNut.translate(0, 3.844, 0);
  parts.push(hexNut);

  // Shallow conical upper inner reflector under the lantern roof (y = 4.29 .. 4.35)
  parts.push(
    buildSafeLathe(
      [
        [0.168, 4.336],
        [0.172, 4.342],
        [0.11, 4.324],
        [0.042, 4.302],
        [0.032, 4.292],
        [0.032, 4.348],
        [0.168, 4.348],
      ],
      18,
    ),
  );

  // Access door brass keyhole escutcheon plate on pedestal (+Z)
  const escutcheon = new THREE.CylinderGeometry(0.011, 0.011, 0.006, 10);
  escutcheon.rotateX(Math.PI / 2);
  escutcheon.translate(0.034, 0.47, 0.153);
  parts.push(escutcheon);

  return mergeParts(parts);
}

function buildBulbGeo(): THREE.BufferGeometry {
  // Classic vertical elongated Parisian gas mantle / vintage vertical bulb (y = 3.968 .. 4.242)
  const mantle = buildSafeLathe(
    [
      [0.016, 3.968],
      [0.02, 3.982],
      [0.03, 4.006],
      [0.036, 4.04],
      [0.038, 4.088],
      [0.037, 4.142],
      [0.034, 4.185],
      [0.026, 4.215],
      [0.014, 4.234],
      [0.0025, 4.242],
    ],
    20,
  );
  return sanitizeGeometry(mantle);
}

function buildGlassGeo(): THREE.BufferGeometry {
  // Hexagonal tapered lantern panes spanning y = 3.80 .. 4.35
  // Diameter ~0.30 m at bottom (r = 0.148), ~0.44 m at top (r = 0.218)
  const panes = buildHexProfile(
    [
      [0.148, 3.8],
      [0.218, 4.35],
    ],
    true,
  );
  return sanitizeGeometry(panes);
}

export function ParisLamp(props: ThreeElements["group"]) {
  const assets = useMemo(() => {
    const ironGeo = buildIronGeo();
    const brassGeo = buildBrassGeo();
    const bulbGeo = buildBulbGeo();
    const glassGeo = buildGlassGeo();

    const ironBumpTex = makeCastIronBumpTex();

    const ironMat = new THREE.MeshStandardMaterial({
      color: "#1f2a24",
      roughness: 0.45,
      metalness: 0.38,
      bumpMap: ironBumpTex ?? undefined,
      bumpScale: 0.0022,
    });

    const brassMat = new THREE.MeshStandardMaterial({
      color: "#8f7748",
      roughness: 0.36,
      metalness: 0.78,
    });

    const bulbMat = new THREE.MeshStandardMaterial({
      color: "#fff5dc",
      emissive: new THREE.Color("#ffe3b0"),
      emissiveIntensity: 6,
      roughness: 0.2,
      metalness: 0.0,
      toneMapped: true,
    });

    const glassMat = new THREE.MeshStandardMaterial({
      color: "#ffd9a0",
      emissive: new THREE.Color("#ffb35c"),
      emissiveIntensity: 2.2,
      transparent: true,
      opacity: 0.85,
      roughness: 0.15,
      metalness: 0.05,
      depthWrite: false,
    });

    return {
      geos: [ironGeo, brassGeo, bulbGeo, glassGeo],
      mats: [ironMat, brassMat, bulbMat, glassMat],
      textures: ironBumpTex ? [ironBumpTex] : [],
      ironGeo,
      brassGeo,
      bulbGeo,
      glassGeo,
      ironMat,
      brassMat,
      bulbMat,
      glassMat,
    };
  }, []);

  useEffect(() => {
    return () => {
      for (const g of assets.geos) g.dispose();
      for (const m of assets.mats) m.dispose();
      for (const t of assets.textures) t.dispose();
    };
  }, [assets]);

  return (
    <group {...props}>
      <mesh
        geometry={assets.ironGeo}
        material={assets.ironMat}
        castShadow
        receiveShadow
      />
      <mesh
        geometry={assets.brassGeo}
        material={assets.brassMat}
        castShadow
        receiveShadow
      />
      <mesh
        name="lamp-bulb"
        geometry={assets.bulbGeo}
        material={assets.bulbMat}
      />
      <mesh
        name="lamp-glass"
        geometry={assets.glassGeo}
        material={assets.glassMat}
      />
    </group>
  );
}
