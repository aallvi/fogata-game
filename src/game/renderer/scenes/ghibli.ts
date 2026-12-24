import type { SceneId } from '../../config/renderer.config'
import { makeCanvas, seeded } from '../util'
import type { SceneCtx } from './types'

/**
 * Alternative "painted anime" look (Ghibli-ish) for some scenes. Visual only:
 * same geometry as the default backdrop, so fire/ambience/props line up.
 * Enable: `?style=ghibli`, `ember.style('ghibli')` or key G.
 */
export type ArtStyle = 'default' | 'ghibli'

type Ctx2 = CanvasRenderingContext2D
type Rnd = () => number

/** Puffy cumulus: overlapping circles, lit from the sunset side, shaded underneath. */
function cloud(g: Ctx2, x: number, y: number, s: number, rnd: Rnd, lit: string, mid: string, shade: string, alpha = 1) {
  const puffs: [number, number, number][] = []
  const n = 7 + Math.floor(rnd() * 4)
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1)
    const hump = Math.sin(t * Math.PI)
    puffs.push([(t - 0.5) * s * 2.2, -hump * s * (0.25 + rnd() * 0.3), s * (0.28 + hump * 0.34 + rnd() * 0.1)])
  }
  g.save()
  g.globalAlpha = alpha
  g.translate(x, y)
  // base mass
  g.fillStyle = mid
  for (const [px, py, r] of puffs) {
    g.beginPath()
    g.arc(px, py, r, 0, Math.PI * 2)
    g.fill()
  }
  g.beginPath()
  g.ellipse(0, s * 0.12, s * 1.15, s * 0.28, 0, 0, Math.PI * 2)
  g.fill()
  // shaded belly
  const bel = g.createLinearGradient(0, -s * 0.2, 0, s * 0.4)
  bel.addColorStop(0, 'rgba(0,0,0,0)')
  bel.addColorStop(1, shade)
  g.fillStyle = bel
  g.beginPath()
  g.ellipse(0, s * 0.12, s * 1.15, s * 0.28, 0, 0, Math.PI * 2)
  g.fill()
  // lit tops (offset up-left per puff)
  g.fillStyle = lit
  for (const [px, py, r] of puffs) {
    g.beginPath()
    g.arc(px - r * 0.14, py - r * 0.2, r * 0.78, 0, Math.PI * 2)
    g.fill()
  }
  g.restore()
}

/** Soft painterly grain so flat gradients read as brushwork. */
function brushGrain(g: Ctx2, rnd: Rnd, w: number, h: number, u: number, n = 900) {
  for (let i = 0; i < n; i++) {
    const x = rnd() * w
    const y = rnd() * h
    const len = u * (0.12 + rnd() * 0.3)
    g.strokeStyle = rnd() < 0.5 ? 'rgba(255,240,210,0.05)' : 'rgba(10,20,40,0.05)'
    g.lineWidth = u * (0.03 + rnd() * 0.05)
    g.lineCap = 'round'
    g.beginPath()
    g.moveTo(x, y)
    g.lineTo(x + len, y - len * 0.25)
    g.stroke()
  }
}

/** Round painted tree crown: dark base, mid body, warm-lit upper-left, a few leaf dabs. */
function crown(g: Ctx2, x: number, y: number, r: number, rnd: Rnd, dark: string, mid: string, light: string) {
  const blobs: [number, number, number][] = []
  for (let i = 0; i < 7; i++) {
    const a = rnd() * Math.PI * 2
    const d = r * 0.5 * Math.sqrt(rnd())
    blobs.push([x + Math.cos(a) * d, y + Math.sin(a) * d * 0.8, r * (0.5 + rnd() * 0.35)])
  }
  g.fillStyle = dark
  for (const [bx, by, br] of blobs) {
    g.beginPath()
    g.arc(bx, by, br, 0, Math.PI * 2)
    g.fill()
  }
  g.fillStyle = mid
  for (const [bx, by, br] of blobs) {
    g.beginPath()
    g.arc(bx - br * 0.08, by - br * 0.12, br * 0.85, 0, Math.PI * 2)
    g.fill()
  }
  g.fillStyle = light
  for (const [bx, by, br] of blobs) {
    if (bx > x + r * 0.2) continue
    g.beginPath()
    g.arc(bx - br * 0.25, by - br * 0.32, br * 0.5, 0, Math.PI * 2)
    g.fill()
  }
  g.fillStyle = light
  g.globalAlpha = 0.6
  for (let i = 0; i < 10; i++) {
    const a = rnd() * Math.PI * 2
    const d = r * 0.9 * Math.sqrt(rnd())
    g.beginPath()
    g.ellipse(x + Math.cos(a) * d - r * 0.1, y + Math.sin(a) * d * 0.7 - r * 0.15, r * 0.1, r * 0.06, -0.5, 0, Math.PI * 2)
    g.fill()
  }
  g.globalAlpha = 1
}

function tufts(g: Ctx2, rnd: Rnd, w: number, y0: number, y1: number, u: number, n: number, cols: string[], clear: (x: number, y: number) => boolean) {
  g.lineCap = 'round'
  for (let i = 0; i < n; i++) {
    const x = rnd() * w
    const y = y0 + rnd() * (y1 - y0)
    if (clear(x, y)) continue
    const depth = (y - y0) / Math.max(1, y1 - y0)
    const len = u * (0.1 + depth * 0.26) * (0.7 + rnd() * 0.6)
    g.strokeStyle = cols[Math.floor(rnd() * cols.length)]
    g.lineWidth = 1 + depth * 1.8
    for (let k = -1; k <= 1; k++) {
      g.beginPath()
      g.moveTo(x + k * 2, y)
      g.quadraticCurveTo(x + k * len * 0.3, y - len * 0.6, x + k * len * 0.55 + len * 0.1, y - len * (k === 0 ? 1 : 0.75))
      g.stroke()
    }
  }
}

function flowers(g: Ctx2, rnd: Rnd, w: number, y0: number, y1: number, u: number, n: number, cols: string[], clear: (x: number, y: number) => boolean) {
  for (let i = 0; i < n; i++) {
    const x = rnd() * w
    const y = y0 + rnd() * (y1 - y0)
    if (clear(x, y)) continue
    const depth = (y - y0) / Math.max(1, y1 - y0)
    const r = u * (0.02 + depth * 0.04)
    g.fillStyle = cols[Math.floor(rnd() * cols.length)]
    for (let p = 0; p < 5; p++) {
      const a = (p / 5) * Math.PI * 2
      g.beginPath()
      g.arc(x + Math.cos(a) * r, y + Math.sin(a) * r, r * 0.7, 0, Math.PI * 2)
      g.fill()
    }
    g.fillStyle = '#ffe9a0'
    g.beginPath()
    g.arc(x, y, r * 0.55, 0, Math.PI * 2)
    g.fill()
  }
}

function drawGhibliForest(ctx: SceneCtx): HTMLCanvasElement {
  const { w, h, dpr, u, baseY, cx } = ctx
  const c = makeCanvas(w * dpr, h * dpr)
  const g = c.getContext('2d')!
  g.scale(dpr, dpr)
  const rnd = seeded(101)
  const sr = (a: number, b: number) => a + rnd() * (b - a)
  const horizon = baseY - 0.3 * u
  const fu = Math.min(u, h / 12)

  // dusk sky: deep teal -> turquoise -> peach glow at the horizon
  const sk = g.createLinearGradient(0, 0, 0, horizon + u)
  sk.addColorStop(0, '#16355a')
  sk.addColorStop(0.35, '#2f6a8a')
  sk.addColorStop(0.7, '#8fb8b0')
  sk.addColorStop(0.9, '#f3c9a0')
  sk.addColorStop(1, '#f6b98a')
  g.fillStyle = sk
  g.fillRect(0, 0, w, h)

  // sun glow behind the hills
  const sx = w * 0.3
  const sg = g.createRadialGradient(sx, horizon - u * 0.4, 0, sx, horizon - u * 0.4, u * 6)
  sg.addColorStop(0, 'rgba(255,225,170,0.75)')
  sg.addColorStop(0.3, 'rgba(255,190,130,0.28)')
  sg.addColorStop(1, 'rgba(255,170,120,0)')
  g.fillStyle = sg
  g.fillRect(0, 0, w, horizon + u)

  // faint stars high up
  for (let i = 0; i < 40; i++) {
    g.fillStyle = `rgba(255,255,240,${sr(0.2, 0.6)})`
    g.beginPath()
    g.arc(rnd() * w, rnd() * horizon * 0.35, sr(0.4, 1.1), 0, Math.PI * 2)
    g.fill()
  }

  // big cumulus clouds
  cloud(g, w * 0.78, horizon * 0.34, u * 1.5, rnd, '#fff0dc', '#d9b7b4', 'rgba(70,80,130,0.55)', 0.95)
  cloud(g, w * 0.2, horizon * 0.52, u * 1.15, rnd, '#ffe6c8', '#cfaaa8', 'rgba(70,80,130,0.5)', 0.92)
  cloud(g, w * 0.55, horizon * 0.72, u * 0.8, rnd, '#ffe0c0', '#c8a0a0', 'rgba(70,80,130,0.45)', 0.85)
  cloud(g, w * 0.95, horizon * 0.8, u * 0.7, rnd, '#ffd8b8', '#bf98a0', 'rgba(70,80,130,0.4)', 0.8)

  // layered misty hills (blue -> green)
  const hill = (base: number, amp: number, f: number, ph: number, top: string, bot: string) => {
    g.beginPath()
    g.moveTo(0, h)
    for (let x = 0; x <= w + 10; x += 10) g.lineTo(x, base - amp * (0.55 + 0.45 * Math.sin(x * f + ph)) - amp * 0.25 * Math.sin(x * f * 2.3 + ph * 2))
    g.lineTo(w, h)
    const gr = g.createLinearGradient(0, base - amp * 1.2, 0, base + u)
    gr.addColorStop(0, top)
    gr.addColorStop(1, bot)
    g.fillStyle = gr
    g.fill()
  }
  hill(horizon - 0.45 * u, u * 1.5, 0.0035, 1.2, '#8aa5b4', '#b8c0bb')
  hill(horizon - 0.1 * u, u * 1.25, 0.0048, 3.1, '#5f8f86', '#9bb89a')
  hill(horizon + 0.2 * u, u * 0.95, 0.006, 0.4, '#3f7a52', '#6f9e5f')

  // round-crowned trees in two bands
  const bands = [
    { n: 15, r: [0.55, 0.9], by: horizon + 0.05 * u, d: '#2d5a45', m: '#4a8458', l: '#a9cf7a' },
    { n: 11, r: [0.8, 1.3], by: horizon + 0.5 * u, d: '#1f4a37', m: '#3a7a4a', l: '#9cc86e' },
  ]
  for (const b of bands) {
    for (let i = 0; i < b.n; i++) {
      const x = (w * (i + 0.5)) / b.n + sr(-0.4, 0.4) * (w / b.n)
      const r = fu * sr(b.r[0], b.r[1])
      const by = b.by + sr(-0.15, 0.15) * u
      g.fillStyle = '#3a2a22'
      g.fillRect(x - r * 0.07, by - r * 0.3, r * 0.14, r * 0.9)
      crown(g, x, by - r * 0.9, r, rnd, b.d, b.m, b.l)
    }
    const fog = g.createLinearGradient(0, b.by - 2 * u, 0, b.by + 0.6 * u)
    fog.addColorStop(0, 'rgba(255,210,170,0)')
    fog.addColorStop(1, 'rgba(255,210,170,0.14)')
    g.fillStyle = fog
    g.fillRect(0, b.by - 2 * u, w, 2.6 * u)
  }

  // meadow
  const gy = baseY - 0.5 * u
  g.beginPath()
  g.moveTo(0, gy + 0.35 * u)
  g.quadraticCurveTo(cx, gy - 0.55 * u, w, gy + 0.35 * u)
  g.lineTo(w, h)
  g.lineTo(0, h)
  g.closePath()
  const gg = g.createLinearGradient(0, gy - 0.3 * u, 0, h)
  gg.addColorStop(0, '#78b25a')
  gg.addColorStop(0.3, '#4f8f45')
  gg.addColorStop(1, '#1d4a2e')
  g.fillStyle = gg
  g.fill()

  // clearing: warm dirt, ash
  g.save()
  g.translate(cx, baseY + 0.25 * u)
  g.scale(1, 0.36)
  const dirt = g.createRadialGradient(0, 0, 0, 0, 0, u * 3.6)
  dirt.addColorStop(0, 'rgba(120,86,52,0.95)')
  dirt.addColorStop(0.5, 'rgba(98,86,52,0.6)')
  dirt.addColorStop(1, 'rgba(90,130,70,0)')
  g.fillStyle = dirt
  g.beginPath()
  g.arc(0, 0, u * 3.6, 0, Math.PI * 2)
  g.fill()
  const ash = g.createRadialGradient(0, 0, 0, 0, 0, u * 1.9)
  ash.addColorStop(0, 'rgba(36,26,20,0.95)')
  ash.addColorStop(0.7, 'rgba(52,40,30,0.6)')
  ash.addColorStop(1, 'rgba(52,40,30,0)')
  g.fillStyle = ash
  g.beginPath()
  g.arc(0, 0, u * 1.9, 0, Math.PI * 2)
  g.fill()
  g.restore()

  const inClear = (x: number, y: number) => ((x - cx) / (2.3 * u)) ** 2 + ((y - baseY - 0.25 * u) / (0.85 * u)) ** 2 < 1
  tufts(g, rnd, w, gy + 0.2 * u, h, u, 520, ['#a4d06a', '#7cb552', '#5d9a45', '#c3df84', '#3f7a38'], inClear)
  flowers(g, rnd, w, gy + 0.5 * u, h, u, 70, ['#fff4e8', '#ffd6e0', '#ffe27a', '#bcd8ff'], inClear)

  // foreground bushes
  for (let i = 0; i < 6; i++) {
    const bx = (w * (i + 0.5)) / 6 + sr(-0.5, 0.5) * u
    crown(g, bx, h + u * 0.1, u * sr(0.7, 1.1), rnd, '#16382a', '#245a3a', '#5f9a52')
  }

  // framing giant tree on the left (camphor-like) with a mossy trunk
  const tx = -u * 0.1
  g.fillStyle = '#3a281e'
  g.beginPath()
  g.moveTo(tx - u * 0.5, h)
  g.quadraticCurveTo(tx - u * 0.1, h * 0.6, tx + u * 0.05, h * 0.3)
  g.lineTo(tx + u * 0.55, h * 0.3)
  g.quadraticCurveTo(tx + u * 0.5, h * 0.62, tx + u * 0.9, h)
  g.closePath()
  g.fill()
  crown(g, tx + u * 0.3, h * 0.25, u * 2.6, rnd, '#17402e', '#2a6a42', '#8fc464')
  crown(g, w + u * 0.1, h * 0.12, u * 2.0, rnd, '#17402e', '#2a6a42', '#8fc464')

  brushGrain(g, rnd, w, h, u)
  return c
}

function drawGhibliBeach(ctx: SceneCtx, geo: { horizon: number; shore: number; mx: number }): HTMLCanvasElement {
  const { w, h, dpr, u, baseY, cx } = ctx
  const { horizon, shore, mx } = geo
  const c = makeCanvas(w * dpr, h * dpr)
  const g = c.getContext('2d')!
  g.scale(dpr, dpr)
  const rnd = seeded(202)
  const sr = (a: number, b: number) => a + rnd() * (b - a)

  // sunset sky: indigo -> teal -> coral -> gold
  const sk = g.createLinearGradient(0, 0, 0, horizon)
  sk.addColorStop(0, '#1d3c6e')
  sk.addColorStop(0.4, '#4a80a8')
  sk.addColorStop(0.7, '#e8a9a0')
  sk.addColorStop(0.9, '#ffc58a')
  sk.addColorStop(1, '#ffd9a0')
  g.fillStyle = sk
  g.fillRect(0, 0, w, h)

  // low sun
  const sg = g.createRadialGradient(mx, horizon, 0, mx, horizon, u * 5)
  sg.addColorStop(0, 'rgba(255,240,200,0.95)')
  sg.addColorStop(0.18, 'rgba(255,214,150,0.55)')
  sg.addColorStop(1, 'rgba(255,170,120,0)')
  g.fillStyle = sg
  g.fillRect(0, 0, w, horizon + u)
  g.fillStyle = '#fff6dc'
  g.beginPath()
  g.arc(mx, horizon - u * 0.25, u * 0.42, 0, Math.PI * 2)
  g.fill()

  for (let i = 0; i < 30; i++) {
    g.fillStyle = `rgba(255,255,245,${sr(0.2, 0.5)})`
    g.beginPath()
    g.arc(rnd() * w, rnd() * horizon * 0.3, sr(0.4, 1), 0, Math.PI * 2)
    g.fill()
  }

  cloud(g, w * 0.22, horizon * 0.42, u * 1.6, rnd, '#fff0e0', '#eab6ae', 'rgba(110,90,150,0.5)', 0.95)
  cloud(g, w * 0.82, horizon * 0.3, u * 1.2, rnd, '#fff0e0', '#e4a8a8', 'rgba(110,90,150,0.5)', 0.92)
  cloud(g, w * 0.6, horizon * 0.62, u * 0.9, rnd, '#ffe6c8', '#dca0a0', 'rgba(110,90,150,0.45)', 0.85)
  cloud(g, w * 0.04, horizon * 0.8, u * 0.7, rnd, '#ffdcb8', '#d49a9c', 'rgba(110,90,150,0.4)', 0.8)

  // sea: turquoise bands with painted stripes
  const sea = g.createLinearGradient(0, horizon, 0, shore)
  sea.addColorStop(0, '#f3c79a')
  sea.addColorStop(0.08, '#79bfc0')
  sea.addColorStop(0.45, '#2f8fa8')
  sea.addColorStop(1, '#14587a')
  g.fillStyle = sea
  g.fillRect(0, horizon, w, shore - horizon + 2)
  // sun path
  const col = g.createLinearGradient(0, horizon, 0, shore)
  col.addColorStop(0, 'rgba(255,230,170,0.6)')
  col.addColorStop(1, 'rgba(255,230,170,0.05)')
  g.fillStyle = col
  g.beginPath()
  g.moveTo(mx - u * 0.3, horizon)
  g.lineTo(mx + u * 0.3, horizon)
  g.lineTo(mx + u * 1.5, shore)
  g.lineTo(mx - u * 1.5, shore)
  g.closePath()
  g.fill()
  g.lineCap = 'round'
  for (let i = 0; i < 160; i++) {
    const t = Math.pow(rnd(), 1.3)
    const y = horizon + t * (shore - horizon)
    const x = rnd() * w
    const near = Math.abs(x - mx) < u * (0.4 + 1.4 * t)
    g.strokeStyle = near ? `rgba(255,240,200,${0.25 + 0.35 * rnd()})` : `rgba(210,245,250,${0.1 + 0.2 * rnd()})`
    g.lineWidth = Math.max(1, u * (0.012 + 0.02 * t))
    const l = u * (0.15 + 0.7 * t) * sr(0.5, 1.2)
    g.beginPath()
    g.moveTo(x, y)
    g.lineTo(x + l, y)
    g.stroke()
  }

  // little island + sailboat on the horizon
  g.fillStyle = '#4b7a78'
  g.beginPath()
  g.moveTo(w * 0.05, horizon + 2)
  g.quadraticCurveTo(w * 0.12, horizon - u * 0.7, w * 0.25, horizon + 2)
  g.closePath()
  g.fill()
  crown(g, w * 0.12, horizon - u * 0.55, u * 0.3, rnd, '#2d5a45', '#4a8458', '#a9cf7a')
  const bx = w * 0.46
  g.fillStyle = '#fff4e0'
  g.beginPath()
  g.moveTo(bx, horizon - u * 0.32)
  g.lineTo(bx + u * 0.12, horizon - u * 0.04)
  g.lineTo(bx, horizon - u * 0.04)
  g.closePath()
  g.fill()
  g.fillStyle = '#7a4a3a'
  g.fillRect(bx - u * 0.1, horizon - u * 0.04, u * 0.26, u * 0.03)

  // warm sand
  const sand = g.createLinearGradient(0, shore, 0, h)
  sand.addColorStop(0, '#f2d9a8')
  sand.addColorStop(0.1, '#e3bd84')
  sand.addColorStop(0.4, '#b8905a')
  sand.addColorStop(1, '#5a4030')
  g.fillStyle = sand
  g.beginPath()
  g.moveTo(0, shore + u * 0.12)
  g.quadraticCurveTo(cx, shore - u * 0.12, w, shore + u * 0.12)
  g.lineTo(w, h)
  g.lineTo(0, h)
  g.closePath()
  g.fill()
  // foam line
  g.strokeStyle = 'rgba(255,255,250,0.85)'
  g.lineWidth = u * 0.05
  g.beginPath()
  g.moveTo(0, shore + u * 0.06)
  g.quadraticCurveTo(cx, shore - u * 0.16, w, shore + u * 0.06)
  g.stroke()
  const wet = g.createLinearGradient(0, shore, 0, shore + u * 0.6)
  wet.addColorStop(0, 'rgba(120,170,175,0.4)')
  wet.addColorStop(1, 'rgba(120,170,175,0)')
  g.fillStyle = wet
  g.fillRect(0, shore + u * 0.05, w, u * 0.6)

  // sand specks + ripples
  for (let i = 0; i < 500; i++) {
    const x = rnd() * w
    const y = shore + u * 0.4 + rnd() * (h - shore)
    g.fillStyle = `rgba(${rnd() < 0.5 ? '255,235,190' : '90,60,40'},${0.06 + rnd() * 0.1})`
    g.fillRect(x, y, sr(1, 3), sr(0.6, 1.4))
  }
  g.strokeStyle = 'rgba(120,80,50,0.18)'
  g.lineWidth = 1.2
  for (let i = 0; i < 14; i++) {
    const y = baseY + u * (0.8 + i * 0.18) + sr(-4, 4)
    if (y > h) break
    const x0 = sr(-0.1, 0.5) * w
    g.beginPath()
    g.moveTo(x0, y)
    g.quadraticCurveTo(x0 + w * 0.2, y - u * 0.05, x0 + w * sr(0.3, 0.6), y + u * 0.02)
    g.stroke()
  }

  // fire pit
  g.save()
  g.translate(cx, baseY + 0.25 * u)
  g.scale(1, 0.36)
  const pit = g.createRadialGradient(0, 0, 0, 0, 0, u * 2.6)
  pit.addColorStop(0, 'rgba(50,34,24,0.95)')
  pit.addColorStop(0.55, 'rgba(100,74,50,0.6)')
  pit.addColorStop(1, 'rgba(100,74,50,0)')
  g.fillStyle = pit
  g.beginPath()
  g.arc(0, 0, u * 2.6, 0, Math.PI * 2)
  g.fill()
  g.restore()

  // rounded painted rocks (warm light on the sun side)
  const rock = (x: number, y: number, rw: number, rh: number) => {
    g.fillStyle = '#4a5560'
    g.beginPath()
    g.ellipse(x, y, rw, rh, 0, 0, Math.PI * 2)
    g.fill()
    g.fillStyle = '#7d8a90'
    g.beginPath()
    g.ellipse(x - rw * 0.12, y - rh * 0.2, rw * 0.82, rh * 0.7, 0, 0, Math.PI * 2)
    g.fill()
    g.fillStyle = 'rgba(255,225,180,0.55)'
    g.beginPath()
    g.ellipse(x - rw * 0.3, y - rh * 0.42, rw * 0.4, rh * 0.22, -0.3, 0, Math.PI * 2)
    g.fill()
  }
  rock(w * 0.08, baseY + u * 1.1, u * 0.9, u * 0.5)
  rock(w * 0.16, baseY + u * 1.25, u * 0.5, u * 0.28)
  rock(w * 0.93, baseY + u * 0.75, u * 0.8, u * 0.45)
  rock(w * 0.86, baseY + u * 1.4, u * 0.55, u * 0.3)

  // driftwood
  g.save()
  g.translate(w * 0.82, baseY + u * 1.9)
  g.rotate(-0.08)
  g.fillStyle = '#5a4030'
  g.beginPath()
  g.roundRect(-u * 1.1, -u * 0.08, u * 2.2, u * 0.16, u * 0.08)
  g.fill()
  g.fillStyle = 'rgba(255,225,180,0.35)'
  g.beginPath()
  g.roundRect(-u * 1.05, -u * 0.07, u * 2.1, u * 0.05, u * 0.03)
  g.fill()
  g.restore()

  // beach grass in the foreground
  const clear = (x: number, y: number) => Math.abs(x - cx) < u * 2.2 && y < baseY + u * 2.2
  tufts(g, rnd, w, baseY + u * 1.2, h, u, 160, ['#9cc468', '#6fa04e', '#c9dc8a'], clear)

  brushGrain(g, rnd, w, h, u, 700)
  return c
}

export const GHIBLI_BACKDROPS: Partial<Record<SceneId, (ctx: SceneCtx) => HTMLCanvasElement>> = {
  forest: drawGhibliForest,
  beach: (ctx) => {
    const horizon = Math.max(ctx.h * 0.22, ctx.baseY - 2.7 * ctx.u)
    const shore = ctx.baseY - 0.6 * ctx.u
    const mx = ctx.w * 0.68
    return drawGhibliBeach(ctx, { horizon, shore, mx })
  },
}
