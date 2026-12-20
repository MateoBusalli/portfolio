/* Rue barrée : barrières Vauban, rubalise, cônes, panneau (modèle conçu avec Gemini) */
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { ThreeElements } from "@react-three/fiber";

interface Transform3D {
  x: number;
  y: number;
  z: number;
  rotY: number;
}

function hash01(seed: number): number {
  const s = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

function hashSigned(seed: number): number {
  return hash01(seed) * 2 - 1;
}

function mergeParts(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const normalized: THREE.BufferGeometry[] = [];
  for (const part of parts) {
    const geo = part.index ? part.toNonIndexed() : part.clone();
    part.dispose();
    if (!geo.getAttribute("normal")) {
      geo.computeVertexNormals();
    }
    if (!geo.getAttribute("uv")) {
      const count = geo.getAttribute("position").count;
      geo.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(count * 2), 2));
    }
    for (const attr of Object.keys(geo.attributes)) {
      if (attr !== "position" && attr !== "normal" && attr !== "uv") {
        geo.deleteAttribute(attr);
      }
    }
    normalized.push(geo);
  }
  const merged = mergeGeometries(normalized, false);
  for (const geo of normalized) {
    geo.dispose();
  }
  if (!merged) {
    return new THREE.BufferGeometry();
  }
  merged.computeBoundingSphere();
  return merged;
}

function makeSegmentCylinder(
  a: THREE.Vector3,
  b: THREE.Vector3,
  radiusTop: number,
  radiusBottom: number,
  radialSegments = 8
): THREE.BufferGeometry {
  const dir = new THREE.Vector3().subVectors(b, a);
  const length = dir.length();
  const geo = new THREE.CylinderGeometry(radiusTop, radiusBottom, length, radialSegments);
  const mid = new THREE.Vector3().addVectors(a, b).multiplyScalar(0.5);
  const quat = new THREE.Quaternion().setFromUnitVectors(
    new THREE.Vector3(0, 1, 0),
    dir.normalize()
  );
  geo.applyMatrix4(new THREE.Matrix4().compose(mid, quat, new THREE.Vector3(1, 1, 1)));
  return geo;
}

function makeSegmentBox(
  a: THREE.Vector3,
  b: THREE.Vector3,
  widthX: number,
  depthZ: number
): THREE.BufferGeometry {
  const dir = new THREE.Vector3().subVectors(b, a);
  const length = dir.length();
  const geo = new THREE.BoxGeometry(widthX, length, depthZ);
  const mid = new THREE.Vector3().addVectors(a, b).multiplyScalar(0.5);
  const quat = new THREE.Quaternion().setFromUnitVectors(
    new THREE.Vector3(0, 1, 0),
    dir.normalize()
  );
  geo.applyMatrix4(new THREE.Matrix4().compose(mid, quat, new THREE.Vector3(1, 1, 1)));
  return geo;
}

function createGalvanisedTextures(): {
  colorMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const size = 256;
  const colorCanvas = document.createElement("canvas");
  colorCanvas.width = size;
  colorCanvas.height = size;
  const cCtx = colorCanvas.getContext("2d");
  if (cCtx) {
    cCtx.fillStyle = "#6c747e";
    cCtx.fillRect(0, 0, size, size);
    for (let i = 0; i < 420; i++) {
      const x = hash01(i * 3.1 + 1) * size;
      const y = hash01(i * 5.7 + 2) * size;
      const w = 6 + hash01(i * 7.3 + 3) * 18;
      const h = 6 + hash01(i * 9.1 + 4) * 18;
      const v = Math.floor(96 + hash01(i * 11.9 + 5) * 44);
      cCtx.fillStyle = `rgba(${v - 4}, ${v}, ${v + 8}, 0.24)`;
      cCtx.fillRect(x, y, w, h);
    }
    for (let i = 0; i < 65; i++) {
      const x = hash01(i * 13.3 + 17) * size;
      const w = 1 + hash01(i * 17.1 + 19) * 2.5;
      cCtx.fillStyle = "rgba(28, 33, 39, 0.22)";
      cCtx.fillRect(x, 0, w, size);
    }
  }

  const roughCanvas = document.createElement("canvas");
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext("2d");
  if (rCtx) {
    rCtx.fillStyle = "#484848";
    rCtx.fillRect(0, 0, size, size);
    for (let i = 0; i < 180; i++) {
      const x = hash01(i * 4.7 + 41) * size;
      const y = hash01(i * 8.3 + 43) * size;
      const r = 4 + hash01(i * 12.1 + 47) * 14;
      const shade = Math.floor(38 + hash01(i * 15.7 + 53) * 48);
      rCtx.fillStyle = `rgba(${shade}, ${shade}, ${shade}, 0.35)`;
      rCtx.beginPath();
      rCtx.arc(x, y, r, 0, Math.PI * 2);
      rCtx.fill();
    }
    for (let i = 0; i < 80; i++) {
      const x = hash01(i * 19.3 + 61) * size;
      const w = 1.5 + hash01(i * 23.1 + 67) * 3;
      rCtx.fillStyle = "rgba(22, 22, 22, 0.55)";
      rCtx.fillRect(x, 0, w, size);
    }
  }

  const colorMap = new THREE.CanvasTexture(colorCanvas);
  colorMap.colorSpace = THREE.SRGBColorSpace;
  colorMap.wrapS = THREE.RepeatWrapping;
  colorMap.wrapT = THREE.RepeatWrapping;
  colorMap.repeat.set(2, 2);

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(2, 2);

  return { colorMap, roughnessMap };
}

function createPoliceTapeTexture(): THREE.CanvasTexture {
  const width = 1024;
  const height = 128;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 0, height);
    grad.addColorStop(0, "#cfa715");
    grad.addColorStop(0.25, "#e6be1c");
    grad.addColorStop(0.75, "#dbb218");
    grad.addColorStop(1, "#bc9610");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);

    ctx.fillStyle = "#141618";
    ctx.fillRect(0, 7, width, 6);
    ctx.fillRect(0, height - 13, width, 6);

    ctx.fillStyle = "#111315";
    ctx.font = '900 42px "Arial Narrow", "Helvetica Neue", Arial, sans-serif';
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("POLICE NATIONALE - NE PAS FRANCHIR", width * 0.5, height * 0.52, width - 64);

    ctx.fillStyle = "#111315";
    ctx.fillRect(10, height * 0.5 - 6, 12, 12);
    ctx.fillRect(width - 22, height * 0.5 - 6, 12, 12);

    for (let i = 0; i < 90; i++) {
      const x = hash01(i * 6.3 + 91) * width;
      const y = hash01(i * 9.7 + 97) * height;
      const w = 1 + hash01(i * 11.3 + 101) * 2;
      const h = 8 + hash01(i * 13.7 + 103) * 26;
      ctx.fillStyle = "rgba(18, 22, 26, 0.12)";
      ctx.fillRect(x, y, w, h);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = 4;
  return tex;
}

function createRouteBarreeTexture(): THREE.CanvasTexture {
  const width = 512;
  const height = 276;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const bg = ctx.createLinearGradient(0, 0, 0, height);
    bg.addColorStop(0, "#d7a516");
    bg.addColorStop(0.5, "#e2b21c");
    bg.addColorStop(1, "#be8d10");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, width, height);

    const pad = 16;
    const r = 18;
    ctx.strokeStyle = "#141618";
    ctx.lineWidth = 14;
    ctx.beginPath();
    ctx.moveTo(pad + r, pad);
    ctx.lineTo(width - pad - r, pad);
    ctx.quadraticCurveTo(width - pad, pad, width - pad, pad + r);
    ctx.lineTo(width - pad, height - pad - r);
    ctx.quadraticCurveTo(width - pad, height - pad, width - pad - r, height - pad);
    ctx.lineTo(pad + r, height - pad);
    ctx.quadraticCurveTo(pad, height - pad, pad, height - pad - r);
    ctx.lineTo(pad, pad + r);
    ctx.quadraticCurveTo(pad, pad, pad + r, pad);
    ctx.closePath();
    ctx.stroke();

    ctx.fillStyle = "#121417";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = '900 84px "Arial Narrow", "Helvetica Neue", Arial, sans-serif';
    ctx.fillText("ROUTE", width * 0.5, height * 0.35);
    ctx.fillText("BARREE", width * 0.5, height * 0.69);

    ctx.fillStyle = "#2b3036";
    const bolts: [number, number][] = [
      [width * 0.5, 36],
      [width * 0.5, height - 36],
    ];
    for (const [bx, by] of bolts) {
      ctx.beginPath();
      ctx.arc(bx, by, 5, 0, Math.PI * 2);
      ctx.fill();
    }

    for (let i = 0; i < 65; i++) {
      const x = hash01(i * 5.9 + 211) * width;
      const y = hash01(i * 8.1 + 223) * height;
      const h = 14 + hash01(i * 12.7 + 227) * 58;
      ctx.fillStyle = "rgba(18, 22, 26, 0.11)";
      ctx.fillRect(x, y, 2, h);
    }

    const vignette = ctx.createRadialGradient(
      width * 0.5,
      height * 0.5,
      height * 0.25,
      width * 0.5,
      height * 0.5,
      width * 0.62
    );
    vignette.addColorStop(0, "rgba(0, 0, 0, 0)");
    vignette.addColorStop(1, "rgba(10, 12, 14, 0.28)");
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, width, height);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function buildVaubanBarrierGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const outerR = 0.0175;
  const cornerR = 0.08;
  const postX = 0.92;
  const topY = 1.1 - outerR;
  const cornerCenterY = topY - cornerR;
  const cornerCenterX = postX - cornerR;
  const bottomRailY = 0.21;

  parts.push(
    makeSegmentCylinder(
      new THREE.Vector3(-postX, 0.012, 0),
      new THREE.Vector3(-postX, cornerCenterY, 0),
      outerR,
      outerR,
      8
    )
  );
  parts.push(
    makeSegmentCylinder(
      new THREE.Vector3(postX, 0.012, 0),
      new THREE.Vector3(postX, cornerCenterY, 0),
      outerR,
      outerR,
      8
    )
  );
  parts.push(
    makeSegmentCylinder(
      new THREE.Vector3(-cornerCenterX, topY, 0),
      new THREE.Vector3(cornerCenterX, topY, 0),
      outerR,
      outerR,
      8
    )
  );

  const rightCorner = new THREE.TorusGeometry(cornerR, outerR, 8, 8, Math.PI * 0.5);
  rightCorner.translate(cornerCenterX, cornerCenterY, 0);
  parts.push(rightCorner);

  const leftCorner = new THREE.TorusGeometry(cornerR, outerR, 8, 8, Math.PI * 0.5);
  leftCorner.rotateZ(Math.PI * 0.5);
  leftCorner.translate(-cornerCenterX, cornerCenterY, 0);
  parts.push(leftCorner);

  parts.push(
    makeSegmentCylinder(
      new THREE.Vector3(-postX, bottomRailY, 0),
      new THREE.Vector3(postX, bottomRailY, 0),
      0.0145,
      0.0145,
      8
    )
  );

  const barCount = 14;
  const firstBarX = -0.8;
  const lastBarX = 0.8;
  for (let i = 0; i < barCount; i++) {
    const t = i / (barCount - 1);
    const bx = firstBarX + (lastBarX - firstBarX) * t;
    parts.push(
      makeSegmentCylinder(
        new THREE.Vector3(bx, bottomRailY, 0),
        new THREE.Vector3(bx, topY, 0),
        0.008,
        0.008,
        6
      )
    );
  }

  const plaque = new THREE.BoxGeometry(0.36, 0.14, 0.009);
  plaque.translate(0, 0.7, 0);
  parts.push(plaque);

  for (const side of [-1, 1]) {
    const fx = side * postX;
    const flatFoot = new THREE.BoxGeometry(0.062, 0.012, 0.5);
    flatFoot.translate(fx, 0.006, 0);
    parts.push(flatFoot);

    const collar = new THREE.BoxGeometry(0.056, 0.022, 0.064);
    collar.translate(fx, 0.02, 0);
    parts.push(collar);

    for (const zDir of [-1, 1]) {
      parts.push(
        makeSegmentBox(
          new THREE.Vector3(fx, 0.012, zDir * 0.19),
          new THREE.Vector3(fx, 0.16, zDir * 0.014),
          0.028,
          0.01
        )
      );
    }
  }

  for (const hy of [0.36, 0.84]) {
    parts.push(
      makeSegmentCylinder(
        new THREE.Vector3(postX, hy, 0),
        new THREE.Vector3(postX + 0.072, hy, 0),
        0.0065,
        0.0065,
        6
      )
    );
    parts.push(
      makeSegmentCylinder(
        new THREE.Vector3(postX + 0.072, hy - 0.048, 0),
        new THREE.Vector3(postX + 0.072, hy + 0.004, 0),
        0.0065,
        0.0065,
        6
      )
    );

    for (const zOff of [-0.016, 0.016]) {
      parts.push(
        makeSegmentCylinder(
          new THREE.Vector3(-postX - 0.07, hy, zOff),
          new THREE.Vector3(-postX, hy, zOff),
          0.0055,
          0.0055,
          6
        )
      );
    }
    parts.push(
      makeSegmentCylinder(
        new THREE.Vector3(-postX - 0.07, hy, -0.016),
        new THREE.Vector3(-postX - 0.07, hy, 0.016),
        0.0055,
        0.0055,
        6
      )
    );
  }

  return mergeParts(parts);
}

function buildConeGeometries(): {
  baseGeo: THREE.BufferGeometry;
  bodyGeo: THREE.BufferGeometry;
  bandGeo: THREE.BufferGeometry;
} {
  const baseParts: THREE.BufferGeometry[] = [];
  const plinth = new THREE.CylinderGeometry(0.24, 0.27, 0.044, 4);
  plinth.rotateY(Math.PI * 0.25);
  plinth.translate(0, 0.022, 0);
  baseParts.push(plinth);

  const collar = new THREE.CylinderGeometry(0.146, 0.165, 0.024, 18);
  collar.translate(0, 0.052, 0);
  baseParts.push(collar);

  const y0 = 0.044;
  const y1 = 0.74;
  const r0 = 0.145;
  const r1 = 0.036;
  const radiusAt = (y: number): number => r0 + ((r1 - r0) * (y - y0)) / (y1 - y0);

  const bodyParts: THREE.BufferGeometry[] = [];
  const coneBody = new THREE.CylinderGeometry(r1, r0, y1 - y0, 20, 1, false);
  coneBody.translate(0, (y0 + y1) * 0.5, 0);
  bodyParts.push(coneBody);

  const topLip = new THREE.TorusGeometry(r1 - 0.003, 0.007, 8, 18);
  topLip.rotateX(Math.PI * 0.5);
  topLip.translate(0, y1, 0);
  bodyParts.push(topLip);

  const bandParts: THREE.BufferGeometry[] = [];
  const bandSpans: [number, number][] = [
    [0.23, 0.35],
    [0.45, 0.57],
  ];
  for (const [by0, by1] of bandSpans) {
    const sleeve = new THREE.CylinderGeometry(
      radiusAt(by1) + 0.0022,
      radiusAt(by0) + 0.0022,
      by1 - by0,
      20,
      1,
      true
    );
    sleeve.translate(0, (by0 + by1) * 0.5, 0);
    bandParts.push(sleeve);
  }

  return {
    baseGeo: mergeParts(baseParts),
    bodyGeo: mergeParts(bodyParts),
    bandGeo: mergeParts(bandParts),
  };
}

function buildFoldingSignGeometries(): {
  standGeo: THREE.BufferGeometry;
  faceGeo: THREE.BufferGeometry;
} {
  const standParts: THREE.BufferGeometry[] = [];
  const tube = 0.022;
  const frontBottomY = 0.01;
  const topY = 1.08;
  const frontBottomZ = 0.26;
  const frontTopZ = 0.0;
  const rearBottomZ = -0.32;
  const rearTopZ = -0.02;

  const frontZAt = (y: number): number =>
    frontBottomZ + ((frontTopZ - frontBottomZ) * (y - frontBottomY)) / (topY - frontBottomY);
  const rearZAt = (y: number): number =>
    rearBottomZ + ((rearTopZ - rearBottomZ) * (y - frontBottomY)) / (topY - frontBottomY);
  const frontXAt = (side: number, y: number): number =>
    side * (0.3 + ((0.24 - 0.3) * (y - frontBottomY)) / (topY - frontBottomY));
  const rearXAt = (side: number, y: number): number =>
    side * (0.29 + ((0.24 - 0.29) * (y - frontBottomY)) / (topY - frontBottomY));

  for (const side of [-1, 1]) {
    standParts.push(
      makeSegmentBox(
        new THREE.Vector3(frontXAt(side, frontBottomY), frontBottomY, frontBottomZ),
        new THREE.Vector3(frontXAt(side, topY), topY, frontTopZ),
        tube,
        tube
      )
    );
    standParts.push(
      makeSegmentBox(
        new THREE.Vector3(rearXAt(side, frontBottomY), frontBottomY, rearBottomZ),
        new THREE.Vector3(rearXAt(side, topY), topY, rearTopZ),
        tube,
        tube
      )
    );

    const frontFoot = new THREE.BoxGeometry(0.036, 0.012, 0.04);
    frontFoot.translate(frontXAt(side, frontBottomY), 0.006, frontBottomZ);
    standParts.push(frontFoot);

    const rearFoot = new THREE.BoxGeometry(0.036, 0.012, 0.04);
    rearFoot.translate(rearXAt(side, frontBottomY), 0.006, rearBottomZ);
    standParts.push(rearFoot);

    const stayY = 0.38;
    standParts.push(
      makeSegmentBox(
        new THREE.Vector3(frontXAt(side, stayY), stayY, frontZAt(stayY)),
        new THREE.Vector3(rearXAt(side, stayY), stayY, rearZAt(stayY)),
        0.008,
        0.018
      )
    );
  }

  standParts.push(
    makeSegmentCylinder(
      new THREE.Vector3(-0.265, topY, -0.01),
      new THREE.Vector3(0.265, topY, -0.01),
      0.014,
      0.014,
      8
    )
  );

  for (const barY of [0.32, 0.94]) {
    standParts.push(
      makeSegmentBox(
        new THREE.Vector3(frontXAt(-1, barY), barY, frontZAt(barY)),
        new THREE.Vector3(frontXAt(1, barY), barY, frontZAt(barY)),
        0.016,
        0.016
      )
    );
  }

  standParts.push(
    makeSegmentBox(
      new THREE.Vector3(rearXAt(-1, 0.32), 0.32, rearZAt(0.32)),
      new THREE.Vector3(rearXAt(1, 0.32), 0.32, rearZAt(0.32)),
      0.014,
      0.014
    )
  );

  const tilt = Math.atan2(frontBottomZ - frontTopZ, topY - frontBottomY);
  const normalY = Math.sin(tilt);
  const normalZ = Math.cos(tilt);
  const panelCenterY = 0.72;
  const panelBaseZ = frontZAt(panelCenterY);
  const panelThickness = 0.014;
  const offset = tube * 0.5 + panelThickness * 0.5;

  const backing = new THREE.BoxGeometry(0.84, 0.45, panelThickness);
  backing.rotateX(-tilt);
  backing.translate(0, panelCenterY + normalY * offset, panelBaseZ + normalZ * offset);
  standParts.push(backing);

  const faceOffset = tube * 0.5 + panelThickness + 0.0018;
  const faceGeo = new THREE.PlaneGeometry(0.81, 0.425);
  faceGeo.rotateX(-tilt);
  faceGeo.translate(0, panelCenterY + normalY * faceOffset, panelBaseZ + normalZ * faceOffset);
  faceGeo.computeBoundingSphere();

  return {
    standGeo: mergeParts(standParts),
    faceGeo,
  };
}

function barrierLocalToWorld(b: Transform3D, lx: number, ly: number, lz: number): THREE.Vector3 {
  const c = Math.cos(b.rotY);
  const s = Math.sin(b.rotY);
  return new THREE.Vector3(b.x + lx * c + lz * s, ly, b.z - lx * s + lz * c);
}

function buildPoliceTapeGeometries(
  width: number,
  barriers: Transform3D[]
): {
  ribbonGeo: THREE.BufferGeometry;
  tiesGeo: THREE.BufferGeometry;
} {
  const tapeHeight = 0.075;
  const repeatLength = 1.05;
  const halfW = width * 0.5;

  const anchors: { pos: THREE.Vector3; isBarrierSpanNext: boolean }[] = [];
  anchors.push({
    pos: new THREE.Vector3(-halfW, 1.04, barriers[0].z * 0.35),
    isBarrierSpanNext: false,
  });

  for (let i = 0; i < barriers.length; i++) {
    const b = barriers[i];
    anchors.push({
      pos: barrierLocalToWorld(b, -0.82, 1.065, 0.025),
      isBarrierSpanNext: true,
    });
    anchors.push({
      pos: barrierLocalToWorld(b, 0.82, 1.065, 0.025),
      isBarrierSpanNext: false,
    });
  }

  anchors.push({
    pos: new THREE.Vector3(halfW, 1.04, barriers[barriers.length - 1].z * 0.35),
    isBarrierSpanNext: false,
  });

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  let vertexBase = 0;
  let cumulativeArc = 0;

  const upAxis = new THREE.Vector3(0, 1, 0);

  for (let sIdx = 0; sIdx < anchors.length - 1; sIdx++) {
    const a = anchors[sIdx].pos;
    const b = anchors[sIdx + 1].pos;
    const isAcrossBarrier = anchors[sIdx].isBarrierSpanNext;
    const dist = a.distanceTo(b);
    const segs = Math.max(6, Math.ceil(dist * 9));
    const sag = isAcrossBarrier
      ? 0.048 + hash01(sIdx * 17.3 + 5) * 0.025
      : Math.min(0.19, Math.max(0.032, dist * 0.125 + hash01(sIdx * 11.7 + 9) * 0.025));
    const zFlutterAmp = isAcrossBarrier ? 0.012 : 0.018;

    const spanCenters: THREE.Vector3[] = [];
    for (let k = 0; k <= segs; k++) {
      const t = k / segs;
      const p = new THREE.Vector3().lerpVectors(a, b, t);
      const droop = 4 * t * (1 - t);
      p.y -= sag * droop;
      p.z += Math.sin(t * Math.PI * 2 + sIdx * 1.7) * zFlutterAmp * droop;
      spanCenters.push(p);
    }

    for (let k = 0; k <= segs; k++) {
      const center = spanCenters[k];
      if (k > 0) {
        cumulativeArc += center.distanceTo(spanCenters[k - 1]);
      }

      const prev = spanCenters[Math.max(0, k - 1)];
      const next = spanCenters[Math.min(segs, k + 1)];
      const tangent = new THREE.Vector3().subVectors(next, prev).normalize();

      const roll = Math.sin(cumulativeArc * 1.45 + sIdx * 0.9) * 0.11;
      const sideNormal = new THREE.Vector3().crossVectors(tangent, upAxis).normalize();
      const ribbonUp = new THREE.Vector3()
        .copy(upAxis)
        .multiplyScalar(Math.cos(roll))
        .addScaledVector(sideNormal, Math.sin(roll))
        .normalize();

      const bot = new THREE.Vector3().copy(center).addScaledVector(ribbonUp, -tapeHeight * 0.5);
      const top = new THREE.Vector3().copy(center).addScaledVector(ribbonUp, tapeHeight * 0.5);

      positions.push(bot.x, bot.y, bot.z, top.x, top.y, top.z);
      const u = cumulativeArc / repeatLength;
      uvs.push(u, 0, u, 1);

      if (k < segs) {
        const i0 = vertexBase + k * 2;
        const i1 = i0 + 1;
        const i2 = i0 + 2;
        const i3 = i0 + 3;
        indices.push(i0, i2, i3, i0, i3, i1);
      }
    }

    vertexBase += (segs + 1) * 2;
  }

  const ribbonGeo = new THREE.BufferGeometry();
  ribbonGeo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  ribbonGeo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  ribbonGeo.setIndex(indices);
  ribbonGeo.computeVertexNormals();
  ribbonGeo.computeBoundingSphere();

  const tieParts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < barriers.length; i++) {
    const b = barriers[i];
    for (const side of [-1, 1]) {
      const lx = side * 0.82;
      const wrapCenter = barrierLocalToWorld(b, lx, 1.0825, 0);
      const wrap = new THREE.CylinderGeometry(0.024, 0.024, 0.044, 8, 1, true);
      wrap.rotateZ(Math.PI * 0.5);
      wrap.rotateY(b.rotY);
      wrap.translate(wrapCenter.x, wrapCenter.y, wrapCenter.z);
      tieParts.push(wrap);

      if ((i + (side > 0 ? 1 : 0)) % 2 === 0) {
        const tailLen = 0.09 + hash01(i * 19.1 + side * 7.3) * 0.05;
        const tailTop = barrierLocalToWorld(b, lx, 1.06, 0.024);
        const tail = new THREE.PlaneGeometry(0.036, tailLen);
        tail.rotateY(b.rotY + hashSigned(i * 23.7 + side * 3.1) * 0.25);
        tail.rotateX(0.12);
        tail.translate(tailTop.x, tailTop.y - tailLen * 0.5, tailTop.z + 0.008);
        tieParts.push(tail);
      }
    }
  }

  return {
    ribbonGeo,
    tiesGeo: mergeParts(tieParts),
  };
}

function applyInstanceTransforms(
  mesh: THREE.InstancedMesh | null,
  transforms: Transform3D[]
): void {
  if (!mesh) return;
  const dummy = new THREE.Object3D();
  for (let i = 0; i < transforms.length; i++) {
    const t = transforms[i];
    dummy.position.set(t.x, t.y, t.z);
    dummy.rotation.set(0, t.rotY, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
  }
  mesh.instanceMatrix.needsUpdate = true;
  mesh.computeBoundingSphere();
}

export function PoliceCordon({
  width = 12,
  ...props
}: { width?: number } & ThreeElements["group"]) {
  const safeWidth = Math.max(2.6, width);

  const staticAssets = useMemo(() => {
    const galvTex = createGalvanisedTextures();
    const tapeTex = createPoliceTapeTexture();
    const signTex = createRouteBarreeTexture();

    const barrierGeo = buildVaubanBarrierGeometry();
    const coneGeos = buildConeGeometries();
    const signGeos = buildFoldingSignGeometries();

    const galvanisedMat = new THREE.MeshStandardMaterial({
      color: "#8b949e",
      map: galvTex.colorMap,
      roughnessMap: galvTex.roughnessMap,
      metalness: 0.86,
      roughness: 0.9,
    });

    const standMetalMat = new THREE.MeshStandardMaterial({
      color: "#4d555e",
      map: galvTex.colorMap,
      roughnessMap: galvTex.roughnessMap,
      metalness: 0.82,
      roughness: 0.85,
    });

    const tapeMat = new THREE.MeshStandardMaterial({
      map: tapeTex,
      roughness: 0.26,
      metalness: 0.04,
      side: THREE.DoubleSide,
    });

    const tapeTieMat = new THREE.MeshStandardMaterial({
      color: "#d4ad16",
      roughness: 0.28,
      metalness: 0.04,
      side: THREE.DoubleSide,
    });

    const coneBaseMat = new THREE.MeshStandardMaterial({
      color: "#17191c",
      roughness: 0.34,
      metalness: 0.06,
    });

    const coneBodyMat = new THREE.MeshStandardMaterial({
      color: "#d9470e",
      roughness: 0.24,
      metalness: 0.05,
    });

    const coneBandMat = new THREE.MeshStandardMaterial({
      color: "#e6ecf2",
      emissive: "#232a32",
      emissiveIntensity: 0.45,
      roughness: 0.16,
      metalness: 0.32,
    });

    const signFaceMat = new THREE.MeshStandardMaterial({
      map: signTex,
      emissiveMap: signTex,
      emissive: "#2b2412",
      emissiveIntensity: 0.28,
      roughness: 0.22,
      metalness: 0.1,
    });

    return {
      textures: [galvTex.colorMap, galvTex.roughnessMap, tapeTex, signTex],
      geometries: [
        barrierGeo,
        coneGeos.baseGeo,
        coneGeos.bodyGeo,
        coneGeos.bandGeo,
        signGeos.standGeo,
        signGeos.faceGeo,
      ],
      materials: [
        galvanisedMat,
        standMetalMat,
        tapeMat,
        tapeTieMat,
        coneBaseMat,
        coneBodyMat,
        coneBandMat,
        signFaceMat,
      ],
      barrierGeo,
      coneBaseGeo: coneGeos.baseGeo,
      coneBodyGeo: coneGeos.bodyGeo,
      coneBandGeo: coneGeos.bandGeo,
      signStandGeo: signGeos.standGeo,
      signFaceGeo: signGeos.faceGeo,
      galvanisedMat,
      standMetalMat,
      tapeMat,
      tapeTieMat,
      coneBaseMat,
      coneBodyMat,
      coneBandMat,
      signFaceMat,
    };
  }, []);

  useEffect(() => {
    return () => {
      for (const geo of staticAssets.geometries) geo.dispose();
      for (const mat of staticAssets.materials) mat.dispose();
      for (const tex of staticAssets.textures) tex.dispose();
    };
  }, [staticAssets]);

  const layout = useMemo(() => {
    const usable = Math.max(2.0, safeWidth - 1.2);
    const barrierCount = Math.max(1, Math.floor((usable + 0.15) / 2.15));
    const endClearance = Math.min(0.68, Math.max(0.35, (safeWidth - barrierCount * 2.0) * 0.3));
    const maxHalfSpan = Math.max(0, safeWidth * 0.5 - endClearance - 1.0);

    const barriers: Transform3D[] = [];
    for (let i = 0; i < barrierCount; i++) {
      const baseX =
        barrierCount === 1 ? 0 : -maxHalfSpan + (2 * maxHalfSpan * i) / (barrierCount - 1);
      const xJitter = barrierCount === 1 ? 0 : hashSigned(i * 13.7 + 3.1) * 0.025;
      const zJitter = hashSigned(i * 29.3 + 7.9) * 0.13;
      const rotY = hashSigned(i * 41.1 + 11.3) * 0.082;
      barriers.push({
        x: baseX + xJitter,
        y: 0,
        z: zJitter,
        rotY,
      });
    }

    const { ribbonGeo, tiesGeo } = buildPoliceTapeGeometries(safeWidth, barriers);

    const coneSpan = Math.max(2.4, safeWidth - 1.6);
    const coneFractions = [-0.42, -0.17, 0.21, 0.43];
    const coneZOffsets = [1.02, 1.36, 1.3, 0.96];
    const cones: Transform3D[] = coneFractions.map((frac, idx) => ({
      x: frac * coneSpan + hashSigned(idx * 17.9 + 51.3) * 0.08,
      y: 0,
      z: coneZOffsets[idx] + hashSigned(idx * 23.1 + 61.7) * 0.09,
      rotY: hash01(idx * 37.3 + 73.1) * Math.PI * 2,
    }));

    const sign: Transform3D = {
      x: 0.03 * coneSpan,
      y: 0,
      z: 1.18,
      rotY: -0.12,
    };

    return {
      barriers,
      cones,
      sign,
      ribbonGeo,
      tiesGeo,
    };
  }, [safeWidth]);

  useEffect(() => {
    return () => {
      layout.ribbonGeo.dispose();
      layout.tiesGeo.dispose();
    };
  }, [layout]);

  const barrierRef = useRef<THREE.InstancedMesh | null>(null);
  const coneBaseRef = useRef<THREE.InstancedMesh | null>(null);
  const coneBodyRef = useRef<THREE.InstancedMesh | null>(null);
  const coneBandRef = useRef<THREE.InstancedMesh | null>(null);

  useEffect(() => {
    applyInstanceTransforms(barrierRef.current, layout.barriers);
  }, [layout.barriers]);

  useEffect(() => {
    applyInstanceTransforms(coneBaseRef.current, layout.cones);
    applyInstanceTransforms(coneBodyRef.current, layout.cones);
    applyInstanceTransforms(coneBandRef.current, layout.cones);
  }, [layout.cones]);

  return (
    <group {...props}>
      <instancedMesh
        key={layout.barriers.length}
        ref={barrierRef}
        args={[staticAssets.barrierGeo, staticAssets.galvanisedMat, layout.barriers.length]}
        castShadow={false}
        receiveShadow={false}
      />

      <mesh
        geometry={layout.ribbonGeo}
        material={staticAssets.tapeMat}
        castShadow={false}
        receiveShadow={false}
      />
      <mesh
        geometry={layout.tiesGeo}
        material={staticAssets.tapeTieMat}
        castShadow={false}
        receiveShadow={false}
      />

      <instancedMesh
        ref={coneBaseRef}
        args={[staticAssets.coneBaseGeo, staticAssets.coneBaseMat, layout.cones.length]}
        castShadow={false}
        receiveShadow={false}
      />
      <instancedMesh
        ref={coneBodyRef}
        args={[staticAssets.coneBodyGeo, staticAssets.coneBodyMat, layout.cones.length]}
        castShadow={false}
        receiveShadow={false}
      />
      <instancedMesh
        ref={coneBandRef}
        args={[staticAssets.coneBandGeo, staticAssets.coneBandMat, layout.cones.length]}
        castShadow={false}
        receiveShadow={false}
      />

      <group position={[layout.sign.x, layout.sign.y, layout.sign.z]} rotation={[0, layout.sign.rotY, 0]}>
        <mesh
          geometry={staticAssets.signStandGeo}
          material={staticAssets.standMetalMat}
          castShadow={false}
          receiveShadow={false}
        />
        <mesh
          geometry={staticAssets.signFaceGeo}
          material={staticAssets.signFaceMat}
          castShadow={false}
          receiveShadow={false}
        />
      </group>
    </group>
  );
}
