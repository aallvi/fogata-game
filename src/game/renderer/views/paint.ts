import { clamp, lerpColor, seeded } from '../util'

/** 2D-canvas painters for set dressing. They draw into the scene backdrop, so the fire's light picks them up for free. */

export type Rnd = () => number
export const hex = (c: number) => `#${c.toString(16).padStart(6, '0')}`
const mix = (a: number, b: number, t: number) => hex(lerpColor(a, b, clamp(t)))

export interface TrunkOpts {
  /** centre x at the base */
  x: number
  /** base y (where it meets the ground) and top y (can be above the screen) */
  y0: number
  y1: number
  /** base width in px */
  w: number
  kind: 'pine' | 'palm' | 'dead'
  /** which side the fire is on: 1 = lit from the right */
  light: 1 | -1
  seed: number
  /** horizontal drift of the top relative to the base (px) */
  lean?: number
}

const BARK = {
  pine: [0x1c120b, 0x3a2616, 0x8a5c36],
  palm: [0x2a2118, 0x54402c, 0xa88556],
  dead: [0x23211f, 0x4c4843, 0x9a948a],
} as const

/** Standing trunk with bark, root flare and (palm) growth rings. */
export function paintTrunk(g: CanvasRenderingContext2D, o: TrunkOpts) {
  const r = seeded(o.seed)
  const rr = (a: number, b: number) => a + r() * (b - a)
  const [dark, mid, lit] = BARK[o.kind]
  const H = o.y0 - o.y1
  const n = 18
  const lean = o.lean ?? 0
  const cxAt = (t: number) => o.x + lean * t * t + (o.kind === 'dead' ? Math.sin(t * 5 + o.seed) * o.w * 0.18 : 0)
  const wAt = (t: number) => o.w * (o.kind === 'palm' ? 0.78 - 0.1 * t : 1 - 0.42 * t) * (1 + (r() - 0.5) * 0.05)
  const L: [number, number][] = []
  const R: [number, number][] = []
  for (let i = 0; i <= n; i++) {
    const t = i / n
    const y = o.y0 - H * t
    const half = wAt(t) / 2
    L.push([cxAt(t) - half, y])
    R.push([cxAt(t) + half, y])
  }

  g.save()
  // ground contact shadow
  g.fillStyle = 'rgba(0,0,0,0.5)'
  g.beginPath()
  g.ellipse(o.x + o.light * -o.w * 0.1, o.y0 + o.w * 0.06, o.w * 1.25, o.w * 0.3, 0, 0, Math.PI * 2)
  g.fill()

  // roots (behind the trunk)
  if (o.kind !== 'palm') {
    const roots = o.kind === 'pine' ? 5 : 3
    for (let i = 0; i < roots; i++) {
      const side = i % 2 ? 1 : -1
      const len = o.w * rr(0.7, 1.35)
      const wid = o.w * rr(0.16, 0.28)
      const sx = o.x + side * o.w * rr(0.05, 0.3)
      const ex = sx + side * len
      const ey = o.y0 + o.w * rr(0.02, 0.2)
      g.fillStyle = mix(dark, mid, rr(0.1, 0.6))
      g.beginPath()
      g.moveTo(sx, o.y0 - o.w * 0.55)
      g.quadraticCurveTo(sx + side * len * 0.35, o.y0 - o.w * 0.05, ex, ey)
      g.quadraticCurveTo(sx + side * len * 0.4, o.y0 + wid * 0.5, sx - side * wid * 0.3, o.y0 + wid * 0.4)
      g.closePath()
      g.fill()
    }
  }

  // body
  g.beginPath()
  g.moveTo(L[0][0], L[0][1])
  for (const p of L) g.lineTo(p[0], p[1])
  for (let i = R.length - 1; i >= 0; i--) g.lineTo(R[i][0], R[i][1])
  g.closePath()
  const x0 = o.x - o.w / 2
  const x1 = o.x + o.w / 2
  const gr = g.createLinearGradient(o.light > 0 ? x0 : x1, 0, o.light > 0 ? x1 : x0, 0)
  gr.addColorStop(0, hex(dark))
  gr.addColorStop(0.55, hex(mid))
  gr.addColorStop(1, mix(mid, lit, 0.75))
  g.fillStyle = gr
  g.fill()
  g.clip()

  if (o.kind === 'palm') {
    // growth rings
    for (let y = o.y0 - o.w * 0.3; y > o.y1; y -= o.w * rr(0.32, 0.46)) {
      const t = (o.y0 - y) / H
      const cx = cxAt(t)
      const hw = wAt(t) / 2
      g.strokeStyle = 'rgba(8,5,2,0.55)'
      g.lineWidth = Math.max(1, o.w * 0.045)
      g.beginPath()
      g.ellipse(cx, y, hw, hw * 0.28, 0, 0.05 * Math.PI, 0.95 * Math.PI)
      g.stroke()
      g.strokeStyle = `rgba(255,220,160,${o.light > 0 ? 0.12 : 0.06})`
      g.lineWidth = 1
      g.beginPath()
      g.ellipse(cx, y - o.w * 0.03, hw, hw * 0.28, 0, 0.05 * Math.PI, 0.95 * Math.PI)
      g.stroke()
    }
  } else {
    // bark furrows: long broken wavy lines
    const lines = Math.round(o.w / 5) + 4
    for (let f = 0; f < lines; f++) {
      const v = (f + rr(0.1, 0.9)) / lines
      let t = rr(0, 0.15)
      while (t < 1) {
        const t2 = Math.min(1, t + rr(0.06, 0.22))
        g.beginPath()
        for (let s = 0; s <= 4; s++) {
          const tt = t + ((t2 - t) * s) / 4
          const px = cxAt(tt) + (v - 0.5) * wAt(tt) + rr(-1, 1) * o.w * 0.015
          const py = o.y0 - H * tt
          if (s === 0) g.moveTo(px, py)
          else g.lineTo(px, py)
        }
        const litSide = o.light > 0 ? v : 1 - v
        g.strokeStyle = litSide > 0.62 ? `rgba(255,190,120,${rr(0.1, 0.28)})` : `rgba(6,3,1,${rr(0.35, 0.75)})`
        g.lineWidth = Math.max(1, o.w * rr(0.02, 0.05))
        g.stroke()
        t = t2 + rr(0.02, 0.1)
      }
    }
    // knots / broken stubs
    for (let i = 0; i < Math.max(2, H / (o.w * 5)); i++) {
      const t = rr(0.08, 0.95)
      g.fillStyle = 'rgba(8,4,2,0.8)'
      g.beginPath()
      g.ellipse(cxAt(t) + rr(-0.3, 0.3) * wAt(t), o.y0 - H * t, o.w * rr(0.05, 0.1), o.w * rr(0.08, 0.16), 0, 0, Math.PI * 2)
      g.fill()
    }
  }
  g.restore()

  if (o.kind === 'dead') {
    // snapped branch stubs
    g.save()
    g.strokeStyle = hex(mid)
    g.lineCap = 'round'
    for (let i = 0; i < 4; i++) {
      const t = rr(0.25, 0.9)
      const side = r() < 0.5 ? -1 : 1
      const bx = cxAt(t) + (side * wAt(t)) / 2
      const by = o.y0 - H * t
      g.lineWidth = o.w * rr(0.1, 0.18)
      g.beginPath()
      g.moveTo(bx, by)
      g.quadraticCurveTo(bx + side * o.w * 0.5, by - o.w * 0.2, bx + side * o.w * rr(0.7, 1.4), by - o.w * rr(0.4, 1.0))
      g.stroke()
    }
    g.restore()
  }
}

/** Dark leafy mass entering from a corner (canopy / fronds): reads as "a tree is right above". */
export function paintCanopy(g: CanvasRenderingContext2D, x: number, y: number, rad: number, seed: number, palette: [string, string, string]) {
  const r = seeded(seed)
  const rr = (a: number, b: number) => a + r() * (b - a)
  const [deep, mid, rim] = palette
  g.save()
  for (let i = 0; i < 26; i++) {
    const a = rr(0, Math.PI * 2)
    const d = Math.sqrt(r()) * rad
    const px = x + Math.cos(a) * d
    const py = y + Math.sin(a) * d * 0.8
    const pr = rad * rr(0.18, 0.38)
    const gr = g.createRadialGradient(px - pr * 0.25, py - pr * 0.3, pr * 0.1, px, py, pr)
    gr.addColorStop(0, mid)
    gr.addColorStop(0.75, deep)
    gr.addColorStop(1, 'rgba(0,0,0,0)')
    g.fillStyle = gr
    g.beginPath()
    g.arc(px, py, pr, 0, Math.PI * 2)
    g.fill()
  }
  // leaf specks catching light on the rim
  g.fillStyle = rim
  for (let i = 0; i < 90; i++) {
    const a = rr(0, Math.PI * 2)
    const d = rad * rr(0.6, 1.0)
    g.globalAlpha = rr(0.15, 0.5)
    g.beginPath()
    g.ellipse(x + Math.cos(a) * d, y + Math.sin(a) * d * 0.8, rad * 0.03, rad * 0.015, a, 0, Math.PI * 2)
    g.fill()
  }
  g.restore()
}

/** Palm fronds: long drooping leaf blades from a point. */
export function paintFronds(g: CanvasRenderingContext2D, x: number, y: number, len: number, seed: number, colors: [string, string]) {
  const r = seeded(seed)
  const rr = (a: number, b: number) => a + r() * (b - a)
  g.save()
  g.lineCap = 'round'
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2 + rr(-0.2, 0.2)
    const l = len * rr(0.7, 1.1)
    const ex = x + Math.cos(a) * l
    const ey = y + Math.sin(a) * l * 0.55 + l * 0.35
    const mx = x + Math.cos(a) * l * 0.55
    const my = y + Math.sin(a) * l * 0.4 - l * 0.22
    g.strokeStyle = colors[0]
    g.lineWidth = len * 0.035
    g.beginPath()
    g.moveTo(x, y)
    g.quadraticCurveTo(mx, my, ex, ey)
    g.stroke()
    // leaflets
    g.strokeStyle = colors[i % 2]
    g.lineWidth = Math.max(1, len * 0.012)
    for (let s = 1; s < 14; s++) {
      const t = s / 14
      const px = (1 - t) * (1 - t) * x + 2 * (1 - t) * t * mx + t * t * ex
      const py = (1 - t) * (1 - t) * y + 2 * (1 - t) * t * my + t * t * ey
      const ll = len * 0.2 * (1 - t * 0.6)
      for (const sd of [-1, 1]) {
        g.beginPath()
        g.moveTo(px, py)
        g.lineTo(px + Math.cos(a + sd * 1.1) * ll * 0.5, py + Math.sin(a + sd * 1.1) * ll * 0.5 + ll * 0.55)
        g.stroke()
      }
    }
  }
  g.restore()
}

/** Angular rock seen from above/side with a lit top plane. */
export function paintRock(g: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, seed: number, pal: [number, number] = [0x25282e, 0x6a707a]) {
  const r = seeded(seed)
  const rr = (a: number, b: number) => a + r() * (b - a)
  const n = Math.floor(rr(6, 9))
  const pts: [number, number][] = []
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + rr(-0.2, 0.2)
    const k = rr(0.75, 1.05)
    pts.push([x + Math.cos(a) * rx * k, y + Math.sin(a) * ry * k * (Math.sin(a) > 0 ? 0.85 : 1)])
  }
  g.save()
  g.fillStyle = 'rgba(0,0,0,0.4)'
  g.beginPath()
  g.ellipse(x + rx * 0.1, y + ry * 0.55, rx * 1.1, ry * 0.5, 0, 0, Math.PI * 2)
  g.fill()
  g.beginPath()
  pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])))
  g.closePath()
  const gr = g.createLinearGradient(x - rx, y - ry, x + rx * 0.7, y + ry)
  gr.addColorStop(0, hex(pal[1]))
  gr.addColorStop(0.55, mix(pal[0], pal[1], 0.4))
  gr.addColorStop(1, hex(pal[0]))
  g.fillStyle = gr
  g.fill()
  g.strokeStyle = 'rgba(0,0,0,0.5)'
  g.lineWidth = 1
  g.stroke()
  // top highlight facet
  g.beginPath()
  pts.slice(0, Math.ceil(n * 0.6)).forEach((p, i) => (i ? g.lineTo(x + (p[0] - x) * 0.7, y + (p[1] - y) * 0.7 - ry * 0.12) : g.moveTo(x + (p[0] - x) * 0.7, y + (p[1] - y) * 0.7 - ry * 0.12)))
  g.closePath()
  g.fillStyle = 'rgba(210,220,235,0.16)'
  g.fill()
  g.restore()
}
