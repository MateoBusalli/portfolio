/* Clé USB (scellé 26-MB-07) et contenu du tiroir du bureau, modélisés avec Gemini. */
import { useEffect, useMemo } from "react"
import * as THREE from "three"
import type { ThreeElements } from "@react-three/fiber"

type Disposable = { dispose(): void }

function createRoundedRectShape(w: number, h: number, r: number): THREE.Shape {
  const hw = w / 2
  const hh = h / 2
  const rad = Math.min(r, hw, hh)
  const s = new THREE.Shape()
  s.moveTo(-hw + rad, -hh)
  s.lineTo(hw - rad, -hh)
  s.quadraticCurveTo(hw, -hh, hw, -hh + rad)
  s.lineTo(hw, hh - rad)
  s.quadraticCurveTo(hw, hh, hw - rad, hh)
  s.lineTo(-hw + rad, hh)
  s.quadraticCurveTo(-hw, hh, -hw, hh - rad)
  s.lineTo(-hw, -hh + rad)
  s.quadraticCurveTo(-hw, -hh, -hw + rad, -hh)
  return s
}

function mergeGeometries(geos: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const nonIndexed: THREE.BufferGeometry[] = []
  let totalVerts = 0
  for (const g of geos) {
    const ng = g.index ? g.toNonIndexed() : g
    nonIndexed.push(ng)
    totalVerts += ng.attributes.position.count
  }

  const positions = new Float32Array(totalVerts * 3)
  const normals = new Float32Array(totalVerts * 3)
  const uvs = new Float32Array(totalVerts * 2)

  let offset = 0
  for (let i = 0; i < nonIndexed.length; i++) {
    const g = nonIndexed[i]
    const pos = g.attributes.position
    const norm = g.attributes.normal
    const uv = g.attributes.uv
    const count = pos.count

    for (let v = 0; v < count; v++) {
      const i3 = (offset + v) * 3
      const i2 = (offset + v) * 2
      positions[i3] = pos.getX(v)
      positions[i3 + 1] = pos.getY(v)
      positions[i3 + 2] = pos.getZ(v)
      if (norm) {
        normals[i3] = norm.getX(v)
        normals[i3 + 1] = norm.getY(v)
        normals[i3 + 2] = norm.getZ(v)
      }
      if (uv) {
        uvs[i2] = uv.getX(v)
        uvs[i2 + 1] = uv.getY(v)
      }
    }
    offset += count
    if (g !== geos[i]) g.dispose()
  }

  const merged = new THREE.BufferGeometry()
  merged.setAttribute("position", new THREE.BufferAttribute(positions, 3))
  merged.setAttribute("normal", new THREE.BufferAttribute(normals, 3))
  merged.setAttribute("uv", new THREE.BufferAttribute(uvs, 2))
  return merged
}

/* Petite clé en laiton (profil extrudé : anneau percé, tige, panneton) */
function makeBrassKeyGeometry() {
    const keyShape = new THREE.Shape()
    // Bow (rounded head) + shaft + bitted teeth
    keyShape.moveTo(-0.006, 0.0032)
    keyShape.lineTo(0.023, 0.0032)
    keyShape.lineTo(0.0255, 0.0012)
    keyShape.lineTo(0.0255, -0.0016)
    keyShape.lineTo(0.0225, -0.0032)
    keyShape.lineTo(0.0195, -0.0032)
    keyShape.lineTo(0.0175, -0.001)
    keyShape.lineTo(0.0155, -0.003)
    keyShape.lineTo(0.0125, -0.003)
    keyShape.lineTo(0.0105, -0.0007)
    keyShape.lineTo(0.0085, -0.0028)
    keyShape.lineTo(0.0055, -0.0028)
    keyShape.lineTo(0.0035, -0.0011)
    keyShape.lineTo(0.001, -0.0032)
    keyShape.lineTo(-0.006, -0.0032)
    keyShape.lineTo(-0.0075, -0.0058)
    keyShape.quadraticCurveTo(-0.011, -0.0102, -0.017, -0.01)
    keyShape.quadraticCurveTo(-0.0255, -0.0095, -0.026, 0)
    keyShape.quadraticCurveTo(-0.0255, 0.0095, -0.017, 0.01)
    keyShape.quadraticCurveTo(-0.011, 0.0102, -0.0075, 0.0058)
    keyShape.closePath()

    const keyBowHole = new THREE.Path()
    keyBowHole.absarc(-0.019, 0, 0.0034, 0, Math.PI * 2, true)
    keyShape.holes.push(keyBowHole)

    return new THREE.ExtrudeGeometry(keyShape, {
        depth: 0.0018,
        bevelEnabled: true,
        bevelThickness: 0.00025,
        bevelSize: 0.00025,
        bevelSegments: 2,
        curveSegments: 10,
      })
        .rotateX(-Math.PI / 2)
        .translate(0, 0.00025, 0)
}

function createSplitRingGeometry(radius: number, wireRadius: number, turns = 1.85): THREE.TubeGeometry {
  const pts: THREE.Vector3[] = []
  const steps = 64
  for (let i = 0; i <= steps; i++) {
    const t = i / steps
    const a = t * turns * Math.PI * 2
    pts.push(new THREE.Vector3(Math.cos(a) * radius, (t - 0.5) * wireRadius * 2.05, Math.sin(a) * radius))
  }
  const curve = new THREE.CatmullRomCurve3(pts, false)
  return new THREE.TubeGeometry(curve, 64, wireRadius, 8, false)
}

function createEvidenceLabelTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas")
  canvas.width = 512
  canvas.height = 256
  const ctx = canvas.getContext("2d")
  if (ctx) {
    ctx.fillStyle = "#eee9dc"
    ctx.fillRect(0, 0, 512, 256)

    // Subtle paper grain
    for (let i = 0; i < 600; i++) {
      const x = (i * 73) % 512
      const y = (i * 137) % 256
      ctx.fillStyle = i % 2 === 0 ? "rgba(40,34,26,0.035)" : "rgba(255,255,255,0.04)"
      ctx.fillRect(x, y, 3, 2)
    }

    // Outer subtle border
    ctx.strokeStyle = "rgba(40,35,30,0.22)"
    ctx.lineWidth = 4
    ctx.strokeRect(8, 8, 496, 240)

    // Red evidence stripe at top
    ctx.fillStyle = "#b92522"
    ctx.fillRect(10, 10, 492, 54)

    ctx.fillStyle = "#f4efe4"
    ctx.font = "700 22px monospace"
    ctx.textAlign = "center"
    ctx.textBaseline = "middle"
    ctx.fillText("EVIDENCE  ·  SCELLÉ", 256, 38)

    // Main case ID
    ctx.fillStyle = "#171717"
    ctx.font = "700 72px monospace"
    ctx.fillText("26-MB-07", 256, 134)

    // Thin divider and barcode accents
    ctx.fillStyle = "rgba(25,25,25,0.25)"
    ctx.fillRect(42, 184, 428, 2)

    ctx.fillStyle = "#222220"
    let bx = 66
    const widths = [4, 2, 6, 2, 3, 5, 2, 4, 2, 7, 3, 2, 5, 2, 4, 3, 6, 2, 3, 5, 2, 4, 6, 2, 3, 4, 2, 5]
    for (let i = 0; i < widths.length; i++) {
      ctx.fillRect(bx, 196, widths[i], 32)
      bx += widths[i] + (i % 3 === 0 ? 5 : 3)
      if (bx > 315) break
    }

    ctx.font = "600 18px monospace"
    ctx.textAlign = "right"
    ctx.fillStyle = "#3a3630"
    ctx.fillText("USB-A / 16G", 464, 214)
  }

  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 4
  return tex
}

/** children : posés sur la face du dessus (clavier de la clé chiffrée) ;
    l'étiquette de scellé passe alors dessous */
export function UsbStick({ children, ...props }: ThreeElements["group"]) {
  const res = useMemo(() => {
    const disposables: Disposable[] = []
    const track = <T extends Disposable>(item: T): T => {
      disposables.push(item)
      return item
    }

    // Two-part matte black shell (total 62 x 13 x 24 mm)
    const halfShape = createRoundedRectShape(0.0604, 0.0224, 0.0036)
    const shellHalfGeo = track(
      new THREE.ExtrudeGeometry(halfShape, {
        depth: 0.0046,
        bevelEnabled: true,
        bevelThickness: 0.0008,
        bevelSize: 0.0008,
        bevelSegments: 3,
        curveSegments: 10,
      }).rotateX(-Math.PI / 2)
    )

    // Subtle recessed seam core between top and bottom halves
    const seamShape = createRoundedRectShape(0.0602, 0.0222, 0.0035)
    const seamGeo = track(
      new THREE.ExtrudeGeometry(seamShape, {
        depth: 0.0012,
        bevelEnabled: false,
        curveSegments: 8,
      })
        .rotateX(-Math.PI / 2)
        .translate(0, -0.0006, 0)
    )

    // Front anodized collar bezel framing the cap-less connector entry
    const collarShape = createRoundedRectShape(0.0176, 0.0094, 0.0016)
    const collarHole = createRoundedRectShape(0.015, 0.007, 0.0006)
    collarShape.holes.push(collarHole)
    const collarGeo = track(
      new THREE.ExtrudeGeometry(collarShape, {
        depth: 0.0022,
        bevelEnabled: true,
        bevelThickness: 0.0003,
        bevelSize: 0.0003,
        bevelSegments: 2,
      })
        .rotateY(Math.PI / 2)
        .translate(0.0292, 0, 0)
    )

    // Subtle tactile thumb grip ribs on top near -x
    const ribGeos: THREE.BufferGeometry[] = []
    for (let i = 0; i < 3; i++) {
      const g = new THREE.BoxGeometry(0.0014, 0.0005, 0.013)
      g.translate(-0.0255 + i * 0.0028, 0.0066, 0)
      ribGeos.push(g)
    }
    const gripRibsGeo = track(mergeGeometries(ribGeos))
    for (const g of ribGeos) g.dispose()

    // Hollow metal USB-A connector spanning x in [0.031, 0.052] (length 0.021)
    const connBottomGeo = track(new THREE.BoxGeometry(0.021, 0.0007, 0.0148))
    const connSideGeo = track(new THREE.BoxGeometry(0.021, 0.0068, 0.0007))
    const connBackGeo = track(new THREE.BoxGeometry(0.0008, 0.0056, 0.0136))

    // Top metal plate with two real square retention holes punched out
    const connTopShape = new THREE.Shape()
    connTopShape.moveTo(-0.0105, -0.0074)
    connTopShape.lineTo(0.0105, -0.0074)
    connTopShape.lineTo(0.0105, 0.0074)
    connTopShape.lineTo(-0.0105, 0.0074)
    connTopShape.closePath()

    for (const hz of [-0.0033, 0.0033]) {
      const hole = new THREE.Path()
      hole.moveTo(-0.0008, hz - 0.0014)
      hole.lineTo(-0.0008, hz + 0.0014)
      hole.lineTo(0.002, hz + 0.0014)
      hole.lineTo(0.002, hz - 0.0014)
      hole.closePath()
      connTopShape.holes.push(hole)
    }
    const connTopGeo = track(
      new THREE.ExtrudeGeometry(connTopShape, {
        depth: 0.0007,
        bevelEnabled: false,
      }).rotateX(-Math.PI / 2)
    )

    // Plastic tongue inside the hollow metal USB-A connector
    const tongueGeo = track(new THREE.BoxGeometry(0.0192, 0.0019, 0.0124))

    // Four gold contact pins on the tongue (outer power pins slightly longer)
    const pinSpecs: [number, number][] = [
      [-0.0042, 0.016],
      [-0.0014, 0.0143],
      [0.0014, 0.0143],
      [0.0042, 0.016],
    ]
    const pinGeos: THREE.BufferGeometry[] = []
    for (const [pz, len] of pinSpecs) {
      const g = new THREE.BoxGeometry(len, 0.0003, 0.0015)
      g.translate(0.0332 + len / 2, -0.00015, pz)
      pinGeos.push(g)
    }
    const goldPinsGeo = track(mergeGeometries(pinGeos))
    for (const g of pinGeos) g.dispose()

    // Small blue activity LED and recessed bezel
    const ledBezelGeo = track(new THREE.CylinderGeometry(0.0017, 0.0019, 0.0007, 14))
    const ledLensGeo = track(new THREE.CylinderGeometry(0.0011, 0.0012, 0.0009, 14))

    // Integrated keyring eyelet loop at -x
    const eyeletShape = createRoundedRectShape(0.0105, 0.0112, 0.0052)
    const eyeletHole = new THREE.Path()
    eyeletHole.absarc(-0.0016, 0, 0.0026, 0, Math.PI * 2, true)
    eyeletShape.holes.push(eyeletHole)
    const eyeletGeo = track(
      new THREE.ExtrudeGeometry(eyeletShape, {
        depth: 0.0042,
        bevelEnabled: true,
        bevelThickness: 0.0005,
        bevelSize: 0.0004,
        bevelSegments: 2,
        curveSegments: 12,
      })
        .rotateX(-Math.PI / 2)
        .translate(-0.0324, -0.0021, 0)
    )

    // Small metal split ring threaded through the eyelet
    const splitRingGeo = track(createSplitRingGeometry(0.0072, 0.00075, 1.85))

    // Top evidence sticker geometry
    const stickerGeo = track(new THREE.PlaneGeometry(0.036, 0.0165))
    const stickerTex = track(createEvidenceLabelTexture())

    // Materials (meshStandardMaterial only)
    const shellMat = track(
      new THREE.MeshStandardMaterial({
        color: "#1b1d21",
        roughness: 0.64,
        metalness: 0.08,
      })
    )
    const seamMat = track(
      new THREE.MeshStandardMaterial({
        color: "#0e1013",
        roughness: 0.82,
        metalness: 0.05,
      })
    )
    const collarMat = track(
      new THREE.MeshStandardMaterial({
        color: "#3c414a",
        roughness: 0.36,
        metalness: 0.78,
      })
    )
    const metalMat = track(
      new THREE.MeshStandardMaterial({
        color: "#c6cbd2",
        roughness: 0.24,
        metalness: 0.92,
      })
    )
    const tongueMat = track(
      new THREE.MeshStandardMaterial({
        color: "#22262e",
        roughness: 0.55,
        metalness: 0.06,
      })
    )
    const goldMat = track(
      new THREE.MeshStandardMaterial({
        color: "#dba832",
        roughness: 0.2,
        metalness: 0.94,
      })
    )
    const ledMat = track(
      new THREE.MeshStandardMaterial({
        color: "#1d7bff",
        emissive: "#2b92ff",
        emissiveIntensity: 2.1,
        roughness: 0.16,
        metalness: 0.1,
      })
    )
    const stickerMat = track(
      new THREE.MeshStandardMaterial({
        map: stickerTex,
        roughness: 0.88,
        metalness: 0.02,
      })
    )

    return {
      disposables,
      shellHalfGeo,
      seamGeo,
      collarGeo,
      gripRibsGeo,
      connBottomGeo,
      connSideGeo,
      connBackGeo,
      connTopGeo,
      tongueGeo,
      goldPinsGeo,
      ledBezelGeo,
      ledLensGeo,
      eyeletGeo,
      splitRingGeo,
      stickerGeo,
      shellMat,
      seamMat,
      collarMat,
      metalMat,
      tongueMat,
      goldMat,
      ledMat,
      stickerMat,
    }
  }, [])

  useEffect(() => {
    return () => {
      for (const d of res.disposables) d.dispose()
    }
  }, [res])

  return (
    <group {...props}>
      {/* Two-part matte black shell + subtle seam */}
      <mesh geometry={res.shellHalfGeo} material={res.shellMat} position={[0, 0.0011, 0]} castShadow receiveShadow />
      <mesh geometry={res.shellHalfGeo} material={res.shellMat} position={[0, -0.0057, 0]} castShadow receiveShadow />
      <mesh geometry={res.seamGeo} material={res.seamMat} castShadow receiveShadow />
      <mesh geometry={res.gripRibsGeo} material={res.shellMat} castShadow receiveShadow />
      <mesh geometry={res.collarGeo} material={res.collarMat} castShadow receiveShadow />

      {/* Hollow metal USB-A connector (x in [0.031, 0.052]) */}
      <mesh geometry={res.connBottomGeo} material={res.metalMat} position={[0.0415, -0.00305, 0]} castShadow receiveShadow />
      <mesh geometry={res.connSideGeo} material={res.metalMat} position={[0.0415, 0, -0.00705]} castShadow receiveShadow />
      <mesh geometry={res.connSideGeo} material={res.metalMat} position={[0.0415, 0, 0.00705]} castShadow receiveShadow />
      <mesh geometry={res.connTopGeo} material={res.metalMat} position={[0.0415, 0.0027, 0]} castShadow receiveShadow />
      <mesh geometry={res.connBackGeo} material={res.seamMat} position={[0.0314, 0, 0]} castShadow receiveShadow />
      <mesh geometry={res.tongueGeo} material={res.tongueMat} position={[0.0412, -0.00125, 0]} castShadow receiveShadow />
      <mesh geometry={res.goldPinsGeo} material={res.goldMat} castShadow receiveShadow />

      {/* Small blue activity LED */}
      <mesh geometry={res.ledBezelGeo} material={res.seamMat} position={[-0.017, 0.00635, 0.0068]} castShadow receiveShadow />
      <mesh geometry={res.ledLensGeo} material={res.ledMat} position={[-0.017, 0.00645, 0.0068]} castShadow receiveShadow />

      {/* Keyring loop at -x + small split ring */}
      <mesh geometry={res.eyeletGeo} material={res.shellMat} castShadow receiveShadow />
      <mesh
        geometry={res.splitRingGeo}
        material={res.metalMat}
        position={[-0.041, 0, 0]}
        rotation={[0.12, 0.25, 0.04]}
        castShadow
        receiveShadow
      />

      {/* Evidence label sticker "26-MB-07" */}
      <mesh
        geometry={res.stickerGeo}
        material={res.stickerMat}
        position={children ? [0.0055, -0.00658, 0] : [0.0055, 0.00658, 0]}
        rotation={children ? [Math.PI / 2, 0, 0.018] : [-Math.PI / 2, 0, 0.018]}
        receiveShadow
      />
      {children}
    </group>
  )
}

function createPhoneScreenTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas")
  canvas.width = 256
  canvas.height = 208
  const ctx = canvas.getContext("2d")
  if (ctx) {
    ctx.fillStyle = "#56674f"
    ctx.fillRect(0, 0, 256, 208)

    // Subtle pixel scanlines
    ctx.fillStyle = "rgba(18,26,16,0.08)"
    for (let y = 0; y < 208; y += 4) {
      ctx.fillRect(0, y, 256, 1)
    }

    ctx.fillStyle = "#172115"
    // Signal bars
    for (let i = 0; i < 4; i++) {
      ctx.fillRect(14 + i * 9, 28 - i * 5, 6, 8 + i * 5)
    }
    // Battery icon
    ctx.strokeStyle = "#172115"
    ctx.lineWidth = 3
    ctx.strokeRect(204, 14, 34, 18)
    ctx.fillRect(238, 19, 4, 8)
    ctx.fillRect(208, 18, 12, 10)

    ctx.font = "700 20px monospace"
    ctx.textAlign = "center"
    ctx.fillText("NO SIM", 128, 29)

    // Divider
    ctx.fillRect(10, 44, 236, 3)

    // Clock
    ctx.font = "700 54px monospace"
    ctx.fillText("03:14", 128, 114)

    // Missed call banner
    ctx.fillRect(16, 138, 224, 34)
    ctx.fillStyle = "#62745a"
    ctx.font = "700 19px monospace"
    ctx.fillText("1 MISSED CALL", 128, 162)

    ctx.fillStyle = "#172115"
    ctx.font = "700 16px monospace"
    ctx.textAlign = "left"
    ctx.fillText("MENU", 16, 196)
    ctx.textAlign = "right"
    ctx.fillText("CALLS", 240, 196)
  }

  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 4
  return tex
}

function createKeypadTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas")
  canvas.width = 256
  canvas.height = 256
  const ctx = canvas.getContext("2d")
  if (ctx) {
    ctx.fillStyle = "#22252b"
    ctx.fillRect(0, 0, 256, 256)

    const keys: [string, string][][] = [
      [
        ["1", "oo"],
        ["2", "ABC"],
        ["3", "DEF"],
      ],
      [
        ["4", "GHI"],
        ["5", "JKL"],
        ["6", "MNO"],
      ],
      [
        ["7", "PQRS"],
        ["8", "TUV"],
        ["9", "WXYZ"],
      ],
      [
        ["*", "+"],
        ["0", "_"],
        ["#", ""],
      ],
    ]

    const cw = 256 / 3
    const ch = 256 / 4
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 3; c++) {
        const x = c * cw
        const y = r * ch
        ctx.fillStyle = "#2d3138"
        ctx.fillRect(x + 6, y + 6, cw - 12, ch - 12)
        ctx.strokeStyle = "#14161a"
        ctx.lineWidth = 3
        ctx.strokeRect(x + 6, y + 6, cw - 12, ch - 12)

        const [digit, letters] = keys[r][c]
        ctx.fillStyle = "#d8dce0"
        ctx.font = "700 28px sans-serif"
        ctx.textAlign = "left"
        ctx.textBaseline = "middle"
        ctx.fillText(digit, x + 15, y + ch * 0.52)

        if (letters) {
          ctx.fillStyle = "#9aa2ac"
          ctx.font = "600 12px sans-serif"
          ctx.textAlign = "right"
          ctx.fillText(letters, x + cw - 12, y + ch * 0.56)
        }
      }
    }
  }

  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 4
  return tex
}

function createReceiptTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas")
  canvas.width = 512
  canvas.height = 1024
  const ctx = canvas.getContext("2d")
  if (ctx) {
    ctx.fillStyle = "#efeae0"
    ctx.fillRect(0, 0, 512, 1024)

    // Subtle paper grain & aging
    for (let i = 0; i < 1200; i++) {
      const x = (i * 89) % 512
      const y = (i * 197) % 1024
      ctx.fillStyle = i % 2 === 0 ? "rgba(50,42,30,0.03)" : "rgba(255,255,255,0.035)"
      ctx.fillRect(x, y, 4, 3)
    }

    // Horizontal fold shadow crease across middle
    const grad = ctx.createLinearGradient(0, 510, 0, 575)
    grad.addColorStop(0, "rgba(0,0,0,0)")
    grad.addColorStop(0.5, "rgba(40,32,22,0.12)")
    grad.addColorStop(1, "rgba(0,0,0,0)")
    ctx.fillStyle = grad
    ctx.fillRect(0, 510, 512, 65)

    // Top & bottom subtle serrated tear line accents
    ctx.fillStyle = "#ddd6c7"
    for (let x = 0; x < 512; x += 16) {
      ctx.beginPath()
      ctx.moveTo(x, 0)
      ctx.lineTo(x + 8, 12)
      ctx.lineTo(x + 16, 0)
      ctx.fill()
      ctx.beginPath()
      ctx.moveTo(x, 1024)
      ctx.lineTo(x + 8, 1012)
      ctx.lineTo(x + 16, 1024)
      ctx.fill()
    }

    ctx.fillStyle = "#2b2825"
    ctx.textAlign = "center"
    ctx.font = "700 40px monospace"
    ctx.fillText("HÔTEL LUTETIA", 256, 86)

    ctx.font = "500 22px monospace"
    ctx.fillText("45 BD RASPAIL · 75006 PARIS", 256, 124)
    ctx.fillText("TÉL. +33 1 49 54 46 46", 256, 154)

    ctx.font = "500 24px monospace"
    ctx.fillText("----------------------------", 256, 198)

    ctx.textAlign = "left"
    ctx.fillText("DATE    : 22/01/2026 03:02", 38, 244)
    ctx.fillText("CHAMBRE : ch. 26", 38, 282)
    ctx.fillText("CAISSE  : RÉCEPTION NUIT", 38, 320)
    ctx.fillText("TICKET  : #04182", 38, 358)

    ctx.textAlign = "center"
    ctx.fillText("----------------------------", 256, 402)

    const items: [string, string][] = [
      ["1x NUITÉE SUPÉRIEURE", "420,00 €"],
      ["1x MINI-BAR", "28,50 €"],
      ["1x TAXE DE SÉJOUR", "8,13 €"],
    ]
    let y = 452
    for (const [label, price] of items) {
      ctx.textAlign = "left"
      ctx.fillText(label, 38, y)
      ctx.textAlign = "right"
      ctx.fillText(price, 474, y)
      y += 46
    }

    ctx.textAlign = "center"
    ctx.fillText("----------------------------", 256, 610)

    ctx.font = "700 32px monospace"
    ctx.textAlign = "left"
    ctx.fillText("TOTAL TTC", 38, 666)
    ctx.textAlign = "right"
    ctx.fillText("456,63 €", 474, 666)

    ctx.font = "500 23px monospace"
    ctx.textAlign = "left"
    ctx.fillText("DONT TVA 10%", 38, 712)
    ctx.textAlign = "right"
    ctx.fillText("41,51 €", 474, 712)

    ctx.textAlign = "left"
    ctx.fillText("ESPÈCES", 38, 762)
    ctx.textAlign = "right"
    ctx.fillText("460,00 €", 474, 762)

    ctx.textAlign = "left"
    ctx.fillText("RENDU", 38, 798)
    ctx.textAlign = "right"
    ctx.fillText("3,37 €", 474, 798)

    ctx.textAlign = "center"
    ctx.fillText("----------------------------", 256, 846)
    ctx.font = "600 22px monospace"
    ctx.fillText("MERCI DE VOTRE VISITE", 256, 886)

    // Bottom barcode
    ctx.fillStyle = "#33302c"
    let bx = 92
    for (let i = 0; i < 48; i++) {
      const w = (i * 7 + 3) % 5 === 0 ? 5 : 2
      ctx.fillRect(bx, 916, w, 58)
      bx += w + (i % 4 === 0 ? 6 : 3)
      if (bx > 420) break
    }
  }

  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 4
  return tex
}

function createKeyCardTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas")
  canvas.width = 512
  canvas.height = 320
  const ctx = canvas.getContext("2d")
  if (ctx) {
    // Cream-ivory hotel card back
    ctx.fillStyle = "#e6dfd0"
    ctx.fillRect(0, 0, 512, 320)

    // Subtle gold accent line beneath magstripe area
    ctx.fillStyle = "#b3904c"
    ctx.fillRect(0, 122, 512, 6)

    // Back-side hotel markings
    ctx.fillStyle = "#2b2722"
    ctx.font = "700 28px Georgia, serif"
    ctx.textAlign = "left"
    ctx.fillText("HÔTEL LUTETIA", 30, 178)

    ctx.font = "500 16px sans-serif"
    ctx.fillStyle = "#5a5347"
    ctx.fillText("45 BOULEVARD RASPAIL · PARIS", 30, 206)

    ctx.font = "600 15px monospace"
    ctx.fillStyle = "#484239"
    ctx.fillText("NE PAS PLIER · KEEP AWAY FROM MAGNETS", 30, 256)
    ctx.fillText("EN CAS DE PERTE, RETOURNER À LA RÉCEPTION", 30, 280)

    // Room stamp on right
    ctx.strokeStyle = "#8a6d36"
    ctx.lineWidth = 3
    ctx.strokeRect(376, 152, 106, 62)
    ctx.fillStyle = "#2b2722"
    ctx.font = "700 26px monospace"
    ctx.textAlign = "center"
    ctx.fillText("CH. 26", 429, 192)
  }

  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 4
  return tex
}

function createPageEdgeTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas")
  canvas.width = 64
  canvas.height = 64
  const ctx = canvas.getContext("2d")
  if (ctx) {
    ctx.fillStyle = "#dfd7c4"
    ctx.fillRect(0, 0, 64, 64)
    ctx.fillStyle = "rgba(85,74,56,0.18)"
    for (let y = 0; y < 64; y += 4) {
      ctx.fillRect(0, y, 64, 1)
    }
  }
  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.wrapS = THREE.RepeatWrapping
  tex.wrapT = THREE.RepeatWrapping
  return tex
}

/** Trousseau seul (clé + anneau), pour l'affichage « trophée » au premier plan */
export function KeyRing({ glow = 0 }: { glow?: number }) {
  const res = useMemo(() => {
    const key = makeBrassKeyGeometry()
    const ring = createSplitRingGeometry(0.0105, 0.00085, 1.85)
    // peu métallique : sans carte d'environnement, un métal pur paraît brun foncé
    const brass = new THREE.MeshStandardMaterial({ color: "#e0b85c", metalness: 0.35, roughness: 0.35, emissive: "#c9962e", emissiveIntensity: glow })
    const steel = new THREE.MeshStandardMaterial({ color: "#c8ccd2", metalness: 0.4, roughness: 0.3, emissive: "#8a9099", emissiveIntensity: glow })
    return { key, ring, brass, steel }
  }, [glow])
  useEffect(
    () => () => {
      res.key.dispose()
      res.ring.dispose()
      res.brass.dispose()
      res.steel.dispose()
    },
    [res]
  )
  return (
    <group>
      <mesh geometry={res.key} material={res.brass} />
      <mesh geometry={res.ring} material={res.steel} position={[-0.0285, 0.0017, 0]} rotation={[0.06, 0.2, 0.04]} />
    </group>
  )
}

export function DrawerContents({
  notebookPage,
  keysTaken = false,
  canTakeKeys,
  onTakeKeys,
}: {
  notebookPage: THREE.Texture
  /** le double des clés a été pris : il n'est plus dans le tiroir */
  keysTaken?: boolean
  canTakeKeys?: () => boolean
  onTakeKeys?: () => void
}) {
  const notebookPageMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        map: notebookPage,
        roughness: 0.9,
        metalness: 0.0,
      }),
    [notebookPage]
  )

  useEffect(() => {
    return () => {
      notebookPageMat.dispose()
    }
  }, [notebookPageMat])

  const res = useMemo(() => {
    const disposables: Disposable[] = []
    const track = <T extends Disposable>(item: T): T => {
      disposables.push(item)
      return item
    }

    // ─── 1. Open spiral notebook ───
    const coverGeo = track(new THREE.BoxGeometry(0.124, 0.0022, 0.17))
    const pageBlockGeo = track(new THREE.BoxGeometry(0.1185, 0.0094, 0.16))
    const openPagePlaneGeo = track(new THREE.PlaneGeometry(0.24, 0.16))

    // Continuous helical wire spiral along z (14 turns)
    const spiralPts: THREE.Vector3[] = []
    const spiralTurns = 14
    const spiralSteps = spiralTurns * 14
    for (let i = 0; i <= spiralSteps; i++) {
      const t = i / spiralSteps
      const a = t * spiralTurns * Math.PI * 2
      spiralPts.push(new THREE.Vector3(Math.cos(a) * 0.0058, 0.0086 + Math.sin(a) * 0.0058, (t - 0.5) * 0.148))
    }
    const spiralCurve = new THREE.CatmullRomCurve3(spiralPts, false)
    const spiralGeo = track(new THREE.TubeGeometry(spiralCurve, spiralSteps, 0.00065, 6, false))

    const pageEdgeTex = track(createPageEdgeTexture())
    const coverMat = track(
      new THREE.MeshStandardMaterial({
        color: "#521a20",
        roughness: 0.82,
        metalness: 0.04,
      })
    )
    const pageBlockMat = track(
      new THREE.MeshStandardMaterial({
        map: pageEdgeTex,
        roughness: 0.92,
        metalness: 0.0,
      })
    )
    const spiralMat = track(
      new THREE.MeshStandardMaterial({
        color: "#6d727b",
        roughness: 0.3,
        metalness: 0.88,
      })
    )

    // ─── Pencil next to notebook ───
    const pencilBodyGeo = track(new THREE.CylinderGeometry(0.0036, 0.0036, 0.124, 6).rotateZ(Math.PI / 2))
    // pointe vers +x (rotation inversée : la partie fine doit être au bout, pas côté corps)
    const pencilWoodGeo = track(new THREE.CylinderGeometry(0.001, 0.0036, 0.014, 10).rotateZ(-Math.PI / 2))
    const pencilLeadGeo = track(new THREE.CylinderGeometry(0.00025, 0.001, 0.005, 8).rotateZ(-Math.PI / 2))
    const pencilFerruleGeo = track(new THREE.CylinderGeometry(0.00375, 0.00375, 0.011, 12).rotateZ(Math.PI / 2))
    const pencilEraserGeo = track(new THREE.CylinderGeometry(0.00345, 0.00345, 0.008, 12).rotateZ(Math.PI / 2))

    const pencilPaintMat = track(new THREE.MeshStandardMaterial({ color: "#caa02d", roughness: 0.52, metalness: 0.05 }))
    const pencilWoodMat = track(new THREE.MeshStandardMaterial({ color: "#d5b286", roughness: 0.82, metalness: 0.0 }))
    const pencilLeadMat = track(new THREE.MeshStandardMaterial({ color: "#25272b", roughness: 0.42, metalness: 0.35 }))
    const pencilEraserMat = track(new THREE.MeshStandardMaterial({ color: "#c4746e", roughness: 0.86, metalness: 0.0 }))

    // ─── 2. Cheap burner candybar phone ───
    const phoneBodyShape = createRoundedRectShape(0.042, 0.101, 0.008)
    const phoneBodyGeo = track(
      new THREE.ExtrudeGeometry(phoneBodyShape, {
        depth: 0.01,
        bevelEnabled: true,
        bevelThickness: 0.002,
        bevelSize: 0.002,
        bevelSegments: 3,
        curveSegments: 10,
      })
        .rotateX(-Math.PI / 2)
        .translate(0, 0.002, 0)
    )

    const phoneBezelShape = createRoundedRectShape(0.036, 0.03, 0.003)
    const phoneBezelGeo = track(
      new THREE.ExtrudeGeometry(phoneBezelShape, {
        depth: 0.0008,
        bevelEnabled: false,
      })
        .rotateX(-Math.PI / 2)
        .translate(0, 0.0138, -0.023)
    )

    const phoneScreenGeo = track(new THREE.PlaneGeometry(0.031, 0.025))
    const phoneScreenTex = track(createPhoneScreenTexture())

    const phoneEarpieceGeo = track(new THREE.BoxGeometry(0.012, 0.0008, 0.0018))
    const phoneAntennaGeo = track(new THREE.CylinderGeometry(0.0032, 0.0038, 0.012, 10).rotateX(Math.PI / 2))

    // D-pad + softkeys merged into one geometry
    const navGeos: THREE.BufferGeometry[] = []
    const dpadOuter = new THREE.BoxGeometry(0.0125, 0.0018, 0.011)
    dpadOuter.translate(0, 0.0145, 0.0035)
    navGeos.push(dpadOuter)
    const leftSoft = new THREE.BoxGeometry(0.0095, 0.0015, 0.0052)
    leftSoft.translate(-0.0132, 0.0144, 0.0035)
    navGeos.push(leftSoft)
    const rightSoft = new THREE.BoxGeometry(0.0095, 0.0015, 0.0052)
    rightSoft.translate(0.0132, 0.0144, 0.0035)
    navGeos.push(rightSoft)
    const phoneNavGeo = track(mergeGeometries(navGeos))
    for (const g of navGeos) g.dispose()

    // 3x4 physical 3D keypad buttons merged with per-key UVs into keypad CanvasTexture
    const keyGeos: THREE.BufferGeometry[] = []
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 3; c++) {
        const g = new THREE.BoxGeometry(0.0102, 0.0018, 0.0055)
        const uv = g.attributes.uv
        for (let i = 0; i < uv.count; i++) {
          const u = (c + uv.getX(i)) / 3
          const v = 1 - (r + (1 - uv.getY(i))) / 4
          uv.setXY(i, u, v)
        }
        uv.needsUpdate = true
        g.translate((c - 1) * 0.0124, 0.0144, 0.0165 + r * 0.0076)
        keyGeos.push(g)
      }
    }
    const phoneKeysGeo = track(mergeGeometries(keyGeos))
    for (const g of keyGeos) g.dispose()

    const keypadTex = track(createKeypadTexture())

    const phoneBodyMat = track(new THREE.MeshStandardMaterial({ color: "#191b1f", roughness: 0.62, metalness: 0.08 }))
    const phoneBezelMat = track(new THREE.MeshStandardMaterial({ color: "#111316", roughness: 0.45, metalness: 0.15 }))
    const phoneNavMat = track(new THREE.MeshStandardMaterial({ color: "#2e323a", roughness: 0.55, metalness: 0.18 }))
    const phoneKeysMat = track(
      new THREE.MeshStandardMaterial({
        map: keypadTex,
        roughness: 0.72,
        metalness: 0.05,
      })
    )
    const phoneScreenMat = track(
      new THREE.MeshStandardMaterial({
        map: phoneScreenTex,
        emissive: "#283a28",
        emissiveMap: phoneScreenTex,
        emissiveIntensity: 0.35,
        roughness: 0.28,
        metalness: 0.08,
      })
    )

    // ─── 3. Crumpled / folded hotel receipt ───
    const receiptGeo = track(new THREE.PlaneGeometry(0.078, 0.145, 14, 24).rotateX(-Math.PI / 2))
    const rPos = receiptGeo.attributes.position
    for (let i = 0; i < rPos.count; i++) {
      const x = rPos.getX(i)
      const z = rPos.getZ(i)
      const u = x / 0.039
      const v = z / 0.0725
      const fold = Math.abs(v - 0.06) * 0.0055
      const curl =
        Math.pow(Math.max(0, v - 0.32), 2) * 0.016 +
        Math.pow(Math.max(0, -v - 0.38), 2) * 0.011 +
        Math.pow(Math.abs(u), 2.2) * 0.0028
      const crumple = Math.sin(u * 4.1 + v * 3.3) * 0.0012 + Math.cos(u * 6.4 - v * 5.1) * 0.0007
      rPos.setY(i, Math.max(0.0008, 0.0014 + fold + curl + crumple))
    }
    rPos.needsUpdate = true
    receiptGeo.computeVertexNormals()

    const receiptTex = track(createReceiptTexture())
    const receiptMat = track(
      new THREE.MeshStandardMaterial({
        map: receiptTex,
        roughness: 0.88,
        metalness: 0.0,
        side: THREE.DoubleSide,
      })
    )

    // ─── 4. Hotel key card with magnetic stripe ───
    const cardW = 0.0856
    const cardH = 0.054
    const cardShape = createRoundedRectShape(cardW, cardH, 0.0032)
    const cardGeo = track(
      new THREE.ExtrudeGeometry(cardShape, {
        depth: 0.0011,
        bevelEnabled: false,
        curveSegments: 8,
      })
    )
    const cUv = cardGeo.attributes.uv
    for (let i = 0; i < cUv.count; i++) {
      cUv.setXY(i, (cUv.getX(i) + cardW / 2) / cardW, (cUv.getY(i) + cardH / 2) / cardH)
    }
    cUv.needsUpdate = true
    cardGeo.rotateX(-Math.PI / 2)

    const magStripeGeo = track(new THREE.BoxGeometry(cardW - 0.0006, 0.00025, 0.0115))
    const cardTex = track(createKeyCardTexture())
    const cardMat = track(
      new THREE.MeshStandardMaterial({
        map: cardTex,
        roughness: 0.38,
        metalness: 0.05,
      })
    )
    const magStripeMat = track(
      new THREE.MeshStandardMaterial({
        color: "#171311",
        roughness: 0.16,
        metalness: 0.28,
      })
    )

    // ─── 5. Small brass key on a split ring ───
    const brassKeyGeo = track(makeBrassKeyGeometry())

    const keyRingGeo = track(createSplitRingGeometry(0.0105, 0.00085, 1.85))
    const brassMat = track(
      new THREE.MeshStandardMaterial({
        color: "#c89f46",
        roughness: 0.32,
        metalness: 0.88,
      })
    )
    const steelMat = track(
      new THREE.MeshStandardMaterial({
        color: "#c4c8ce",
        roughness: 0.24,
        metalness: 0.9,
      })
    )

    // ─── 6. Paper clip geometry (reused x3) ───
    const clipCurve = new THREE.CatmullRomCurve3(
      [
        new THREE.Vector3(-0.007, 0.00055, 0.0017),
        new THREE.Vector3(0.008, 0.00055, 0.0017),
        new THREE.Vector3(0.0112, 0.0006, 0.0),
        new THREE.Vector3(0.008, 0.00065, -0.0017),
        new THREE.Vector3(-0.0105, 0.00065, -0.0017),
        new THREE.Vector3(-0.0145, 0.0007, 0.0009),
        new THREE.Vector3(-0.0105, 0.00075, 0.0035),
        new THREE.Vector3(0.0112, 0.00075, 0.0035),
        new THREE.Vector3(0.0154, 0.0008, -0.0001),
        new THREE.Vector3(0.0112, 0.00085, -0.0038),
        new THREE.Vector3(-0.0055, 0.00085, -0.0038),
      ],
      false
    )
    const paperClipGeo = track(new THREE.TubeGeometry(clipCurve, 56, 0.00052, 6, false))

    // ─── 7. Relaxed rubber band ───
    const bandCurve = new THREE.CatmullRomCurve3(
      [
        new THREE.Vector3(-0.025, 0.0012, -0.004),
        new THREE.Vector3(-0.014, 0.0016, -0.013),
        new THREE.Vector3(0.004, 0.0013, -0.009),
        new THREE.Vector3(0.021, 0.0017, -0.012),
        new THREE.Vector3(0.027, 0.0012, 0.002),
        new THREE.Vector3(0.016, 0.0015, 0.012),
        new THREE.Vector3(-0.002, 0.0012, 0.007),
        new THREE.Vector3(-0.019, 0.0018, 0.011),
      ],
      true
    )
    const rubberBandGeo = track(new THREE.TubeGeometry(bandCurve, 48, 0.0012, 6, true))
    const rubberBandMat = track(
      new THREE.MeshStandardMaterial({
        color: "#bd9c63",
        roughness: 0.86,
        metalness: 0.02,
      })
    )

    return {
      disposables,
      coverGeo,
      pageBlockGeo,
      openPagePlaneGeo,
      spiralGeo,
      coverMat,
      pageBlockMat,
      spiralMat,
      pencilBodyGeo,
      pencilWoodGeo,
      pencilLeadGeo,
      pencilFerruleGeo,
      pencilEraserGeo,
      pencilPaintMat,
      pencilWoodMat,
      pencilLeadMat,
      pencilEraserMat,
      phoneBodyGeo,
      phoneBezelGeo,
      phoneScreenGeo,
      phoneEarpieceGeo,
      phoneAntennaGeo,
      phoneNavGeo,
      phoneKeysGeo,
      phoneBodyMat,
      phoneBezelMat,
      phoneNavMat,
      phoneKeysMat,
      phoneScreenMat,
      receiptGeo,
      receiptMat,
      cardGeo,
      magStripeGeo,
      cardMat,
      magStripeMat,
      brassKeyGeo,
      keyRingGeo,
      brassMat,
      steelMat,
      paperClipGeo,
      rubberBandGeo,
      rubberBandMat,
    }
  }, [])

  useEffect(() => {
    return () => {
      for (const d of res.disposables) d.dispose()
    }
  }, [res])

  return (
    <group>
      {/* 1. Open spiral notebook centered around (0.06, 0, -0.14) */}
      <group position={[0.06, 0, -0.14]} rotation={[0, 0.05, 0]}>
        <mesh geometry={res.coverGeo} material={res.coverMat} position={[-0.063, 0.0011, 0]} castShadow receiveShadow />
        <mesh geometry={res.coverGeo} material={res.coverMat} position={[0.063, 0.0011, 0]} castShadow receiveShadow />
        <mesh geometry={res.pageBlockGeo} material={res.pageBlockMat} position={[-0.06075, 0.0069, 0]} castShadow receiveShadow />
        <mesh geometry={res.pageBlockGeo} material={res.pageBlockMat} position={[0.06075, 0.0069, 0]} castShadow receiveShadow />
        <mesh
          geometry={res.openPagePlaneGeo}
          material={notebookPageMat}
          position={[0, 0.012, 0]}
          rotation={[-Math.PI / 2, 0, 0]}
          receiveShadow
        />
        <mesh geometry={res.spiralGeo} material={res.spiralMat} castShadow receiveShadow />
      </group>

      {/* Pencil lying next to the notebook */}
      <group position={[0.082, 0.0036, -0.262]} rotation={[0, -0.14, 0]}>
        <mesh geometry={res.pencilBodyGeo} material={res.pencilPaintMat} castShadow receiveShadow />
        <mesh geometry={res.pencilWoodGeo} material={res.pencilWoodMat} position={[0.069, 0, 0]} castShadow receiveShadow />
        <mesh geometry={res.pencilLeadGeo} material={res.pencilLeadMat} position={[0.0785, 0, 0]} castShadow receiveShadow />
        <mesh geometry={res.pencilFerruleGeo} material={res.brassMat} position={[-0.0675, 0, 0]} castShadow receiveShadow />
        <mesh geometry={res.pencilEraserGeo} material={res.pencilEraserMat} position={[-0.076, 0, 0]} castShadow receiveShadow />
      </group>

      {/* 2. Cheap burner candybar phone around (-0.14, 0, -0.2) */}
      <group position={[-0.14, 0, -0.2]} rotation={[0, 0.4, 0]}>
        <mesh geometry={res.phoneBodyGeo} material={res.phoneBodyMat} castShadow receiveShadow />
        <mesh geometry={res.phoneBezelGeo} material={res.phoneBezelMat} castShadow receiveShadow />
        <mesh
          geometry={res.phoneScreenGeo}
          material={res.phoneScreenMat}
          position={[0, 0.0147, -0.023]}
          rotation={[-Math.PI / 2, 0, 0]}
          receiveShadow
        />
        <mesh geometry={res.phoneEarpieceGeo} material={res.phoneBezelMat} position={[0, 0.014, -0.043]} castShadow receiveShadow />
        <mesh geometry={res.phoneAntennaGeo} material={res.phoneBodyMat} position={[0.014, 0.008, -0.054]} castShadow receiveShadow />
        <mesh geometry={res.phoneNavGeo} material={res.phoneNavMat} castShadow receiveShadow />
        <mesh geometry={res.phoneKeysGeo} material={res.phoneKeysMat} castShadow receiveShadow />
      </group>

      {/* 3. Crumpled/folded hotel receipt around (-0.06, 0, -0.36) */}
      <mesh
        geometry={res.receiptGeo}
        material={res.receiptMat}
        position={[-0.06, 0, -0.36]}
        rotation={[0, -0.28, 0]}
        castShadow
        receiveShadow
      />

      {/* 4. Hotel key card with magnetic stripe */}
      <group position={[0.105, 0, -0.375]} rotation={[0, 0.22, 0]}>
        <mesh geometry={res.cardGeo} material={res.cardMat} castShadow receiveShadow />
        <mesh geometry={res.magStripeGeo} material={res.magStripeMat} position={[0, 0.0012, -0.0135]} castShadow receiveShadow />
      </group>

      {/* 5. Small brass key on a ring : on peut la prendre (gros plan du tiroir) */}
      <group
        position={[-0.145, 0, -0.075]}
        rotation={[0, -0.65, 0]}
        visible={!keysTaken}
        onPointerOver={() => {
          if (canTakeKeys?.()) document.body.style.cursor = "pointer"
        }}
        onPointerOut={() => {
          document.body.style.cursor = ""
        }}
        onClick={(e) => {
          if (keysTaken || !canTakeKeys?.() || e.delta > 6) return
          e.stopPropagation()
          document.body.style.cursor = ""
          onTakeKeys?.()
        }}
      >
        {/* zone de prise un peu plus large que la clé (4 cm) */}
        <mesh position={[-0.008, 0.004, 0]}>
          <boxGeometry args={[0.06, 0.01, 0.035]} />
          <meshBasicMaterial visible={false} />
        </mesh>
        <mesh geometry={res.brassKeyGeo} material={res.brassMat} castShadow receiveShadow />
        <mesh
          geometry={res.keyRingGeo}
          material={res.steelMat}
          position={[-0.0285, 0.0017, 0]}
          rotation={[0.06, 0.2, 0.04]}
          castShadow
          receiveShadow
        />
      </group>

      {/* 6. Rubber band */}
      <mesh
        geometry={res.rubberBandGeo}
        material={res.rubberBandMat}
        position={[-0.155, 0, -0.35]}
        rotation={[0, 0.35, 0]}
        scale={[1, 0.72, 1]}
        castShadow
        receiveShadow
      />

      {/* 7. Three loose steel paper clips */}
      <mesh
        geometry={res.paperClipGeo}
        material={res.steelMat}
        position={[-0.088, 0, -0.032]}
        rotation={[0, 0.55, 0]}
        castShadow
        receiveShadow
      />
      <mesh
        geometry={res.paperClipGeo}
        material={res.steelMat}
        position={[0.155, 0, -0.295]}
        rotation={[0, -0.85, 0]}
        castShadow
        receiveShadow
      />
      <mesh
        geometry={res.paperClipGeo}
        material={res.steelMat}
        position={[-0.015, 0, -0.265]}
        rotation={[0, 2.1, 0]}
        castShadow
        receiveShadow
      />
    </group>
  )
}
