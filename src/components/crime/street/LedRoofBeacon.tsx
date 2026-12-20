/* Gyrophare LED magnétique de toit : couronne de 12 LED (led-0 … led-11) (modèle conçu avec Gemini) */
import { useEffect, useMemo } from "react";
import * as THREE from "three";
import type { ThreeElements } from "@react-three/fiber";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function createSeededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (1664525 * state + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function mergePreparedGeometries(
  geometries: THREE.BufferGeometry[],
): THREE.BufferGeometry {
  const prepared: THREE.BufferGeometry[] = [];

  for (const raw of geometries) {
    const geom = raw.index ? raw.toNonIndexed() : raw.clone();
    if (!geom.getAttribute("normal")) {
      geom.computeVertexNormals();
    }
    if (!geom.getAttribute("uv")) {
      const count = geom.getAttribute("position").count;
      geom.setAttribute(
        "uv",
        new THREE.BufferAttribute(new Float32Array(count * 2), 2),
      );
    }
    for (const key of Object.keys(geom.attributes)) {
      if (key !== "position" && key !== "normal" && key !== "uv") {
        geom.deleteAttribute(key);
      }
    }
    prepared.push(geom);
    raw.dispose();
  }

  const merged = mergeGeometries(prepared, false);
  for (const geom of prepared) {
    geom.dispose();
  }
  if (!merged) {
    throw new Error("Failed to merge procedural beacon geometries.");
  }
  return merged;
}

function pushQuad(
  positions: number[],
  uvs: number[],
  a: readonly [number, number, number],
  b: readonly [number, number, number],
  c: readonly [number, number, number],
  d: readonly [number, number, number],
): void {
  positions.push(
    a[0], a[1], a[2],
    b[0], b[1], b[2],
    c[0], c[1], c[2],
    a[0], a[1], a[2],
    c[0], c[1], c[2],
    d[0], d[1], d[2],
  );
  uvs.push(
    0, 0,
    1, 0,
    1, 1,
    0, 0,
    1, 1,
    0, 1,
  );
}

function createLoftedRectShell(
  stations: ReadonlyArray<readonly [number, number, number]>,
  capFront: boolean,
  capBack: boolean,
): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];

  const ringCorners = (
    x: number,
    hw: number,
    hh: number,
  ): [
    [number, number, number],
    [number, number, number],
    [number, number, number],
    [number, number, number],
  ] => [
    [x, hh, hw],
    [x, -hh, hw],
    [x, -hh, -hw],
    [x, hh, -hw],
  ];

  for (let s = 0; s < stations.length - 1; s++) {
    const [x0, hw0, hh0] = stations[s];
    const [x1, hw1, hh1] = stations[s + 1];
    const r0 = ringCorners(x0, hw0, hh0);
    const r1 = ringCorners(x1, hw1, hh1);

    for (let i = 0; i < 4; i++) {
      const next = (i + 1) % 4;
      pushQuad(positions, uvs, r0[i], r1[i], r1[next], r0[next]);
    }
  }

  if (capFront) {
    const [xf, hwf, hhf] = stations[0];
    const rf = ringCorners(xf, hwf, hhf);
    pushQuad(positions, uvs, rf[0], rf[1], rf[2], rf[3]);
  }

  if (capBack) {
    const [xb, hwb, hhb] = stations[stations.length - 1];
    const rb = ringCorners(xb, hwb, hhb);
    pushQuad(positions, uvs, rb[0], rb[3], rb[2], rb[1]);
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geom.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geom.computeVertexNormals();
  return geom;
}

function createReflectorCupGeometry(): THREE.BufferGeometry {
  const stations: ReadonlyArray<readonly [number, number, number]> = [
    [0.0, 0.0044, 0.0056],
    [0.005, 0.0076, 0.0088],
    [0.0132, 0.0103, 0.0114],
    [0.0137, 0.0109, 0.012],
    [0.0137, 0.0116, 0.0126],
    [0.0, 0.0061, 0.0074],
    [-0.0008, 0.0061, 0.0074],
  ];
  return createLoftedRectShell(stations, true, true);
}

function createLedEmitterGeometry(): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];

  const stations: ReadonlyArray<readonly [number, number, number]> = [
    [-0.0012, 0.0033, 0.0046],
    [0.0005, 0.0033, 0.0046],
    [0.0012, 0.0028, 0.0041],
  ];

  const ringCorners = (
    x: number,
    hw: number,
    hh: number,
  ): [
    [number, number, number],
    [number, number, number],
    [number, number, number],
    [number, number, number],
  ] => [
    [x, hh, hw],
    [x, -hh, hw],
    [x, -hh, -hw],
    [x, hh, -hw],
  ];

  for (let s = 0; s < stations.length - 1; s++) {
    const [x0, hw0, hh0] = stations[s];
    const [x1, hw1, hh1] = stations[s + 1];
    const r0 = ringCorners(x0, hw0, hh0);
    const r1 = ringCorners(x1, hw1, hh1);
    for (let i = 0; i < 4; i++) {
      const next = (i + 1) % 4;
      pushQuad(positions, uvs, r0[i], r0[next], r1[next], r1[i]);
    }
  }

  const [xf, hwf, hhf] = stations[stations.length - 1];
  const rf = ringCorners(xf, hwf, hhf);
  pushQuad(positions, uvs, rf[0], rf[1], rf[2], rf[3]);

  const [xb, hwb, hhb] = stations[0];
  const rb = ringCorners(xb, hwb, hhb);
  pushQuad(positions, uvs, rb[0], rb[3], rb[2], rb[1]);

  const geom = new THREE.BufferGeometry();
  geom.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geom.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geom.computeVertexNormals();
  return geom;
}

function createRibbedDomeGeometry(): THREE.BufferGeometry {
  const profile: ReadonlyArray<readonly [number, number]> = [
    [0.072, 0.0352],
    [0.0722, 0.0374],
    [0.0712, 0.0392],
    [0.0706, 0.042],
    [0.0695, 0.0475],
    [0.0683, 0.053],
    [0.0671, 0.0585],
    [0.0659, 0.064],
    [0.065, 0.0675],
    [0.0638, 0.0705],
    [0.0616, 0.0734],
    [0.0582, 0.0762],
    [0.0535, 0.0786],
    [0.0475, 0.0807],
    [0.04, 0.0823],
    [0.0315, 0.0835],
    [0.022, 0.0843],
    [0.0115, 0.0848],
    [0.0, 0.085],
  ];

  const ribCount = 48;
  const radialSegs = ribCount * 4;
  const ringCount = profile.length;
  const vertCount = ringCount * (radialSegs + 1);

  const positions = new Float32Array(vertCount * 3);
  const uvs = new Float32Array(vertCount * 2);
  const indices: number[] = [];

  for (let i = 0; i < ringCount; i++) {
    const [baseR, baseY] = profile[i];
    const ribEnv =
      smoothstep(0.0388, 0.0425, baseY) *
      (1 - smoothstep(0.0655, 0.0715, baseY));
    const topRingRipple =
      baseY > 0.0785 && baseR > 0.008 && baseR < 0.048
        ? Math.sin(baseR * 340) * 0.00014
        : 0;
    const v = i / (ringCount - 1);

    for (let j = 0; j <= radialSegs; j++) {
      const u = j / radialSegs;
      const angle = u * Math.PI * 2;
      const ribOffset = ribEnv * 0.00052 * Math.cos(ribCount * angle);
      const r = Math.max(0, baseR + ribOffset);
      const y = baseY + topRingRipple;

      const idx = i * (radialSegs + 1) + j;
      positions[idx * 3] = r * Math.cos(angle);
      positions[idx * 3 + 1] = y;
      positions[idx * 3 + 2] = -r * Math.sin(angle);

      uvs[idx * 2] = u;
      uvs[idx * 2 + 1] = v;
    }
  }

  for (let i = 0; i < ringCount - 1; i++) {
    for (let j = 0; j < radialSegs; j++) {
      const v00 = i * (radialSegs + 1) + j;
      const v01 = v00 + 1;
      const v10 = (i + 1) * (radialSegs + 1) + j;
      const v11 = v10 + 1;

      indices.push(v00, v01, v11);
      indices.push(v00, v11, v10);
    }
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geom.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));
  geom.setIndex(indices);
  geom.computeVertexNormals();

  const normalAttr = geom.getAttribute("normal") as THREE.BufferAttribute;
  for (let i = 0; i < ringCount - 1; i++) {
    const startIdx = i * (radialSegs + 1);
    const endIdx = startIdx + radialSegs;
    const nx = (normalAttr.getX(startIdx) + normalAttr.getX(endIdx)) * 0.5;
    const ny = (normalAttr.getY(startIdx) + normalAttr.getY(endIdx)) * 0.5;
    const nz = (normalAttr.getZ(startIdx) + normalAttr.getZ(endIdx)) * 0.5;
    const len = Math.hypot(nx, ny, nz) || 1;
    normalAttr.setXYZ(startIdx, nx / len, ny / len, nz / len);
    normalAttr.setXYZ(endIdx, nx / len, ny / len, nz / len);
  }

  const apexStart = (ringCount - 1) * (radialSegs + 1);
  for (let j = 0; j <= radialSegs; j++) {
    normalAttr.setXYZ(apexStart + j, 0, 1, 0);
  }
  normalAttr.needsUpdate = true;

  return geom;
}

class CoiledCableCurve extends THREE.Curve<THREE.Vector3> {
  constructor() {
    super()
  }
  override getPoint(t: number, optionalTarget = new THREE.Vector3()): THREE.Vector3 {
    const zEnd = Math.sin(Math.PI * 1.1) * 0.013;

    if (t < 0.08) {
      const s = t / 0.08;
      const x = -0.091 - s * 0.021;
      const y = 0.0108 + smoothstep(0, 1, s) * 0.0011;
      return optionalTarget.set(x, y, 0);
    }

    if (t <= 0.94) {
      const u = (t - 0.08) / 0.86;
      const turns = 12;
      const env = smoothstep(0, 0.07, u) * (1 - smoothstep(0.93, 1, u));
      const cx = -0.112 - u * 0.2;
      const cz = Math.sin(u * Math.PI * 1.1) * 0.013;
      const cy = 0.0119;
      const coilR = 0.0092 * env;
      const theta = u * turns * Math.PI * 2;

      const x = cx + Math.sin(theta) * 0.0011 * env;
      const y = cy - Math.cos(theta) * coilR;
      const z = cz + Math.sin(theta) * coilR;
      return optionalTarget.set(x, y, z);
    }

    const s = (t - 0.94) / 0.06;
    const x = -0.312 - s * 0.014;
    const y = 0.0119 - smoothstep(0, 1, s) * 0.0085;
    const z = zEnd - s * 0.002;
    return optionalTarget.set(x, y, z);
  }
}

function createRubberRoughnessTexture(): THREE.CanvasTexture | null {
  if (typeof document === "undefined") {
    return null;
  }
  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    return null;
  }

  const rand = createSeededRandom(4217);
  ctx.fillStyle = "rgb(172,172,172)";
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 6000; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 0.6 + rand() * 1.5;
    const v = Math.floor(145 + rand() * 55);
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(x, y, r, r);
  }

  for (let i = 0; i < 42; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const rad = 4 + rand() * 14;
    const grad = ctx.createRadialGradient(x, y, 0, x, y, rad);
    grad.addColorStop(0, "rgba(75,75,75,0.45)");
    grad.addColorStop(1, "rgba(172,172,172,0)");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, y, rad, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 3);
  tex.colorSpace = THREE.NoColorSpace;
  return tex;
}

function createAluBumpTexture(): THREE.CanvasTexture | null {
  if (typeof document === "undefined") {
    return null;
  }
  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    return null;
  }

  const rand = createSeededRandom(9013);
  ctx.fillStyle = "rgb(128,128,128)";
  ctx.fillRect(0, 0, size, size);

  for (let y = 0; y < size; y++) {
    const streak = Math.floor(118 + rand() * 20);
    ctx.fillStyle = `rgba(${streak},${streak},${streak},0.55)`;
    ctx.fillRect(0, y, size, 1);
  }

  for (let i = 0; i < 3200; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const v = Math.floor(105 + rand() * 46);
    ctx.fillStyle = `rgba(${v},${v},${v},0.35)`;
    ctx.fillRect(x, y, 1.5, 1.5);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 2);
  tex.colorSpace = THREE.NoColorSpace;
  return tex;
}

function createDomeRainBumpTexture(): THREE.CanvasTexture | null {
  if (typeof document === "undefined") {
    return null;
  }
  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    return null;
  }

  const rand = createSeededRandom(7331);
  ctx.fillStyle = "rgb(128,128,128)";
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 160; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 1.2 + rand() * 3.4;
    const grad = ctx.createRadialGradient(x, y, 0, x, y, r);
    grad.addColorStop(0, "rgba(225,225,225,0.65)");
    grad.addColorStop(0.7, "rgba(165,165,165,0.3)");
    grad.addColorStop(1, "rgba(128,128,128,0)");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 2);
  tex.colorSpace = THREE.NoColorSpace;
  return tex;
}

const LED_COUNT = 12;
const LED_RING_Y = 0.0525;
const LED_EMITTER_RADIUS = 0.0421;
const REFLECTOR_INNER_RADIUS = 0.0408;

export function LedRoofBeacon(props: ThreeElements["group"]) {
  const resources = useMemo(() => {
    const textures: THREE.Texture[] = [];

    const rubberRoughnessTex = createRubberRoughnessTexture();
    if (rubberRoughnessTex) textures.push(rubberRoughnessTex);

    const aluBumpTex = createAluBumpTexture();
    if (aluBumpTex) textures.push(aluBumpTex);

    const domeBumpTex = createDomeRainBumpTexture();
    if (domeBumpTex) textures.push(domeBumpTex);

    // 1. Black rubber magnetic base with skirt, O-ring seal, and cable grommet
    const rubberParts: THREE.BufferGeometry[] = [];
    const baseSkirtPoints = [
      new THREE.Vector2(0.055, 0.0012),
      new THREE.Vector2(0.0615, 0.0012),
      new THREE.Vector2(0.063, 0.0),
      new THREE.Vector2(0.0788, 0.0),
      new THREE.Vector2(0.08, 0.0012),
      new THREE.Vector2(0.08, 0.0034),
      new THREE.Vector2(0.0784, 0.0068),
      new THREE.Vector2(0.0772, 0.0094),
      new THREE.Vector2(0.0778, 0.0112),
      new THREE.Vector2(0.0764, 0.0138),
      new THREE.Vector2(0.0742, 0.0164),
      new THREE.Vector2(0.0712, 0.0172),
      new THREE.Vector2(0.0695, 0.0155),
    ];
    rubberParts.push(new THREE.LatheGeometry(baseSkirtPoints, 64));

    const domeGasket = new THREE.TorusGeometry(0.0717, 0.00125, 12, 64);
    domeGasket.rotateX(Math.PI / 2);
    domeGasket.translate(0, 0.0356, 0);
    rubberParts.push(domeGasket);

    const grommetBoss = new THREE.CylinderGeometry(0.0074, 0.0086, 0.009, 16);
    grommetBoss.rotateZ(Math.PI / 2);
    grommetBoss.translate(-0.0775, 0.0108, 0);
    rubberParts.push(grommetBoss);

    const bootProfile = [
      new THREE.Vector2(0.007, 0.0),
      new THREE.Vector2(0.0068, 0.003),
      new THREE.Vector2(0.0056, 0.0035),
      new THREE.Vector2(0.0062, 0.0055),
      new THREE.Vector2(0.005, 0.0062),
      new THREE.Vector2(0.0055, 0.0085),
      new THREE.Vector2(0.0044, 0.0092),
      new THREE.Vector2(0.0048, 0.0115),
      new THREE.Vector2(0.0037, 0.0124),
      new THREE.Vector2(0.0036, 0.0145),
      new THREE.Vector2(0.0024, 0.0148),
    ];
    const strainBoot = new THREE.LatheGeometry(bootProfile, 16);
    strainBoot.rotateZ(Math.PI / 2);
    strainBoot.translate(-0.0795, 0.0108, 0);
    rubberParts.push(strainBoot);

    const rubberGeometry = mergePreparedGeometries(rubberParts);

    // 2. Dark grey aluminium heat-sink body with fins & internal heatsink turret
    const aluParts: THREE.BufferGeometry[] = [];
    const heatsinkProfile = [
      new THREE.Vector2(0.0708, 0.0156),
      new THREE.Vector2(0.0736, 0.0168),
      new THREE.Vector2(0.0744, 0.0185),
      new THREE.Vector2(0.0738, 0.0198),
      new THREE.Vector2(0.0686, 0.0202),
      new THREE.Vector2(0.0686, 0.0252),
      new THREE.Vector2(0.0712, 0.0256),
      new THREE.Vector2(0.0712, 0.0268),
      new THREE.Vector2(0.0686, 0.0272),
      new THREE.Vector2(0.0686, 0.032),
      new THREE.Vector2(0.0742, 0.0325),
      new THREE.Vector2(0.0745, 0.0346),
      new THREE.Vector2(0.0725, 0.0361),
      new THREE.Vector2(0.0695, 0.0361),
      new THREE.Vector2(0.0685, 0.0355),
      new THREE.Vector2(0.0, 0.0355),
    ];
    aluParts.push(new THREE.LatheGeometry(heatsinkProfile, 64));

    const finCount = 48;
    for (let i = 0; i < finCount; i++) {
      const angle = (i / finCount) * Math.PI * 2;
      const fin = new THREE.BoxGeometry(0.0072, 0.0124, 0.0021);
      fin.translate(0.0712, 0.0261, 0);
      fin.rotateY(angle);
      aluParts.push(fin);
    }

    const screwBossCount = 6;
    for (let i = 0; i < screwBossCount; i++) {
      const angle = ((i * 60 + 30) * Math.PI) / 180;
      const boss = new THREE.CylinderGeometry(0.0032, 0.0036, 0.0042, 12);
      boss.translate(
        0.0724 * Math.cos(angle),
        0.0341,
        -0.0724 * Math.sin(angle),
      );
      aluParts.push(boss);
    }

    const centralTurret = new THREE.CylinderGeometry(0.0398, 0.0412, 0.0325, 12);
    centralTurret.rotateY(Math.PI / 12);
    centralTurret.translate(0, 0.0518, 0);
    aluParts.push(centralTurret);

    const turretCapProfile = [
      new THREE.Vector2(0.0432, 0.0672),
      new THREE.Vector2(0.0432, 0.069),
      new THREE.Vector2(0.0415, 0.0698),
      new THREE.Vector2(0.0375, 0.0702),
      new THREE.Vector2(0.0362, 0.0716),
      new THREE.Vector2(0.014, 0.0718),
      new THREE.Vector2(0.0125, 0.0708),
      new THREE.Vector2(0.0, 0.0708),
    ];
    aluParts.push(new THREE.LatheGeometry(turretCapProfile, 36));

    for (let i = 0; i < 4; i++) {
      const angle = (i * Math.PI) / 4;
      const topFin = new THREE.BoxGeometry(0.022, 0.0016, 0.0024);
      topFin.rotateY(angle);
      topFin.translate(0, 0.0718, 0);
      aluParts.push(topFin);
    }

    const heatsinkGeometry = mergePreparedGeometries(aluParts);

    // 3. Stainless steel hardware & underside magnetic steel disc
    const steelParts: THREE.BufferGeometry[] = [];
    const magnetPlate = new THREE.CylinderGeometry(0.055, 0.055, 0.0012, 48);
    magnetPlate.translate(0, 0.0008, 0);
    steelParts.push(magnetPlate);

    for (let i = 0; i < screwBossCount; i++) {
      const angle = ((i * 60 + 30) * Math.PI) / 180;
      const screw = new THREE.CylinderGeometry(0.0021, 0.0021, 0.0018, 12);
      screw.translate(
        0.0724 * Math.cos(angle),
        0.0366,
        -0.0724 * Math.sin(angle),
      );
      steelParts.push(screw);
    }

    for (let i = 0; i < 3; i++) {
      const angle = (i * Math.PI * 2) / 3;
      const capScrew = new THREE.CylinderGeometry(0.0022, 0.0022, 0.0014, 10);
      capScrew.translate(
        0.026 * Math.cos(angle),
        0.0721,
        -0.026 * Math.sin(angle),
      );
      steelParts.push(capScrew);
    }

    const steelGeometry = mergePreparedGeometries(steelParts);

    // 4. Internal driver PCB, SMD components, and LED module backing mounts
    const pcbParts: THREE.BufferGeometry[] = [];
    const pcbDisc = new THREE.CylinderGeometry(0.0642, 0.0642, 0.0018, 48);
    pcbDisc.translate(0, 0.0366, 0);
    pcbParts.push(pcbDisc);

    for (let i = 0; i < LED_COUNT; i++) {
      const theta = (i * Math.PI) / 6;
      const backing = new THREE.BoxGeometry(0.0022, 0.0172, 0.0148);
      backing.translate(0.0398, LED_RING_Y, 0);
      backing.rotateY(theta);
      pcbParts.push(backing);

      const smdAngle = theta + Math.PI / 12;
      if (i % 3 === 0) {
        const cap = new THREE.CylinderGeometry(0.0031, 0.0031, 0.0052, 12);
        cap.translate(
          0.058 * Math.cos(smdAngle),
          0.04,
          -0.058 * Math.sin(smdAngle),
        );
        pcbParts.push(cap);
      } else {
        const ic = new THREE.BoxGeometry(0.0055, 0.002, 0.0065);
        ic.rotateY(smdAngle);
        ic.translate(
          0.0575 * Math.cos(smdAngle),
          0.0385,
          -0.0575 * Math.sin(smdAngle),
        );
        pcbParts.push(ic);
      }
    }

    const pcbGeometry = mergePreparedGeometries(pcbParts);

    // 5. Ring of 12 silver reflector cups merged into a single draw call
    const reflectorParts: THREE.BufferGeometry[] = [];
    for (let k = 0; k < LED_COUNT; k++) {
      const theta = (k * Math.PI) / 6;
      const cup = createReflectorCupGeometry();
      cup.translate(REFLECTOR_INNER_RADIUS, LED_RING_Y, 0);
      cup.rotateY(theta);
      reflectorParts.push(cup);
    }
    const reflectorGeometry = mergePreparedGeometries(reflectorParts);

    // 6. Coiled black power cable leaving the base towards -x (~0.25 m)
    const cableCurve = new CoiledCableCurve();
    const cableTube = new THREE.TubeGeometry(cableCurve, 220, 0.0023, 8, false);
    const cableEndPoint = cableCurve.getPoint(1);
    const cableEndCap = new THREE.SphereGeometry(0.0023, 8, 6);
    cableEndCap.translate(cableEndPoint.x, cableEndPoint.y, cableEndPoint.z);
    const cableGeometry = mergePreparedGeometries([cableTube, cableEndCap]);

    // 7. Shared geometry for the 12 individual LED emitter meshes
    const ledGeometry = createLedEmitterGeometry();

    // 8. Clear blue polycarbonate dome with subtle vertical facet ribs
    const domeGeometry = createRibbedDomeGeometry();

    // Materials (MeshStandardMaterial only)
    const rubberMaterial = new THREE.MeshStandardMaterial({
      color: "#15171b",
      roughness: 0.72,
      roughnessMap: rubberRoughnessTex,
      metalness: 0.04,
    });

    const heatsinkMaterial = new THREE.MeshStandardMaterial({
      color: "#2b3038",
      roughness: 0.34,
      metalness: 0.78,
      bumpMap: aluBumpTex,
      bumpScale: 0.00025,
    });

    const steelMaterial = new THREE.MeshStandardMaterial({
      color: "#bcc5d1",
      roughness: 0.24,
      metalness: 0.88,
    });

    const pcbMaterial = new THREE.MeshStandardMaterial({
      color: "#161d23",
      roughness: 0.62,
      metalness: 0.16,
    });

    const reflectorMaterial = new THREE.MeshStandardMaterial({
      color: "#e4eaf2",
      roughness: 0.14,
      metalness: 0.94,
    });

    const cableMaterial = new THREE.MeshStandardMaterial({
      color: "#101216",
      roughness: 0.34,
      metalness: 0.08,
    });

    const domeMaterial = new THREE.MeshStandardMaterial({
      color: "#092566",
      roughness: 0.15,
      metalness: 0.12,
      emissive: new THREE.Color("#1f6bff"),
      emissiveIntensity: 0.15,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
      bumpMap: domeBumpTex,
      bumpScale: 0.0003,
    });

    const ledMaterials: THREE.MeshStandardMaterial[] = [];
    const ledPlacements: Array<{
      name: string;
      position: [number, number, number];
      rotation: [number, number, number];
    }> = [];

    for (let k = 0; k < LED_COUNT; k++) {
      const theta = (k * Math.PI) / 6;
      ledMaterials.push(
        new THREE.MeshStandardMaterial({
          color: "#c8dcff",
          roughness: 0.22,
          metalness: 0.05,
          emissive: new THREE.Color("#2a6dff"),
          emissiveIntensity: 0,
        }),
      );
      ledPlacements.push({
        name: `led-${k}`,
        position: [
          LED_EMITTER_RADIUS * Math.cos(theta),
          LED_RING_Y,
          -LED_EMITTER_RADIUS * Math.sin(theta),
        ],
        rotation: [0, theta, 0],
      });
    }

    const geometries: THREE.BufferGeometry[] = [
      rubberGeometry,
      heatsinkGeometry,
      steelGeometry,
      pcbGeometry,
      reflectorGeometry,
      cableGeometry,
      ledGeometry,
      domeGeometry,
    ];

    const materials: THREE.Material[] = [
      rubberMaterial,
      heatsinkMaterial,
      steelMaterial,
      pcbMaterial,
      reflectorMaterial,
      cableMaterial,
      domeMaterial,
      ...ledMaterials,
    ];

    return {
      rubberGeometry,
      heatsinkGeometry,
      steelGeometry,
      pcbGeometry,
      reflectorGeometry,
      cableGeometry,
      ledGeometry,
      domeGeometry,
      rubberMaterial,
      heatsinkMaterial,
      steelMaterial,
      pcbMaterial,
      reflectorMaterial,
      cableMaterial,
      domeMaterial,
      ledMaterials,
      ledPlacements,
      disposables: {
        geometries,
        materials,
        textures,
      },
    };
  }, []);

  useEffect(() => {
    return () => {
      for (const geom of resources.disposables.geometries) {
        geom.dispose();
      }
      for (const mat of resources.disposables.materials) {
        mat.dispose();
      }
      for (const tex of resources.disposables.textures) {
        tex.dispose();
      }
    };
  }, [resources]);

  return (
    <group {...props}>
      <mesh
        geometry={resources.rubberGeometry}
        material={resources.rubberMaterial}
        castShadow
        receiveShadow
      />
      <mesh
        geometry={resources.heatsinkGeometry}
        material={resources.heatsinkMaterial}
        castShadow
        receiveShadow
      />
      <mesh
        geometry={resources.steelGeometry}
        material={resources.steelMaterial}
        castShadow
        receiveShadow
      />
      <mesh
        geometry={resources.pcbGeometry}
        material={resources.pcbMaterial}
        castShadow
        receiveShadow
      />
      <mesh
        geometry={resources.reflectorGeometry}
        material={resources.reflectorMaterial}
        castShadow
        receiveShadow
      />
      <mesh
        geometry={resources.cableGeometry}
        material={resources.cableMaterial}
        castShadow
        receiveShadow
      />
      {resources.ledPlacements.map((led, index) => (
        <mesh
          key={led.name}
          name={led.name}
          position={led.position}
          rotation={led.rotation}
          geometry={resources.ledGeometry}
          material={resources.ledMaterials[index]}
          castShadow
        />
      ))}
      <mesh
        geometry={resources.domeGeometry}
        material={resources.domeMaterial}
        castShadow={false}
      />
    </group>
  );
}
