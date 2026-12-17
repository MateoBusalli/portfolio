/* Textures procédurales dessinées en canvas 2D : aucun asset externe. */
import * as THREE from "three"
import { LOG_LINES, screenLog } from "./screenlog"

const MONO = "'JetBrains Mono', ui-monospace, monospace"
const SANS = "Inter, system-ui, sans-serif"

function make(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement("canvas")
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext("2d")!
  draw(ctx)
  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 4
  return tex
}

/* PRNG déterministe : la scène est identique à chaque visite */
export function rng(seed: number) {
  let s = seed >>> 0
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0
    return s / 4294967296
  }
}

export function woodTexture() {
  const r = rng(7)
  const tex = make(1024, 1024, (c) => {
    const plank = 1024 / 8
    for (let i = 0; i < 8; i++) {
      const l = 22 + r() * 8
      c.fillStyle = `hsl(24, 32%, ${l}%)`
      c.fillRect(i * plank, 0, plank, 1024)
      for (let k = 0; k < 40; k++) {
        c.strokeStyle = `hsla(24, 30%, ${l - 6 + r() * 4}%, 0.5)`
        c.lineWidth = 1 + r() * 2
        const x = i * plank + r() * plank
        c.beginPath()
        c.moveTo(x, 0)
        c.bezierCurveTo(x + r() * 10 - 5, 300, x + r() * 10 - 5, 700, x, 1024)
        c.stroke()
      }
      // joints de lames décalés
      const cut = r() * 1024
      c.fillStyle = "rgba(0,0,0,0.55)"
      c.fillRect(i * plank, cut, plank, 3)
      c.fillRect(i * plank, 0, 3, 1024)
    }
  })
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping
  return tex
}

export function wallTexture(hue = 215) {
  const r = rng(11)
  const tex = make(512, 512, (c) => {
    c.fillStyle = `hsl(${hue}, 12%, 22%)`
    c.fillRect(0, 0, 512, 512)
    for (let i = 0; i < 2400; i++) {
      c.fillStyle = `hsla(${hue}, 10%, ${14 + r() * 16}%, ${0.15 + r() * 0.2})`
      c.fillRect(r() * 512, r() * 512, 1 + r() * 3, 1 + r() * 3)
    }
    // traces d'humidité
    for (let i = 0; i < 6; i++) {
      const g = c.createRadialGradient(r() * 512, r() * 512, 0, r() * 512, r() * 512, 120)
      g.addColorStop(0, "rgba(0,0,0,0.12)")
      g.addColorStop(1, "rgba(0,0,0,0)")
      c.fillStyle = g
      c.fillRect(0, 0, 512, 512)
    }
  })
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping
  return tex
}

export function markerTexture(n: number) {
  return make(256, 256, (c) => {
    c.fillStyle = "#f5c518"
    c.fillRect(0, 0, 256, 256)
    c.fillStyle = "rgba(0,0,0,0.08)"
    c.fillRect(0, 200, 256, 56)
    c.fillStyle = "#111"
    c.font = `900 150px ${SANS}`
    c.textAlign = "center"
    c.textBaseline = "middle"
    c.fillText(String(n), 128, 112)
    c.font = `700 26px ${SANS}`
    c.fillText("EVIDENCE", 128, 226)
  })
}

export function tapeTexture() {
  const tex = make(1024, 64, (c) => {
    c.fillStyle = "#f2c200"
    c.fillRect(0, 0, 1024, 64)
    c.fillStyle = "#111"
    c.fillRect(0, 0, 1024, 6)
    c.fillRect(0, 58, 1024, 6)
    c.font = `800 30px ${SANS}`
    c.textBaseline = "middle"
    c.fillText("SCÈNE DFIR  ·  NE PAS FRANCHIR  ·  DO NOT CROSS  ·", 12, 33)
  })
  tex.wrapS = THREE.RepeatWrapping
  return tex
}

export function corkboardTexture(plain = false) {
  const r = rng(3)
  return make(1024, 640, (c) => {
    c.fillStyle = "#8a6038"
    c.fillRect(0, 0, 1024, 640)
    for (let i = 0; i < 9000; i++) {
      c.fillStyle = `hsla(28, 45%, ${25 + r() * 30}%, 0.6)`
      c.fillRect(r() * 1024, r() * 640, 2, 2)
    }
    c.strokeStyle = "#3b2512"
    c.lineWidth = 22
    c.strokeRect(0, 0, 1024, 640)
    if (plain) return

    const cards: [number, number, number, number, string, string][] = [
      [70, 60, 230, 150, "BREACHFORUMS", "22/01/2026"],
      [400, 50, 220, 170, "AZURE AD B2B", "Graph API"],
      [720, 80, 230, 150, "IOC", "5,4 Mo · CSV"],
      [120, 330, 220, 190, "ACTEUR", "« telaviv »"],
      [460, 360, 200, 160, "TIMELINE", "J0 → J+3"],
      [740, 340, 210, 200, "REMÉDIATION", "MFA · audit"],
    ]
    const pins: [number, number][] = []
    for (const [x, y, w, h, t1, t2] of cards) {
      c.save()
      c.translate(x + w / 2, y + h / 2)
      c.rotate((r() - 0.5) * 0.12)
      c.fillStyle = "rgba(0,0,0,0.35)"
      c.fillRect(-w / 2 + 6, -h / 2 + 8, w, h)
      c.fillStyle = r() > 0.5 ? "#f3efe4" : "#e8e1cf"
      c.fillRect(-w / 2, -h / 2, w, h)
      c.fillStyle = "#1a1a1a"
      c.font = `700 24px ${MONO}`
      c.fillText(t1, -w / 2 + 16, -h / 2 + 40)
      c.font = `400 20px ${MONO}`
      c.fillStyle = "#444"
      c.fillText(t2, -w / 2 + 16, -h / 2 + 76)
      for (let l = 0; l < 3; l++) {
        c.fillStyle = "#bbb"
        c.fillRect(-w / 2 + 16, -h / 2 + 100 + l * 16, w * (0.4 + r() * 0.4), 5)
      }
      c.restore()
      pins.push([x + w / 2, y + 14])
    }
    // fils rouges
    c.strokeStyle = "#c81e1e"
    c.lineWidth = 4
    const links = [[0, 1], [1, 2], [0, 3], [3, 4], [1, 4], [4, 5], [2, 5]]
    for (const [a, b] of links) {
      c.beginPath()
      c.moveTo(...pins[a])
      c.lineTo(...pins[b])
      c.stroke()
    }
    for (const [x, y] of pins) {
      c.fillStyle = "#e03131"
      c.beginPath()
      c.arc(x, y, 11, 0, Math.PI * 2)
      c.fill()
      c.fillStyle = "rgba(255,255,255,0.6)"
      c.beginPath()
      c.arc(x - 3, y - 3, 3, 0, Math.PI * 2)
      c.fill()
    }
  })
}

export function plaqueTexture() {
  return make(1024, 128, (c) => {
    const g = c.createLinearGradient(0, 0, 0, 128)
    g.addColorStop(0, "#d8b56a")
    g.addColorStop(1, "#8f6c2a")
    c.fillStyle = g
    c.fillRect(0, 0, 1024, 128)
    c.fillStyle = "#2a1d08"
    c.font = `700 44px ${SANS}`
    c.textAlign = "center"
    c.textBaseline = "middle"
    c.fillText("AFFAIRE N° 26-MB  ·  MATÉO BUSALLI", 512, 54)
    c.font = `500 22px ${MONO}`
    c.fillText("DFIR · OSINT · SECOPS", 512, 100)
  })
}

export function labelTexture(lines: string[], bg = "#e9e4d6", fg = "#1b1b1b") {
  return make(256, 128, (c) => {
    c.fillStyle = bg
    c.fillRect(0, 0, 256, 128)
    c.fillStyle = fg
    c.font = `700 26px ${MONO}`
    lines.forEach((l, i) => c.fillText(l, 14, 38 + i * 34))
  })
}

/* Badge : la photo est dessinée une fois chargée */
export function badgeTexture(onUpdate?: () => void) {
  const canvas = document.createElement("canvas")
  canvas.width = 320
  canvas.height = 480
  const c = canvas.getContext("2d")!
  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  const draw = (img?: HTMLImageElement) => {
    c.fillStyle = "#f4f4f2"
    c.fillRect(0, 0, 320, 480)
    c.fillStyle = "#1d3a8a"
    c.fillRect(0, 0, 320, 90)
    c.fillStyle = "#fff"
    c.font = `800 34px ${SANS}`
    c.fillText("EPITECH", 24, 58)
    c.fillStyle = "#ccc"
    c.fillRect(60, 120, 200, 230)
    if (img) {
      const s = Math.max(200 / img.width, 230 / img.height)
      const w = img.width * s
      const h = img.height * s
      c.save()
      c.beginPath()
      c.rect(60, 120, 200, 230)
      c.clip()
      c.drawImage(img, 60 + (200 - w) / 2, 120 + (230 - h) / 2, w, h)
      c.restore()
    }
    c.fillStyle = "#111"
    c.font = `800 30px ${SANS}`
    c.textAlign = "center"
    c.fillText("M. BUSALLI", 160, 398)
    c.font = `500 20px ${MONO}`
    c.fillStyle = "#555"
    c.fillText("CYBERSÉCURITÉ", 160, 432)
    c.fillStyle = "#1d3a8a"
    c.fillRect(0, 462, 320, 18)
    c.textAlign = "left"
    tex.needsUpdate = true
    onUpdate?.()
  }
  draw()
  const img = new Image()
  img.onload = () => draw(img)
  img.src = "/images/portrait.webp"
  return tex
}

/* Écran du portable : sortie d'analyse qui défile */

export function screenTexture() {
  const canvas = document.createElement("canvas")
  canvas.width = 512
  canvas.height = 320
  const c = canvas.getContext("2d")!
  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  let line = 0
  const update = (t: number) => {
    c.fillStyle = "#04080d"
    c.fillRect(0, 0, 512, 320)
    c.font = `500 17px ${MONO}`
    const visible = 13
    for (let i = 0; i < visible; i++) {
      const txt = LOG_LINES[(line + i) % LOG_LINES.length]
      c.fillStyle = txt.startsWith("$")
        ? "#7ee2ff"
        : txt.includes("<!>") || txt.includes("MATCH")
          ? "#ff5a5a"
          : "#9ff0b0"
      c.fillText(txt, 14, 28 + i * 22)
    }
    if (Math.floor(t * 2) % 2 === 0) {
      c.fillStyle = "#9ff0b0"
      c.fillRect(14, 28 + visible * 22 - 14, 10, 16)
    }
    // scanlines
    c.fillStyle = "rgba(255,255,255,0.03)"
    for (let y = 0; y < 320; y += 3) c.fillRect(0, y, 512, 1)
    tex.needsUpdate = true
  }
  const tick = () => {
    line = (line + 1) % LOG_LINES.length
    screenLog.line = line
  }
  update(0)
  return { tex, update, tick }
}

export function phoneTexture() {
  return make(180, 360, (c) => {
    const g = c.createLinearGradient(0, 0, 180, 360)
    g.addColorStop(0, "#1e2a78")
    g.addColorStop(1, "#7a1f6b")
    c.fillStyle = g
    c.fillRect(0, 0, 180, 360)
    c.fillStyle = "#fff"
    c.font = `300 54px ${SANS}`
    c.textAlign = "center"
    c.fillText("03:14", 90, 100)
    c.fillStyle = "rgba(255,255,255,0.88)"
    c.fillRect(14, 150, 152, 62)
    c.fillStyle = "#111"
    c.font = `700 15px ${SANS}`
    c.fillText("1 nouveau message", 90, 176)
    c.font = `400 13px ${SANS}`
    c.fillText("Proposition de stage ?", 90, 198)
    // fissure
    c.strokeStyle = "rgba(255,255,255,0.7)"
    c.lineWidth = 1.5
    c.beginPath()
    c.moveTo(130, 360)
    c.lineTo(110, 290)
    c.lineTo(140, 250)
    c.lineTo(120, 220)
    c.moveTo(110, 290)
    c.lineTo(60, 320)
    c.stroke()
    // liseré sombre : rien de coloré ne dépasse autour de l'interface collée
    c.strokeStyle = "#0e1621"
    c.lineWidth = 10
    c.beginPath()
    c.roundRect(0, 0, 180, 360, 20)
    c.stroke()
    c.lineWidth = 6
    c.strokeRect(0, 0, 180, 360)
  })
}

/* Façade d'un tiroir de baie : map (métal, texte) + emissive (LED, texte
   légèrement auto-éclairé pour rester lisible dans le coin sombre). */
export function rackUnitTextures(title: string, items: string[], index: number) {
  const W = 1024
  const H = 564
  const r = rng(100 + index)
  const layout = (c: CanvasRenderingContext2D, glow: boolean) => {
    c.fillStyle = glow ? "#000" : "#2b2f37"
    c.fillRect(0, 0, W, H)
    if (!glow) {
      // métal brossé
      for (let y = 0; y < H; y += 2) {
        c.fillStyle = `rgba(255,255,255,${0.015 + r() * 0.03})`
        c.fillRect(0, y, W, 1)
      }
      const g = c.createLinearGradient(0, 0, 0, H)
      g.addColorStop(0, "rgba(255,255,255,0.07)")
      g.addColorStop(1, "rgba(0,0,0,0.25)")
      c.fillStyle = g
      c.fillRect(0, 0, W, H)
      c.strokeStyle = "rgba(0,0,0,0.6)"
      c.lineWidth = 6
      c.strokeRect(3, 3, W - 6, H - 6)
      // vis
      for (const [x, y] of [[28, 28], [W - 28, 28], [28, H - 28], [W - 28, H - 28]]) {
        c.fillStyle = "#6b717b"
        c.beginPath()
        c.arc(x, y, 11, 0, Math.PI * 2)
        c.fill()
        c.strokeStyle = "#3a3e45"
        c.lineWidth = 3
        c.beginPath()
        c.moveTo(x - 7, y)
        c.lineTo(x + 7, y)
        c.stroke()
      }
      // poignées
      c.fillStyle = "#4a4f58"
      c.fillRect(48, 210, 18, 150)
      c.fillRect(W - 66, 210, 18, 150)
    }
    // titre (la LED de statut est un vrai objet 3D, à gauche)
    c.textBaseline = "middle"
    c.font = `800 52px ${SANS}`
    c.fillStyle = glow ? "rgba(255,255,255,0.22)" : "#e9ecf1"
    c.fillText(`U${index + 1} · ${title.toUpperCase()}`, 120, 78)
    c.font = `700 30px ${MONO}`
    c.fillStyle = glow ? "#3bff8a" : "#2f7a4c"
    c.textAlign = "right"
    c.fillText("POST OK", W - 80, 80)
    c.textAlign = "left"
    // baies de disques : 2 colonnes
    const cols = 2
    const bw = (W - 120 - 30) / cols
    const bh = 100
    items.slice(0, 6).forEach((it, k) => {
      const x = 60 + (k % cols) * (bw + 30)
      const y = 150 + Math.floor(k / cols) * (bh + 22)
      if (!glow) {
        c.fillStyle = "#16181d"
        c.fillRect(x, y, bw, bh)
        c.strokeStyle = "#454a53"
        c.lineWidth = 3
        c.strokeRect(x, y, bw, bh)
        // grille d'aération
        c.fillStyle = "#23262c"
        for (let gx = x + bw - 30; gx < x + bw - 10; gx += 10) c.fillRect(gx, y + 18, 6, bh - 36)
      }
      // LED de la baie
      const hot = k < 2
      c.fillStyle = hot ? "#ffd43b" : "#3bb5ff"
      if (glow) {
        c.shadowColor = c.fillStyle
        c.shadowBlur = 14
      }
      c.beginPath()
      c.arc(x + 30, y + bh / 2, 9, 0, Math.PI * 2)
      c.fill()
      c.shadowBlur = 0
      // police réduite jusqu'à ce que le libellé tienne (pas de troncature)
      let size = 34
      c.font = `600 ${size}px ${MONO}`
      while (c.measureText(it).width > bw - 80 && size > 18) {
        size -= 1
        c.font = `600 ${size}px ${MONO}`
      }
      c.fillStyle = glow ? "rgba(255,255,255,0.22)" : "#dfe3ea"
      c.fillText(it, x + 56, y + bh / 2 + 2)
    })
  }
  const map = make(W, H, (c) => layout(c, false))
  const emissive = make(W, H, (c) => layout(c, true))
  return { map, emissive }
}

export interface BadgeBackInfo {
  title: string
  fields: [string, string][]
  bio: string
  availability: string
  buttons: string[]
}
export interface Rect {
  x: number
  y: number
  w: number
  h: number
}

function wrap(c: CanvasRenderingContext2D, text: string, maxW: number) {
  const lines: string[] = []
  let cur = ""
  for (const word of text.split(" ")) {
    const test = cur ? cur + " " + word : word
    if (c.measureText(test).width > maxW && cur) {
      lines.push(cur)
      cur = word
    } else cur = test
  }
  if (cur) lines.push(cur)
  return lines
}

/* Verso complet du badge, peint en texture (comme les tiroirs du serveur).
   Renvoie aussi l'emplacement des boutons, en px de la texture (640x960). */
export function badgeBackInfoTexture(info: BadgeBackInfo) {
  const W = 640
  const H = 960
  const buttons: Rect[] = []
  const tex = make(W, H, (c) => {
    c.fillStyle = "#d6d4cc"
    c.fillRect(0, 0, W, H)
    // grain plastique
    const r = rng(77)
    for (let i = 0; i < 3000; i++) {
      c.fillStyle = `rgba(0,0,0,${r() * 0.035})`
      c.fillRect(r() * W, r() * H, 2, 2)
    }
    c.fillStyle = "#1b1b1b"
    c.fillRect(0, 56, W, 76)
    c.textBaseline = "alphabetic"
    c.fillStyle = "#1d3a8a"
    c.font = `900 30px ${SANS}`
    c.fillText(info.title, 40, 190)
    c.fillStyle = "rgba(0,0,0,0.4)"
    c.font = `500 17px ${MONO}`
    c.textAlign = "right"
    c.fillText("ID 26-MB-01", W - 40, 190)
    c.textAlign = "left"
    let y = 240
    for (const [k, v] of info.fields) {
      c.fillStyle = "rgba(0,0,0,0.45)"
      c.font = `600 15px ${MONO}`
      c.fillText(k.toUpperCase(), 40, y + 4)
      c.fillStyle = "#1a1a1a"
      c.font = `650 22px ${SANS}`
      const lines = wrap(c, v, W - 230)
      lines.forEach((l, i) => c.fillText(l, 200, y + 6 + i * 28))
      y += 22 + lines.length * 28
      c.fillStyle = "rgba(0,0,0,0.1)"
      c.fillRect(40, y - 8, W - 80, 2)
      y += 14
    }
    y += 16
    c.fillStyle = "#3a3a3a"
    c.font = `400 21px ${SANS}`
    for (const l of wrap(c, info.bio, W - 80)) {
      c.fillText(l, 40, y)
      y += 31
    }
    y += 14
    c.font = `750 21px ${SANS}`
    const av = wrap(c, info.availability, W - 120)
    const boxH = av.length * 30 + 26
    c.fillStyle = "#fff3b0"
    c.fillRect(40, y - 4, W - 80, boxH)
    c.fillStyle = "#e0a800"
    c.fillRect(40, y - 4, 8, boxH)
    c.fillStyle = "#1a1a1a"
    av.forEach((l, i) => c.fillText(l, 66, y + 26 + i * 30))
    // boutons
    let bx = 40
    const by = 770
    info.buttons.forEach((label, i) => {
      c.font = `800 22px ${SANS}`
      const w = c.measureText(label).width + 40
      const h = 50
      c.beginPath()
      c.roundRect(bx, by, w, h, 8)
      if (i === 0) {
        c.fillStyle = "#1d3a8a"
        c.fill()
        c.fillStyle = "#fff"
      } else {
        c.lineWidth = 3
        c.strokeStyle = "#1d3a8a"
        c.stroke()
        c.fillStyle = "#1d3a8a"
      }
      c.fillText(label, bx + 20, by + 33)
      buttons.push({ x: bx, y: by, w, h })
      bx += w + 14
    })
    // signature + code-barres
    c.fillStyle = "rgba(0,0,0,0.7)"
    c.font = `400 32px "Segoe Print", "Comic Sans MS", cursive`
    c.fillText("M. Busalli", 40, 900)
    c.fillStyle = "#111"
    for (let x = 380; x < 600; x += 4 + ((x * 7) % 5)) c.fillRect(x, 860, 3, 50)
    c.fillStyle = "#1d3a8a"
    c.fillRect(0, 930, W, 30)
  })
  tex.anisotropy = 8
  return { tex, buttons, W, H }
}

/* Étiquette collée sur la face d'un dossier */
export function folderStickerTexture(code: string, title: string, date: string) {
  return make(512, 256, (c) => {
    c.fillStyle = "#f4f1e8"
    c.fillRect(0, 0, 512, 256)
    c.strokeStyle = "#1b1b1b"
    c.lineWidth = 3
    c.strokeRect(12, 12, 488, 232)
    c.beginPath()
    c.moveTo(12, 78)
    c.lineTo(500, 78)
    c.stroke()
    c.fillStyle = "#1b1b1b"
    c.font = `700 30px ${MONO}`
    c.fillText(`SCELLÉ ${code}`, 30, 58)
    let size = 40
    c.font = `800 ${size}px ${SANS}`
    while (c.measureText(title).width > 450 && size > 20) {
      size -= 2
      c.font = `800 ${size}px ${SANS}`
    }
    c.fillText(title, 30, 142)
    c.font = `500 28px ${MONO}`
    c.fillStyle = "#555"
    c.fillText(date, 30, 206)
  })
}

/* Carton de dossier suspendu : teinte, fibres, pli du fond et ourlet du haut */
export function kraftTexture(hex: string, seed = 1) {
  const r = rng(300 + seed)
  return make(512, 384, (c) => {
    c.fillStyle = hex
    c.fillRect(0, 0, 512, 384)
    // fibres et taches
    for (let i = 0; i < 2600; i++) {
      const l = r() < 0.5 ? 0 : 255
      c.fillStyle = `rgba(${l},${l},${l},${0.03 + r() * 0.05})`
      c.fillRect(r() * 512, r() * 384, 1 + r() * 6, 1)
    }
    // ourlet du haut (où passe la tige) et pli du fond
    c.fillStyle = "rgba(0,0,0,0.16)"
    c.fillRect(0, 0, 512, 16)
    c.fillStyle = "rgba(255,255,255,0.12)"
    c.fillRect(0, 16, 512, 3)
    const g = c.createLinearGradient(0, 330, 0, 384)
    g.addColorStop(0, "rgba(0,0,0,0)")
    g.addColorStop(1, "rgba(0,0,0,0.22)")
    c.fillStyle = g
    c.fillRect(0, 330, 512, 54)
    // usure des bords
    c.strokeStyle = "rgba(0,0,0,0.12)"
    c.lineWidth = 6
    c.strokeRect(0, 0, 512, 384)
  })
}

/* Étiquette glissée dans le porte-onglet en plastique */
export function tabInsertTexture(code: string, name: string, accent: string) {
  return make(512, 160, (c) => {
    c.fillStyle = "#f6f4ee"
    c.fillRect(0, 0, 512, 160)
    c.fillStyle = accent
    c.fillRect(0, 0, 512, 22)
    c.fillStyle = "#1b1b1b"
    c.font = `600 38px ${MONO}`
    c.fillText(code, 20, 70)
    let size = 46
    c.font = `700 ${size}px ${SANS}`
    while (c.measureText(name).width > 472 && size > 22) {
      size -= 2
      c.font = `700 ${size}px ${SANS}`
    }
    c.fillText(name, 20, 132)
  })
}

/* Feuille A4 vue par la tranche haute : quelques lignes de texte */
export function sheetTexture(seed = 1) {
  const r = rng(500 + seed)
  return make(256, 192, (c) => {
    c.fillStyle = "#ebe7dc"
    c.fillRect(0, 0, 256, 192)
    c.fillStyle = "rgba(30,30,30,0.28)"
    for (let y = 22; y < 190; y += 11) {
      const w = 120 + r() * 100
      c.fillRect(18, y, w, 3)
    }
  })
}

/* ─── Papiers d'un dossier de l'armoire (fiche + feuille), en texture ───
   Mêmes polices que le HUD (IBM Plex) : on redessine une fois chargées.
   Les boutons sont renvoyés en px de la feuille (zones cliquables 3D). */
const P_SANS = "'IBM Plex Sans Condensed', 'Arial Narrow', sans-serif"
const P_MONO = "'IBM Plex Mono', ui-monospace, monospace"
const P_SERIF = "'IBM Plex Serif', Georgia, serif"
export const PAGE_W = 1000
export const PAGE_H = 1480

type Doc = import("./cabinet").FolderDoc

function paper(c: CanvasRenderingContext2D, bg: string, seed: number) {
  c.fillStyle = bg
  c.fillRect(0, 0, PAGE_W, PAGE_H)
  const r = rng(900 + seed)
  for (let i = 0; i < 4000; i++) {
    c.fillStyle = `rgba(0,0,0,${r() * 0.025})`
    c.fillRect(r() * PAGE_W, r() * PAGE_H, 2, 2)
  }
}

function kicker(c: CanvasRenderingContext2D, text: string, x: number, y: number, size = 24) {
  c.fillStyle = "#6b6862"
  c.font = `500 ${size}px ${P_MONO}`
  c.fillText(text.toUpperCase(), x, y)
}

function drawCard(c: CanvasRenderingContext2D, d: Doc["card"], seed: number) {
  paper(c, "#fbfaf5", seed)
  c.fillStyle = "#c8352a"
  c.fillRect(0, 0, PAGE_W, 8)
  const X = 64
  const MW = PAGE_W - X * 2
  let y = 96
  kicker(c, d.kicker, X, y)
  y += 30
  if (d.title) {
    c.fillStyle = "#1d1d1b"
    c.font = `600 58px ${P_SANS}`
    for (const l of wrap(c, d.title, MW)) {
      y += 64
      c.fillText(l, X, y)
    }
  }
  if (d.subtitle) {
    y += 48
    c.fillStyle = "#6b6862"
    c.font = `400 36px ${P_SANS}`
    c.fillText(d.subtitle, X, y)
  }
  if (d.fields) {
    y += 44
    for (const [k, v] of d.fields) {
      c.font = `400 34px ${P_SANS}`
      const lines = wrap(c, v, MW - 270)
      const top = y
      kicker(c, k, X, top + 42, 22)
      c.fillStyle = "#1d1d1b"
      c.font = `400 34px ${P_SANS}`
      lines.forEach((l, i) => c.fillText(l, X + 270, top + 44 + i * 44))
      y = top + 44 + (lines.length - 1) * 44 + 26
      c.fillStyle = "rgba(0,0,0,0.12)"
      c.fillRect(X, y, MW, 2)
    }
  }
  if (d.tags?.length) {
    y += 70
    kicker(c, d.tagsLabel ?? "", X, y, 22)
    y += 22
    let x = X
    c.font = `500 28px ${P_MONO}`
    for (const t of d.tags) {
      const w = c.measureText(t).width + 32
      if (x + w > X + MW) {
        x = X
        y += 70
      }
      c.strokeStyle = "rgba(0,0,0,0.45)"
      c.lineWidth = 2
      c.strokeRect(x, y, w, 56)
      c.fillStyle = "#1d1d1b"
      c.fillText(t, x + 16, y + 38)
      x += w + 14
    }
  }
  if (d.list) {
    y += 20
    for (const e of d.list) {
      y += 40
      kicker(c, e.date, X, y, 22)
      c.fillStyle = "#1d1d1b"
      c.font = `600 42px ${P_SANS}`
      for (const l of wrap(c, e.title, MW)) {
        y += 54
        c.fillText(l, X, y)
      }
      c.fillStyle = "#2b2a27"
      c.font = `400 32px ${P_SERIF}`
      for (const l of wrap(c, e.detail, MW)) {
        y += 46
        c.fillText(l, X, y)
      }
      y += 34
      c.fillStyle = "rgba(0,0,0,0.12)"
      c.fillRect(X, y, MW, 2)
    }
  }
}

function drawStamp(c: CanvasRenderingContext2D, text: string, seed: number) {
  const s = document.createElement("canvas")
  s.width = 420
  s.height = 150
  const t = s.getContext("2d")!
  t.strokeStyle = "#b8322a"
  t.fillStyle = "#b8322a"
  t.lineWidth = 7
  t.strokeRect(14, 22, 392, 106)
  const label = text.toUpperCase().split("").join(" ")
  let size = 46
  t.font = `600 ${size}px ${P_MONO}`
  while (t.measureText(label).width > 350 && size > 20) {
    size -= 2
    t.font = `600 ${size}px ${P_MONO}`
  }
  t.textAlign = "center"
  t.fillText(label, 210, 75 + size * 0.36)
  // encre irrégulière
  const r = rng(700 + seed)
  t.globalCompositeOperation = "destination-out"
  for (let i = 0; i < 900; i++) {
    t.fillStyle = `rgba(0,0,0,${0.3 + r() * 0.7})`
    t.beginPath()
    t.arc(r() * 420, r() * 150, r() * 3.2, 0, Math.PI * 2)
    t.fill()
  }
  c.save()
  c.globalAlpha = 0.86
  c.globalCompositeOperation = "multiply"
  c.translate(PAGE_W - 290, PAGE_H - 170)
  c.rotate(-0.1)
  c.drawImage(s, -210, -75)
  c.restore()
}

function drawSheet(c: CanvasRenderingContext2D, d: Doc["sheet"], stamp: string, seed: number, imgs: Map<string, HTMLImageElement>, buttons: Rect[]) {
  paper(c, "#f8f6f0", seed + 1)
  const X = 64
  const MW = PAGE_W - X * 2
  let y = 70
  if (d.form) {
    const h = 116
    c.strokeStyle = "#1d1d1b"
    c.lineWidth = 3
    c.strokeRect(X, y, MW, h)
    const cw = MW / d.form.length
    d.form.forEach(([k, v], i) => {
      if (i) c.fillRect(X + cw * i, y, 2, h)
      kicker(c, k, X + cw * i + 20, y + 40, 20)
      c.fillStyle = "#1d1d1b"
      c.font = `600 32px ${P_SANS}`
      c.fillText(v, X + cw * i + 20, y + 88)
      c.fillStyle = "#1d1d1b"
    })
    y += h + 30
  }
  if (d.kicker) {
    y += 40
    kicker(c, d.kicker, X, y)
  }
  c.fillStyle = "#1d1d1b"
  c.font = `600 46px ${P_SERIF}`
  for (const l of wrap(c, d.heading, MW)) {
    y += 70
    c.fillText(l, X, y)
  }
  y += 20
  if (d.body) {
    c.fillStyle = "#2b2a27"
    c.font = `400 33px ${P_SERIF}`
    for (const l of wrap(c, d.body, MW)) {
      y += 50
      c.fillText(l, X, y)
    }
    y += 20
  }
  if (d.items) {
    d.items.forEach((it, i) => {
      c.fillStyle = "rgba(0,0,0,0.12)"
      c.fillRect(X, y + 14, MW, 2)
      c.fillStyle = "#c8352a"
      c.font = `500 26px ${P_MONO}`
      c.fillText(String(i + 1).padStart(2, "0"), X, y + 66)
      c.fillStyle = "#2b2a27"
      c.font = `400 33px ${P_SERIF}`
      wrap(c, it, MW - 76).forEach((l, k) => c.fillText(l, X + 76, y + 66 + k * 48))
      y += 66 + (wrap(c, it, MW - 76).length - 1) * 48 + 24
    })
  }
  if (d.buttons) {
    y += 40
    let x = X
    for (const b of d.buttons) {
      c.font = `500 34px ${P_SANS}`
      const w = c.measureText(b.label).width + 64
      const rect = { x, y, w, h: 84 }
      buttons.push(rect)
      if (b.primary) {
        c.fillStyle = "#1d1d1b"
        c.fillRect(x, y, w, 84)
        c.fillStyle = "#f6f3ec"
      } else {
        c.strokeStyle = "#1d1d1b"
        c.lineWidth = 4
        c.strokeRect(x + 2, y + 2, w - 4, 80)
        c.fillStyle = "#1d1d1b"
      }
      c.fillText(b.label, x + 32, y + 54)
      x += w + 20
    }
    y += 84
  }
  if (d.certs) {
    y += 90
    kicker(c, "Certifications", X, y)
    y += 26
    const cw = (MW - 40) / d.certs.length
    d.certs.forEach((ct, i) => {
      const x = X + i * (cw + 20)
      c.fillStyle = "#ffffff"
      c.fillRect(x, y, cw, 210)
      c.strokeStyle = "rgba(0,0,0,0.25)"
      c.lineWidth = 2
      c.strokeRect(x, y, cw, 210)
      const img = imgs.get(ct.src)
      if (img?.complete && img.naturalWidth) {
        const s = Math.min((cw - 40) / img.naturalWidth, 110 / img.naturalHeight)
        const w = img.naturalWidth * s
        const h = img.naturalHeight * s
        c.drawImage(img, x + (cw - w) / 2, y + 20 + (110 - h) / 2, w, h)
      }
      c.fillStyle = "#6b6862"
      c.font = `500 20px ${P_MONO}`
      c.textAlign = "center"
      wrap(c, ct.alt.toUpperCase(), cw - 20).forEach((l, k) => c.fillText(l, x + cw / 2, y + 166 + k * 24))
      c.textAlign = "left"
    })
  }
  if (d.footer) {
    kicker(c, d.footer, X, PAGE_H - 60, 20)
  }
  drawStamp(c, stamp, seed)
}

export function folderPagesTextures(doc: Doc, seed: number) {
  const mk = () => {
    const cv = document.createElement("canvas")
    cv.width = PAGE_W
    cv.height = PAGE_H
    const tex = new THREE.CanvasTexture(cv)
    tex.colorSpace = THREE.SRGBColorSpace
    tex.anisotropy = 8
    return { cv, ctx: cv.getContext("2d")!, tex }
  }
  const card = mk()
  const sheet = mk()
  const buttons: Rect[] = []
  const imgs = new Map<string, HTMLImageElement>()
  const draw = () => {
    buttons.length = 0
    drawCard(card.ctx, doc.card, seed)
    drawSheet(sheet.ctx, doc.sheet, doc.stamp, seed, imgs, buttons)
    card.tex.needsUpdate = true
    sheet.tex.needsUpdate = true
  }
  draw()
  for (const ct of doc.sheet.certs ?? []) {
    const img = new Image()
    img.onload = draw
    img.src = ct.src
    imgs.set(ct.src, img)
  }
  if (document.fonts) {
    Promise.all([
      document.fonts.load(`600 40px ${P_SANS}`),
      document.fonts.load(`400 40px ${P_SANS}`),
      document.fonts.load(`500 40px ${P_MONO}`),
      document.fonts.load(`400 40px ${P_SERIF}`),
      document.fonts.load(`600 40px ${P_SERIF}`),
    ])
      .then(draw)
      .catch(() => {})
  }
  return {
    card: card.tex,
    sheet: sheet.tex,
    buttons,
    dispose: () => {
      card.tex.dispose()
      sheet.tex.dispose()
    },
  }
}

/* ─── Valise de prélèvement ─── */

/* Mousse du fond avec les découpes des outils (1 px = 1 mm, 580 x 400) */
export interface Pocket {
  x: number
  z: number
  w: number
  h: number
  round?: boolean
}
export function caseFoamTexture(pockets: Pocket[]) {
  return make(580, 400, (c) => {
    c.fillStyle = "#24262b"
    c.fillRect(0, 0, 580, 400)
    const r = rng(61)
    for (let i = 0; i < 9000; i++) {
      c.fillStyle = `rgba(${r() < 0.5 ? 0 : 255},${r() < 0.5 ? 0 : 255},255,${r() * 0.05})`
      c.fillRect(r() * 580, r() * 400, 1.5, 1.5)
    }
    for (const p of pockets) {
      c.save()
      c.beginPath()
      if (p.round) c.ellipse(p.x + p.w / 2, p.z + p.h / 2, p.w / 2, p.h / 2, 0, 0, Math.PI * 2)
      else c.roundRect(p.x, p.z, p.w, p.h, 10)
      c.fillStyle = "#0b0c0e"
      c.fill()
      // ombre portée par le bord de la découpe
      c.clip()
      c.shadowColor = "rgba(0,0,0,0.9)"
      c.shadowBlur = 10
      c.strokeStyle = "#000"
      c.lineWidth = 8
      c.stroke()
      c.restore()
    }
  })
}

/* Mousse alvéolée du couvercle */
export function eggCrateTexture() {
  const tex = make(256, 256, (c) => {
    c.fillStyle = "#1c1d21"
    c.fillRect(0, 0, 256, 256)
    const s = 32
    for (let y = 0; y < 256; y += s)
      for (let x = 0; x < 256; x += s) {
        const g = c.createRadialGradient(x + s * 0.4, y + s * 0.4, 1, x + s / 2, y + s / 2, s * 0.6)
        g.addColorStop(0, "#3a3c43")
        g.addColorStop(0.6, "#25272c")
        g.addColorStop(1, "#141518")
        c.fillStyle = g
        c.fillRect(x, y, s, s)
      }
  })
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping
  tex.repeat.set(5, 4)
  return tex
}

/* Sachet de scellé : plastique, bande rouge refermable, étiquette */
export function evidenceBagTexture(n: string) {
  return make(256, 320, (c) => {
    c.fillStyle = "#d9dde2"
    c.fillRect(0, 0, 256, 320)
    c.fillStyle = "#c62828"
    c.fillRect(0, 0, 256, 34)
    c.fillStyle = "#fff"
    c.font = `800 18px ${SANS}`
    c.fillText("EVIDENCE · SCELLÉ", 14, 24)
    c.fillStyle = "#f7f7f4"
    c.fillRect(20, 58, 216, 150)
    c.strokeStyle = "#999"
    c.lineWidth = 1
    for (let y = 92; y < 200; y += 24) {
      c.beginPath()
      c.moveTo(30, y)
      c.lineTo(226, y)
      c.stroke()
    }
    c.fillStyle = "#222"
    c.font = `700 16px ${MONO}`
    c.fillText(`N° ${n}`, 30, 82)
    // reflets du plastique
    c.fillStyle = "rgba(255,255,255,0.35)"
    c.fillRect(0, 230, 256, 6)
    c.fillRect(0, 250, 256, 2)
  })
}

/* Réglet photo (type ABFO) : damier noir et blanc + graduations */
export function photoScaleTexture() {
  return make(512, 64, (c) => {
    c.fillStyle = "#f2f2ef"
    c.fillRect(0, 0, 512, 64)
    c.fillStyle = "#111"
    for (let i = 0; i < 512; i += 32) if ((i / 32) % 2 === 0) c.fillRect(i, 0, 32, 18)
    for (let i = 0; i < 512; i += 6.4) c.fillRect(i, 46, 1.5, i % 32 < 1 ? 18 : 9)
    c.font = `700 12px ${MONO}`
    for (let k = 0; k < 8; k++) c.fillText(String(k), k * 64 + 3, 40)
  })
}

/* ─── Tableau d'enquête (pièce 3) : papiers punaisés ───
   Redessinés une fois les polices IBM Plex chargées. 1 m = 1400 px. */
const BOARD_PX = 1400

function liveTex(wm: number, hm: number, draw: (c: CanvasRenderingContext2D, W: number, H: number) => void) {
  const W = Math.round(wm * BOARD_PX)
  const H = Math.round(hm * BOARD_PX)
  const cv = document.createElement("canvas")
  cv.width = W
  cv.height = H
  const c = cv.getContext("2d")!
  const tex = new THREE.CanvasTexture(cv)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 8
  const run = () => {
    c.save()
    draw(c, W, H)
    c.restore()
    tex.needsUpdate = true
  }
  run()
  document.fonts
    ?.load(`600 40px ${P_SANS}`)
    .then(() => Promise.all([document.fonts.load(`500 40px ${P_MONO}`), document.fonts.load(`600 40px ${P_SERIF}`), document.fonts.load(`italic 400 40px ${P_SERIF}`)]))
    .then(run)
    .catch(() => {})
  return tex
}

function grainBg(c: CanvasRenderingContext2D, W: number, H: number, bg: string, seed: number) {
  c.fillStyle = bg
  c.fillRect(0, 0, W, H)
  const r = rng(1500 + seed)
  for (let i = 0; i < (W * H) / 120; i++) {
    c.fillStyle = `rgba(0,0,0,${r() * 0.03})`
    c.fillRect(r() * W, r() * H, 2, 2)
  }
}

export function boardHeaderTexture(kicker: string, title: string, meta: string) {
  return liveTex(0.44, 0.26, (c, W, H) => {
    grainBg(c, W, H, "#fbfaf5", 1)
    c.fillStyle = "#c8352a"
    c.fillRect(0, 0, W, 8)
    c.fillStyle = "#6b6862"
    c.font = `500 22px ${P_MONO}`
    c.fillText(kicker.toUpperCase(), 34, 62)
    c.fillStyle = "#1d1d1b"
    c.font = `600 44px ${P_SERIF}`
    wrap(c, title, W - 68).forEach((l, i) => c.fillText(l, 34, 124 + i * 54))
    c.fillStyle = "#6b6862"
    c.font = `500 22px ${P_MONO}`
    c.fillText(meta, 34, H - 34)
  })
}

/* Capture imprimée du message de revendication (photo à bord blanc) */
export function boardForumTexture(caption: string) {
  return liveTex(0.42, 0.32, (c, W, H) => {
    c.fillStyle = "#f4f3ef"
    c.fillRect(0, 0, W, H)
    const m = 22
    const ih = H - 92
    c.fillStyle = "#16181d"
    c.fillRect(m, m, W - m * 2, ih)
    // barre du forum
    c.fillStyle = "#23262e"
    c.fillRect(m, m, W - m * 2, 52)
    c.fillStyle = "#e0453a"
    c.font = `600 26px ${P_SANS}`
    c.fillText("Breachforums", m + 22, m + 35)
    c.fillStyle = "#8b8f99"
    c.font = `500 18px ${P_MONO}`
    c.fillText("Databases › Leaks", m + 220, m + 33)
    // message
    c.fillStyle = "#2c3038"
    c.fillRect(m + 22, m + 76, 64, 64)
    c.fillStyle = "#c9ccd3"
    c.font = `600 24px ${P_SANS}`
    c.fillText("telaviv", m + 104, m + 100)
    c.fillStyle = "#8b8f99"
    c.font = `500 17px ${P_MONO}`
    c.fillText("22/01/2026 · 03:14", m + 104, m + 128)
    c.fillStyle = "#eef0f4"
    c.font = `600 30px ${P_SANS}`
    c.fillText("[DB] Epitech · 5,4 MB", m + 22, m + 190)
    c.fillStyle = "#59606d"
    for (let i = 0; i < 4; i++) c.fillRect(m + 22, m + 218 + i * 24, (W - m * 2 - 60) * (0.55 + ((i * 37) % 40) / 100), 9)
    // légende manuscrite sur le bord blanc
    c.fillStyle = "#1f3a7a"
    c.font = `italic 400 30px ${P_SERIF}`
    c.fillText(caption, m + 6, H - 30)
  })
}

/* Schéma du vecteur sur papier quadrillé */
export function boardVectorTexture(title: string, a: string, b: string, note: string) {
  return liveTex(0.38, 0.24, (c, W, H) => {
    grainBg(c, W, H, "#f7f6f1", 2)
    c.strokeStyle = "rgba(60,110,190,0.16)"
    c.lineWidth = 1
    for (let x = 0; x < W; x += 28) {
      c.beginPath()
      c.moveTo(x, 0)
      c.lineTo(x, H)
      c.stroke()
    }
    for (let y = 0; y < H; y += 28) {
      c.beginPath()
      c.moveTo(0, y)
      c.lineTo(W, y)
      c.stroke()
    }
    c.fillStyle = "#6b6862"
    c.font = `500 22px ${P_MONO}`
    c.fillText(title.toUpperCase(), 30, 52)
    const box = (x: number, y: number, w: number, label: string) => {
      c.strokeStyle = "#1d1d1b"
      c.lineWidth = 3
      c.strokeRect(x, y, w, 76)
      c.fillStyle = "#1d1d1b"
      c.font = `600 28px ${P_SANS}`
      c.textAlign = "center"
      c.fillText(label, x + w / 2, y + 48)
      c.textAlign = "left"
    }
    const bw = (W - 30 * 2 - 70) / 2
    box(30, 96, bw, a)
    box(30 + bw + 70, 96, bw, b)
    // flèche rouge tracée à la main
    c.strokeStyle = "#c8352a"
    c.lineWidth = 4
    const ax = 30 + bw + 10
    const bx = 30 + bw + 60
    c.beginPath()
    c.moveTo(ax, 134)
    c.lineTo(bx, 134)
    c.moveTo(bx - 14, 122)
    c.lineTo(bx, 134)
    c.lineTo(bx - 14, 146)
    c.stroke()
    c.fillStyle = "#1f3a7a"
    c.font = `italic 400 26px ${P_SERIF}`
    c.fillText(note, 30, H - 40)
  })
}

export function boardPostItTexture(n: number, text: string, hue: string) {
  return liveTex(0.15, 0.15, (c, W, H) => {
    c.fillStyle = hue
    c.fillRect(0, 0, W, H)
    const g = c.createLinearGradient(0, 0, 0, H)
    g.addColorStop(0, "rgba(0,0,0,0.06)")
    g.addColorStop(0.15, "rgba(0,0,0,0)")
    g.addColorStop(1, "rgba(0,0,0,0.08)")
    c.fillStyle = g
    c.fillRect(0, 0, W, H)
    c.fillStyle = "#c8352a"
    c.font = `600 30px ${P_MONO}`
    c.fillText(String(n).padStart(2, "0"), 20, 46)
    c.fillStyle = "#1f2f66"
    c.font = `600 30px ${P_SANS}`
    wrap(c, text, W - 40).forEach((l, i) => c.fillText(l, 20, 92 + i * 34))
  })
}

export function boardNoteTexture(kicker: string, text: string) {
  return liveTex(0.38, 0.18, (c, W, H) => {
    grainBg(c, W, H, "#efeadc", 3)
    c.fillStyle = "#6b6862"
    c.font = `500 20px ${P_MONO}`
    c.fillText(kicker.toUpperCase(), 28, 46)
    c.fillStyle = "#2b2a27"
    c.font = `400 26px ${P_SERIF}`
    wrap(c, text, W - 56).forEach((l, i) => c.fillText(l, 28, 92 + i * 36))
  })
}
