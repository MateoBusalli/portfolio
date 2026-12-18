/* Horloge murale de commissariat, modélisée avec Gemini : boîtier, cadran, verre, aiguilles. */
import { useEffect, useMemo } from "react"
import * as THREE from "three"

function createSeededRandom(seed: number): () => number {
  let state = seed >>> 0
  return () => {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0
    return state / 0x100000000
  }
}

function drawSpacedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  centerX: number,
  centerY: number,
  tracking: number,
): void {
  const chars = Array.from(text)
  const widths = chars.map((ch) => ctx.measureText(ch).width)
  const totalWidth =
    widths.reduce((sum, w) => sum + w, 0) + tracking * Math.max(0, chars.length - 1)
  let cursorX = centerX - totalWidth / 2
  for (let i = 0; i < chars.length; i += 1) {
    ctx.fillText(chars[i], cursorX + widths[i] / 2, centerY)
    cursorX += widths[i] + tracking
  }
}

function createDialTexture(): THREE.CanvasTexture {
  const size = 1024
  const half = size / 2
  const canvas = document.createElement("canvas")
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext("2d")

  if (ctx) {
    const rand = createSeededRandom(19740314)

    // Base aged cream enamel
    ctx.fillStyle = "#efece4"
    ctx.fillRect(0, 0, size, size)

    // Subtle warm radial vignette under the deep bezel
    const vignette = ctx.createRadialGradient(half, half, half * 0.62, half, half, half)
    vignette.addColorStop(0, "rgba(239, 236, 228, 0)")
    vignette.addColorStop(0.78, "rgba(195, 186, 168, 0.09)")
    vignette.addColorStop(0.94, "rgba(110, 102, 88, 0.22)")
    vignette.addColorStop(1, "rgba(55, 50, 42, 0.34)")
    ctx.fillStyle = vignette
    ctx.fillRect(0, 0, size, size)

    // Subtle deterministic enamel patina micro-grain
    for (let i = 0; i < 1600; i += 1) {
      const x = rand() * size
      const y = rand() * size
      const r = 0.5 + rand() * 1.4
      const dark = rand() > 0.45
      ctx.fillStyle = dark
        ? `rgba(72, 66, 56, ${(0.015 + rand() * 0.03).toFixed(3)})`
        : `rgba(255, 253, 246, ${(0.02 + rand() * 0.035).toFixed(3)})`
      ctx.beginPath()
      ctx.arc(x, y, r, 0, Math.PI * 2)
      ctx.fill()
    }

    // Crisp outer hairline framing the minute track
    ctx.strokeStyle = "rgba(20, 21, 24, 0.55)"
    ctx.lineWidth = 2.5
    ctx.beginPath()
    ctx.arc(half, half, 480, 0, Math.PI * 2)
    ctx.stroke()

    // Bold black Swiss/station-clock 60-minute track & hour batons
    for (let i = 0; i < 60; i += 1) {
      const angle = (i / 60) * Math.PI * 2 - Math.PI / 2
      const isHour = i % 5 === 0
      const isQuarter = i % 15 === 0

      const outerR = isHour ? 474 : 472
      const innerR = isHour ? 414 : 440
      const barWidth = isQuarter ? 22 : isHour ? 17 : 6.5

      ctx.save()
      ctx.translate(half, half)
      ctx.rotate(angle)
      ctx.fillStyle = isHour ? "#101114" : "#18191d"
      ctx.fillRect(innerR, -barWidth / 2, outerR - innerR, barWidth)
      ctx.restore()
    }

    // 12 bold sans-serif station numerals
    ctx.fillStyle = "#121316"
    ctx.font = '700 72px "Helvetica Neue", Helvetica, Arial, sans-serif'
    ctx.textAlign = "center"
    ctx.textBaseline = "middle"

    const numeralRadius = 342
    for (let h = 1; h <= 12; h += 1) {
      const angle = (h / 12) * Math.PI * 2 - Math.PI / 2
      const nx = half + Math.cos(angle) * numeralRadius
      const ny = half + Math.sin(angle) * numeralRadius + 3
      ctx.fillText(String(h), nx, ny)
    }

    // Small institutional code "26-MB" below 12 (no brand)
    ctx.fillStyle = "#222428"
    ctx.font = '600 23px "Helvetica Neue", Helvetica, Arial, sans-serif'
    ctx.textAlign = "center"
    ctx.textBaseline = "middle"
    drawSpacedText(ctx, "26-MB", half, half - 256, 3.2)

    // Subtle printed centre arbor ring
    ctx.strokeStyle = "rgba(24, 25, 28, 0.22)"
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.arc(half, half, 28, 0, Math.PI * 2)
    ctx.stroke()
  }

  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 8
  texture.needsUpdate = true
  return texture
}

function createBrushedMetalTexture(): THREE.CanvasTexture {
  const size = 256
  const canvas = document.createElement("canvas")
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext("2d")

  if (ctx) {
    const rand = createSeededRandom(90210)
    ctx.fillStyle = "#8a8f96"
    ctx.fillRect(0, 0, size, size)

    for (let y = 0; y < size; y += 1) {
      const shade = Math.floor(118 + rand() * 44)
      ctx.fillStyle = `rgb(${shade}, ${shade + 2}, ${shade + 5})`
      ctx.fillRect(0, y, size, 1)
    }
    for (let i = 0; i < 420; i += 1) {
      const y = rand() * size
      const x = rand() * size
      const len = 24 + rand() * 110
      const alpha = 0.05 + rand() * 0.1
      ctx.fillStyle = rand() > 0.5 ? `rgba(255,255,255,${alpha})` : `rgba(20,22,26,${alpha})`
      ctx.fillRect(x, y, len, 1)
    }
  }

  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.wrapS = THREE.RepeatWrapping
  texture.wrapT = THREE.RepeatWrapping
  texture.repeat.set(6, 1)
  texture.needsUpdate = true
  return texture
}

function createPaddleHandGeometry(
  length: number,
  tailLength: number,
  baseHalfWidth: number,
  midHalfWidth: number,
  tipHalfWidth: number,
  hubHalfWidth: number,
  tailHalfWidth: number,
): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape()
  const shoulderY = length * 0.19
  const taperY = length * 0.88

  shape.moveTo(-tailHalfWidth, -tailLength)
  shape.lineTo(tailHalfWidth, -tailLength)
  shape.lineTo(tailHalfWidth * 1.06, -tailLength * 0.48)
  shape.quadraticCurveTo(hubHalfWidth, -hubHalfWidth * 0.65, hubHalfWidth, 0)
  shape.quadraticCurveTo(hubHalfWidth, hubHalfWidth * 0.65, baseHalfWidth, hubHalfWidth * 1.15)
  shape.lineTo(midHalfWidth, shoulderY)
  shape.lineTo(midHalfWidth * 0.68, taperY)
  shape.lineTo(tipHalfWidth, length)
  shape.lineTo(-tipHalfWidth, length)
  shape.lineTo(-midHalfWidth * 0.68, taperY)
  shape.lineTo(-midHalfWidth, shoulderY)
  shape.lineTo(-baseHalfWidth, hubHalfWidth * 1.15)
  shape.quadraticCurveTo(-hubHalfWidth, hubHalfWidth * 0.65, -hubHalfWidth, 0)
  shape.quadraticCurveTo(-hubHalfWidth, -hubHalfWidth * 0.65, -tailHalfWidth * 1.06, -tailLength * 0.48)
  shape.closePath()

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.002,
    bevelEnabled: true,
    bevelThickness: 0.0002,
    bevelSize: 0.0002,
    bevelSegments: 2,
    curveSegments: 16,
  })
  geo.translate(0, 0, -0.001)
  geo.computeVertexNormals()
  return geo
}

function createSecondsHandGeometry(): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape()
  shape.moveTo(-0.0028, -0.048)
  shape.lineTo(0.0028, -0.048)
  shape.lineTo(0.0022, -0.005)
  shape.quadraticCurveTo(0.0046, -0.003, 0.0046, 0)
  shape.quadraticCurveTo(0.0046, 0.003, 0.0019, 0.005)
  shape.lineTo(0.0012, 0.146)
  shape.lineTo(-0.0012, 0.146)
  shape.lineTo(-0.0019, 0.005)
  shape.quadraticCurveTo(-0.0046, 0.003, -0.0046, 0)
  shape.quadraticCurveTo(-0.0046, -0.003, -0.0022, -0.005)
  shape.closePath()

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.0011,
    bevelEnabled: false,
    curveSegments: 12,
  })
  geo.translate(0, 0, -0.00055)
  geo.computeVertexNormals()
  return geo
}

const SCREW_ANGLES = [
  Math.PI * 0.25,
  Math.PI * 0.75,
  Math.PI * 1.25,
  Math.PI * 1.75,
] as const

const SECONDS_14_ROTATION = -(14 / 60) * Math.PI * 2

export function ClockBody() {
  const res = useMemo(() => {
    const dialTex = createDialTexture()
    const brushedTex = createBrushedMetalTexture()

    // Thick black bakelite housing: flat wall contact -> slightly domed back -> deep rim to z=0.050
    const caseProfile: THREE.Vector2[] = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.172, 0.0),
      new THREE.Vector2(0.186, 0.002),
      new THREE.Vector2(0.198, 0.0055),
      new THREE.Vector2(0.208, 0.0105),
      new THREE.Vector2(0.215, 0.017),
      new THREE.Vector2(0.219, 0.0235),
      new THREE.Vector2(0.22, 0.029),
      new THREE.Vector2(0.22, 0.0445),
      new THREE.Vector2(0.2185, 0.0475),
      new THREE.Vector2(0.2155, 0.0494),
      new THREE.Vector2(0.211, 0.05),
      new THREE.Vector2(0.2035, 0.05),
      new THREE.Vector2(0.202, 0.0485),
      new THREE.Vector2(0.2015, 0.036),
      new THREE.Vector2(0.196, 0.033),
      new THREE.Vector2(0.194, 0.0115),
      new THREE.Vector2(0.0, 0.0115),
    ]
    const caseGeo = new THREE.LatheGeometry(caseProfile, 64)

    // Brushed steel inner bezel trim ring recessed cleanly into the bakelite rim
    const bezelProfile: THREE.Vector2[] = [
      new THREE.Vector2(0.196, 0.0335),
      new THREE.Vector2(0.2015, 0.036),
      new THREE.Vector2(0.2032, 0.0488),
      new THREE.Vector2(0.2022, 0.0498),
      new THREE.Vector2(0.1995, 0.0496),
      new THREE.Vector2(0.1972, 0.0472),
      new THREE.Vector2(0.1955, 0.0345),
      new THREE.Vector2(0.196, 0.0335),
    ]
    const bezelGeo = new THREE.LatheGeometry(bezelProfile, 64)

    // Sloped inner rehaut sleeve between dial (z=0.012) and glass gasket (z=0.033)
    const rehautProfile: THREE.Vector2[] = [
      new THREE.Vector2(0.1915, 0.012),
      new THREE.Vector2(0.1938, 0.012),
      new THREE.Vector2(0.1958, 0.033),
      new THREE.Vector2(0.1944, 0.033),
      new THREE.Vector2(0.1915, 0.012),
    ]
    const rehautGeo = new THREE.LatheGeometry(rehautProfile, 64)

    const gasketGeo = new THREE.TorusGeometry(0.195, 0.0022, 12, 64)
    const dialGeo = new THREE.CircleGeometry(0.194, 64)

    // Domed crystal cover: seats at r=0.1955, z=0.0335 and crowns at z=0.045
    const glassChord = 0.1955
    const glassBaseZ = 0.0335
    const glassApexZ = 0.045
    const glassSagitta = glassApexZ - glassBaseZ
    const glassRadius = (glassChord * glassChord + glassSagitta * glassSagitta) / (2 * glassSagitta)
    const glassTheta = Math.asin(glassChord / glassRadius)
    const glassGeo = new THREE.SphereGeometry(
      glassRadius,
      64,
      20,
      0,
      Math.PI * 2,
      0,
      glassTheta,
    )
    const glassOffsetZ = glassApexZ - glassRadius

    // Central arbor, dial bushing, frozen seconds hand, and centre cap
    const bushingGeo = new THREE.CylinderGeometry(0.0105, 0.0115, 0.0025, 24)
    const spindleGeo = new THREE.CylinderGeometry(0.0024, 0.0024, 0.019, 16)
    const secondsStemGeo = createSecondsHandGeometry()
    const secondsDiscGeo = new THREE.CylinderGeometry(0.0085, 0.0085, 0.0012, 24)

    const capCollarGeo = new THREE.CylinderGeometry(0.0072, 0.0078, 0.0022, 24)
    const capDomeGeo = new THREE.SphereGeometry(0.0052, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.55)

    // Exterior 1970s hardware: hinge at 9 o'clock, bezel latch at 6 o'clock, top lug, side screws
    const hingeKnuckleGeo = new THREE.CylinderGeometry(0.0042, 0.0042, 0.032, 14)
    const hingeTabGeo = new THREE.BoxGeometry(0.008, 0.009, 0.009)
    const latchHousingGeo = new THREE.BoxGeometry(0.016, 0.009, 0.014)
    const latchKnobGeo = new THREE.CylinderGeometry(0.0052, 0.0048, 0.008, 16)
    const wallLugGeo = new THREE.BoxGeometry(0.028, 0.014, 0.004)
    const wallLugScrewGeo = new THREE.CylinderGeometry(0.0032, 0.0032, 0.003, 12)
    const sideScrewGeo = new THREE.CylinderGeometry(0.0035, 0.0035, 0.0026, 12)

    // Materials (meshStandardMaterial / meshPhysicalMaterial only)
    const bakeliteMat = new THREE.MeshPhysicalMaterial({
      color: "#151619",
      roughness: 0.34,
      metalness: 0.06,
      clearcoat: 0.28,
      clearcoatRoughness: 0.32,
    })

    const brushedSteelMat = new THREE.MeshStandardMaterial({
      color: "#9aa0a8",
      map: brushedTex,
      roughness: 0.32,
      metalness: 0.84,
    })

    const darkSteelMat = new THREE.MeshStandardMaterial({
      color: "#383c42",
      roughness: 0.42,
      metalness: 0.78,
    })

    const rehautMat = new THREE.MeshStandardMaterial({
      color: "#d4cfc2",
      roughness: 0.62,
      metalness: 0.04,
    })

    const rubberMat = new THREE.MeshStandardMaterial({
      color: "#0e0f12",
      roughness: 0.86,
      metalness: 0.02,
    })

    const dialMat = new THREE.MeshStandardMaterial({
      map: dialTex,
      roughness: 0.56,
      metalness: 0.02,
    })

    const redHandMat = new THREE.MeshStandardMaterial({
      color: "#b81d18",
      roughness: 0.34,
      metalness: 0.14,
    })

    const brassMat = new THREE.MeshStandardMaterial({
      color: "#8f7a4e",
      roughness: 0.36,
      metalness: 0.82,
    })

    const glassMat = new THREE.MeshPhysicalMaterial({
      color: "#f4f7fa",
      roughness: 0.05,
      metalness: 0,
      reflectivity: 0.65,
      clearcoat: 0.35,
      clearcoatRoughness: 0.04,
      transparent: true,
      opacity: 0.12,
      depthWrite: false,
    })

    return {
      textures: [dialTex, brushedTex],
      geometries: [
        caseGeo,
        bezelGeo,
        rehautGeo,
        gasketGeo,
        dialGeo,
        glassGeo,
        bushingGeo,
        spindleGeo,
        secondsStemGeo,
        secondsDiscGeo,
        capCollarGeo,
        capDomeGeo,
        hingeKnuckleGeo,
        hingeTabGeo,
        latchHousingGeo,
        latchKnobGeo,
        wallLugGeo,
        wallLugScrewGeo,
        sideScrewGeo,
      ],
      materials: [
        bakeliteMat,
        brushedSteelMat,
        darkSteelMat,
        rehautMat,
        rubberMat,
        dialMat,
        redHandMat,
        brassMat,
        glassMat,
      ],
      caseGeo,
      bezelGeo,
      rehautGeo,
      gasketGeo,
      dialGeo,
      glassGeo,
      glassOffsetZ,
      bushingGeo,
      spindleGeo,
      secondsStemGeo,
      secondsDiscGeo,
      capCollarGeo,
      capDomeGeo,
      hingeKnuckleGeo,
      hingeTabGeo,
      latchHousingGeo,
      latchKnobGeo,
      wallLugGeo,
      wallLugScrewGeo,
      sideScrewGeo,
      bakeliteMat,
      brushedSteelMat,
      darkSteelMat,
      rehautMat,
      rubberMat,
      dialMat,
      redHandMat,
      brassMat,
      glassMat,
    }
  }, [])

  useEffect(() => {
    return () => {
      for (const geo of res.geometries) geo.dispose()
      for (const mat of res.materials) mat.dispose()
      for (const tex of res.textures) tex.dispose()
    }
  }, [res])

  return (
    <group>
      {/* Main bakelite wall-clock housing */}
      <mesh
        geometry={res.caseGeo}
        material={res.bakeliteMat}
        rotation={[Math.PI / 2, 0, 0]}
        castShadow
        receiveShadow
      />

      {/* Brushed steel inner bezel trim ring */}
      <mesh
        geometry={res.bezelGeo}
        material={res.brushedSteelMat}
        rotation={[Math.PI / 2, 0, 0]}
        castShadow
        receiveShadow
      />

      {/* Sloped cream-grey inner rehaut */}
      <mesh
        geometry={res.rehautGeo}
        material={res.rehautMat}
        rotation={[Math.PI / 2, 0, 0]}
        castShadow
        receiveShadow
      />

      {/* Rubber glass-sealing gasket */}
      <mesh
        geometry={res.gasketGeo}
        material={res.rubberMat}
        position={[0, 0, 0.0335]}
        castShadow
        receiveShadow
      />

      {/* Cream enamel dial at z=0.012 */}
      <mesh
        geometry={res.dialGeo}
        material={res.dialMat}
        position={[0, 0, 0.012]}
        castShadow
        receiveShadow
      />

      {/* Central dial bushing & hand spindle */}
      <mesh
        geometry={res.bushingGeo}
        material={res.brassMat}
        position={[0, 0, 0.0132]}
        rotation={[Math.PI / 2, 0, 0]}
        castShadow
        receiveShadow
      />
      <mesh
        geometry={res.spindleGeo}
        material={res.darkSteelMat}
        position={[0, 0, 0.0215]}
        rotation={[Math.PI / 2, 0, 0]}
        castShadow
        receiveShadow
      />

      {/* Red station seconds hand frozen at 14 seconds (z=0.030) */}
      <group position={[0, 0, 0.03]} rotation={[0, 0, SECONDS_14_ROTATION]}>
        <mesh
          geometry={res.secondsStemGeo}
          material={res.redHandMat}
          castShadow
          receiveShadow
        />
        <mesh
          geometry={res.secondsDiscGeo}
          material={res.redHandMat}
          position={[0, 0.148, 0]}
          rotation={[Math.PI / 2, 0, 0]}
          castShadow
          receiveShadow
        />
      </group>

      {/* Centre cap at z=0.031 */}
      <mesh
        geometry={res.capCollarGeo}
        material={res.darkSteelMat}
        position={[0, 0, 0.0314]}
        rotation={[Math.PI / 2, 0, 0]}
        castShadow
        receiveShadow
      />
      <mesh
        geometry={res.capDomeGeo}
        material={res.brushedSteelMat}
        position={[0, 0, 0.0316]}
        rotation={[Math.PI / 2, 0, 0]}
        castShadow
        receiveShadow
      />

      {/* 9 o'clock hinged bezel assembly */}
      <mesh
        geometry={res.hingeKnuckleGeo}
        material={res.brushedSteelMat}
        position={[-0.221, 0, 0.037]}
        castShadow
        receiveShadow
      />
      <mesh
        geometry={res.hingeTabGeo}
        material={res.darkSteelMat}
        position={[-0.218, 0.01, 0.037]}
        castShadow
        receiveShadow
      />
      <mesh
        geometry={res.hingeTabGeo}
        material={res.darkSteelMat}
        position={[-0.218, -0.01, 0.037]}
        castShadow
        receiveShadow
      />

      {/* 6 o'clock bezel latch & knurled thumb-screw */}
      <mesh
        geometry={res.latchHousingGeo}
        material={res.darkSteelMat}
        position={[0, -0.22, 0.037]}
        castShadow
        receiveShadow
      />
      <mesh
        geometry={res.latchKnobGeo}
        material={res.brushedSteelMat}
        position={[0, -0.226, 0.037]}
        castShadow
        receiveShadow
      />

      {/* 12 o'clock wall-mounting hanger tab */}
      <mesh
        geometry={res.wallLugGeo}
        material={res.darkSteelMat}
        position={[0, 0.214, 0.0025]}
        castShadow
        receiveShadow
      />
      <mesh
        geometry={res.wallLugScrewGeo}
        material={res.brushedSteelMat}
        position={[0, 0.217, 0.005]}
        rotation={[Math.PI / 2, 0, 0]}
        castShadow
        receiveShadow
      />

      {/* 4 recessed case-housing perimeter screws */}
      {SCREW_ANGLES.map((angle) => (
        <mesh
          key={angle}
          geometry={res.sideScrewGeo}
          material={res.brushedSteelMat}
          position={[Math.cos(angle) * 0.2195, Math.sin(angle) * 0.2195, 0.032]}
          rotation={[0, 0, angle - Math.PI / 2]}
          castShadow
          receiveShadow
        />
      ))}

      {/* Domed glass crystal cover crowning at z=0.045 */}
      <mesh
        geometry={res.glassGeo}
        material={res.glassMat}
        position={[0, 0, res.glassOffsetZ]}
        rotation={[Math.PI / 2, 0, 0]}
        castShadow={false}
        receiveShadow={false}
      />
    </group>
  )
}

export function HourHand() {
  const res = useMemo(() => {
    const bladeGeo = createPaddleHandGeometry(
      0.11,
      0.024,
      0.0068,
      0.0078,
      0.0017,
      0.0094,
      0.0062,
    )
    const hubGeo = new THREE.CylinderGeometry(0.0086, 0.0092, 0.0024, 24)
    const mat = new THREE.MeshStandardMaterial({
      color: "#111215",
      roughness: 0.38,
      metalness: 0.24,
    })
    return { bladeGeo, hubGeo, mat }
  }, [])

  useEffect(() => {
    return () => {
      res.bladeGeo.dispose()
      res.hubGeo.dispose()
      res.mat.dispose()
    }
  }, [res])

  return (
    <group>
      <mesh geometry={res.bladeGeo} material={res.mat} castShadow receiveShadow />
      <mesh
        geometry={res.hubGeo}
        material={res.mat}
        rotation={[Math.PI / 2, 0, 0]}
        castShadow
        receiveShadow
      />
    </group>
  )
}

export function MinuteHand() {
  const res = useMemo(() => {
    const bladeGeo = createPaddleHandGeometry(
      0.17,
      0.03,
      0.0052,
      0.006,
      0.0011,
      0.0078,
      0.005,
    )
    const hubGeo = new THREE.CylinderGeometry(0.007, 0.0075, 0.0024, 24)
    const mat = new THREE.MeshStandardMaterial({
      color: "#111215",
      roughness: 0.38,
      metalness: 0.24,
    })
    return { bladeGeo, hubGeo, mat }
  }, [])

  useEffect(() => {
    return () => {
      res.bladeGeo.dispose()
      res.hubGeo.dispose()
      res.mat.dispose()
    }
  }, [res])

  return (
    <group>
      <mesh geometry={res.bladeGeo} material={res.mat} castShadow receiveShadow />
      <mesh
        geometry={res.hubGeo}
        material={res.mat}
        rotation={[Math.PI / 2, 0, 0]}
        castShadow
        receiveShadow
      />
    </group>
  )
}
