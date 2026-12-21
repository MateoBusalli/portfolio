/* Accessoires de bureau d'un enqueteur DCPJ (lampe articulee, ordinateur portable DFIR,
   fichier a fiches, tasse a cafe et aureoles, pot a crayons, telephone fixe, piles de dossiers,
   loupe, sachets scelles, carnet de notes, polaroids et post-its). Geometries fusionnees par materiau. */
import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { useI18n } from "@/context/i18n";

/** langue des textures (textes peints sur les modèles), fixée avant de les dessiner */
let LANG: "fr" | "en" = "fr";
const T = (fr: string, en: string) => (LANG === "en" ? en : fr);
import type { ThreeElements } from "@react-three/fiber";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

/* Lumière du plan de travail (invisible : la lampe visible est celle du diorama,
   reprise en grand, voir BigDesk) : au-dessus, en arrière du dossier. */
export const LAMP_AIM: [number, number, number] = [0.02, 0.0, 0.0];
export const LAMP_BULB: [number, number, number] = [0.7, 0.56, -0.15];

type MatKey =
  | "darkMetal" | "enamelGreen" | "brass" | "brushedSteel" | "darkPlastic" | "ceramic"
  | "bulbEmissive" | "laptopScreen" | "paperAtlas" | "polaroidAtlas" | "redTag" | "clearPlastic" | "stainDecal";
type LayerKey = "tall" | "flat";
type Buckets = Record<LayerKey, Record<MatKey, THREE.BufferGeometry[]>>;
type PushFn = (mat: MatKey, geo: THREE.BufferGeometry) => void;

const ALL_MAT_KEYS: readonly MatKey[] = [
  "darkMetal", "enamelGreen", "brass", "brushedSteel", "darkPlastic", "ceramic",
  "bulbEmissive", "laptopScreen", "paperAtlas", "polaroidAtlas", "redTag", "clearPlastic", "stainDecal",
];

function makeBuckets(): Buckets {
  const init = (): Record<MatKey, THREE.BufferGeometry[]> => ({
    darkMetal: [], enamelGreen: [], brass: [], brushedSteel: [], darkPlastic: [], ceramic: [],
    bulbEmissive: [], laptopScreen: [], paperAtlas: [], polaroidAtlas: [], redTag: [], clearPlastic: [], stainDecal: [],
  });
  return { tall: init(), flat: init() };
}

function makeRand(seedInit: number): () => number {
  let state = seedInit >>> 0;
  return () => { state = (Math.imul(1664525, state) + 1013904223) >>> 0; return state / 0x100000000; };
}

function makeCanvas(w: number, h: number): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D | null } {
  const canvas = document.createElement("canvas");
  canvas.width = w; canvas.height = h;
  return { canvas, ctx: canvas.getContext("2d") };
}

function toTex(canvas: HTMLCanvasElement, srgb: boolean, repeat = false): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  if (repeat) { tex.wrapS = THREE.RepeatWrapping; tex.wrapT = THREE.RepeatWrapping; }
  tex.anisotropy = 4; tex.needsUpdate = true;
  return tex;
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
  if (!merged) throw new Error("Failed to merge DeskProps geometries");
  return sanitizeGeo(merged);
}

/* Maps [0,1] UV into a pixel rectangle on a canvas texture (flipY = true) */
function remapAtlas(geo: THREE.BufferGeometry, px: number, py: number, pw: number, ph: number, tw = 1024, th = 1024): THREE.BufferGeometry {
  const uv = geo.getAttribute("uv");
  if (!uv) return geo;
  const u0 = px / tw, u1 = (px + pw) / tw, v0 = 1 - (py + ph) / th, v1 = 1 - py / th;
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, u0 + THREE.MathUtils.clamp(uv.getX(i), 0, 1) * (u1 - u0), v0 + THREE.MathUtils.clamp(uv.getY(i), 0, 1) * (v1 - v0));
  }
  uv.needsUpdate = true;
  return geo;
}

/* Maps top face of a flat BoxGeometry to a printed rect and side faces to a clean edge sample */
function mapTopBoxAtlas(geo: THREE.BufferGeometry, px: number, py: number, pw: number, ph: number, tw = 1024, th = 1024): THREE.BufferGeometry {
  const norm = geo.getAttribute("normal"), uv = geo.getAttribute("uv");
  if (!norm || !uv) return geo;
  const u0 = px / tw, u1 = (px + pw) / tw, v0 = 1 - (py + ph) / th, v1 = 1 - py / th;
  const eu = (px + 4) / tw, ev = 1 - (py + 4) / th;
  for (let i = 0; i < uv.count; i++) {
    if (norm.getY(i) > 0.5) {
      uv.setXY(i, u0 + THREE.MathUtils.clamp(uv.getX(i), 0, 1) * (u1 - u0), v0 + THREE.MathUtils.clamp(uv.getY(i), 0, 1) * (v1 - v0));
    } else {
      uv.setXY(i, eu, ev);
    }
  }
  uv.needsUpdate = true;
  return geo;
}


function makeMatrix(x: number, y: number, z: number, rotY = 0, rotX = 0, rotZ = 0): THREE.Matrix4 {
  return new THREE.Matrix4().compose(
    new THREE.Vector3(x, y, z),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(rotX, rotY, rotZ, "YXZ")),
    new THREE.Vector3(1, 1, 1)
  );
}

function createPush(buckets: Buckets, layer: LayerKey, transform?: THREE.Matrix4): PushFn {
  return (mat, geo) => {
    if (transform) geo.applyMatrix4(transform);
    buckets[layer][mat].push(geo);
  };
}

function addBox(push: PushFn, mat: MatKey, w: number, h: number, d: number, x: number, y: number, z: number, ry = 0, rx = 0): void {
  const g = new THREE.BoxGeometry(w, h, d);
  if (rx) g.rotateX(rx);
  if (ry) g.rotateY(ry);
  g.translate(x, y, z);
  push(mat, g);
}

function addCyl(push: PushFn, mat: MatKey, rt: number, rb: number, h: number, segs: number, x: number, y: number, z: number, rx = 0, rz = 0): void {
  const g = new THREE.CylinderGeometry(rt, rb, h, segs);
  if (rx) g.rotateX(rx);
  if (rz) g.rotateZ(rz);
  g.translate(x, y, z);
  push(mat, g);
}



/* -------------------------------------------------------------------------- */
/* Prop 3: Steel Card File Box with Index Cards (Back-Center)                 */
/* -------------------------------------------------------------------------- */

function addCardFileBox(buckets: Buckets): void {
  const m = makeMatrix(-0.7, 0, -0.33, 0.14);
  const push = createPush(buckets, "tall", m);
  const w = 0.156, d = 0.19, h = 0.094, t = 0.004;

  addBox(push, "darkMetal", w, t, d, 0, t * 0.5, 0);
  addBox(push, "darkMetal", w, h, t, 0, h * 0.5, d * 0.5 - t * 0.5);
  addBox(push, "darkMetal", w, h, t, 0, h * 0.5, -d * 0.5 + t * 0.5);
  for (const sx of [-1, 1]) addBox(push, "darkMetal", t, h, d - t * 2, sx * (w * 0.5 - t * 0.5), h * 0.5, 0);

  // Brass label frame, printed label card, and front drawer pull handle
  addBox(push, "brass", 0.068, 0.004, 0.003, 0, 0.068, d * 0.5 + 0.0015);
  addBox(push, "brass", 0.068, 0.004, 0.003, 0, 0.038, d * 0.5 + 0.0015);
  for (const sx of [-1, 1]) addBox(push, "brass", 0.004, 0.034, 0.003, sx * 0.032, 0.053, d * 0.5 + 0.0015);
  const label = new THREE.PlaneGeometry(0.06, 0.026);
  remapAtlas(label, 508, 548, 232, 142); label.translate(0, 0.053, d * 0.5 + 0.0008); push("paperAtlas", label);
  addBox(push, "brass", 0.038, 0.005, 0.004, 0, 0.02, d * 0.5 + 0.011);
  for (const sx of [-1, 1]) addBox(push, "brass", 0.005, 0.005, 0.011, sx * 0.0165, 0.02, d * 0.5 + 0.0055);

  // Open hinged lid leaning slightly past vertical (stays inside desk z >= -0.55)
  const lidH = 0.02;
  const pushLid = createPush(buckets, "tall", m.clone().multiply(makeMatrix(0, h, -d * 0.5, 0, -1.62, 0)));
  addBox(pushLid, "darkMetal", w + 0.004, t, d + 0.004, 0, lidH, d * 0.5);
  for (const sz of [0.002, d]) addBox(pushLid, "darkMetal", w + 0.004, lidH, t, 0, lidH * 0.5, sz);
  for (const sx of [-1, 1]) addBox(pushLid, "darkMetal", t, lidH, d, sx * (w * 0.5), lidH * 0.5, d * 0.5);
  addCyl(push, "brushedSteel", 0.0026, 0.0026, w * 0.72, 10, 0, h, -d * 0.5, 0, Math.PI / 2);

  // Standing index cards & 4 stepped divider tabs
  const rand = makeRand(9142);
  for (let i = 0; i < 20; i++) {
    const f = i / 19, zPos = -d * 0.39 + f * (d * 0.72), lean = -0.06 - f * 0.14 + (rand() - 0.5) * 0.04;
    const card = new THREE.BoxGeometry(0.138, 0.088, 0.0012);
    remapAtlas(card, i % 5 === 0 ? 260 : i % 4 === 0 ? 508 : 12, 388, 232, 142);
    card.rotateX(lean); card.translate((rand() - 0.5) * 0.004, t + 0.045, zPos); push("paperAtlas", card);
  }
  const divs = [{ z: -0.062, tx: -0.048, py: 388 }, { z: -0.022, tx: -0.016, py: 425 }, { z: 0.018, tx: 0.016, py: 462 }, { z: 0.056, tx: 0.046, py: 499 }];
  for (const dv of divs) {
    const body = new THREE.BoxGeometry(0.14, 0.092, 0.0014);
    remapAtlas(body, 508, 388, 232, 142); body.rotateX(-0.08); body.translate(0, t + 0.046, dv.z); push("paperAtlas", body);
    const tab = new THREE.BoxGeometry(0.036, 0.018, 0.0015);
    remapAtlas(tab, 756, dv.py, 254, 34); tab.rotateX(-0.08); tab.translate(dv.tx, t + 0.098, dv.z - 0.004); push("paperAtlas", tab);
  }
}

/* -------------------------------------------------------------------------- */
/* Prop 4: Pen Cup with Pens, Pencil, Marker & Scale Ruler                    */
/* -------------------------------------------------------------------------- */

function addPenCup(buckets: Buckets): void {
  const m = makeMatrix(0.42, 0, -0.36, 0.25);
  const push = createPush(buckets, "tall", m);

  const cupPts = [
    [0.0001, 0], [0.035, 0], [0.037, 0.008], [0.038, 0.036], [0.0372, 0.039], [0.038, 0.042],
    [0.0385, 0.072], [0.0376, 0.075], [0.0385, 0.078], [0.039, 0.101], [0.036, 0.102],
    [0.0345, 0.098], [0.0335, 0.01], [0.0001, 0.01],
  ].map(([r, y]) => new THREE.Vector2(r, y));
  push("darkMetal", new THREE.LatheGeometry(cupPts, 24));
  const topRim = new THREE.TorusGeometry(0.0375, 0.0022, 8, 24); topRim.rotateX(Math.PI / 2); topRim.translate(0, 0.1015, 0); push("brass", topRim);
  const botRing = new THREE.TorusGeometry(0.0368, 0.0018, 8, 24); botRing.rotateX(Math.PI / 2); botRing.translate(0, 0.008, 0); push("brass", botRing);

  const place = (tx: number, tz: number, rx: number, rz: number, fn: (p: PushFn) => void): void => {
    fn(createPush(buckets, "tall", m.clone().multiply(makeMatrix(tx, 0.011, tz, 0, rx, rz))));
  };

  // Black/brass ballpoint, dark metal rollerball, yellow pencil, red marker, slim click pen, 15cm steel ruler
  place(-0.01, -0.008, -0.14, 0.17, (p) => {
    addCyl(p, "darkPlastic", 0.0044, 0.0042, 0.125, 10, 0, 0.068, 0);
    const nose = new THREE.ConeGeometry(0.0042, 0.016, 10); nose.rotateX(Math.PI); nose.translate(0, 0.008, 0); p("brass", nose);
    addCyl(p, "brass", 0.0032, 0.0038, 0.012, 10, 0, 0.136, 0);
    addBox(p, "brass", 0.002, 0.032, 0.0025, 0.0052, 0.114, 0);
  });
  place(0.011, 0.006, 0.16, -0.15, (p) => {
    addCyl(p, "darkMetal", 0.0048, 0.0044, 0.138, 10, 0, 0.072, 0);
    addCyl(p, "brushedSteel", 0.0051, 0.0051, 0.005, 10, 0, 0.094, 0);
    addBox(p, "brushedSteel", 0.0022, 0.034, 0.0022, -0.0054, 0.122, 0);
  });
  place(-0.008, 0.011, 0.18, 0.14, (p) => {
    const body = new THREE.CylinderGeometry(0.0038, 0.0038, 0.136, 6); remapAtlas(body, 12, 960, 190, 50); body.translate(0, 0.076, 0); p("paperAtlas", body);
    const wood = new THREE.ConeGeometry(0.0038, 0.014, 6); remapAtlas(wood, 844, 960, 166, 50); wood.rotateX(Math.PI); wood.translate(0, 0.007, 0); p("paperAtlas", wood);
    addCyl(p, "brass", 0.004, 0.004, 0.011, 10, 0, 0.149, 0);
    addCyl(p, "redTag", 0.0037, 0.0037, 0.008, 10, 0, 0.158, 0);
  });
  place(0.009, -0.011, -0.17, -0.13, (p) => {
    const barrel = new THREE.CylinderGeometry(0.0062, 0.0058, 0.098, 12); remapAtlas(barrel, 220, 960, 190, 50); barrel.translate(0, 0.049, 0); p("paperAtlas", barrel);
    addCyl(p, "redTag", 0.0066, 0.0066, 0.038, 12, 0, 0.116, 0);
    addBox(p, "redTag", 0.0022, 0.028, 0.003, 0.0075, 0.118, 0);
  });
  place(0.002, 0.001, 0.08, -0.19, (p) => {
    addCyl(p, "darkPlastic", 0.004, 0.0038, 0.13, 10, 0, 0.068, 0);
    addBox(p, "brushedSteel", 0.0018, 0.03, 0.0022, 0.0048, 0.112, 0);
  });
  place(-0.003, -0.012, -0.15, 0.06, (p) => addBox(p, "brushedSteel", 0.018, 0.162, 0.0014, 0, 0.081, 0));
}

/* -------------------------------------------------------------------------- */
/* Prop 5: Coffee Mug with Dried Stain Rings                                  */
/* -------------------------------------------------------------------------- */

function addCoffeeStain(buckets: Buckets): void {
  // auréole de café près de la tasse (celle du diorama, voir BigDesk)
  const stain = new THREE.PlaneGeometry(0.18, 0.18);
  stain.rotateX(-Math.PI / 2); stain.rotateY(0.42); stain.translate(-1.26, 0.0005, -0.19);
  buckets.flat.stainDecal.push(stain);
}

/* -------------------------------------------------------------------------- */
/* Prop 6: Old Institutional Desk Phone (Back-Right Corner)                   */
/* -------------------------------------------------------------------------- */

function addDeskPhone(buckets: Buckets): void {
  const m = makeMatrix(0.7, 0, -0.33, -0.3);
  const push = createPush(buckets, "tall", m);
  const w = 0.15, d = 0.166;

  // Sloped wedge office phone chassis
  const side = new THREE.Shape();
  side.moveTo(-d * 0.5, 0); side.lineTo(d * 0.5, 0); side.lineTo(d * 0.5, 0.022); side.lineTo(d * 0.42, 0.028);
  side.lineTo(-d * 0.16, 0.064); side.lineTo(-d * 0.46, 0.072); side.lineTo(-d * 0.5, 0.064); side.closePath();
  const body = new THREE.ExtrudeGeometry(side, { depth: w - 0.008, bevelEnabled: true, bevelSize: 0.004, bevelThickness: 0.004, bevelSegments: 2 });
  body.translate(0, 0.004, -(w - 0.008) * 0.5); body.rotateY(-Math.PI / 2); push("darkPlastic", body);

  // Keypad panel seated flush on sloped top face (y = 0.0505 at z = 0.022, slope 0.359 rad)
  const pushKP = createPush(buckets, "tall", m.clone().multiply(makeMatrix(0, 0.0505, 0.022, 0, 0.359, 0)));
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 3; col++) addBox(pushKP, "ceramic", 0.015, 0.0055, 0.011, -0.036 + col * 0.022, 0.0028, -0.024 + row * 0.017);
  }
  for (let row = 0; row < 3; row++) addBox(pushKP, "darkMetal", 0.016, 0.005, 0.011, 0.042, 0.0025, -0.018 + row * 0.019);
  const strip = new THREE.PlaneGeometry(0.096, 0.018);
  strip.rotateX(-Math.PI / 2); remapAtlas(strip, 756, 548, 256, 142); strip.translate(0, 0.0012, 0.046); pushKP("paperAtlas", strip);

  // Cradle prongs and hook-switch plungers
  for (const sx of [-1, 1]) {
    for (const sz of [-0.068, -0.032]) addBox(push, "darkPlastic", 0.014, 0.028, 0.008, sx * 0.048, 0.078, sz);
    addCyl(push, "brushedSteel", 0.0035, 0.0035, 0.01, 8, sx * 0.024, 0.075, -0.05);
  }

  // Contoured heavy handset resting across cradle
  const hsY = 0.098, hsZ = -0.05;
  const hsCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.088, hsY - 0.004, hsZ), new THREE.Vector3(-0.045, hsY + 0.01, hsZ),
    new THREE.Vector3(0, hsY + 0.014, hsZ), new THREE.Vector3(0.045, hsY + 0.01, hsZ), new THREE.Vector3(0.088, hsY - 0.004, hsZ),
  ]);
  const hsBar = new THREE.TubeGeometry(hsCurve, 20, 0.0125, 10, false);
  hsBar.scale(1, 0.78, 1); hsBar.translate(0, hsY * 0.22, 0); push("darkPlastic", hsBar);

  const cupPts = [[0.0001, -0.014], [0.024, -0.014], [0.025, -0.004], [0.019, 0.012], [0.012, 0.018], [0.0001, 0.018]].map(([r, y]) => new THREE.Vector2(r, y));
  for (const sx of [-1, 1]) {
    const cup = new THREE.LatheGeometry(cupPts, 16); cup.rotateZ(sx * 0.16); cup.translate(sx * 0.084, hsY - 0.008, hsZ); push("darkPlastic", cup);
    const trim = new THREE.TorusGeometry(0.024, 0.0014, 6, 16); trim.rotateX(Math.PI / 2); trim.rotateZ(sx * 0.16); trim.translate(sx * 0.084, hsY - 0.019, hsZ); push("brushedSteel", trim);
  }

  // Helical coiled phone cord from left handset cup to base side
  const cordPts: THREE.Vector3[] = [], coilSteps = 64, turns = 11;
  const spine = new THREE.QuadraticBezierCurve3(
    new THREE.Vector3(-0.094, hsY - 0.018, hsZ + 0.008),
    new THREE.Vector3(-0.098, 0.014, 0.018),
    new THREE.Vector3(-0.075, 0.018, 0.036)
  );
  for (let i = 0; i <= coilSteps; i++) {
    const t = i / coilSteps, p = spine.getPoint(t), tang = spine.getTangent(t);
    const ref = Math.abs(tang.y) < 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0);
    const b1 = new THREE.Vector3().crossVectors(tang, ref).normalize();
    const b2 = new THREE.Vector3().crossVectors(tang, b1).normalize();
    const r = 0.0062 * Math.min(1, Math.sin(t * Math.PI) * 4), ang = t * turns * Math.PI * 2;
    p.addScaledVector(b1, Math.cos(ang) * r).addScaledVector(b2, Math.sin(ang) * r);
    cordPts.push(p);
  }
  push("darkPlastic", new THREE.TubeGeometry(new THREE.CatmullRomCurve3(cordPts), coilSteps, 0.0018, 5, false));
}

/* -------------------------------------------------------------------------- */
/* Prop 7: Stack of Manila Case Folders & Loose Record Sheets (Far-Left)      */
/* -------------------------------------------------------------------------- */

function addFolderStack(buckets: Buckets): void {
  const baseX = -1.25, baseZ = 0.2, fw = 0.222, fd = 0.304;
  const specs = [
    { dx: 0, dz: 0, rotY: -0.11, tabZ: -0.09 }, { dx: -0.008, dz: 0.006, rotY: 0.08, tabZ: -0.02 },
    { dx: 0.006, dz: -0.005, rotY: -0.05, tabZ: 0.045 }, { dx: -0.004, dz: 0.004, rotY: 0.12, tabZ: 0.1 },
  ];

  let curY = 0;
  for (let i = 0; i < specs.length; i++) {
    const sp = specs[i];
    const push = createPush(buckets, "flat", makeMatrix(baseX + sp.dx, curY, baseZ + sp.dz, sp.rotY));
    const bot = new THREE.BoxGeometry(fw, 0.0016, fd); remapAtlas(bot, 428, 960, 190, 50); bot.translate(0, 0.0008, 0); push("paperAtlas", bot);
    const tab = new THREE.BoxGeometry(0.016, 0.0015, 0.062); remapAtlas(tab, 428, 960, 190, 50); tab.translate(fw * 0.5 + 0.007, 0.0008, sp.tabZ); push("paperAtlas", tab);
    for (let s = 0; s < 3; s++) {
      const sh = new THREE.BoxGeometry(fw - 0.016, 0.0012, fd - 0.014); remapAtlas(sh, 636, 960, 190, 50);
      sh.rotateY((s - 1) * 0.025); sh.translate(0.004 + s * 0.002, 0.0022 + s * 0.0013, (s - 1) * 0.003); push("paperAtlas", sh);
    }
    const top = new THREE.BoxGeometry(fw, 0.0016, fd);
    if (i === specs.length - 1) mapTopBoxAtlas(top, 8, 8, 300, 364); else remapAtlas(top, 428, 960, 190, 50);
    top.translate(0, 0.0066, 0); push("paperAtlas", top);
    const spine = new THREE.BoxGeometry(0.003, 0.0074, fd); remapAtlas(spine, 428, 960, 190, 50); spine.translate(-fw * 0.5, 0.0037, 0); push("paperAtlas", spine);
    curY += 0.0076;
  }

  // Loose typed record sheet and 2 index cards fanned on top
  const looseSheet = new THREE.BoxGeometry(0.196, 0.0007, 0.272, 4, 1, 6);
  const pos = looseSheet.getAttribute("position");
  for (let i = 0; i < pos.count; i++) pos.setY(i, pos.getY(i) + 0.0014 * Math.max(0, pos.getX(i) / 0.098) * Math.max(0, pos.getZ(i) / 0.136));
  pos.needsUpdate = true; looseSheet.computeVertexNormals();
  mapTopBoxAtlas(looseSheet, 320, 8, 300, 364);
  looseSheet.applyMatrix4(makeMatrix(baseX + 0.024, curY + 0.0005, baseZ + 0.018, -0.22));
  buckets.flat.paperAtlas.push(looseSheet);

  for (const lc of [
    { x: baseX - 0.035, z: baseZ + 0.075, rotY: 0.34, rx: 12, yOff: 0.0014 },
    { x: baseX + 0.042, z: baseZ - 0.088, rotY: -0.42, rx: 260, yOff: 0.0016 },
  ]) {
    const card = new THREE.BoxGeometry(0.122, 0.0007, 0.078);
    mapTopBoxAtlas(card, lc.rx, 388, 232, 142); card.applyMatrix4(makeMatrix(lc.x, curY + lc.yOff, lc.z, lc.rotY));
    buckets.flat.paperAtlas.push(card);
  }
}

/* -------------------------------------------------------------------------- */
/* Prop 8: Forensic Magnifying Glass (Front-Left, Flat)                       */
/* -------------------------------------------------------------------------- */

function addMagnifyingGlass(buckets: Buckets): void {
  const push = createPush(buckets, "flat", makeMatrix(0.82, 0, 0.04, 0.5));
  const rimR = 0.041, inR = 0.036, lensCX = 0.045, cy = 0.0085;

  const ringShape = new THREE.Shape(); ringShape.absarc(0, 0, rimR, 0, Math.PI * 2, false);
  const hole = new THREE.Path(); hole.absarc(0, 0, inR, 0, Math.PI * 2, true); ringShape.holes.push(hole);
  const ring = new THREE.ExtrudeGeometry(ringShape, { depth: 0.0065, bevelEnabled: true, bevelSize: 0.0012, bevelThickness: 0.0012, bevelSegments: 2, curveSegments: 28 });
  ring.rotateX(-Math.PI / 2); ring.translate(lensCX, cy - 0.0033, 0); push("brass", ring);

  const lens = new THREE.SphereGeometry(inR + 0.0008, 24, 10); lens.scale(1, 0.14, 1); lens.translate(lensCX, cy, 0); push("clearPlastic", lens);
  addCyl(push, "brass", 0.0055, 0.0072, 0.018, 14, lensCX - rimR - 0.008, cy, 0, 0, Math.PI / 2);

  const handlePts = [[0.0001, 0], [0.0062, 0.002], [0.0084, 0.022], [0.0076, 0.064], [0.0068, 0.094], [0.0001, 0.096]].map(([r, y]) => new THREE.Vector2(r, y));
  const handle = new THREE.LatheGeometry(handlePts, 16); handle.rotateZ(-Math.PI / 2); handle.translate(lensCX - rimR - 0.111, cy, 0); push("darkMetal", handle);
  const pommel = new THREE.SphereGeometry(0.0066, 12, 10); pommel.scale(0.8, 1, 1); pommel.translate(lensCX - rimR - 0.112, cy, 0); push("brass", pommel);
}

/* -------------------------------------------------------------------------- */
/* Prop 9: Two Sealed Evidence Bags with Red Tags (Flat)                      */
/* -------------------------------------------------------------------------- */

function addEvidenceBags(buckets: Buckets): void {
  const specs = [
    { x: 0.86, z: 0.34, rotY: -0.22, w: 0.104, d: 0.138, labelPx: 12, item: "usb" as const },
    { x: -1.02, z: -0.1, rotY: 0.32, w: 0.094, d: 0.126, labelPx: 260, item: "key" as const },
  ];
  for (const sp of specs) {
    const push = createPush(buckets, "flat", makeMatrix(sp.x, 0, sp.z, sp.rotY));

    // Pillowed translucent polyethylene pouch (max height ~0.0066m)
    const bag = new THREE.BoxGeometry(sp.w, 0.0022, sp.d, 5, 1, 6);
    const pos = bag.getAttribute("position");
    for (let i = 0; i < pos.count; i++) {
      const nx = pos.getX(i) / (sp.w * 0.5), nz = pos.getZ(i) / (sp.d * 0.5);
      const bulge = Math.max(0, (1 - nx * nx) * (1 - nz * nz));
      pos.setY(i, pos.getY(i) > 0 ? 0.0014 + bulge * 0.0052 : 0.0002);
    }
    pos.needsUpdate = true; bag.computeVertexNormals(); push("clearPlastic", bag);

    addBox(push, "redTag", sp.w - 0.004, 0.001, 0.009, 0, 0.0024, -sp.d * 0.5 + 0.011);
    const label = new THREE.PlaneGeometry(sp.w * 0.78, sp.d * 0.36);
    label.rotateX(-Math.PI / 2); remapAtlas(label, sp.labelPx, 548, 232, 142); label.translate(0, 0.0046, -sp.d * 0.12); push("paperAtlas", label);

    if (sp.item === "usb") {
      addBox(push, "darkPlastic", 0.018, 0.0042, 0.044, 0.008, 0.0024, 0.028, 0.28);
      addBox(push, "brushedSteel", 0.012, 0.0032, 0.012, 0.0005, 0.0022, 0.054, 0.28);
    } else {
      const bow = new THREE.TorusGeometry(0.0095, 0.0018, 6, 14); bow.rotateX(Math.PI / 2); bow.translate(-0.012, 0.0024, 0.022); push("brass", bow);
      addBox(push, "brass", 0.032, 0.002, 0.0045, 0.009, 0.002, 0.028, -0.3);
      addBox(push, "brass", 0.01, 0.002, 0.004, 0.018, 0.002, 0.033, -0.3);
    }

    // Red evidence tag tied to top-right corner
    addBox(push, "redTag", 0.022, 0.0009, 0.038, sp.w * 0.5 + 0.015, 0.0005, -sp.d * 0.5 + 0.012, 0.45);
    addCyl(push, "brass", 0.0026, 0.0026, 0.0012, 10, sp.w * 0.5 + 0.009, 0.0006, -sp.d * 0.5 + 0.001);
    const cord = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([
      new THREE.Vector3(sp.w * 0.5 - 0.006, 0.0024, -sp.d * 0.5 + 0.011),
      new THREE.Vector3(sp.w * 0.5 + 0.003, 0.0028, -sp.d * 0.5 + 0.003),
      new THREE.Vector3(sp.w * 0.5 + 0.009, 0.001, -sp.d * 0.5 + 0.001),
    ]), 10, 0.0006, 5, false);
    remapAtlas(cord, 844, 960, 166, 50); push("paperAtlas", cord);
  }
}

/* -------------------------------------------------------------------------- */
/* Prop 10: Investigator's Spiral Notebook with Pen (Right, Low < 0.02m)      */
/* -------------------------------------------------------------------------- */

function addNotebookAndPen(buckets: Buckets): void {
  const m = makeMatrix(0.5, 0, -0.1, -0.16);
  const push = createPush(buckets, "flat", m);
  const nw = 0.14, nd = 0.194;

  addBox(push, "darkPlastic", nw + 0.004, 0.002, nd + 0.004, 0, 0.001, 0);
  const pages = new THREE.BoxGeometry(nw, 0.0085, nd); mapTopBoxAtlas(pages, 632, 8, 384, 364); pages.translate(0, 0.0062, 0); push("paperAtlas", pages);
  for (let i = 0; i < 11; i++) {
    const ring = new THREE.TorusGeometry(0.0065, 0.0009, 6, 12); ring.rotateY(Math.PI / 2);
    ring.translate(-nw * 0.43 + (i / 10) * (nw * 0.86), 0.007, -nd * 0.5 - 0.001); push("brushedSteel", ring);
  }

  // Ballpoint pen resting diagonally across open page (max y ~ 0.020m < 0.03m)
  const pushPen = createPush(buckets, "flat", m.clone().multiply(makeMatrix(0.01, 0.0148, 0.012, 0.42)));
  addCyl(pushPen, "darkPlastic", 0.0042, 0.0042, 0.118, 12, 0, 0, 0, Math.PI / 2);
  const cone = new THREE.ConeGeometry(0.0042, 0.018, 12); cone.rotateX(Math.PI / 2); cone.translate(0, 0, 0.068); pushPen("brass", cone);
  addCyl(pushPen, "brushedSteel", 0.001, 0.0014, 0.004, 8, 0, 0, 0.078, Math.PI / 2);
  addCyl(pushPen, "brass", 0.0044, 0.0044, 0.004, 12, 0, 0, 0.01, Math.PI / 2);
  addCyl(pushPen, "brass", 0.0032, 0.0038, 0.01, 10, 0, 0, -0.064, Math.PI / 2);
  addBox(pushPen, "brass", 0.0022, 0.0022, 0.036, 0, 0.0048, -0.036);
}

/* -------------------------------------------------------------------------- */
/* Prop 11: Scattered Polaroid Photos & Sticky Notes (Front-Right, < 0.01m)   */
/* -------------------------------------------------------------------------- */

function addPolaroidsAndNotes(buckets: Buckets): void {
  const photos = [
    { x: 0.92, y: 0.0003, z: 0.13, rotY: 0.34, qx: 4, qy: 4 },
    { x: 0.97, y: 0.0003, z: 0.21, rotY: -0.28, qx: 260, qy: 4 },
    { x: -0.98, y: 0.0011, z: 0.41, rotY: 0.19, qx: 4, qy: 260 },
  ];
  for (const ph of photos) {
    const pw = 0.082, pd = 0.098, geo = new THREE.BoxGeometry(pw, 0.00045, pd, 4, 1, 5);
    const pos = geo.getAttribute("position");
    for (let i = 0; i < pos.count; i++) {
      const nx = pos.getX(i) / (pw * 0.5), nz = pos.getZ(i) / (pd * 0.5);
      pos.setY(i, pos.getY(i) + 0.00055 * (nx * nx + 0.7 * Math.max(0, nz) * nz));
    }
    pos.needsUpdate = true; geo.computeVertexNormals();
    mapTopBoxAtlas(geo, ph.qx, ph.qy, 248, 248, 512, 512);
    geo.applyMatrix4(makeMatrix(ph.x, ph.y, ph.z, ph.rotY));
    buckets.flat.polaroidAtlas.push(geo);
  }

  const notes = [
    { x: 0.6, y: 0.0003, z: 0.43, rotY: -0.15, px: 8 },
    { x: -0.3, y: 0.001, z: -0.36, rotY: 0.24, px: 256 },
    { x: 0.9, y: 0.0015, z: -0.4, rotY: -0.4, px: 504 },
    { x: -1.38, y: 0.0003, z: -0.38, rotY: 0.14, px: 752 },
  ];
  for (const nt of notes) {
    const sw = 0.064, geo = new THREE.BoxGeometry(sw, 0.00035, sw, 4, 1, 4);
    const pos = geo.getAttribute("position");
    for (let i = 0; i < pos.count; i++) {
      const nz = (pos.getZ(i) + sw * 0.5) / sw, nx = pos.getX(i) / (sw * 0.5);
      pos.setY(i, pos.getY(i) + 0.0022 * Math.pow(Math.max(0, nz - 0.35) / 0.65, 2) * (0.7 + 0.3 * nx * nx));
    }
    pos.needsUpdate = true; geo.computeVertexNormals();
    mapTopBoxAtlas(geo, nt.px, 708, 240, 240);
    geo.applyMatrix4(makeMatrix(nt.x, nt.y, nt.z, nt.rotY));
    buckets.flat.paperAtlas.push(geo);
  }
}

/* -------------------------------------------------------------------------- */
/* Procedural Canvas Textures                                                 */
/* -------------------------------------------------------------------------- */

function makeBrushedMetalRoughTex(): THREE.CanvasTexture {
  const s = 256, { canvas, ctx } = makeCanvas(s, s);
  if (ctx) {
    const rand = makeRand(40821);
    ctx.fillStyle = "rgb(200,200,200)"; ctx.fillRect(0, 0, s, s);
    for (let y = 0; y < s; y++) { const v = 184 + Math.floor(rand() * 34); ctx.fillStyle = `rgb(${v},${v},${v})`; ctx.fillRect(0, y, s, 1); }
    for (let i = 0; i < 650; i++) {
      const v = rand() > 0.45 ? 162 + Math.floor(rand() * 32) : 218 + Math.floor(rand() * 30);
      ctx.fillStyle = `rgba(${v},${v},${v},0.14)`; ctx.fillRect(rand() * s, rand() * s, 16 + rand() * 80, 1);
    }
  }
  return toTex(canvas, false, true);
}

function makeLaptopScreenTex(): THREE.CanvasTexture {
  const w = 512, h = 320, { canvas, ctx } = makeCanvas(w, h);
  if (ctx) {
    ctx.fillStyle = "#0b121a"; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "#142230"; ctx.fillRect(0, 0, w, 26);
    ctx.fillStyle = "#76b8c4"; ctx.font = 'bold 11px "Courier New", Courier, monospace';
    ctx.fillText("DCPJ // DFIR WORKSTATION v4.2", 12, 17);
    ctx.fillStyle = "#cfa55c"; ctx.textAlign = "right"; ctx.fillText(T("DOSSIER 26-MB  |  02:14 UTC+1", "CASE 26-MB  |  02:14 UTC+1"), w - 12, 17);
    ctx.textAlign = "left";

    ctx.strokeStyle = "rgba(96,154,174,0.32)"; ctx.lineWidth = 1;
    ctx.strokeRect(8, 34, 146, 236); ctx.strokeRect(162, 34, 342, 160); ctx.strokeRect(162, 202, 342, 68);

    ctx.fillStyle = "#91b5c4"; ctx.font = 'bold 10px "Courier New", Courier, monospace'; ctx.fillText(T("PIECES / SCELLES", "EXHIBITS / EVIDENCE"), 16, 52);
    const files = [T("> SCELLE_02.IMG", "> EXHIBIT_02.IMG"), "  PV_2026_418.TXT", T("  VUES_EXIF.CSV", "  VIEWS_EXIF.CSV"), T("  RELEVE_GPS.LOG", "  GPS_TRACE.LOG"), "  AUDIO_04.WAV", "  HASH_SHA256.OK", T("  CARTO_LIEU.BIN", "  SITE_MAP.BIN")];
    ctx.font = '10px "Courier New", Courier, monospace';
    files.forEach((f, i) => {
      if (i === 0) { ctx.fillStyle = "rgba(82,164,182,0.22)"; ctx.fillRect(12, 60, 138, 17); ctx.fillStyle = "#c8eff4"; }
      else ctx.fillStyle = "#6c8c9c";
      ctx.fillText(f, 16, 72 + i * 22);
    });

    ctx.fillStyle = "#cfa55c"; ctx.font = 'bold 10px "Courier New", Courier, monospace';
    ctx.fillText(T("ANALYSE CHRONOLOGIQUE  //  SCELLE N 02", "TIMELINE ANALYSIS  //  EXHIBIT NO. 02"), 172, 52);
    const logs = [
      T("[00:12:44] MOUNT /dev/scelle02 (READ-ONLY)", "[00:12:44] MOUNT /dev/exhibit02 (READ-ONLY)"), T("[00:12:45] SHA256: 9f4c..8a12  [VERIFIE]", "[00:12:45] SHA256: 9f4c..8a12  [VERIFIED]"),
      "[00:14:03] EXTRACT METADATA -> 14 ITEMS", "[00:15:18] OFFSET 0x04A2: 48 65 78 20 50 4A",
      "[00:16:02] CORRELATION PV-418: MATCH 98.4%", T("[00:17:19] STATUT: PIECE VALIDEE OPJ", "[00:17:19] STATUS: EXHIBIT VALIDATED"),
    ];
    ctx.font = '10px "Courier New", Courier, monospace';
    logs.forEach((ln, i) => { ctx.fillStyle = i === 4 ? "#d4b06a" : i === 1 ? "#6ec4a6" : "#89aab8"; ctx.fillText(ln, 172, 74 + i * 19); });

    ctx.strokeStyle = "rgba(92,188,180,0.68)"; ctx.lineWidth = 1.4; ctx.beginPath();
    const rand = makeRand(3117);
    for (let x = 170; x < 496; x += 4) {
      const y = 236 + 6 + Math.sin((x - 170) * 0.08) * 10 + (rand() - 0.5) * 18;
      if (x === 170) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();

    ctx.fillStyle = "#111c28"; ctx.fillRect(0, h - 22, w, 22);
    ctx.fillStyle = "#628b9a"; ctx.font = '9px "Courier New", Courier, monospace';
    ctx.fillText(T("SESSION OPJ #412  //  RESEAU INTERNE DCPJ  //  CHIFFREMENT ACTIF", "SESSION #412  //  DCPJ INTERNAL NETWORK  //  ENCRYPTION ON"), 12, h - 8);
    ctx.fillStyle = "rgba(0,0,0,0.18)"; for (let y = 0; y < h; y += 3) ctx.fillRect(0, y, w, 1);
  }
  return toTex(canvas, true);
}

function drawRedStamp(ctx: CanvasRenderingContext2D, cx: number, cy: number, ang: number, text: string): void {
  ctx.save(); ctx.translate(cx, cy); ctx.rotate(ang);
  ctx.strokeStyle = "rgba(176,42,38,0.82)"; ctx.fillStyle = "rgba(176,42,38,0.82)"; ctx.lineWidth = 2.6;
  ctx.strokeRect(-52, -16, 104, 32);
  ctx.font = '900 16px Impact, "Arial Black", Arial, sans-serif'; ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.fillText(text, 0, 1); ctx.restore();
}

function drawPaperNoise(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, seed: number): void {
  const rand = makeRand(seed), n = Math.floor((w * h) / 360);
  for (let i = 0; i < n; i++) {
    ctx.fillStyle = rand() > 0.5 ? "rgba(84,64,38,0.05)" : "rgba(255,252,240,0.06)";
    ctx.fillRect(x + rand() * w, y + rand() * h, 2 + rand() * 3, 1.5);
  }
}

function makePaperAtlasTex(): THREE.CanvasTexture {
  const s = 1024, { canvas, ctx } = makeCanvas(s, s);
  if (ctx) {
    ctx.fillStyle = "#dcd2bc"; ctx.fillRect(0, 0, s, s);

    // 1) Manila case folder cover (8, 8, 300, 364)
    ctx.fillStyle = "#c9b386"; ctx.fillRect(8, 8, 300, 364); drawPaperNoise(ctx, 8, 8, 300, 364, 1101);
    ctx.strokeStyle = "#2b2722"; ctx.lineWidth = 2; ctx.strokeRect(24, 24, 268, 332);
    ctx.fillStyle = "#1f1d1a"; ctx.textAlign = "center";
    ctx.font = 'bold 13px "Courier New", Courier, monospace'; ctx.fillText(T("POLICE JUDICIAIRE - DCPJ", "JUDICIAL POLICE - DCPJ"), 158, 56);
    ctx.font = '900 26px Impact, "Arial Black", Arial, sans-serif'; ctx.fillText(T("DOSSIER PV-418", "CASE FILE PV-418"), 158, 98);
    ctx.fillRect(46, 118, 224, 2); ctx.textAlign = "left"; ctx.font = 'bold 12px "Courier New", Courier, monospace';
    ctx.fillText("REF   : 2026 / PJ-0418", 42, 152); ctx.fillText(T("OBJET : ENQUETE PRELIM.", "SUBJECT: PRELIM. INQUIRY"), 42, 178); ctx.fillText(T("PIECES: SCELLE 02, 07", "ITEMS : EXHIBITS 02, 07"), 42, 204);
    drawRedStamp(ctx, 198, 286, -0.22, T("ARCHIVE PJ", "PJ ARCHIVE"));

    // 2) Typed record sheet PV (320, 8, 300, 364)
    ctx.fillStyle = "#ece4d2"; ctx.fillRect(320, 8, 300, 364); drawPaperNoise(ctx, 320, 8, 300, 364, 2202);
    ctx.fillStyle = "#1c1e24"; ctx.textAlign = "center";
    ctx.font = 'bold 14px "Courier New", Courier, monospace'; ctx.fillText(T("PROCES-VERBAL DE CONSTAT", "OFFICIAL INCIDENT REPORT"), 470, 44);
    ctx.font = '11px "Courier New", Courier, monospace'; ctx.fillText(T("REPUBLIQUE FRANCAISE  /  DCPJ", "FRENCH REPUBLIC  /  DCPJ"), 470, 64);
    ctx.fillRect(344, 76, 252, 1.5);
    const pr = makeRand(3303);
    for (let i = 0; i < 14; i++) {
      ctx.fillStyle = "rgba(32,34,40,0.58)"; ctx.fillRect(344, 96 + i * 16, 140 + pr() * 110, 4);
      if (i === 3 || i === 8) { ctx.fillStyle = "#14161a"; ctx.fillRect(410, 93 + i * 16, 98, 10); }
    }
    drawRedStamp(ctx, 515, 326, -0.14, T("SCELLE", "SEALED"));

    // 3) Open notebook lined page (632, 8, 384, 364)
    ctx.fillStyle = "#efe8d6"; ctx.fillRect(632, 8, 384, 364); drawPaperNoise(ctx, 632, 8, 384, 364, 4404);
    ctx.strokeStyle = "rgba(86,118,162,0.34)"; ctx.lineWidth = 1;
    for (let y = 52; y < 358; y += 18) { ctx.beginPath(); ctx.moveTo(644, y); ctx.lineTo(1004, y); ctx.stroke(); }
    ctx.strokeStyle = "rgba(182,72,68,0.4)"; ctx.beginPath(); ctx.moveTo(682, 16); ctx.lineTo(682, 364); ctx.stroke();
    ctx.fillStyle = "#1c2436"; ctx.textAlign = "left";
    ctx.font = 'bold 14px "Courier New", Courier, monospace'; ctx.fillText(T("CARNET OPJ - AFFAIRE 26-MB", "DETECTIVE NOTEBOOK - CASE 26-MB"), 694, 42);
    ctx.font = "italic 12px Georgia, serif";
    [
      T("- 22h15 : releve empreintes bureau", "- 10:15 pm: prints lifted at desk"), T("- verifier cle scelle N 07", "- check key, exhibit no. 07"),
      T("- cle USB -> analyse DFIR en cours", "- USB stick -> DFIR analysis ongoing"), T("- temoin 3e etage : lumiere 00h40", "- 3rd floor witness: light at 12:40 am"), T("- confronter PV-418 / plan 1:30", "- cross-check PV-418 / 1:30 plan"),
    ].forEach((ln, i) => ctx.fillText(ln, 692, 76 + i * 36));
    ctx.strokeStyle = "#1c2436"; ctx.lineWidth = 1.6; ctx.strokeRect(720, 266, 128, 76);
    ctx.beginPath(); ctx.moveTo(772, 266); ctx.lineTo(772, 316); ctx.moveTo(720, 316); ctx.lineTo(754, 316); ctx.stroke();
    ctx.fillStyle = "#a62b26"; ctx.font = 'bold 12px "Courier New", Courier, monospace'; ctx.fillText(T("X INDICE", "X CLUE"), 864, 312);

    // 4) Index cards (384..534) & divider tabs
    for (const cb of [
      { x: 8, bg: "#ece5d4", title: T("FICHE INDICE 26-MB", "CLUE CARD 26-MB") },
      { x: 256, bg: "#ccd8e2", title: T("RELEVE LABO PTS", "FORENSIC LAB REPORT") },
      { x: 504, bg: "#d8c298", title: T("INDEX ARCHIVE PJ", "PJ ARCHIVE INDEX") },
    ]) {
      ctx.fillStyle = cb.bg; ctx.fillRect(cb.x, 384, 240, 150);
      ctx.fillStyle = "rgba(176,66,62,0.5)"; ctx.fillRect(cb.x, 416, 240, 2);
      ctx.fillStyle = "rgba(80,108,148,0.28)"; for (let ry = 438; ry < 528; ry += 18) ctx.fillRect(cb.x, ry, 240, 1);
      ctx.fillStyle = "#1c1f26"; ctx.font = 'bold 12px "Courier New", Courier, monospace'; ctx.fillText(cb.title, cb.x + 14, 406);
      ctx.fillStyle = "rgba(32,36,44,0.62)"; for (let k = 0; k < 4; k++) ctx.fillRect(cb.x + 14, 428 + k * 18, 120 + (k % 3) * 32, 4);
    }
    ["A - D", "E - L", "M - R", "26-MB"].forEach((lbl, i) => {
      const ty = 384 + i * 37;
      ctx.fillStyle = i === 3 ? "#9b312c" : "#cbb384"; ctx.fillRect(752, ty, 264, 35);
      ctx.fillStyle = i === 3 ? "#f4ead2" : "#1c1e22"; ctx.textAlign = "center";
      ctx.font = 'bold 18px "Courier New", Courier, monospace'; ctx.fillText(lbl, 884, ty + 23);
    });

    // 5) Evidence bag labels (544..694)
    for (const bl of [
      { x: 8, num: T("SCELLE N 02", "EXHIBIT NO. 02"), sub: T("SUPPORT NUMERIQUE - PV 418", "DIGITAL MEDIA - PV 418") },
      { x: 256, num: T("SCELLE N 07", "EXHIBIT NO. 07"), sub: T("CLE METALLIQUE - LABO PTS", "METAL KEY - FORENSIC LAB") },
    ]) {
      ctx.fillStyle = "#f2eee2"; ctx.fillRect(bl.x, 544, 240, 150);
      ctx.strokeStyle = "#1c1e24"; ctx.lineWidth = 3; ctx.strokeRect(bl.x + 8, 552, 224, 134);
      ctx.fillStyle = "#a62b26"; ctx.fillRect(bl.x + 8, 552, 224, 28);
      ctx.fillStyle = "#f4efe4"; ctx.textAlign = "center"; ctx.font = 'bold 13px "Courier New", Courier, monospace';
      ctx.fillText(T("DCPJ  //  PIECE A CONVICTION", "DCPJ  //  EXHIBIT"), bl.x + 120, 570);
      ctx.fillStyle = "#16181e"; ctx.font = '900 24px Impact, "Arial Black", Arial, sans-serif'; ctx.fillText(bl.num, bl.x + 120, 610);
      ctx.font = 'bold 10px "Courier New", Courier, monospace'; ctx.fillText(bl.sub, bl.x + 120, 636);
      for (let bx = bl.x + 28; bx < bl.x + 212; bx += 6) ctx.fillRect(bx, 650, bx % 12 === 0 ? 3 : 1.8, 26);
    }

    // 6) Card file box label & desk phone extension strip
    ctx.fillStyle = "#eae1cc"; ctx.fillRect(504, 544, 240, 150);
    ctx.strokeStyle = "#26282e"; ctx.lineWidth = 3; ctx.strokeRect(516, 556, 216, 126);
    ctx.fillStyle = "#181b20"; ctx.textAlign = "center"; ctx.font = 'bold 20px "Courier New", Courier, monospace'; ctx.fillText(T("FICHIER PJ", "PJ CARD FILE"), 624, 606);
    ctx.fillStyle = "#8f2a26"; ctx.font = 'bold 24px "Courier New", Courier, monospace'; ctx.fillText(T("SCELLES 26", "EVIDENCE 26"), 624, 646);

    ctx.fillStyle = "#e8e2d4"; ctx.fillRect(752, 544, 264, 150);
    ctx.strokeStyle = "#252830"; ctx.lineWidth = 4; ctx.strokeRect(762, 558, 244, 122);
    ctx.fillStyle = "#181b22"; ctx.font = 'bold 24px "Courier New", Courier, monospace'; ctx.fillText(T("POSTE 412", "DESK 412"), 884, 612);
    ctx.fillStyle = "#5a2422"; ctx.font = 'bold 14px "Courier New", Courier, monospace'; ctx.fillText(T("DCPJ  /  CRIMINELLE", "DCPJ  /  HOMICIDE"), 884, 650);

    // 7) Four sticky notes (708..948)
    for (const st of [
      { x: 8, bg: "#ebd778", lines: ["PV 26-MB", T("URGENT !", "URGENT!"), T("Rappeler OPJ", "Call back det."), T("avant 08h", "before 8 am")] },
      { x: 256, bg: "#e4c964", lines: ["LABO PTS", "01.40.79.XX", T("ADN scelle 07", "DNA exhibit 07"), T("en attente", "pending")] },
      { x: 504, bg: "#edd984", lines: [T("VERIF. ALIBI", "CHECK ALIBI"), T("22h30 - 01h", "10:30 pm - 1 am"), T("Voisin 3e", "3rd fl. neighbour"), T("confirme ?", "confirmed?")] },
      { x: 752, bg: "#e1c460", lines: [T("SCELLE 06", "EXHIBIT 06"), T("Transmettre", "Send to"), T("Juge Instr.", "the judge"), T("demain matin", "tomorrow am")] },
    ]) {
      ctx.fillStyle = st.bg; ctx.fillRect(st.x, 708, 240, 240);
      ctx.fillStyle = "rgba(0,0,0,0.06)"; ctx.fillRect(st.x, 708, 240, 24);
      ctx.textAlign = "left";
      st.lines.forEach((ln, i) => {
        ctx.fillStyle = i === 0 ? "#8a2420" : "#1c2230";
        ctx.font = i === 0 ? 'bold 24px "Courier New", Courier, monospace' : "italic 21px Georgia, serif";
        ctx.fillText(ln, st.x + 22, 768 + i * 44);
      });
    }

    // 8) Utility solid swatches (956..1016)
    for (const [x, w, col] of [[8, 200, "#d8a636"], [216, 200, "#e6e2d8"], [424, 200, "#c4ad80"], [632, 200, "#eae2cf"], [840, 176, "#b89968"]] as const) {
      ctx.fillStyle = col; ctx.fillRect(x, 956, w, 60);
    }
  }
  return toTex(canvas, true);
}

function makePolaroidAtlasTex(): THREE.CanvasTexture {
  const s = 512, { canvas, ctx } = makeCanvas(s, s);
  if (ctx) {
    ctx.fillStyle = "#ebe5d8"; ctx.fillRect(0, 0, s, s);
    const drawShot = (ox: number, oy: number, caption: string, variant: number, seed: number): void => {
      const rand = makeRand(seed);
      ctx.fillStyle = "#ede7da"; ctx.fillRect(ox, oy, 256, 256);
      ctx.strokeStyle = "rgba(40,36,30,0.22)"; ctx.strokeRect(ox + 2, oy + 2, 252, 252);
      const px = ox + 16, py = oy + 16, pw = 224, ph = 186;
      const g = ctx.createLinearGradient(px, py, px, py + ph);
      g.addColorStop(0, "#151920"); g.addColorStop(0.55, "#2b323d"); g.addColorStop(1, "#12151b");
      ctx.fillStyle = g; ctx.fillRect(px, py, pw, ph);
      const fl = ctx.createRadialGradient(px + pw * 0.52, py + ph * 0.45, 8, px + pw * 0.52, py + ph * 0.45, 96);
      fl.addColorStop(0, "rgba(225,222,208,0.44)"); fl.addColorStop(1, "rgba(225,222,208,0)");
      ctx.fillStyle = fl; ctx.fillRect(px, py, pw, ph);

      if (variant === 0) {
        ctx.fillStyle = "#0e1015"; ctx.fillRect(px + 66, py + 22, 92, 164);
        ctx.strokeStyle = "#d9b42c"; ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(px + 8, py + 114); ctx.lineTo(px + pw - 8, py + 96); ctx.stroke();
      } else if (variant === 1) {
        ctx.strokeStyle = "rgba(220,214,198,0.55)"; ctx.lineWidth = 2; ctx.strokeRect(px + 42, py + 58, 134, 88);
        ctx.fillStyle = "#e0be3a"; ctx.fillRect(px + 124, py + 106, 26, 24);
        ctx.fillStyle = "#16181c"; ctx.font = 'bold 14px "Courier New", Courier, monospace'; ctx.textAlign = "center"; ctx.fillText("03", px + 137, py + 123);
      } else {
        ctx.fillStyle = "rgba(182,150,86,0.65)"; ctx.beginPath(); ctx.arc(px + 112, py + 92, 34, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#14161b"; ctx.fillRect(px + 107, py + 76, 10, 32);
        ctx.fillStyle = "#dcd8cc"; ctx.fillRect(px + 38, py + 148, 148, 14);
        ctx.fillStyle = "#1a1c20"; for (let bx = 0; bx < 8; bx += 2) ctx.fillRect(px + 38 + bx * 18, py + 148, 18, 14);
      }
      for (let i = 0; i < 320; i++) { const v = Math.floor(rand() * 255); ctx.fillStyle = `rgba(${v},${v},${v},0.08)`; ctx.fillRect(px + rand() * pw, py + rand() * ph, 2, 2); }
      ctx.fillStyle = "#32302c"; ctx.textAlign = "center"; ctx.font = 'bold 12px "Courier New", Courier, monospace'; ctx.fillText(caption, ox + 128, oy + 232);
    };
    drawShot(0, 0, T("VUE 01 // ACCES", "VIEW 01 // ACCESS"), 0, 5011);
    drawShot(256, 0, T("VUE 03 // RELEVE", "VIEW 03 // SURVEY"), 1, 5022);
    drawShot(0, 256, T("VUE 05 // INDICE 04", "VIEW 05 // CLUE 04"), 2, 5033);

    const cg = ctx.createRadialGradient(384, 384, 16, 384, 384, 118);
    cg.addColorStop(0, "#1c110a"); cg.addColorStop(0.78, "#29180d"); cg.addColorStop(1, "#4c321d");
    ctx.fillStyle = cg; ctx.fillRect(256, 256, 256, 256);
  }
  return toTex(canvas, true);
}

function makeCoffeeStainTex(): THREE.CanvasTexture {
  const s = 256, { canvas, ctx } = makeCanvas(s, s);
  if (ctx) {
    ctx.clearRect(0, 0, s, s);
    const rand = makeRand(8182);
    const drawRing = (cx: number, cy: number, r: number, a: number): void => {
      for (let k = 0; k < 3; k++) {
        ctx.beginPath(); ctx.arc(cx + (rand() - 0.5) * 3, cy + (rand() - 0.5) * 3, r + k * 1.6, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(68,38,16,${a * (1 - k * 0.25)})`; ctx.lineWidth = 3.2 - k * 0.7; ctx.stroke();
      }
      const g = ctx.createRadialGradient(cx, cy, r * 0.55, cx, cy, r * 1.05);
      g.addColorStop(0, "rgba(68,38,16,0)"); g.addColorStop(0.85, `rgba(74,42,18,${a * 0.32})`); g.addColorStop(1, "rgba(68,38,16,0)");
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, r * 1.06, 0, Math.PI * 2); ctx.fill();
    };
    drawRing(102, 146, 52, 0.52);
    drawRing(156, 96, 48, 0.34);
    for (let i = 0; i < 18; i++) {
      ctx.fillStyle = `rgba(64,34,14,${0.18 + rand() * 0.28})`;
      ctx.beginPath(); ctx.arc(44 + rand() * 170, 44 + rand() * 170, 1.2 + rand() * 3.2, 0, Math.PI * 2); ctx.fill();
    }
  }
  return toTex(canvas, true);
}

/* -------------------------------------------------------------------------- */
/* DeskProps Component                                                        */
/* -------------------------------------------------------------------------- */

interface MeshBatch {
  key: string;
  geo: THREE.BufferGeometry;
  mat: THREE.MeshStandardMaterial;
  castShadow: boolean;
  receiveShadow: boolean;
}

export function DeskProps(props: ThreeElements["group"]) {
  const { lang } = useI18n();
  const assets = useMemo(() => {
    LANG = lang;
    const buckets = makeBuckets();
    addCardFileBox(buckets);
    addPenCup(buckets);
    addCoffeeStain(buckets);
    addDeskPhone(buckets);
    addFolderStack(buckets);
    addMagnifyingGlass(buckets);
    addEvidenceBags(buckets);
    addNotebookAndPen(buckets);
    addPolaroidsAndNotes(buckets);

    const metalRough = makeBrushedMetalRoughTex();
    const laptopTex = makeLaptopScreenTex();
    const paperTex = makePaperAtlasTex();
    const polaroidTex = makePolaroidAtlasTex();
    const stainTex = makeCoffeeStainTex();

    // 13 shared MeshStandardMaterials (<= 14)
    const mats: Record<MatKey, THREE.MeshStandardMaterial> = {
      darkMetal: new THREE.MeshStandardMaterial({ color: "#252931", roughnessMap: metalRough, roughness: 0.42, metalness: 0.64 }),
      enamelGreen: new THREE.MeshStandardMaterial({ color: "#1c4335", roughness: 0.26, metalness: 0.16 }),
      brass: new THREE.MeshStandardMaterial({ color: "#b8964f", emissive: "#a07a30", emissiveIntensity: 0.08, roughnessMap: metalRough, roughness: 0.32, metalness: 0.78 }),
      brushedSteel: new THREE.MeshStandardMaterial({ color: "#808794", roughnessMap: metalRough, roughness: 0.28, metalness: 0.84 }),
      darkPlastic: new THREE.MeshStandardMaterial({ color: "#1e2127", roughness: 0.52, metalness: 0.08 }),
      ceramic: new THREE.MeshStandardMaterial({ color: "#dbd3c0", roughness: 0.26, metalness: 0.04 }),
      bulbEmissive: new THREE.MeshStandardMaterial({ color: "#fff3d4", emissive: "#ffd78c", emissiveIntensity: 3.0, roughness: 0.16, metalness: 0.0 }),
      laptopScreen: new THREE.MeshStandardMaterial({ color: "#ffffff", map: laptopTex, emissive: "#ffffff", emissiveMap: laptopTex, emissiveIntensity: 0.42, roughness: 0.24, metalness: 0.04 }),
      paperAtlas: new THREE.MeshStandardMaterial({ color: "#ffffff", map: paperTex, roughness: 0.86, metalness: 0.0 }),
      polaroidAtlas: new THREE.MeshStandardMaterial({ color: "#ffffff", map: polaroidTex, roughness: 0.34, metalness: 0.02 }),
      redTag: new THREE.MeshStandardMaterial({ color: "#b42a26", roughness: 0.6, metalness: 0.02 }),
      clearPlastic: new THREE.MeshStandardMaterial({ color: "#dce8ee", roughness: 0.16, metalness: 0.06, transparent: true, opacity: 0.32, depthWrite: false }),
      stainDecal: new THREE.MeshStandardMaterial({ color: "#ffffff", map: stainTex, transparent: true, roughness: 0.56, metalness: 0.0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }),
    };

    const batches: MeshBatch[] = [];
    for (const layer of ["tall", "flat"] as const) {
      for (const mk of ALL_MAT_KEYS) {
        const list = buckets[layer][mk];
        if (list.length === 0) continue;
        const noCast = mk === "bulbEmissive" || mk === "laptopScreen" || mk === "clearPlastic" || mk === "stainDecal";
        const noRecv = mk === "bulbEmissive" || mk === "laptopScreen" || mk === "clearPlastic";
        batches.push({ key: `${layer}-${mk}`, geo: mergeParts(list), mat: mats[mk], castShadow: layer === "tall" && !noCast, receiveShadow: !noRecv });
      }
    }
    return { batches, materials: Object.values(mats), textures: [metalRough, laptopTex, paperTex, polaroidTex, stainTex] };
  }, [lang]);

  useEffect(() => {
    return () => {
      for (const b of assets.batches) b.geo.dispose();
      for (const m of assets.materials) m.dispose();
      for (const t of assets.textures) t.dispose();
    };
  }, [assets]);

  return (
    <group {...props}>
      {assets.batches.map((b) => (
        <mesh key={b.key} geometry={b.geo} material={b.mat} castShadow={b.castShadow} receiveShadow={b.receiveShadow} />
      ))}
    </group>
  );
}
