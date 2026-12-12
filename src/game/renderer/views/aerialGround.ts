import type { SceneId } from '../../config/renderer.config'
import type { SceneCtx } from '../scenes/types'
import { clamp, makeCanvas, seeded } from '../util'
import { paintCanopy, paintFronds, paintRock, paintTrunk, type Rnd } from './paint'

interface Env {
  g: CanvasRenderingContext2D
  w: number
  h: number
  u: number
  cx: number
  by: number
  rnd: Rnd
  sr: (a: number, b: number) => number
  /** perspective: things higher on screen are farther -> smaller */
  ps: (y: number) => number
  /** inside the cleared ground around the fire */
  inClear: (x: number, y: number, k?: number) => boolean
}

interface Theme {
  far: string
  mid: string
  near: string
  blotch: string[]
  dirt: [string, string]
  scatter(e: Env): void
  dress(e: Env): void
}

const RING = 0.78

function tufts(e: Env, n: number, colors: string[], len: number, spread = 1) {
  const { g, w, h, u, rnd, sr, ps, inClear } = e
  g.lineCap = 'round'
  for (let i = 0; i < n; i++) {
    const x = rnd() * w
    const y = h * (0.05 + rnd() * 0.97)
    if (inClear(x, y, 1.15)) continue
    const s = ps(y)
    const blades = 3 + Math.floor(rnd() * 4)
    g.strokeStyle = colors[Math.floor(rnd() * colors.length)]
    g.globalAlpha = 0.55 + 0.4 * s * 0.8
    g.lineWidth = Math.max(0.8, 1.6 * s)
    for (let b = 0; b < blades; b++) {
      const bl = u * len * s * sr(0.6, 1.3)
      const dx = sr(-1, 1) * u * 0.08 * s * spread
      g.beginPath()
      g.moveTo(x + dx * 0.3, y)
      g.quadraticCurveTo(x + dx, y - bl * 0.6, x + dx * 2 + sr(-bl * 0.35, bl * 0.35), y - bl)
      g.stroke()
    }
  }
  g.globalAlpha = 1
}

const FOREST: Theme = {
  far: '#071a10',
  mid: '#12351d',
  near: '#1a4727',
  blotch: ['rgba(34,90,45,0.18)', 'rgba(16,52,28,0.2)', 'rgba(60,70,30,0.14)', 'rgba(8,28,16,0.2)'],
  dirt: ['rgba(96,72,44,0.95)', 'rgba(58,56,32,0.55)'],
  scatter(e) {
    const { g, w, h, u, rnd, sr, ps, inClear } = e
    tufts(e, 260, ['#1f5a2e', '#2a7038', '#174b27', '#357f42', '#123d20'], 0.34)
    // fallen leaves
    const leaf = ['#6b4a1e', '#8a5a22', '#4a3a18', '#7a3a1a']
    for (let i = 0; i < 90; i++) {
      const x = rnd() * w
      const y = h * (0.04 + rnd() * 0.95)
      if (inClear(x, y, 1.05)) continue
      const s = ps(y)
      g.fillStyle = leaf[Math.floor(rnd() * leaf.length)]
      g.globalAlpha = 0.55
      g.beginPath()
      g.ellipse(x, y, u * 0.07 * s, u * 0.035 * s, rnd() * 3, 0, Math.PI * 2)
      g.fill()
    }
    g.globalAlpha = 1
    // small mushrooms near the roots
    for (let i = 0; i < 5; i++) {
      const x = e.cx - u * 2.1 + sr(-0.5, 0.7) * u
      const y = e.by - u * 1.5 + sr(-0.2, 0.9) * u
      g.fillStyle = '#d8c9a4'
      g.fillRect(x - 1.2, y, 2.4, u * 0.1)
      g.fillStyle = i % 2 ? '#b8442a' : '#a87848'
      g.beginPath()
      g.ellipse(x, y, u * 0.07, u * 0.045, 0, Math.PI, 0)
      g.fill()
    }
    void h
  },
  dress(e) {
    const { g, w, u, cx, by } = e
    // bushes in the lower-right corner and left edge
    const bush = (x: number, y: number, r: number, seed: number) => paintCanopy(g, x, y, r, seed, ['#02100a', '#0b2e18', 'rgba(110,190,110,0.35)'])
    bush(w + u * 0.2, by + u * 2.4, u * 1.5, 3)
    bush(-u * 0.1, by + u * 3.0, u * 1.3, 4)
    paintTrunk(g, { x: cx - u * 2.2, y0: by - u * 2.1, y1: -u * 0.5, w: u * 0.95, kind: 'pine', light: 1, seed: 12, lean: u * 0.08 })
    paintCanopy(g, cx - u * 1.8, -u * 0.1, u * 2.4, 6, ['#031009', '#0a361b', 'rgba(130,210,130,0.45)'])
  },
}

const BEACH: Theme = {
  far: '#2b3340',
  mid: '#4b5258',
  near: '#6a6a66',
  blotch: ['rgba(140,130,110,0.14)', 'rgba(60,66,76,0.18)', 'rgba(170,160,135,0.1)'],
  dirt: ['rgba(70,60,50,0.9)', 'rgba(70,70,66,0.5)'],
  scatter(e) {
    const { g, w, h, u, rnd, sr, ps, inClear } = e
    // sand ripples
    g.lineCap = 'round'
    for (let i = 0; i < 120; i++) {
      const x = rnd() * w
      const y = h * (0.2 + rnd() * 0.8)
      if (inClear(x, y, 1.1)) continue
      const s = ps(y)
      g.strokeStyle = rnd() < 0.5 ? 'rgba(20,22,28,0.22)' : 'rgba(210,200,170,0.1)'
      g.lineWidth = Math.max(1, 1.5 * s)
      g.beginPath()
      g.ellipse(x, y, u * sr(0.3, 0.9) * s, u * 0.06 * s, 0, 0.1, Math.PI - 0.1)
      g.stroke()
    }
    // pebbles + shells
    for (let i = 0; i < 70; i++) {
      const x = rnd() * w
      const y = h * (0.2 + rnd() * 0.8)
      if (inClear(x, y, 1.0)) continue
      const s = ps(y)
      g.fillStyle = 'rgba(0,0,0,0.3)'
      g.beginPath()
      g.ellipse(x + 1, y + 1.5, u * 0.05 * s, u * 0.03 * s, 0, 0, Math.PI * 2)
      g.fill()
      g.fillStyle = ['#6e727a', '#8a8478', '#575c64', '#b9b1a0'][Math.floor(rnd() * 4)]
      g.beginPath()
      g.ellipse(x, y, u * sr(0.03, 0.07) * s, u * sr(0.02, 0.045) * s, rnd() * 3, 0, Math.PI * 2)
      g.fill()
    }
    for (let i = 0; i < 9; i++) {
      const x = rnd() * w
      const y = h * (0.35 + rnd() * 0.6)
      if (inClear(x, y, 1.0)) continue
      g.fillStyle = '#d9cdb8'
      g.beginPath()
      g.ellipse(x, y, u * 0.07, u * 0.05, rnd() * 3, 0, Math.PI * 2)
      g.fill()
      g.strokeStyle = 'rgba(60,40,30,0.5)'
      g.lineWidth = 1
      g.beginPath()
      g.moveTo(x - u * 0.04, y)
      g.lineTo(x + u * 0.04, y)
      g.stroke()
    }
  },
  dress(e) {
    const { g, w, u, cx, by, h } = e
    // sea at the top: deep water, moon glitter, foam line, wet sand
    const seaH = Math.min(h * 0.2, by - u * 3.2)
    const sea = g.createLinearGradient(0, 0, 0, seaH)
    sea.addColorStop(0, '#03101c')
    sea.addColorStop(1, '#0d3a4c')
    g.fillStyle = sea
    g.fillRect(0, 0, w, seaH)
    const mx = w * 0.72
    for (let i = 0; i < 46; i++) {
      const y = e.sr(0, seaH)
      const wd = u * e.sr(0.1, 0.5) * (0.4 + (y / seaH) * 0.9)
      g.fillStyle = `rgba(205,235,245,${e.sr(0.06, 0.28)})`
      g.fillRect(mx + e.sr(-1, 1) * u * 0.55 * (0.5 + y / seaH) - wd / 2, y, wd, Math.max(1, u * 0.025))
    }
    g.beginPath()
    g.moveTo(0, seaH)
    for (let x = 0; x <= w + 8; x += 8) g.lineTo(x, seaH + Math.sin(x * 0.03) * u * 0.07 + Math.sin(x * 0.011 + 1) * u * 0.12)
    g.lineTo(w, seaH + u * 1.1)
    g.lineTo(0, seaH + u * 1.1)
    g.closePath()
    const wet = g.createLinearGradient(0, seaH - u * 0.1, 0, seaH + u * 1.1)
    wet.addColorStop(0, 'rgba(24,60,72,0.9)')
    wet.addColorStop(0.35, 'rgba(34,50,60,0.55)')
    wet.addColorStop(1, 'rgba(34,40,48,0)')
    g.fillStyle = wet
    g.fill()
    g.strokeStyle = 'rgba(220,240,245,0.55)'
    g.lineWidth = Math.max(1.5, u * 0.04)
    g.beginPath()
    for (let x = 0; x <= w + 8; x += 6) {
      const y = seaH + Math.sin(x * 0.03) * u * 0.07 + Math.sin(x * 0.011 + 1) * u * 0.12
      if (x === 0) g.moveTo(x, y)
      else g.lineTo(x, y)
    }
    g.stroke()
    // palm trunk + fronds at the left
    paintTrunk(g, { x: cx - u * 2.3, y0: by - u * 2.0, y1: -u * 0.5, w: u * 0.55, kind: 'palm', light: 1, seed: 8, lean: u * 0.6 })
    paintFronds(g, cx - u * 1.7, -u * 0.1, u * 2.4, 3, ['#05140d', '#0d3524'])
    // driftwood stump by the water
    paintRock(g, w * 0.84, by + u * 2.3, u * 0.5, u * 0.3, 7, [0x2a2a2a, 0x7a746a])
  },
}

const HILL: Theme = {
  far: '#151a20',
  mid: '#2a2c22',
  near: '#3a3624',
  blotch: ['rgba(90,86,50,0.16)', 'rgba(40,44,30,0.2)', 'rgba(120,100,60,0.1)'],
  dirt: ['rgba(80,64,46,0.95)', 'rgba(60,54,38,0.5)'],
  scatter(e) {
    const { g, w, h, u, rnd, sr, ps, inClear } = e
    tufts(e, 240, ['#6a6a34', '#8a7a3a', '#4e5a2c', '#9a8a48', '#3c4624'], 0.32, 1.4)
    for (let i = 0; i < 26; i++) {
      const x = rnd() * w
      const y = h * (0.12 + rnd() * 0.85)
      if (inClear(x, y, 1.1)) continue
      const s = ps(y)
      paintRock(g, x, y, u * sr(0.1, 0.3) * s, u * sr(0.07, 0.2) * s, 40 + i, [0x23252b, 0x5c616c])
    }
    // tiny night flowers
    for (let i = 0; i < 40; i++) {
      const x = rnd() * w
      const y = h * (0.1 + rnd() * 0.88)
      if (inClear(x, y, 1.0)) continue
      g.fillStyle = ['rgba(235,235,250,0.7)', 'rgba(240,210,120,0.7)', 'rgba(190,150,230,0.6)'][Math.floor(rnd() * 3)]
      g.beginPath()
      g.arc(x, y, Math.max(1, u * 0.025 * ps(y)), 0, Math.PI * 2)
      g.fill()
    }
  },
  dress(e) {
    const { g, w, u, cx, by } = e
    paintTrunk(g, { x: cx - u * 2.3, y0: by - u * 2.0, y1: -u * 0.5, w: u * 0.8, kind: 'dead', light: 1, seed: 33, lean: u * 0.2 })
    paintRock(g, w - u * 0.3, by - u * 2.6, u * 1.5, u * 1.0, 91, [0x1e2127, 0x5d6370])
    paintRock(g, w * 0.86, by + u * 2.7, u * 0.8, u * 0.5, 92, [0x1e2127, 0x555b66])
  },
}

const THEMES: Record<SceneId, Theme> = { forest: FOREST, beach: BEACH, hill: HILL }

/** Ground seen from a high 3/4 angle: textured earth, a cleared patch with ash, and scene dressing. */
export function drawAerialGround(ctx: SceneCtx, id: SceneId): HTMLCanvasElement {
  const { w, h, dpr, u, baseY: by, cx } = ctx
  const T = THEMES[id]
  const c = makeCanvas(w * dpr, h * dpr)
  const g = c.getContext('2d')!
  g.scale(dpr, dpr)
  const rnd = seeded(id.length * 97 + 13)
  const sr = (a: number, b: number) => a + rnd() * (b - a)
  const ps = (y: number) => 0.5 + 0.8 * clamp(y / h)
  const inClear = (x: number, y: number, k = 1) => ((x - cx) / (2.5 * u * k)) ** 2 + ((y - by - u * 0.1) / (2.5 * u * RING * k)) ** 2 < 1
  const e: Env = { g, w, h, u, cx, by, rnd, sr, ps, inClear }

  // base: far (top) -> near (bottom)
  const base = g.createLinearGradient(0, 0, 0, h)
  base.addColorStop(0, T.far)
  base.addColorStop(0.45, T.mid)
  base.addColorStop(1, T.near)
  g.fillStyle = base
  g.fillRect(0, 0, w, h)

  // soft patches give the ground some life
  for (let i = 0; i < 120; i++) {
    const x = rnd() * w
    const y = rnd() * h
    const r = u * sr(0.5, 1.6) * ps(y)
    const gr = g.createRadialGradient(x, y, 0, x, y, r)
    gr.addColorStop(0, T.blotch[Math.floor(rnd() * T.blotch.length)])
    gr.addColorStop(1, 'rgba(0,0,0,0)')
    g.fillStyle = gr
    g.fillRect(x - r, y - r, r * 2, r * 2)
  }

  // cleared patch: packed earth fading into the ground, then ash and charcoal
  g.save()
  g.translate(cx, by + u * 0.1)
  g.scale(1, RING)
  const dirt = g.createRadialGradient(0, 0, 0, 0, 0, u * 3.1)
  dirt.addColorStop(0, T.dirt[0])
  dirt.addColorStop(0.55, T.dirt[1])
  dirt.addColorStop(1, 'rgba(0,0,0,0)')
  g.fillStyle = dirt
  g.beginPath()
  g.arc(0, 0, u * 3.1, 0, Math.PI * 2)
  g.fill()
  const ash = g.createRadialGradient(0, 0, 0, 0, 0, u * 1.9)
  ash.addColorStop(0, 'rgba(10,7,5,0.97)')
  ash.addColorStop(0.6, 'rgba(22,16,12,0.75)')
  ash.addColorStop(1, 'rgba(22,16,12,0)')
  g.fillStyle = ash
  g.beginPath()
  g.arc(0, 0, u * 1.9, 0, Math.PI * 2)
  g.fill()
  g.restore()
  // scorch specks / ash flecks
  for (let i = 0; i < 90; i++) {
    const a = rnd() * Math.PI * 2
    const d = Math.sqrt(rnd()) * u * 2.1
    g.fillStyle = rnd() < 0.5 ? 'rgba(0,0,0,0.35)' : 'rgba(170,165,160,0.14)'
    g.beginPath()
    g.ellipse(cx + Math.cos(a) * d, by + u * 0.1 + Math.sin(a) * d * RING, u * sr(0.015, 0.05), u * sr(0.01, 0.03), rnd() * 3, 0, Math.PI * 2)
    g.fill()
  }

  T.scatter(e)
  T.dress(e)

  // far side fades into the dark; corners close in
  const far = g.createLinearGradient(0, 0, 0, h * 0.5)
  far.addColorStop(0, 'rgba(0,4,10,0.55)')
  far.addColorStop(1, 'rgba(0,4,10,0)')
  g.fillStyle = far
  g.fillRect(0, 0, w, h * 0.5)
  return c
}
