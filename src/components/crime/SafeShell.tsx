/* Coffre-fort, modélisé avec Gemini : caisson (SafeBody) et porte (SafeDoor).
   Clavier, écran, levier, serrure, flag et clé USB restent dans Safe (Extras.tsx). */
import * as THREE from "three";
import { useMemo } from "react";
import { RoundedBox } from "@react-three/drei";

const W = 0.5;
const H = 0.6;
const D = 0.46;
const T = 0.045;
const F = 0.04;

const DOOR_W = W - 0.012; // 0.488
const DOOR_H = H - 0.012; // 0.588
const DOOR_D = 0.035;

const BOLT_YS: readonly [number, number, number] = [-0.145, 0, 0.145];
const HINGE_FRACS: readonly [number, number] = [0.2, 0.8];

interface SafeMaterials {
  green: THREE.MeshStandardMaterial;
  greenDark: THREE.MeshStandardMaterial;
  brass: THREE.MeshStandardMaterial;
  brassDark: THREE.MeshStandardMaterial;
  chrome: THREE.MeshStandardMaterial;
  steel: THREE.MeshStandardMaterial;
  steelDark: THREE.MeshStandardMaterial;
  socketDark: THREE.MeshStandardMaterial;
  feltFloor: THREE.MeshStandardMaterial;
  feltBack: THREE.MeshStandardMaterial;
}

function createSafeMaterials(): SafeMaterials {
  return {
    green: new THREE.MeshStandardMaterial({
      color: "#26342e",
      metalness: 0.45,
      roughness: 0.45,
    }),
    greenDark: new THREE.MeshStandardMaterial({
      color: "#1b2520",
      metalness: 0.45,
      roughness: 0.52,
    }),
    brass: new THREE.MeshStandardMaterial({
      color: "#c9a64a",
      metalness: 0.85,
      roughness: 0.3,
    }),
    brassDark: new THREE.MeshStandardMaterial({
      color: "#8c6f2a",
      metalness: 0.82,
      roughness: 0.42,
    }),
    chrome: new THREE.MeshStandardMaterial({
      color: "#c8ccd2",
      metalness: 0.9,
      roughness: 0.2,
    }),
    steel: new THREE.MeshStandardMaterial({
      color: "#3a3d42",
      metalness: 0.72,
      roughness: 0.38,
    }),
    steelDark: new THREE.MeshStandardMaterial({
      color: "#24272b",
      metalness: 0.78,
      roughness: 0.46,
    }),
    socketDark: new THREE.MeshStandardMaterial({
      color: "#0e1013",
      metalness: 0.4,
      roughness: 0.85,
    }),
    feltFloor: new THREE.MeshStandardMaterial({
      color: "#5a1a20",
      metalness: 0.0,
      roughness: 0.98,
    }),
    feltBack: new THREE.MeshStandardMaterial({
      color: "#4a161b",
      metalness: 0.0,
      roughness: 0.98,
    }),
  };
}

function makeRectFrameGeometry(
  outerW: number,
  outerH: number,
  innerW: number,
  innerH: number,
  depth: number,
  bevelThickness: number,
  bevelSize: number,
  cornerRadius = 0.004
): THREE.ExtrudeGeometry {
  const hw = outerW / 2;
  const hh = outerH / 2;
  const r = Math.min(cornerRadius, (outerW - innerW) * 0.45, (outerH - innerH) * 0.45);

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

  const ihw = innerW / 2;
  const ihh = innerH / 2;
  const hole = new THREE.Path();
  hole.moveTo(-ihw, -ihh);
  hole.lineTo(-ihw, ihh);
  hole.lineTo(ihw, ihh);
  hole.lineTo(ihw, -ihh);
  hole.closePath();
  shape.holes.push(hole);

  return new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: bevelThickness > 0 && bevelSize > 0,
    bevelThickness,
    bevelSize,
    bevelSegments: 2,
    curveSegments: 6,
  });
}

function makeTurnedFootGeometry(): THREE.LatheGeometry {
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.0005, 0.0),
    new THREE.Vector2(0.015, 0.0),
    new THREE.Vector2(0.017, 0.003),
    new THREE.Vector2(0.014, 0.006),
    new THREE.Vector2(0.013, 0.009),
    new THREE.Vector2(0.019, 0.014),
    new THREE.Vector2(0.0235, 0.02),
    new THREE.Vector2(0.022, 0.026),
    new THREE.Vector2(0.0175, 0.031),
    new THREE.Vector2(0.019, 0.034),
    new THREE.Vector2(0.0265, 0.0365),
    new THREE.Vector2(0.0265, F),
    new THREE.Vector2(0.0005, F),
  ];
  return new THREE.LatheGeometry(pts, 20);
}

function makeHingeBarrelGeometry(): THREE.LatheGeometry {
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.0005, -0.052),
    new THREE.Vector2(0.0055, -0.0505),
    new THREE.Vector2(0.0095, -0.046),
    new THREE.Vector2(0.0085, -0.0415),
    new THREE.Vector2(0.0065, -0.039),
    new THREE.Vector2(0.0145, -0.0365),
    new THREE.Vector2(0.0145, -0.0335),
    new THREE.Vector2(0.0132, -0.032),
    new THREE.Vector2(0.0132, -0.0025),
    new THREE.Vector2(0.0115, -0.0012),
    new THREE.Vector2(0.0115, 0.0012),
    new THREE.Vector2(0.0132, 0.0025),
    new THREE.Vector2(0.0132, 0.032),
    new THREE.Vector2(0.0145, 0.0335),
    new THREE.Vector2(0.0145, 0.0365),
    new THREE.Vector2(0.0065, 0.039),
    new THREE.Vector2(0.0085, 0.0415),
    new THREE.Vector2(0.0095, 0.046),
    new THREE.Vector2(0.0055, 0.0505),
    new THREE.Vector2(0.0005, 0.052),
  ];
  return new THREE.LatheGeometry(pts, 18);
}

function makeRosetteGeometry(): THREE.LatheGeometry {
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.0085, 0.0),
    new THREE.Vector2(0.0085, 0.0016),
    new THREE.Vector2(0.0068, 0.0025),
    new THREE.Vector2(0.0052, 0.0022),
    new THREE.Vector2(0.0046, 0.0034),
    new THREE.Vector2(0.0032, 0.0044),
    new THREE.Vector2(0.0015, 0.0049),
    new THREE.Vector2(0.0003, 0.005),
  ];
  return new THREE.LatheGeometry(pts, 16);
}

function makeLockBoltGeometry(): THREE.LatheGeometry {
  // Extends from y=0 (tie-bar joint) to y=0.138 (chamfered nose)
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.0005, 0.0),
    new THREE.Vector2(0.0085, 0.0),
    new THREE.Vector2(0.0085, 0.014),
    new THREE.Vector2(0.0112, 0.016),
    new THREE.Vector2(0.0112, 0.022),
    new THREE.Vector2(0.0102, 0.023),
    new THREE.Vector2(0.0102, 0.131),
    new THREE.Vector2(0.0082, 0.136),
    new THREE.Vector2(0.0048, 0.1376),
    new THREE.Vector2(0.0005, 0.138),
  ];
  return new THREE.LatheGeometry(pts, 18);
}

export function SafeBody() {
  const mats = useMemo(() => createSafeMaterials(), []);

  const geos = useMemo(() => {
    const innerY = F + T; // 0.085
    const innerH = H - T * 2; // 0.51
    const innerW = W - T * 2; // 0.41

    return {
      foot: makeTurnedFootGeometry(),
      footPlate: new THREE.BoxGeometry(0.058, 0.004, 0.058),
      hingeBarrel: makeHingeBarrelGeometry(),
      hingeWasher: new THREE.CylinderGeometry(0.0146, 0.0146, 0.0026, 18),
      hingeLeaf: new THREE.BoxGeometry(0.044, 0.046, 0.0055),
      hingeRivet: new THREE.SphereGeometry(0.0032, 10, 8),

      // Front jamb & decorative brass beading frames (extruded along +X via rotation Y = PI/2)
      frontBrassOuter: makeRectFrameGeometry(0.497, 0.597, 0.49, 0.59, 0.005, 0.0008, 0.0005, 0.005),
      frontBrassInner: makeRectFrameGeometry(0.445, 0.545, 0.438, 0.538, 0.0025, 0.0005, 0.0004, 0.003),
      frontJambOuter: makeRectFrameGeometry(0.489, 0.589, 0.43, 0.53, 0.004, 0.0005, 0.0004, 0.004),
      frontJambStep: makeRectFrameGeometry(0.434, 0.534, 0.414, 0.514, 0.032, 0.0006, 0.0005, 0.003),

      // Side decorative inset panel moldings (in XY plane, extruded along +/-Z)
      sidePanelFrame: makeRectFrameGeometry(0.365, 0.465, 0.34, 0.44, 0.0022, 0.0008, 0.0008, 0.005),
      sideBrassBead: makeRectFrameGeometry(0.342, 0.442, 0.337, 0.437, 0.0018, 0.0004, 0.0003, 0.003),

      // Bolt receiver strike plate & sockets on +z jamb
      strikePlate: new THREE.BoxGeometry(0.042, 0.38, 0.0014),
      socketDisc: new THREE.CylinderGeometry(0.0124, 0.0124, 0.001, 20),
      socketRing: new THREE.TorusGeometry(0.0136, 0.0015, 10, 22),
      strikeScrew: new THREE.CylinderGeometry(0.003, 0.003, 0.0016, 10),

      // Interior felt panels & threshold
      feltFloor: new THREE.BoxGeometry(0.39, 0.004, innerW - 0.002),
      feltBack: new THREE.BoxGeometry(0.003, innerH - 0.002, innerW - 0.002),
      feltSide: new THREE.BoxGeometry(0.346, innerH - 0.002, 0.0028),
      feltCeiling: new THREE.BoxGeometry(0.346, 0.0028, innerW - 0.002),
      brassThreshold: new THREE.BoxGeometry(0.008, 0.005, innerW - 0.002),

      // Back-half interior shelf (strictly x < -0.05)
      shelfPlate: new THREE.BoxGeometry(0.128, 0.01, innerW - 0.004),
      shelfFelt: new THREE.BoxGeometry(0.124, 0.0026, innerW - 0.006),
      shelfLip: new THREE.BoxGeometry(0.006, 0.014, innerW - 0.004),
      shelfBracket: new THREE.BoxGeometry(0.122, 0.008, 0.008),

      // Precomputed helper Y
      innerY,
    };
  }, []);

  const footCoords: readonly [number, number][] = [
    [-D / 2 + 0.055, -W / 2 + 0.055],
    [-D / 2 + 0.055, W / 2 - 0.055],
    [D / 2 - 0.055, -W / 2 + 0.055],
    [D / 2 - 0.055, W / 2 - 0.055],
  ];

  const cy = F + H / 2; // 0.34
  const shelfY = 0.422;

  return (
    <group>
      {/* Five structural carcass slabs with chamfered/rounded outer edges */}
      <RoundedBox
        args={[D, T, W]}
        radius={0.012}
        smoothness={3}
        position={[0, F + T / 2, 0]}
        material={mats.green}
        castShadow
        receiveShadow
      />
      <RoundedBox
        args={[D, 0.042, W]}
        radius={0.012}
        smoothness={3}
        position={[0, F + H - 0.021, 0]}
        material={mats.green}
        castShadow
        receiveShadow
      />
      <RoundedBox
        args={[0.042, H, W]}
        radius={0.012}
        smoothness={3}
        position={[-D / 2 + 0.021, cy, 0]}
        material={mats.green}
        castShadow
        receiveShadow
      />
      <RoundedBox
        args={[D, H, 0.042]}
        radius={0.012}
        smoothness={3}
        position={[0, cy, -W / 2 + 0.021]}
        material={mats.green}
        castShadow
        receiveShadow
      />
      <RoundedBox
        args={[D, H, 0.042]}
        radius={0.012}
        smoothness={3}
        position={[0, cy, W / 2 - 0.021]}
        material={mats.green}
        castShadow
        receiveShadow
      />

      {/* Subtle bottom plinth band + brass trim fillet */}
      <RoundedBox
        args={[D + 0.005, 0.024, W + 0.01]}
        radius={0.005}
        smoothness={2}
        position={[-0.0035, F + 0.012, 0]}
        material={mats.greenDark}
        castShadow
        receiveShadow
      />
      <RoundedBox
        args={[D + 0.007, 0.0045, W + 0.012]}
        radius={0.0018}
        smoothness={2}
        position={[-0.0045, F + 0.0255, 0]}
        material={mats.brass}
        castShadow
        receiveShadow
      />

      {/* Subtle top cornice molding + brass hairline fillet */}
      <RoundedBox
        args={[D + 0.004, 0.02, W + 0.008]}
        radius={0.006}
        smoothness={2}
        position={[-0.003, F + H - 0.01, 0]}
        material={mats.greenDark}
        castShadow
        receiveShadow
      />
      <RoundedBox
        args={[D + 0.006, 0.004, W + 0.01]}
        radius={0.0015}
        smoothness={2}
        position={[-0.004, F + H - 0.021, 0]}
        material={mats.brass}
        castShadow
        receiveShadow
      />

      {/* Front recessed door frame / jamb lip & decorative brass beading */}
      <mesh
        geometry={geos.frontBrassOuter}
        material={mats.brass}
        position={[D / 2 - 0.0045, cy, 0]}
        rotation={[0, Math.PI / 2, 0]}
        castShadow
        receiveShadow
      />
      <mesh
        geometry={geos.frontJambOuter}
        material={mats.steelDark}
        position={[D / 2 - 0.0045, cy, 0]}
        rotation={[0, Math.PI / 2, 0]}
        castShadow
        receiveShadow
      />
      <mesh
        geometry={geos.frontBrassInner}
        material={mats.brass}
        position={[D / 2 - 0.003, cy, 0]}
        rotation={[0, Math.PI / 2, 0]}
        castShadow
        receiveShadow
      />
      <mesh
        geometry={geos.frontJambStep}
        material={mats.steel}
        position={[D / 2 - 0.033, cy, 0]}
        rotation={[0, Math.PI / 2, 0]}
        castShadow
        receiveShadow
      />

      {/* Side exterior decorative recessed frames & brass beading */}
      {([-1, 1] as const).map((side) => (
        <group key={side}>
          <mesh
            geometry={geos.sidePanelFrame}
            material={mats.greenDark}
            position={[-0.004, cy, side * (W / 2 - 0.0005)]}
            rotation={[0, side === 1 ? 0 : Math.PI, 0]}
            castShadow
            receiveShadow
          />
          <mesh
            geometry={geos.sideBrassBead}
            material={mats.brass}
            position={[-0.004, cy, side * (W / 2 + 0.0002)]}
            rotation={[0, side === 1 ? 0 : Math.PI, 0]}
            castShadow
            receiveShadow
          />
        </group>
      ))}

      {/* Four turned antique brass feet with corner mounting plates */}
      {footCoords.map(([fx, fz], idx) => (
        <group key={idx} position={[fx, 0, fz]}>
          <mesh
            geometry={geos.foot}
            material={mats.brass}
            castShadow
            receiveShadow
          />
          <mesh
            geometry={geos.footPlate}
            material={mats.brassDark}
            position={[0, F - 0.001, 0]}
            castShadow
            receiveShadow
          />
        </group>
      ))}

      {/* Two heavy brass barrel hinges on -z front edge */}
      {HINGE_FRACS.map((frac) => {
        const hy = F + H * frac;
        return (
          <group key={frac} position={[D / 2 + 0.008, hy, -W / 2 + 0.006]}>
            <mesh
              geometry={geos.hingeBarrel}
              material={mats.brass}
              castShadow
              receiveShadow
            />
            <mesh
              geometry={geos.hingeWasher}
              material={mats.brassDark}
              castShadow
              receiveShadow
            />
            <mesh
              geometry={geos.hingeLeaf}
              material={mats.brass}
              position={[-0.026, 0, -0.0075]}
              castShadow
              receiveShadow
            />
            <mesh
              geometry={geos.hingeRivet}
              material={mats.brassDark}
              position={[-0.034, 0.012, -0.0105]}
              castShadow
              receiveShadow
            />
            <mesh
              geometry={geos.hingeRivet}
              material={mats.brassDark}
              position={[-0.034, -0.012, -0.0105]}
              castShadow
              receiveShadow
            />
          </group>
        );
      })}

      {/* Bolt receiver strike plate & 3 recessed bolt holes in +z jamb */}
      <group position={[D / 2 - 0.036, cy, W / 2 - 0.043]}>
        <mesh
          geometry={geos.strikePlate}
          material={mats.steel}
          position={[0, 0, 0.0004]}
          castShadow
          receiveShadow
        />
        {BOLT_YS.map((by) => (
          <group key={by} position={[0, by, 0]}>
            <mesh
              geometry={geos.socketDisc}
              material={mats.socketDark}
              position={[0, 0, -0.0004]}
              rotation={[Math.PI / 2, 0, 0]}
              castShadow
              receiveShadow
            />
            <mesh
              geometry={geos.socketRing}
              material={mats.brass}
              position={[0, 0, -0.0005]}
              castShadow
              receiveShadow
            />
          </group>
        ))}
        {([-0.178, 0.178] as const).map((sy) => (
          <mesh
            key={sy}
            geometry={geos.strikeScrew}
            material={mats.steelDark}
            position={[0, sy, -0.0005]}
            rotation={[Math.PI / 2, 0, 0]}
            castShadow
            receiveShadow
          />
        ))}
      </group>

      {/* Dark red felt interior lining */}
      <mesh
        geometry={geos.feltFloor}
        material={mats.feltFloor}
        position={[0.011, geos.innerY + 0.002, 0]}
        castShadow
        receiveShadow
      />
      <mesh
        geometry={geos.brassThreshold}
        material={mats.brass}
        position={[0.21, geos.innerY + 0.0025, 0]}
        castShadow
        receiveShadow
      />
      <mesh
        geometry={geos.feltBack}
        material={mats.feltBack}
        position={[-D / 2 + T - 0.0015, cy, 0]}
        castShadow
        receiveShadow
      />
      <mesh
        geometry={geos.feltSide}
        material={mats.feltBack}
        position={[-0.011, cy, -(W / 2 - T) - 0.0016]}
        castShadow
        receiveShadow
      />
      <mesh
        geometry={geos.feltSide}
        material={mats.feltBack}
        position={[-0.011, cy, W / 2 - T + 0.0016]}
        castShadow
        receiveShadow
      />
      <mesh
        geometry={geos.feltCeiling}
        material={mats.feltBack}
        position={[-0.011, F + H - T + 0.0016, 0]}
        castShadow
        receiveShadow
      />

      {/* Back-half interior shelf at y ≈ 0.42 (strictly x < -0.05) */}
      <group position={[-0.119, shelfY, 0]}>
        <mesh
          geometry={geos.shelfPlate}
          material={mats.steel}
          castShadow
          receiveShadow
        />
        <mesh
          geometry={geos.shelfFelt}
          material={mats.feltFloor}
          position={[0, 0.0063, 0]}
          castShadow
          receiveShadow
        />
        <mesh
          geometry={geos.shelfLip}
          material={mats.brass}
          position={[0.065, 0.001, 0]}
          castShadow
          receiveShadow
        />
        {([-1, 1] as const).map((side) => (
          <mesh
            key={side}
            geometry={geos.shelfBracket}
            material={mats.brassDark}
            position={[0, -0.009, side * (W / 2 - T - 0.006)]}
            castShadow
            receiveShadow
          />
        ))}
      </group>
    </group>
  );
}

export function SafeDoor() {
  const mats = useMemo(() => createSafeMaterials(), []);

  const geos = useMemo(() => {
    const upperDy = 0.135 - -0.005;
    const upperDz = 0.352 - 0.22;
    const lowerDy = -0.145 - -0.035;
    const lowerDz = 0.352 - 0.22;

    return {
      // Outer raised border frame (< 0.012 m wide, leaves texture/controls flat)
      outerRaisedFrame: makeRectFrameGeometry(0.484, 0.584, 0.468, 0.568, 0.0022, 0.001, 0.001, 0.004),
      outerBrassBead: makeRectFrameGeometry(0.467, 0.567, 0.465, 0.565, 0.0018, 0.0005, 0.0004, 0.003),
      rosette: makeRosetteGeometry(),
      hingeDoorStrap: new THREE.BoxGeometry(0.022, 0.034, 0.007),

      // Inner backing plate & machined trim bezel (x in [-0.06, 0])
      innerChassisPlate: new THREE.BoxGeometry(0.004, 0.466, 0.372),
      innerTrimBezel: makeRectFrameGeometry(0.382, 0.476, 0.362, 0.456, 0.004, 0.0008, 0.0008, 0.004),

      // Boltwork parts
      bolt: makeLockBoltGeometry(),
      boltGuide: new THREE.BoxGeometry(0.026, 0.032, 0.02),
      boltNut: new THREE.CylinderGeometry(0.0062, 0.0062, 0.006, 6),
      tieBar: new THREE.BoxGeometry(0.008, 0.336, 0.026),
      tieGuide: new THREE.BoxGeometry(0.014, 0.016, 0.036),
      throwBar: new THREE.BoxGeometry(0.007, 0.022, 0.152),
      camWheel: new THREE.CylinderGeometry(0.033, 0.033, 0.012, 24),
      camHub: new THREE.CylinderGeometry(0.014, 0.016, 0.018, 16),
      crankPin: new THREE.CylinderGeometry(0.0055, 0.0055, 0.016, 12),
      upperStrut: new THREE.BoxGeometry(0.005, 0.013, Math.hypot(upperDy, upperDz)),
      lowerStrut: new THREE.BoxGeometry(0.005, 0.013, Math.hypot(lowerDy, lowerDz)),
      strutPin: new THREE.CylinderGeometry(0.0045, 0.0045, 0.01, 10),
      guideBridge: new THREE.BoxGeometry(0.016, 0.038, 0.016),

      // Lock cases & relocker plate
      mainLockBox: new THREE.BoxGeometry(0.024, 0.128, 0.122),
      mainLockPlate: new THREE.BoxGeometry(0.003, 0.114, 0.108),
      keyLockBox: new THREE.BoxGeometry(0.02, 0.06, 0.094),
      keyLockTongue: new THREE.BoxGeometry(0.006, 0.018, 0.028),
      relockerPlate: new THREE.BoxGeometry(0.01, 0.112, 0.112),
      relockerSpring: new THREE.CylinderGeometry(0.0085, 0.0085, 0.044, 14),
      relockerRod: new THREE.CylinderGeometry(0.0038, 0.0038, 0.068, 10),

      // Fasteners & perimeter rivets
      rivet: new THREE.CylinderGeometry(0.0042, 0.0042, 0.0045, 8),
      smallScrew: new THREE.CylinderGeometry(0.0032, 0.0032, 0.004, 8),

      upperAngle: -Math.atan2(upperDy, upperDz),
      lowerAngle: -Math.atan2(lowerDy, lowerDz),
    };
  }, []);

  const rosetteCorners: readonly [number, number][] = [
    [0.0085, DOOR_H / 2 - 0.0085],
    [DOOR_W - 0.0085, DOOR_H / 2 - 0.0085],
    [0.0085, -DOOR_H / 2 + 0.0085],
    [DOOR_W - 0.0085, -DOOR_H / 2 + 0.0085],
  ];

  const perimeterRivets: readonly [number, number][] = [
    [0.068, 0.233],
    [0.185, 0.233],
    [0.303, 0.233],
    [0.42, 0.233],
    [0.068, -0.233],
    [0.185, -0.233],
    [0.303, -0.233],
    [0.42, -0.233],
    [0.058, 0.078],
    [0.058, -0.078],
    [0.43, 0.078],
    [0.43, -0.078],
  ];

  const mainLockScrews: readonly [number, number][] = [
    [0.088, 0.166],
    [0.182, 0.166],
    [0.088, 0.064],
    [0.182, 0.064],
  ];

  const relockerScrews: readonly [number, number][] = [
    [0.09, -0.08],
    [0.18, -0.08],
    [0.09, -0.17],
    [0.18, -0.17],
  ];

  return (
    <group>
      {/* Main door slab: x in [0, 0.035], y in [-0.294, 0.294], z in [0, 0.488] */}
      <RoundedBox
        args={[DOOR_D, DOOR_H, DOOR_W]}
        radius={0.005}
        smoothness={3}
        position={[DOOR_D / 2, 0, DOOR_W / 2]}
        material={mats.green}
        castShadow
        receiveShadow
      />

      {/* Outer face raised perimeter border frame & brass beading (< 0.012 m border) */}
      <mesh
        geometry={geos.outerRaisedFrame}
        material={mats.green}
        position={[0.036, 0, DOOR_W / 2]}
        rotation={[0, Math.PI / 2, 0]}
        castShadow
        receiveShadow
      />
      <mesh
        geometry={geos.outerBrassBead}
        material={mats.brass}
        position={[0.0358, 0, DOOR_W / 2]}
        rotation={[0, Math.PI / 2, 0]}
        castShadow
        receiveShadow
      />

      {/* Four turned brass corner rosettes at outer border corners */}
      {rosetteCorners.map(([rz, ry], idx) => (
        <mesh
          key={idx}
          geometry={geos.rosette}
          material={mats.brass}
          position={[DOOR_D, ry, rz]}
          rotation={[0, 0, -Math.PI / 2]}
          castShadow
          receiveShadow
        />
      ))}

      {/* Door-side brass hinge straps on -z edge */}
      {([-0.18, 0.18] as const).map((hy) => (
        <mesh
          key={hy}
          geometry={geos.hingeDoorStrap}
          material={mats.brass}
          position={[0.014, hy, 0.002]}
          castShadow
          receiveShadow
        />
      ))}

      {/* Inner face recessed steel fire-step rabbet & chassis plate (x in [-0.06, 0]) */}
      <RoundedBox
        args={[0.022, 0.488, 0.394]}
        radius={0.004}
        smoothness={2}
        position={[-0.011, 0, DOOR_W / 2]}
        material={mats.steel}
        castShadow
        receiveShadow
      />
      <mesh
        geometry={geos.innerChassisPlate}
        material={mats.steelDark}
        position={[-0.024, 0, DOOR_W / 2]}
        castShadow
        receiveShadow
      />
      <mesh
        geometry={geos.innerTrimBezel}
        material={mats.steel}
        position={[-0.0285, 0, DOOR_W / 2]}
        rotation={[0, Math.PI / 2, 0]}
        castShadow
        receiveShadow
      />

      {/* 3 heavy chrome locking bolts + machined guide bushings + brass lock nuts */}
      {BOLT_YS.map((by) => (
        <group key={by} position={[-0.036, by, 0]}>
          <mesh
            geometry={geos.bolt}
            material={mats.chrome}
            position={[0, 0, 0.35]}
            rotation={[Math.PI / 2, 0, 0]}
            castShadow
            receiveShadow
          />
          <mesh
            geometry={geos.boltGuide}
            material={mats.steel}
            position={[0.001, 0, 0.431]}
            castShadow
            receiveShadow
          />
          <mesh
            geometry={geos.boltNut}
            material={mats.brass}
            position={[-0.007, 0, 0.355]}
            rotation={[0, 0, Math.PI / 2]}
            castShadow
            receiveShadow
          />
        </group>
      ))}

      {/* Bar linkage: vertical tie-bar, slide guides, horizontal throw bar, cam & diagonal struts */}
      <mesh
        geometry={geos.tieBar}
        material={mats.chrome}
        position={[-0.036, 0, 0.355]}
        castShadow
        receiveShadow
      />
      {([-0.194, 0.194] as const).map((gy) => (
        <mesh
          key={gy}
          geometry={geos.tieGuide}
          material={mats.brass}
          position={[-0.034, gy, 0.355]}
          castShadow
          receiveShadow
        />
      ))}
      <mesh
        geometry={geos.throwBar}
        material={mats.chrome}
        position={[-0.042, -0.02, 0.281]}
        castShadow
        receiveShadow
      />
      <mesh
        geometry={geos.guideBridge}
        material={mats.steel}
        position={[-0.044, -0.02, 0.286]}
        castShadow
        receiveShadow
      />
      <mesh
        geometry={geos.camWheel}
        material={mats.brass}
        position={[-0.036, -0.02, 0.205]}
        rotation={[0, 0, Math.PI / 2]}
        castShadow
        receiveShadow
      />
      <mesh
        geometry={geos.camHub}
        material={mats.steel}
        position={[-0.043, -0.02, 0.205]}
        rotation={[0, 0, Math.PI / 2]}
        castShadow
        receiveShadow
      />
      <mesh
        geometry={geos.crankPin}
        material={mats.chrome}
        position={[-0.045, -0.02, 0.224]}
        rotation={[0, 0, Math.PI / 2]}
        castShadow
        receiveShadow
      />
      <mesh
        geometry={geos.upperStrut}
        material={mats.brass}
        position={[-0.046, 0.065, 0.286]}
        rotation={[geos.upperAngle, 0, 0]}
        castShadow
        receiveShadow
      />
      <mesh
        geometry={geos.lowerStrut}
        material={mats.brass}
        position={[-0.046, -0.09, 0.286]}
        rotation={[geos.lowerAngle, 0, 0]}
        castShadow
        receiveShadow
      />
      <mesh
        geometry={geos.strutPin}
        material={mats.chrome}
        position={[-0.048, -0.005, 0.22]}
        rotation={[0, 0, Math.PI / 2]}
        castShadow
        receiveShadow
      />
      <mesh
        geometry={geos.strutPin}
        material={mats.chrome}
        position={[-0.048, -0.035, 0.22]}
        rotation={[0, 0, Math.PI / 2]}
        castShadow
        receiveShadow
      />

      {/* Primary lock case box + secondary key-lock box */}
      <mesh
        geometry={geos.mainLockBox}
        material={mats.steel}
        position={[-0.038, 0.115, 0.135]}
        castShadow
        receiveShadow
      />
      <mesh
        geometry={geos.mainLockPlate}
        material={mats.brassDark}
        position={[-0.051, 0.115, 0.135]}
        castShadow
        receiveShadow
      />
      {mainLockScrews.map(([sz, sy], idx) => (
        <mesh
          key={idx}
          geometry={geos.smallScrew}
          material={mats.brass}
          position={[-0.053, sy, sz]}
          rotation={[0, 0, Math.PI / 2]}
          castShadow
          receiveShadow
        />
      ))}
      <mesh
        geometry={geos.keyLockBox}
        material={mats.steel}
        position={[-0.036, -0.194, 0.29]}
        castShadow
        receiveShadow
      />
      <mesh
        geometry={geos.keyLockTongue}
        material={mats.brass}
        position={[-0.036, -0.194, 0.346]}
        castShadow
        receiveShadow
      />

      {/* Spring-loaded relocker plate & trigger assembly */}
      <mesh
        geometry={geos.relockerPlate}
        material={mats.steel}
        position={[-0.031, -0.125, 0.135]}
        castShadow
        receiveShadow
      />
      <mesh
        geometry={geos.relockerSpring}
        material={mats.brass}
        position={[-0.042, -0.125, 0.135]}
        rotation={[Math.PI / 2, 0, 0]}
        castShadow
        receiveShadow
      />
      <mesh
        geometry={geos.relockerRod}
        material={mats.chrome}
        position={[-0.042, -0.125, 0.172]}
        rotation={[Math.PI / 2, 0, 0]}
        castShadow
        receiveShadow
      />
      {relockerScrews.map(([sz, sy], idx) => (
        <mesh
          key={idx}
          geometry={geos.smallScrew}
          material={mats.chrome}
          position={[-0.037, sy, sz]}
          rotation={[0, 0, Math.PI / 2]}
          castShadow
          receiveShadow
        />
      ))}

      {/* Perimeter back-plate rivets */}
      {perimeterRivets.map(([rz, ry], idx) => (
        <mesh
          key={idx}
          geometry={geos.rivet}
          material={mats.steelDark}
          position={[-0.03, ry, rz]}
          rotation={[0, 0, Math.PI / 2]}
          castShadow
          receiveShadow
        />
      ))}
    </group>
  );
}
