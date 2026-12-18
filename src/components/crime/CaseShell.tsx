/* Coque de la valise de terrain (type Peli), modélisée avec Gemini : fond et couvercle.
   La mousse, les outils et la lampe UV restent dans ForensicCase (CrimeScene.tsx). */
import * as THREE from "three";
import { useMemo } from "react";

const HW = 0.31;
const HD = 0.22;
const BASE_H = 0.13;
const R_OUT = 0.022;
const IW = 0.299;
const ID = 0.209;
const R_IN = 0.002;

function roundedRectShape(hw: number, hd: number, r: number): THREE.Shape {
  const s = new THREE.Shape();
  const cr = Math.min(r, hw, hd);
  s.moveTo(-hw + cr, -hd);
  s.lineTo(hw - cr, -hd);
  s.absarc(hw - cr, -hd + cr, cr, -Math.PI / 2, 0, false);
  s.lineTo(hw, hd - cr);
  s.absarc(hw - cr, hd - cr, cr, 0, Math.PI / 2, false);
  s.lineTo(-hw + cr, hd);
  s.absarc(-hw + cr, hd - cr, cr, Math.PI / 2, Math.PI, false);
  s.lineTo(-hw, -hd + cr);
  s.absarc(-hw + cr, -hd + cr, cr, Math.PI, (3 * Math.PI) / 2, false);
  return s;
}

function roundedRectPath(hw: number, hd: number, r: number): THREE.Path {
  const p = new THREE.Path();
  const cr = Math.min(r, hw, hd);
  p.moveTo(-hw + cr, -hd);
  p.absarc(-hw + cr, -hd + cr, cr, (3 * Math.PI) / 2, Math.PI, true);
  p.lineTo(-hw, hd - cr);
  p.absarc(-hw + cr, hd - cr, cr, Math.PI, Math.PI / 2, true);
  p.lineTo(hw - cr, hd);
  p.absarc(hw - cr, hd - cr, cr, Math.PI / 2, 0, true);
  p.lineTo(hw, -hd + cr);
  p.absarc(hw - cr, -hd + cr, cr, 0, -Math.PI / 2, true);
  p.lineTo(-hw + cr, -hd);
  return p;
}

function extrudeY(
  shape: THREE.Shape,
  depth: number,
  bevelSize = 0,
  bevelThickness = 0,
  curveSegments = 14
): THREE.ExtrudeGeometry {
  const bevelEnabled = bevelSize > 0 && bevelThickness > 0;
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled,
    bevelSize,
    bevelThickness,
    bevelSegments: bevelEnabled ? 3 : 1,
    curveSegments,
  });
  geo.rotateX(-Math.PI / 2);
  if (bevelEnabled) {
    geo.translate(0, bevelThickness, 0);
  }
  geo.computeVertexNormals();
  return geo;
}

function hollowShellGeo(
  outerHW: number,
  outerHD: number,
  outerR: number,
  innerHW: number,
  innerHD: number,
  innerR: number,
  height: number
): THREE.ExtrudeGeometry {
  const shape = roundedRectShape(outerHW, outerHD, outerR);
  shape.holes.push(roundedRectPath(innerHW, innerHD, innerR));
  return extrudeY(shape, height, 0, 0, 16);
}

function cornerBumperGeo(height: number): THREE.ExtrudeGeometry {
  const rOut = 0.0245;
  const rIn = 0.0185;
  const arm = 0.022;
  const bs = 0.0014;
  const bt = 0.0014;
  const s = new THREE.Shape();
  s.moveTo(-arm, -rOut);
  s.lineTo(0, -rOut);
  s.absarc(0, 0, rOut, -Math.PI / 2, 0, false);
  s.lineTo(rOut, arm);
  s.lineTo(rIn, arm);
  s.lineTo(rIn, 0);
  s.absarc(0, 0, rIn, 0, -Math.PI / 2, true);
  s.lineTo(-arm, -rIn);
  s.closePath();
  return extrudeY(s, Math.max(0.002, height - 2 * bt), bs, bt, 12);
}

function padlockTabGeo(): THREE.ExtrudeGeometry {
  const s = new THREE.Shape();
  const r = 0.01;
  s.moveTo(-r, 0.004);
  s.lineTo(-r, -0.008);
  s.absarc(0, -0.008, r, Math.PI, 2 * Math.PI, false);
  s.lineTo(r, 0.004);
  s.closePath();
  const hole = new THREE.Path();
  hole.absarc(0, -0.008, 0.0052, 0, Math.PI * 2, true);
  s.holes.push(hole);
  return extrudeY(s, 0.006, 0.0005, 0.0005, 14);
}

function padlockRingGeo(): THREE.ExtrudeGeometry {
  const s = new THREE.Shape();
  s.absarc(0, -0.008, 0.0066, 0, Math.PI * 2, false);
  const hole = new THREE.Path();
  hole.absarc(0, -0.008, 0.0043, 0, Math.PI * 2, true);
  s.holes.push(hole);
  return extrudeY(s, 0.0076, 0, 0, 14);
}

function latchLeverGeo(): THREE.ExtrudeGeometry {
  const s = new THREE.Shape();
  s.moveTo(0, 0.009);
  s.lineTo(0.007, 0.009);
  s.lineTo(0.009, 0.003);
  s.lineTo(0.009, -0.012);
  s.lineTo(0.0105, -0.015);
  s.lineTo(0.009, -0.018);
  s.lineTo(0.0105, -0.022);
  s.lineTo(0.009, -0.025);
  s.lineTo(0.0105, -0.029);
  s.lineTo(0.009, -0.033);
  s.lineTo(0.014, -0.043);
  s.lineTo(0.0115, -0.047);
  s.lineTo(0.002, -0.039);
  s.lineTo(0, -0.032);
  s.closePath();
  const width = 0.04;
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: width,
    bevelEnabled: true,
    bevelSize: 0.001,
    bevelThickness: 0.001,
    bevelSegments: 2,
    curveSegments: 8,
  });
  geo.translate(0, 0, -width / 2);
  geo.rotateY(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

function latchClaspGeo(): THREE.ExtrudeGeometry {
  const s = roundedRectShape(0.018, 0.013, 0.003);
  s.holes.push(roundedRectPath(0.012, 0.007, 0.0015));
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 0.005,
    bevelEnabled: true,
    bevelSize: 0.0008,
    bevelThickness: 0.0008,
    bevelSegments: 2,
    curveSegments: 10,
  });
  geo.translate(0, 0.01, -0.0025);
  geo.computeVertexNormals();
  return geo;
}

function lidKeeperGeo(): THREE.ExtrudeGeometry {
  const s = new THREE.Shape();
  s.moveTo(0, 0.012);
  s.lineTo(0.009, 0.01);
  s.lineTo(0.011, 0.002);
  s.lineTo(0.007, -0.005);
  s.lineTo(0.0095, -0.011);
  s.lineTo(0, -0.011);
  s.closePath();
  const width = 0.04;
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: width,
    bevelEnabled: true,
    bevelSize: 0.0008,
    bevelThickness: 0.0008,
    bevelSegments: 2,
    curveSegments: 6,
  });
  geo.translate(0, 0, -width / 2);
  geo.rotateY(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

function handleFrameGeo(): THREE.ExtrudeGeometry {
  const s = new THREE.Shape();
  s.moveTo(-0.077, 0.004);
  s.lineTo(-0.077, -0.014);
  s.absarc(-0.069, -0.014, 0.008, Math.PI, (3 * Math.PI) / 2, false);
  s.lineTo(0.069, -0.022);
  s.absarc(0.069, -0.014, 0.008, -Math.PI / 2, 0, false);
  s.lineTo(0.077, 0.004);
  s.lineTo(0.065, 0.004);
  s.lineTo(0.065, -0.01);
  s.absarc(0.061, -0.01, 0.004, 0, -Math.PI / 2, true);
  s.lineTo(-0.061, -0.014);
  s.absarc(-0.061, -0.01, 0.004, (3 * Math.PI) / 2, Math.PI, true);
  s.lineTo(-0.065, 0.004);
  s.closePath();
  const geo = extrudeY(s, 0.01, 0.001, 0.001, 10);
  geo.translate(0, -0.006, 0);
  return geo;
}

function handleGripGeo(): THREE.LatheGeometry {
  const len = 0.116;
  const half = len / 2;
  const pts: THREE.Vector2[] = [new THREE.Vector2(0.0001, -half)];
  const steps = 28;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const y = -half + t * len;
    const endFlare = t < 0.09 || t > 0.91 ? 0.0011 : 0;
    const barrel = Math.sin(t * Math.PI) * 0.0012;
    const groove =
      t > 0.14 && t < 0.86 ? Math.sin(((t - 0.14) / 0.72) * Math.PI * 8) * 0.00045 : 0;
    const r = 0.0082 + barrel + endFlare + groove;
    pts.push(new THREE.Vector2(r, y));
  }
  pts.push(new THREE.Vector2(0.0001, half));
  const geo = new THREE.LatheGeometry(pts, 20);
  geo.rotateZ(Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

function valveKnobGeo(): THREE.ExtrudeGeometry {
  const s = new THREE.Shape();
  const lobes = 12;
  const segs = lobes * 4;
  for (let i = 0; i <= segs; i++) {
    const a = (i / segs) * Math.PI * 2;
    const r = 0.0098 + 0.0009 * Math.cos(a * lobes);
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) s.moveTo(x, y);
    else s.lineTo(x, y);
  }
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 0.006,
    bevelEnabled: true,
    bevelSize: 0.0008,
    bevelThickness: 0.0008,
    bevelSegments: 2,
    curveSegments: 6,
  });
  geo.computeVertexNormals();
  return geo;
}

function valveRingGeo(): THREE.ExtrudeGeometry {
  const s = new THREE.Shape();
  s.absarc(0, 0, 0.0062, 0, Math.PI * 2, false);
  const hole = new THREE.Path();
  hole.absarc(0, 0, 0.0038, 0, Math.PI * 2, true);
  s.holes.push(hole);
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 0.0016,
    bevelEnabled: false,
    curveSegments: 16,
  });
  geo.computeVertexNormals();
  return geo;
}

function beveledRibGeo(w: number, h: number, d: number): THREE.ExtrudeGeometry {
  const bs = Math.min(0.0012, w * 0.2, d * 0.2);
  const bt = Math.min(0.0012, h * 0.25);
  const s = roundedRectShape(w / 2 - bs, d / 2 - bs, Math.min(0.002, w * 0.25, d * 0.25));
  const geo = extrudeY(s, Math.max(0.0005, h - 2 * bt), bs, bt, 6);
  geo.translate(0, -h / 2, 0);
  return geo;
}

function createSharedMaterials() {
  return {
    shell: new THREE.MeshStandardMaterial({
      color: "#2b2e33",
      roughness: 0.6,
      metalness: 0.05,
    }),
    rib: new THREE.MeshStandardMaterial({
      color: "#33373d",
      roughness: 0.56,
      metalness: 0.06,
    }),
    bumper: new THREE.MeshStandardMaterial({
      color: "#22252a",
      roughness: 0.72,
      metalness: 0.03,
    }),
    latch: new THREE.MeshStandardMaterial({
      color: "#1c1e22",
      roughness: 0.48,
      metalness: 0.08,
    }),
    rubber: new THREE.MeshStandardMaterial({
      color: "#16181c",
      roughness: 0.88,
      metalness: 0.02,
    }),
    metal: new THREE.MeshStandardMaterial({
      color: "#9aa0a9",
      roughness: 0.28,
      metalness: 0.88,
    }),
    gasket: new THREE.MeshStandardMaterial({
      color: "#0d0e10",
      roughness: 0.78,
      metalness: 0.0,
    }),
  };
}

function createAssetLabelTexture(): THREE.CanvasTexture | null {
  if (typeof document === "undefined") return null;
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 288;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  ctx.fillStyle = "#e9e6dc";
  ctx.fillRect(0, 0, 512, 288);

  let seed = 155007;
  const nextRand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 0xffffffff;
  };
  for (let i = 0; i < 600; i++) {
    const x = nextRand() * 512;
    const y = nextRand() * 288;
    const alpha = 0.02 + nextRand() * 0.04;
    ctx.fillStyle = nextRand() > 0.5 ? `rgba(40,42,46,${alpha})` : `rgba(255,255,250,${alpha})`;
    ctx.fillRect(x, y, 2, 2);
  }

  ctx.strokeStyle = "#22252a";
  ctx.lineWidth = 6;
  ctx.strokeRect(12, 12, 488, 264);

  ctx.fillStyle = "#1c1e22";
  ctx.fillRect(12, 12, 488, 52);
  ctx.fillStyle = "#e9e6dc";
  ctx.font = "bold 21px monospace";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("POLICE TECHNIQUE & SCIENTIFIQUE", 256, 39);

  ctx.fillStyle = "#15171b";
  ctx.font = "bold 62px sans-serif";
  ctx.fillText("PTS · DFIR 07", 256, 134);

  ctx.fillStyle = "#3a3e45";
  ctx.fillRect(32, 184, 448, 3);

  let bx = 36;
  for (let i = 0; i < 34; i++) {
    const bw = nextRand() > 0.55 ? 5 : 2;
    if (i % 2 === 0 || nextRand() > 0.45) {
      ctx.fillStyle = "#181a1f";
      ctx.fillRect(bx, 200, bw, 54);
    }
    bx += bw + (nextRand() > 0.5 ? 3 : 2);
    if (bx > 240) break;
  }

  ctx.fillStyle = "#26292f";
  ctx.font = "bold 18px monospace";
  ctx.textAlign = "right";
  ctx.fillText("KIT TERRAIN // 1550", 476, 214);
  ctx.font = "16px monospace";
  ctx.fillStyle = "#484d56";
  ctx.fillText("INV. 2026-DFIR-007", 476, 242);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createHazardStripeTexture(): THREE.CanvasTexture | null {
  if (typeof document === "undefined") return null;
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 112;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  ctx.fillStyle = "#e3b616";
  ctx.fillRect(0, 0, 512, 112);

  ctx.save();
  ctx.beginPath();
  ctx.rect(8, 8, 496, 96);
  ctx.clip();
  ctx.fillStyle = "#15171b";
  const stripeW = 36;
  for (let x = -140; x < 640; x += stripeW * 2) {
    ctx.beginPath();
    ctx.moveTo(x, 112);
    ctx.lineTo(x + stripeW, 112);
    ctx.lineTo(x + stripeW + 112, 0);
    ctx.lineTo(x + 112, 0);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  ctx.strokeStyle = "#15171b";
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, 504, 104);

  let seed = 90421;
  const nextRand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 0xffffffff;
  };
  for (let i = 0; i < 180; i++) {
    ctx.fillStyle = `rgba(30,32,36,${0.06 + nextRand() * 0.08})`;
    ctx.fillRect(nextRand() * 512, nextRand() * 112, 2 + nextRand() * 4, 1.5);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

const CORNERS: readonly [number, number, number][] = [
  [HW - R_OUT, HD - R_OUT, 0],
  [HW - R_OUT, -(HD - R_OUT), Math.PI / 2],
  [-(HW - R_OUT), -(HD - R_OUT), Math.PI],
  [-(HW - R_OUT), HD - R_OUT, -Math.PI / 2],
];

export function CaseBase() {
  const mats = useMemo(() => createSharedMaterials(), []);

  const geos = useMemo(() => {
    const floorShape = roundedRectShape(HW - 0.0025, HD - 0.0025, R_OUT - 0.0025);
    const floor = extrudeY(floorShape, 0.004, 0.0025, 0.0025, 16);

    const wall = hollowShellGeo(HW - 0.0015, HD - 0.0015, R_OUT - 0.001, IW, ID, R_IN, 0.1115);
    const lowerSkirt = hollowShellGeo(HW, HD, R_OUT, IW + 0.001, ID + 0.001, 0.004, 0.013);
    const rimFlange = hollowShellGeo(HW + 0.0025, HD + 0.0025, R_OUT + 0.0015, IW, ID, R_IN, 0.012);
    const rimLip = hollowShellGeo(
      HW + 0.0025,
      HD + 0.0025,
      R_OUT + 0.0015,
      HW - 0.0035,
      HD - 0.0035,
      R_OUT - 0.0035,
      0.0032
    );
    const gasket = hollowShellGeo(
      HW - 0.0045,
      HD - 0.0045,
      R_OUT - 0.0045,
      HW - 0.0085,
      HD - 0.0085,
      R_OUT - 0.008,
      0.0028
    );

    const cornerBumper = cornerBumperGeo(0.104);
    const skidRail = beveledRibGeo(0.036, 0.003, 0.34);

    const sideHorizRib = beveledRibGeo(0.005, 0.0085, 0.33);
    const sideVertRib = beveledRibGeo(0.005, 0.094, 0.011);
    const backHorizRib = beveledRibGeo(0.5, 0.0085, 0.005);
    const backButtress = beveledRibGeo(0.014, 0.096, 0.007);
    const frontMidRib = beveledRibGeo(0.056, 0.0085, 0.005);
    const latchGuard = beveledRibGeo(0.011, 0.088, 0.012);

    const latchLever = latchLeverGeo();
    const latchClasp = latchClaspGeo();
    const latchPin = new THREE.CylinderGeometry(0.0023, 0.0023, 0.068, 12);
    latchPin.rotateZ(Math.PI / 2);

    const handleLug = beveledRibGeo(0.014, 0.026, 0.018);
    const handlePin = new THREE.CylinderGeometry(0.0025, 0.0025, 0.022, 12);
    handlePin.rotateZ(Math.PI / 2);
    const handleFrame = handleFrameGeo();
    const handleGrip = handleGripGeo();

    const padlockTab = padlockTabGeo();
    const padlockRing = padlockRingGeo();

    const valveBezel = new THREE.CylinderGeometry(0.0145, 0.0155, 0.005, 20);
    valveBezel.rotateX(Math.PI / 2);
    const valveKnob = valveKnobGeo();
    const valveRing = valveRingGeo();

    const hingeKnuckle = new THREE.CylinderGeometry(0.0072, 0.0072, 0.068, 16);
    hingeKnuckle.rotateZ(Math.PI / 2);
    const hingePin = new THREE.CylinderGeometry(0.0032, 0.0032, 0.5, 14);
    hingePin.rotateZ(Math.PI / 2);

    return {
      floor,
      wall,
      lowerSkirt,
      rimFlange,
      rimLip,
      gasket,
      cornerBumper,
      skidRail,
      sideHorizRib,
      sideVertRib,
      backHorizRib,
      backButtress,
      frontMidRib,
      latchGuard,
      latchLever,
      latchClasp,
      latchPin,
      handleLug,
      handlePin,
      handleFrame,
      handleGrip,
      padlockTab,
      padlockRing,
      valveBezel,
      valveKnob,
      valveRing,
      hingeKnuckle,
      hingePin,
    };
  }, []);

  const ribYs = [0.042, 0.07, 0.098] as const;
  const backHingeXs = [-0.21, -0.07, 0.07, 0.21] as const;

  return (
    <group>
      {/* Main hollow shell, floor, rim flange & O-ring gasket */}
      <mesh geometry={geos.floor} material={mats.shell} position={[0, 0.0025, 0]} castShadow receiveShadow />
      <mesh geometry={geos.wall} material={mats.shell} position={[0, 0.0115, 0]} castShadow receiveShadow />
      <mesh geometry={geos.lowerSkirt} material={mats.shell} position={[0, 0.009, 0]} castShadow receiveShadow />
      <mesh geometry={geos.rimFlange} material={mats.shell} position={[0, 0.118, 0]} castShadow receiveShadow />
      <mesh geometry={geos.rimLip} material={mats.rib} position={[0, 0.128, 0]} castShadow receiveShadow />
      <mesh geometry={geos.gasket} material={mats.gasket} position={[0, 0.1292, 0]} castShadow receiveShadow />

      {/* Bottom skid rails (sit flush on y = 0) */}
      <mesh geometry={geos.skidRail} material={mats.bumper} position={[-0.23, 0.0015, 0]} castShadow receiveShadow />
      <mesh geometry={geos.skidRail} material={mats.bumper} position={[0.23, 0.0015, 0]} castShadow receiveShadow />

      {/* 4 vertical corner bumpers */}
      {CORNERS.map(([cx, cz, rotY], i) => (
        <mesh
          key={`cb${i}`}
          geometry={geos.cornerBumper}
          material={mats.bumper}
          position={[cx, 0.014, cz]}
          rotation={[0, rotY, 0]}
          castShadow
          receiveShadow
        />
      ))}

      {/* Left & right end-wall reinforcing ribs and recessed panel frames */}
      {([-1, 1] as const).map((side) => (
        <group key={`sw${side}`}>
          {ribYs.map((ry) => (
            <mesh
              key={`shr${side}${ry}`}
              geometry={geos.sideHorizRib}
              material={mats.rib}
              position={[side * (HW - 0.0005), ry, 0]}
              castShadow
              receiveShadow
            />
          ))}
          {([-0.165, 0.165] as const).map((rz) => (
            <mesh
              key={`svr${side}${rz}`}
              geometry={geos.sideVertRib}
              material={mats.rib}
              position={[side * (HW - 0.0005), 0.07, rz]}
              castShadow
              receiveShadow
            />
          ))}
        </group>
      ))}

      {/* Back wall horizontal ribs & hinge buttresses */}
      {ribYs.map((ry) => (
        <mesh
          key={`bhr${ry}`}
          geometry={geos.backHorizRib}
          material={mats.rib}
          position={[0, ry, -(HD - 0.0005)]}
          castShadow
          receiveShadow
        />
      ))}
      {backHingeXs.map((bx) => (
        <mesh
          key={`bb${bx}`}
          geometry={geos.backButtress}
          material={mats.rib}
          position={[bx, 0.07, -(HD + 0.0005)]}
          castShadow
          receiveShadow
        />
      ))}

      {/* Front wall reinforcing ribs & latch guard shrouds */}
      {([-0.128, 0.128] as const).map((fx) =>
        ([0.046, 0.088] as const).map((fy) => (
          <mesh
            key={`fmr${fx}${fy}`}
            geometry={geos.frontMidRib}
            material={mats.rib}
            position={[fx, fy, HD - 0.0005]}
            castShadow
            receiveShadow
          />
        ))
      )}
      {([-0.232, -0.168, 0.168, 0.232] as const).map((gx) => (
        <mesh
          key={`lg${gx}`}
          geometry={geos.latchGuard}
          material={mats.rib}
          position={[gx, 0.074, HD + 0.003]}
          castShadow
          receiveShadow
        />
      ))}

      {/* Double-throw latches at x = ±0.20 */}
      {([-0.2, 0.2] as const).map((lx) => (
        <group key={`latch${lx}`} position={[lx, 0.1, HD + 0.003]}>
          <mesh geometry={geos.latchLever} material={mats.latch} castShadow receiveShadow />
          <mesh
            geometry={geos.latchClasp}
            material={mats.latch}
            position={[0, 0.003, 0.007]}
            rotation={[0.24, 0, 0]}
            castShadow
            receiveShadow
          />
          <mesh geometry={geos.latchPin} material={mats.metal} position={[0, 0, 0.003]} castShadow receiveShadow />
        </group>
      ))}

      {/* Rubberised fold-down front handle with two hinge lugs */}
      {([-0.084, 0.084] as const).map((hx) => (
        <group key={`hlug${hx}`}>
          <mesh
            geometry={geos.handleLug}
            material={mats.latch}
            position={[hx, 0.078, HD + 0.005]}
            castShadow
            receiveShadow
          />
          <mesh
            geometry={geos.handlePin}
            material={mats.metal}
            position={[hx * 0.95, 0.078, HD + 0.01]}
            castShadow
            receiveShadow
          />
        </group>
      ))}
      <group position={[0, 0.078, HD + 0.01]} rotation={[0.26, 0, 0]}>
        <mesh geometry={geos.handleFrame} material={mats.latch} castShadow receiveShadow />
        <mesh geometry={geos.handleGrip} material={mats.rubber} position={[0, 0, 0.018]} castShadow receiveShadow />
      </group>

      {/* Padlock holes with stainless reinforcing bushings */}
      {([-0.135, 0.135] as const).map((px) => (
        <group key={`pl${px}`} position={[px, 0.121, HD + 0.001]}>
          <mesh geometry={geos.padlockTab} material={mats.shell} castShadow receiveShadow />
          <mesh geometry={geos.padlockRing} material={mats.metal} position={[0, -0.0003, 0]} castShadow receiveShadow />
        </group>
      ))}

      {/* Pressure purge valve knob */}
      <group position={[0, 0.036, HD - 0.0005]}>
        <mesh geometry={geos.valveBezel} material={mats.latch} position={[0, 0, 0.0015]} castShadow receiveShadow />
        <mesh geometry={geos.valveKnob} material={mats.latch} position={[0, 0, 0.002]} castShadow receiveShadow />
        <mesh geometry={geos.valveRing} material={mats.metal} position={[0, 0, 0.0082]} castShadow receiveShadow />
      </group>

      {/* Full-length piano/peg hinge at back top edge (y = 0.13, z = -0.22) */}
      {backHingeXs.map((hx) => (
        <mesh
          key={`hk${hx}`}
          geometry={geos.hingeKnuckle}
          material={mats.shell}
          position={[hx, BASE_H, -HD]}
          castShadow
          receiveShadow
        />
      ))}
      <mesh
        geometry={geos.hingePin}
        material={mats.metal}
        position={[0, BASE_H, -HD]}
        castShadow
        receiveShadow
      />
    </group>
  );
}

export function CaseLid() {
  const mats = useMemo(() => {
    const base = createSharedMaterials();
    const labelTex = createAssetLabelTexture();
    const hazardTex = createHazardStripeTexture();
    const label = new THREE.MeshStandardMaterial({
      color: labelTex ? "#ffffff" : "#e9e6dc",
      map: labelTex ?? undefined,
      roughness: 0.76,
      metalness: 0.0,
    });
    const hazard = new THREE.MeshPhysicalMaterial({
      color: hazardTex ? "#ffffff" : "#e3b616",
      map: hazardTex ?? undefined,
      roughness: 0.48,
      metalness: 0.04,
      clearcoat: 0.25,
      clearcoatRoughness: 0.4,
    });
    return { ...base, label, hazard };
  }, []);

  const geos = useMemo(() => {
    const rimFlange = hollowShellGeo(HW + 0.0025, HD + 0.0025, R_OUT + 0.0015, IW, ID, R_IN, 0.01);
    const sealBand = hollowShellGeo(
      HW - 0.0045,
      HD - 0.0045,
      R_OUT - 0.0045,
      HW - 0.0085,
      HD - 0.0085,
      R_OUT - 0.008,
      0.002
    );
    const wall = hollowShellGeo(HW - 0.0015, HD - 0.0015, R_OUT - 0.001, IW, ID, R_IN, 0.032);

    const topShape = roundedRectShape(HW - 0.003, HD - 0.003, R_OUT - 0.003);
    const topPlate = extrudeY(topShape, 0.0035, 0.003, 0.003, 16);

    const topFrame = hollowShellGeo(0.294, 0.204, 0.016, 0.278, 0.188, 0.01, 0.0035);
    const topLongRib = beveledRibGeo(0.016, 0.0045, 0.354);
    const topCrossRib = beveledRibGeo(0.26, 0.004, 0.014);

    const labelPlane = new THREE.PlaneGeometry(0.16, 0.09);
    labelPlane.rotateX(-Math.PI / 2);
    const hazardPlane = new THREE.PlaneGeometry(0.195, 0.038);
    hazardPlane.rotateX(-Math.PI / 2);

    const cornerBumper = cornerBumperGeo(0.036);
    const sideRib = beveledRibGeo(0.005, 0.008, 0.33);
    const backRib = beveledRibGeo(0.5, 0.008, 0.005);
    const frontRib = beveledRibGeo(0.22, 0.008, 0.005);

    const keeperGuard = beveledRibGeo(0.011, 0.036, 0.012);
    const keeperCatch = lidKeeperGeo();
    const keeperPin = new THREE.CylinderGeometry(0.0021, 0.0021, 0.064, 12);
    keeperPin.rotateZ(Math.PI / 2);

    const padlockTab = padlockTabGeo();
    const padlockRing = padlockRingGeo();

    const hingeKnuckle = new THREE.CylinderGeometry(0.0072, 0.0072, 0.066, 16);
    hingeKnuckle.rotateZ(Math.PI / 2);
    const hingeGusset = beveledRibGeo(0.056, 0.024, 0.008);

    return {
      rimFlange,
      sealBand,
      wall,
      topPlate,
      topFrame,
      topLongRib,
      topCrossRib,
      labelPlane,
      hazardPlane,
      cornerBumper,
      sideRib,
      backRib,
      frontRib,
      keeperGuard,
      keeperCatch,
      keeperPin,
      padlockTab,
      padlockRing,
      hingeKnuckle,
      hingeGusset,
    };
  }, []);

  const topRibXs = [-0.245, -0.2, -0.155, 0.155, 0.2, 0.245] as const;
  const lidHingeXs = [-0.14, 0, 0.14] as const;

  return (
    <group>
      {/* Hollow lid shell centered at z = 0.22 (spans z in [0, 0.44]) */}
      <mesh geometry={geos.rimFlange} material={mats.shell} position={[0, 0, HD]} castShadow receiveShadow />
      <mesh geometry={geos.sealBand} material={mats.gasket} position={[0, 0, HD]} castShadow receiveShadow />
      <mesh geometry={geos.wall} material={mats.shell} position={[0, 0.01, HD]} castShadow receiveShadow />
      <mesh geometry={geos.topPlate} material={mats.shell} position={[0, 0.0405, HD]} castShadow receiveShadow />

      {/* Outer lid face (y = 0.05): perimeter frame & parallel reinforcing ribs */}
      <mesh geometry={geos.topFrame} material={mats.rib} position={[0, 0.0495, HD]} castShadow receiveShadow />
      {topRibXs.map((rx) => (
        <mesh
          key={`tlr${rx}`}
          geometry={geos.topLongRib}
          material={mats.rib}
          position={[rx, 0.052, HD]}
          castShadow
          receiveShadow
        />
      ))}
      <mesh geometry={geos.topCrossRib} material={mats.rib} position={[0, 0.0518, 0.115]} castShadow receiveShadow />
      <mesh geometry={geos.topCrossRib} material={mats.rib} position={[0, 0.0518, 0.335]} castShadow receiveShadow />

      {/* Asset label sticker ("PTS · DFIR 07") & yellow/black hazard stripe sticker */}
      <mesh geometry={geos.labelPlane} material={mats.label} position={[0, 0.0506, 0.192]} castShadow receiveShadow />
      <mesh
        geometry={geos.hazardPlane}
        material={mats.hazard}
        position={[0, 0.0506, 0.284]}
        castShadow
        receiveShadow
      />

      {/* 4 lid corner bumpers */}
      {CORNERS.map(([cx, cz, rotY], i) => (
        <mesh
          key={`lcb${i}`}
          geometry={geos.cornerBumper}
          material={mats.bumper}
          position={[cx, 0.008, cz + HD]}
          rotation={[0, rotY, 0]}
          castShadow
          receiveShadow
        />
      ))}

      {/* Side, back & front wall horizontal ribs */}
      <mesh geometry={geos.sideRib} material={mats.rib} position={[-(HW - 0.0005), 0.026, HD]} castShadow receiveShadow />
      <mesh geometry={geos.sideRib} material={mats.rib} position={[HW - 0.0005, 0.026, HD]} castShadow receiveShadow />
      <mesh geometry={geos.backRib} material={mats.rib} position={[0, 0.026, 0.0005]} castShadow receiveShadow />
      <mesh geometry={geos.frontRib} material={mats.rib} position={[0, 0.026, 0.4395]} castShadow receiveShadow />

      {/* Lid latch keepers on front edge (z = 0.44) at x = ±0.20 */}
      {([-0.2, 0.2] as const).map((lx) => (
        <group key={`lk${lx}`} position={[lx, 0.024, 0.442]}>
          <mesh geometry={geos.keeperGuard} material={mats.rib} position={[-0.032, 0, 0.001]} castShadow receiveShadow />
          <mesh geometry={geos.keeperGuard} material={mats.rib} position={[0.032, 0, 0.001]} castShadow receiveShadow />
          <mesh geometry={geos.keeperCatch} material={mats.latch} position={[0, -0.002, 0]} castShadow receiveShadow />
          <mesh geometry={geos.keeperPin} material={mats.metal} position={[0, -0.006, 0.004]} castShadow receiveShadow />
        </group>
      ))}

      {/* Lid padlock holes matching base at x = ±0.135 */}
      {([-0.135, 0.135] as const).map((px) => (
        <group key={`lpl${px}`} position={[px, 0.002, 0.441]}>
          <mesh geometry={geos.padlockTab} material={mats.shell} castShadow receiveShadow />
          <mesh geometry={geos.padlockRing} material={mats.metal} position={[0, -0.0003, 0]} castShadow receiveShadow />
        </group>
      ))}

      {/* Interleaved piano/peg hinge knuckles along z = 0, y = 0 */}
      {lidHingeXs.map((hx) => (
        <group key={`lhk${hx}`}>
          <mesh
            geometry={geos.hingeKnuckle}
            material={mats.shell}
            position={[hx, 0, 0]}
            castShadow
            receiveShadow
          />
          <mesh
            geometry={geos.hingeGusset}
            material={mats.rib}
            position={[hx, 0.015, 0.002]}
            castShadow
            receiveShadow
          />
        </group>
      ))}
    </group>
  );
}
