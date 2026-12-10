import { Application, Container, Graphics, Sprite, Texture } from 'pixi.js'
import type { FireState } from '../../types/Fire'
import { effectiveIntensity } from '../engine/FireSimulation'

type Kind = 'flame' | 'core' | 'smoke' | 'spark'
interface Particle {
  sprite: Sprite
  kind: Kind
  vx: number
  vy: number
  age: number
  life: number
  size: number
  phase: number
}

const rand = (a: number, b: number) => a + Math.random() * (b - a)
const lerp = (a: number, b: number, t: number) => a + (b - a) * t
const gauss = () => (Math.random() + Math.random() + Math.random() - 1.5) / 1.5

function lerpColor(a: number, b: number, t: number): number {
  const r = lerp((a >> 16) & 255, (b >> 16) & 255, t)
  const g = lerp((a >> 8) & 255, (b >> 8) & 255, t)
  const bl = lerp(a & 255, b & 255, t)
  return (Math.round(r) << 16) | (Math.round(g) << 8) | Math.round(bl)
}

function ramp(stops: number[], t: number): number {
  const x = Math.min(0.9999, Math.max(0, t)) * (stops.length - 1)
  const i = Math.floor(x)
  return lerpColor(stops[i], stops[i + 1], x - i)
}

const FLAME_RAMP = [0xff9a2a, 0xff8a1f, 0xf0500c, 0xb02a06, 0x4a0e03]
const CORE_RAMP = [0xffe9a0, 0xffc247, 0xff9a2a, 0xff6a14]

function seeded(seed: number) {
  let s = seed
  return () => {
    s = (s * 16807) % 2147483647
    return (s - 1) / 2147483646
  }
}

function makeCanvas(w: number, h: number) {
  const c = document.createElement('canvas')
  c.width = Math.max(1, Math.round(w))
  c.height = Math.max(1, Math.round(h))
  return c
}

/* ---------- procedural textures (canvas gradients = smooth, no banding) ---------- */

function softCanvas(): HTMLCanvasElement {
  const c = makeCanvas(128, 128)
  const g = c.getContext('2d')!
  const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64)
  gr.addColorStop(0, 'rgba(255,255,255,1)')
  gr.addColorStop(0.2, 'rgba(255,255,255,0.65)')
  gr.addColorStop(0.5, 'rgba(255,255,255,0.18)')
  gr.addColorStop(0.8, 'rgba(255,255,255,0.03)')
  gr.addColorStop(1, 'rgba(255,255,255,0)')
  g.fillStyle = gr
  g.fillRect(0, 0, 128, 128)
  return c
}

/** Teardrop flame tongue: wide soft base tapering to a tip. */
function flameCanvas(): HTMLCanvasElement {
  const W = 96
  const H = 192
  const c = makeCanvas(W, H)
  const g = c.getContext('2d')!
  const steps = 48
  for (let i = 0; i < steps; i++) {
    const t = i / (steps - 1) // 0 = base, 1 = tip
    const y = H * (0.92 - t * 0.86)
    const r = W * 0.5 * Math.pow(Math.sin(Math.PI * Math.pow(1 - t, 0.75) * 0.5 + 0.0001), 1.1) * (1 - t * 0.2)
    const a = 0.1 * (1 - t * 0.55)
    const gr = g.createRadialGradient(W / 2, y, 0, W / 2, y, Math.max(2, r))
    gr.addColorStop(0, `rgba(255,255,255,${a * 2.2})`)
    gr.addColorStop(0.5, `rgba(255,255,255,${a})`)
    gr.addColorStop(1, 'rgba(255,255,255,0)')
    g.fillStyle = gr
    g.fillRect(0, y - r, W, r * 2)
  }
  return c
}

function smokeCanvas(): HTMLCanvasElement {
  const c = makeCanvas(128, 128)
  const g = c.getContext('2d')!
  const rnd = seeded(5)
  for (let i = 0; i < 9; i++) {
    const x = 64 + (rnd() - 0.5) * 50
    const y = 64 + (rnd() - 0.5) * 50
    const r = 28 + rnd() * 22
    const gr = g.createRadialGradient(x, y, 0, x, y, r)
    gr.addColorStop(0, 'rgba(255,255,255,0.35)')
    gr.addColorStop(1, 'rgba(255,255,255,0)')
    g.fillStyle = gr
    g.fillRect(0, 0, 128, 128)
  }
  return c
}

/* ---------- static backdrop painted once per resize on a 2D canvas ---------- */

function pine(g: CanvasRenderingContext2D, x: number, by: number, th: number, light: string, dark: string, rnd: () => number, widthK = 0.2) {
  const n = 8
  const tw = th * widthK
  const top = by - th
  g.fillStyle = dark
  g.fillRect(x - th * 0.014, by - th * 0.12, th * 0.028, th * 0.12)
  const right: [number, number][] = []
  for (let i = 0; i < n; i++) {
    const f = (i + 1) / n
    const ry = top + th * 0.9 * f + th * 0.012
    const half = tw * (0.22 + 0.78 * f) * (0.9 + rnd() * 0.2)
    right.push([x + half, ry], [x + half * 0.42, ry - th * 0.012])
  }
  g.beginPath()
  g.moveTo(x, top)
  for (const [px, py] of right) g.lineTo(px, py)
  for (let i = right.length - 1; i >= 0; i--) g.lineTo(2 * x - right[i][0], right[i][1])
  g.closePath()
  const gr = g.createLinearGradient(x - tw, 0, x + tw, 0)
  gr.addColorStop(0, light)
  gr.addColorStop(0.55, dark)
  gr.addColorStop(1, dark)
  g.fillStyle = gr
  g.fill()
}

function drawBackdrop(w: number, h: number, dpr: number, u: number, baseY: number, cx: number): HTMLCanvasElement {
  const c = makeCanvas(w * dpr, h * dpr)
  const g = c.getContext('2d')!
  g.scale(dpr, dpr)
  const rnd = seeded(11)
  const sr = (a: number, b: number) => a + rnd() * (b - a)
  const horizon = baseY - 0.3 * u
  const fu = Math.min(u, h / 12) // forest scale (kept smaller on tall phones)

  // sky
  const sk = g.createLinearGradient(0, 0, 0, horizon)
  sk.addColorStop(0, '#02060f')
  sk.addColorStop(0.5, '#0a1c2b')
  sk.addColorStop(0.85, '#17414a')
  sk.addColorStop(1, '#2b5f5f')
  g.fillStyle = sk
  g.fillRect(0, 0, w, h)

  // stars
  for (let i = 0; i < 130; i++) {
    const sx = rnd() * w
    const sy = rnd() * horizon * 0.8
    const r = sr(0.3, 1.3)
    g.fillStyle = `rgba(220,235,255,${sr(0.25, 0.9)})`
    g.beginPath()
    g.arc(sx, sy, r, 0, Math.PI * 2)
    g.fill()
  }

  // moon
  const mx = w * 0.76
  const my = Math.min(h * 0.14, u * 1.7)
  const halo = g.createRadialGradient(mx, my, 0, mx, my, u * 3.2)
  halo.addColorStop(0, 'rgba(170,215,230,0.38)')
  halo.addColorStop(0.25, 'rgba(120,180,200,0.14)')
  halo.addColorStop(1, 'rgba(90,150,170,0)')
  g.fillStyle = halo
  g.fillRect(mx - u * 3.2, my - u * 3.2, u * 6.4, u * 6.4)
  const disc = g.createRadialGradient(mx - u * 0.1, my - u * 0.1, 0, mx, my, u * 0.34)
  disc.addColorStop(0, '#fbfffd')
  disc.addColorStop(1, '#cfe0e0')
  g.fillStyle = disc
  g.beginPath()
  g.arc(mx, my, u * 0.34, 0, Math.PI * 2)
  g.fill()
  g.fillStyle = 'rgba(150,170,175,0.35)'
  for (const [dx, dy, r] of [[-0.1, -0.06, 0.08], [0.1, 0.08, 0.06], [0.02, -0.14, 0.04]]) {
    g.beginPath()
    g.arc(mx + dx * u, my + dy * u, r * u, 0, Math.PI * 2)
    g.fill()
  }

  // far hills
  g.beginPath()
  g.moveTo(0, h)
  for (let x = 0; x <= w + 12; x += 12) {
    g.lineTo(x, horizon - u * (0.95 + Math.sin(x * 0.004 + 1) * 0.45 + Math.sin(x * 0.012) * 0.2))
  }
  g.lineTo(w, h)
  const hills = g.createLinearGradient(0, horizon - 2 * u, 0, horizon)
  hills.addColorStop(0, '#1d4a4c')
  hills.addColorStop(1, '#10332f')
  g.fillStyle = hills
  g.fill()

  // pine layers far -> near, with mist
  const layers = [
    { n: 24, min: 2.6, max: 4.4, by: horizon - 0.55 * u, light: '#2a6256', dark: '#143f3a', fog: 0.34 },
    { n: 18, min: 3.0, max: 5.0, by: horizon - 0.15 * u, light: '#1f6a49', dark: '#0f4631', fog: 0.24 },
    { n: 13, min: 3.4, max: 5.8, by: horizon + 0.25 * u, light: '#17703f', dark: '#0a3b22', fog: 0.12 },
  ]
  for (const L of layers) {
    for (let i = 0; i < L.n; i++) {
      const x = (w * (i + 0.5)) / L.n + sr(-0.45, 0.45) * (w / L.n)
      pine(g, x, L.by + sr(-0.12, 0.12) * u, fu * sr(L.min, L.max), L.light, L.dark, rnd)
    }
    const fog = g.createLinearGradient(0, L.by - 2.4 * u, 0, L.by + 0.4 * u)
    fog.addColorStop(0, 'rgba(80,140,140,0)')
    fog.addColorStop(1, `rgba(80,140,140,${L.fog})`)
    g.fillStyle = fog
    g.fillRect(0, L.by - 2.4 * u, w, 2.8 * u)
  }

  // ground
  const gy = baseY - 0.5 * u
  g.beginPath()
  g.moveTo(0, gy + 0.35 * u)
  g.quadraticCurveTo(cx, gy - 0.55 * u, w, gy + 0.35 * u)
  g.lineTo(w, h)
  g.lineTo(0, h)
  g.closePath()
  const gg = g.createLinearGradient(0, gy - 0.3 * u, 0, h)
  gg.addColorStop(0, '#174428')
  gg.addColorStop(0.35, '#0e2f1b')
  gg.addColorStop(1, '#030e07')
  g.fillStyle = gg
  g.fill()

  // clearing: packed dirt + ash
  g.save()
  g.translate(cx, baseY + 0.25 * u)
  g.scale(1, 0.36)
  const dirt = g.createRadialGradient(0, 0, 0, 0, 0, u * 3.6)
  dirt.addColorStop(0, 'rgba(84,64,38,0.9)')
  dirt.addColorStop(0.5, 'rgba(56,54,30,0.55)')
  dirt.addColorStop(1, 'rgba(30,60,30,0)')
  g.fillStyle = dirt
  g.beginPath()
  g.arc(0, 0, u * 3.6, 0, Math.PI * 2)
  g.fill()
  const ash = g.createRadialGradient(0, 0, 0, 0, 0, u * 1.9)
  ash.addColorStop(0, 'rgba(18,12,9,0.95)')
  ash.addColorStop(0.7, 'rgba(26,18,12,0.6)')
  ash.addColorStop(1, 'rgba(26,18,12,0)')
  g.fillStyle = ash
  g.beginPath()
  g.arc(0, 0, u * 1.9, 0, Math.PI * 2)
  g.fill()
  g.restore()

  // grass blades (taller toward the viewer)
  const greens = ['#1f5a2e', '#2a7038', '#174b27', '#357f42', '#123d20']
  g.lineCap = 'round'
  for (let i = 0; i < 650; i++) {
    const x = rnd() * w
    const y = gy + 0.2 * u + rnd() * (h - gy)
    const inClear = ((x - cx) / (2.3 * u)) ** 2 + ((y - baseY - 0.25 * u) / (0.85 * u)) ** 2 < 1
    if (inClear) continue
    const depth = Math.min(1, (y - gy) / (h - gy))
    const len = u * (0.08 + depth * 0.3) * sr(0.6, 1.3)
    g.strokeStyle = greens[Math.floor(rnd() * greens.length)]
    g.globalAlpha = 0.55 + depth * 0.4
    g.lineWidth = 0.8 + depth * 1.4
    g.beginPath()
    g.moveTo(x, y)
    g.quadraticCurveTo(x + sr(-3, 3), y - len * 0.6, x + sr(-len * 0.4, len * 0.4), y - len)
    g.stroke()
  }
  g.globalAlpha = 1

  // foreground bushes
  g.fillStyle = '#04110a'
  for (let i = 0; i < 7; i++) {
    const bx = (w * (i + 0.5)) / 7 + sr(-0.5, 0.5) * u
    g.beginPath()
    g.ellipse(bx, h + u * 0.05 - sr(0, 0.5) * u, u * sr(0.7, 1.3), u * sr(0.35, 0.6), 0, 0, Math.PI * 2)
    g.fill()
  }

  // big dark pines framing the scene
  pine(g, -u * 0.2, h * 1.02, h * 0.7, '#0a2c1b', '#03120a', rnd, 0.16)
  pine(g, w + u * 0.2, h * 1.02, h * 0.62, '#0a2c1b', '#03120a', rnd, 0.16)

  return c
}

function vignetteCanvas(w: number, h: number): HTMLCanvasElement {
  const c = makeCanvas(w / 2, h / 2)
  const g = c.getContext('2d')!
  const r = Math.hypot(c.width, c.height) / 2
  const gr = g.createRadialGradient(c.width / 2, c.height * 0.55, r * 0.35, c.width / 2, c.height * 0.55, r)
  gr.addColorStop(0, 'rgba(0,0,0,0)')
  gr.addColorStop(1, 'rgba(0,4,8,0.6)')
  g.fillStyle = gr
  g.fillRect(0, 0, c.width, c.height)
  return c
}

/* ---------- props (logs, stones) ---------- */

function drawLog(parent: Container, x: number, y: number, len: number, th: number, rot: number) {
  const g = new Graphics()
  g.roundRect(-len / 2, -th / 2, len, th, th * 0.35).fill(0x3a2314)
  g.roundRect(-len / 2 + th * 0.12, -th / 2 + th * 0.08, len - th * 0.24, th * 0.26, th * 0.13).fill({ color: 0x7a4e2b, alpha: 0.65 })
  g.roundRect(-len / 2 + th * 0.12, th * 0.14, len - th * 0.24, th * 0.28, th * 0.14).fill({ color: 0x140a05, alpha: 0.6 })
  for (let i = 0; i < 6; i++) {
    const rx = -len / 2 + (len * (i + 0.5)) / 6 + rand(-th * 0.2, th * 0.2)
    g.moveTo(rx, -th * 0.42).lineTo(rx + rand(-th * 0.15, th * 0.15), th * 0.42).stroke({ width: Math.max(1, th * 0.04), color: 0x1d1108, alpha: 0.7 })
  }
  g.ellipse(len / 2, 0, th * 0.2, th * 0.5).fill(0x9a7040)
  g.ellipse(len / 2, 0, th * 0.2, th * 0.5).stroke({ width: 1, color: 0x4d3118 })
  g.ellipse(len / 2, 0, th * 0.12, th * 0.32).stroke({ width: 1, color: 0x6e4a28, alpha: 0.8 })
  g.ellipse(len / 2, 0, th * 0.05, th * 0.14).stroke({ width: 1, color: 0x6e4a28, alpha: 0.8 })
  g.position.set(x, y)
  g.rotation = rot
  parent.addChild(g)
}

function drawStone(parent: Container, x: number, y: number, rx: number, ry: number, seed: number) {
  const g = new Graphics()
  const base = lerpColor(0x2a2f38, 0x4c525c, seed)
  g.ellipse(0, ry * 0.35, rx * 1.05, ry * 0.8).fill({ color: 0x000000, alpha: 0.35 })
  g.ellipse(0, 0, rx, ry).fill(base)
  g.ellipse(-rx * 0.15, -ry * 0.25, rx * 0.7, ry * 0.55).fill({ color: lerpColor(base, 0x8a929e, 0.45), alpha: 0.7 })
  g.ellipse(rx * 0.1, ry * 0.1, rx * 0.8, ry * 0.7).fill({ color: 0xff6a1a, alpha: 0.12 })
  g.position.set(x, y)
  parent.addChild(g)
}

/* ---------- scene ---------- */

export class FireScene {
  private app = new Application()
  private bg = new Container()
  private world = new Container()
  private mistLayer = new Container()
  private lightLayer = new Container()
  private backProps = new Container()
  private coalLayer = new Container()
  private flameLayer = new Container()
  private frontProps = new Container()
  private smokeLayer = new Container()
  private sparkLayer = new Container()
  private flyLayer = new Container()
  private vignette: Sprite | null = null

  private particles: Particle[] = []
  private pool: Record<Kind, Sprite[]> = { flame: [], core: [], smoke: [], spark: [] }
  private tex!: { soft: Texture; flame: Texture; smoke: Texture }

  private glowBig!: Sprite
  private glowFloor!: Sprite
  private glowWarm!: Sprite
  private coal!: Sprite
  private coalDots: { s: Sprite; ph: number; sp: number }[] = []
  private flies: { s: Sprite; bx: number; by: number; ax: number; ph: number; f: number }[] = []
  private mists: { s: Sprite; speed: number }[] = []

  private target: FireState | null = null
  private shown = 0
  private time = 0
  private acc = { flame: 0, core: 0, smoke: 0, spark: 0 }
  private burst = 0
  /** temporary extra intensity (0..1) when feeding the fire; decays on its own */
  private flare = 0

  static async create(host: HTMLElement): Promise<FireScene> {
    const s = new FireScene()
    await s.app.init({ resizeTo: host, background: 0x04080f, antialias: true, resolution: Math.min(window.devicePixelRatio, 2), autoDensity: true })
    host.appendChild(s.app.canvas)
    s.setup()
    return s
  }

  private setup() {
    this.tex = {
      soft: Texture.from(softCanvas()),
      flame: Texture.from(flameCanvas()),
      smoke: Texture.from(smokeCanvas()),
    }
    this.world.addChild(
      this.mistLayer, this.lightLayer, this.backProps, this.coalLayer, this.flameLayer,
      this.frontProps, this.smokeLayer, this.sparkLayer, this.flyLayer,
    )
    this.app.stage.addChild(this.bg, this.world)

    const mk = (tint: number, parent: Container) => {
      const s = new Sprite(this.tex.soft)
      s.anchor.set(0.5)
      s.blendMode = 'add'
      s.tint = tint
      parent.addChild(s)
      return s
    }
    this.glowBig = mk(0xff7a1a, this.lightLayer)
    this.glowWarm = mk(0xffa040, this.lightLayer)
    this.glowFloor = mk(0xff6a14, this.lightLayer)
    this.coal = mk(0xff4a0a, this.coalLayer)
    for (let i = 0; i < 16; i++) {
      const s = mk(0xff8a2a, this.coalLayer)
      this.coalDots.push({ s, ph: rand(0, 6.28), sp: rand(1.5, 4) })
    }
    for (let i = 0; i < 16; i++) {
      const s = new Sprite(this.tex.soft)
      s.anchor.set(0.5)
      s.blendMode = 'add'
      s.tint = 0xd4ff7a
      this.flyLayer.addChild(s)
      this.flies.push({ s, bx: 0, by: 0, ax: 0, ph: rand(0, 6.28), f: rand(0.3, 0.8) })
    }
    for (let i = 0; i < 5; i++) {
      const s = new Sprite(this.tex.smoke)
      s.anchor.set(0.5)
      s.tint = 0x9fd0d0
      this.mistLayer.addChild(s)
      this.mists.push({ s, speed: rand(3, 9) * (Math.random() < 0.5 ? -1 : 1) })
    }

    this.layout()
    this.app.renderer.on('resize', () => this.layout())
    this.app.ticker.add((t) => this.update(t.deltaMS / 1000))
  }

  private get cx() { return this.app.screen.width / 2 }
  private get baseY() { return this.app.screen.height * (this.app.screen.height > this.app.screen.width ? 0.64 : 0.66) }
  /** Base size unit: bigger fire on narrow (mobile) screens. */
  private get unit() { return Math.min(this.app.screen.width / 5.2, this.app.screen.height / 8.5) }

  private layout() {
    const { width: w, height: h } = this.app.screen
    const u = this.unit
    const cx = this.cx
    const by = this.baseY
    const dpr = this.app.renderer.resolution

    for (const c of this.bg.removeChildren()) c.destroy({ texture: true, textureSource: true })
    const back = new Sprite(Texture.from(drawBackdrop(w, h, dpr, u, by, cx)))
    back.width = w
    back.height = h
    this.bg.addChild(back)

    if (this.vignette) {
      this.vignette.destroy({ texture: true, textureSource: true })
      this.vignette = null
    }
    this.vignette = new Sprite(Texture.from(vignetteCanvas(w, h)))
    this.vignette.width = w
    this.vignette.height = h
    this.vignette.eventMode = 'none'
    this.app.stage.addChild(this.vignette)

    for (const c of this.backProps.removeChildren()) c.destroy()
    for (const c of this.frontProps.removeChildren()) c.destroy()

    // stones: back half behind flames, front half in front
    const N = 13
    for (let i = 0; i < N; i++) {
      const ang = (i / N) * Math.PI * 2 + 0.2
      const x = cx + Math.cos(ang) * u * 1.4
      const y = by + u * 0.22 + Math.sin(ang) * u * 0.44
      const sz = rand(0.85, 1.15)
      drawStone(Math.sin(ang) < 0 ? this.backProps : this.frontProps, x, y, u * 0.24 * sz, u * 0.17 * sz, Math.random())
    }
    // leaning logs (back)
    drawLog(this.backProps, cx - u * 0.4, by - u * 0.4, u * 1.4, u * 0.26, -1.0)
    drawLog(this.backProps, cx + u * 0.4, by - u * 0.42, u * 1.35, u * 0.25, -2.14)
    drawLog(this.backProps, cx, by - u * 0.5, u * 1.3, u * 0.23, -1.57 + 0.05)
    // lying logs (front, overlap flame base)
    drawLog(this.frontProps, cx - u * 0.15, by + u * 0.3, u * 1.8, u * 0.32, 0.1)
    drawLog(this.frontProps, cx + u * 0.2, by + u * 0.22, u * 1.7, u * 0.3, -0.13)

    // lights
    this.coal.position.set(cx, by + u * 0.2)
    this.glowFloor.position.set(cx, by + u * 0.35)
    this.glowBig.position.set(cx, by - u * 0.7)
    this.glowWarm.position.set(cx, by - u * 0.4)
    for (const d of this.coalDots) d.s.position.set(cx + gauss() * u * 0.8, by + u * rand(0.05, 0.36))

    // fireflies & mist
    for (const f of this.flies) {
      f.bx = rand(0.05, 0.95) * w
      f.by = by + rand(-0.9, 2.2) * u
      f.ax = rand(0.3, 0.9) * u
      f.s.scale.set(rand(10, 16) / 128)
    }
    this.mists.forEach((m, i) => {
      m.s.position.set(rand(0, w), by - u * (0.5 - i * 0.35))
      m.s.scale.set((u * 7) / 128, (u * 1.4) / 128)
      m.s.alpha = 0.07
    })
  }

  setFire(fire: FireState) {
    this.target = fire
  }

  /** Visible flare-up when fuel is added (`power` 0..1). */
  feed(power: number) {
    this.flare = Math.min(1, Math.max(this.flare, power))
  }

  /** Spark burst when striking stones. */
  strike() {
    this.burst = 1
  }

  private acquire(kind: Kind): Sprite {
    const free = this.pool[kind].pop()
    if (free) {
      free.visible = true
      return free
    }
    const s = new Sprite(kind === 'flame' || kind === 'core' ? this.tex.flame : kind === 'smoke' ? this.tex.smoke : this.tex.soft)
    s.anchor.set(0.5, kind === 'flame' || kind === 'core' ? 0.92 : 0.5)
    if (kind !== 'smoke') s.blendMode = 'add'
    const layer = kind === 'smoke' ? this.smokeLayer : kind === 'spark' ? this.sparkLayer : this.flameLayer
    layer.addChild(s)
    return s
  }

  private spawn(kind: Kind, k: number) {
    const u = this.unit
    const cx = this.cx
    const by = this.baseY
    const sprite = this.acquire(kind)
    let p: Particle
    const phase = rand(0, 6.28)
    if (kind === 'flame') {
      const spread = u * (0.42 + 0.3 * k)
      sprite.position.set(cx + gauss() * spread, by + u * rand(0.02, 0.1))
      p = { sprite, kind, vx: 0, vy: -u * rand(1.2, 2.0) * (0.6 + 0.95 * k), age: 0, life: rand(0.5, 0.95) * (0.8 + 0.5 * k), size: (u * rand(1.1, 1.6) * (0.55 + 0.7 * k)) / 96, phase }
    } else if (kind === 'core') {
      sprite.position.set(cx + gauss() * u * 0.2, by + u * rand(0.03, 0.1))
      p = { sprite, kind, vx: 0, vy: -u * rand(0.9, 1.5) * (0.6 + 0.8 * k), age: 0, life: rand(0.35, 0.65) * (0.8 + 0.4 * k), size: (u * rand(0.45, 0.7) * (0.55 + 0.6 * k)) / 96, phase }
    } else if (kind === 'smoke') {
      sprite.position.set(cx + gauss() * u * 0.3, by - u * (1.5 + 1.8 * k))
      p = { sprite, kind, vx: rand(-6, 12), vy: -u * rand(0.35, 0.6), age: 0, life: rand(3, 5), size: (u * rand(0.6, 1.0)) / 128, phase }
    } else {
      sprite.position.set(cx + gauss() * u * 0.35, by - u * rand(0.05, 0.5))
      p = { sprite, kind, vx: rand(-u * 0.5, u * 0.5), vy: -u * rand(1.0, 2.6), age: 0, life: rand(1.4, 3.2), size: rand(3, 7) / 128, phase }
    }
    sprite.scale.set(p.size)
    sprite.alpha = 0
    this.particles.push(p)
  }

  private release(p: Particle) {
    p.sprite.visible = false
    this.pool[p.kind].push(p.sprite)
  }

  private update(dt: number) {
    dt = Math.min(dt, 0.05)
    this.time += dt
    const T = this.time
    const u = this.unit
    const cx = this.cx
    const burning = !!this.target?.isBurning
    const targetI = burning ? effectiveIntensity(this.target!, Date.now()) : 0
    this.shown = lerp(this.shown, targetI, 1 - Math.exp(-dt * 2.5))
    this.flare = Math.max(0, this.flare - dt * 0.35)
    const k = Math.min(1.25, this.shown / 100 + this.flare * 0.3)
    const lit = this.shown > 0.5

    // ---- lighting ----
    const flick = 1 + Math.sin(T * 17) * 0.035 + Math.sin(T * 7.3) * 0.05 + Math.sin(T * 31) * 0.02
    const L = lit ? 1 : 0
    this.glowBig.scale.set((u * (3 + 6 * k) * flick) / 128)
    this.glowBig.alpha = L * (0.14 + 0.3 * k)
    this.glowWarm.scale.set((u * (1.6 + 2.6 * k) * flick) / 128)
    this.glowWarm.alpha = L * (0.2 + 0.4 * k)
    this.glowFloor.scale.set((u * (4 + 5 * k) * flick) / 128, (u * (1.2 + 1.5 * k)) / 128)
    this.glowFloor.alpha = L * (0.3 + 0.4 * k)
    this.coal.scale.set((u * 2.3 * (1 + 0.06 * Math.sin(T * 3))) / 128, (u * 0.7) / 128)
    this.coal.alpha = L * (0.45 + 0.35 * k) * (0.9 + 0.1 * Math.sin(T * 5))
    for (const d of this.coalDots) {
      const v = Math.max(0, Math.sin(T * d.sp + d.ph))
      d.s.alpha = L * (0.25 + 0.75 * v) * (0.5 + 0.5 * k)
      d.s.scale.set((u * 0.16 * (0.6 + 0.6 * v)) / 128)
    }

    // ---- ambient: fireflies & mist ----
    const w = this.app.screen.width
    for (const f of this.flies) {
      f.s.x = f.bx + Math.sin(T * f.f + f.ph) * f.ax
      f.s.y = f.by + Math.cos(T * f.f * 1.3 + f.ph) * f.ax * 0.5
      f.s.alpha = Math.pow(Math.max(0, Math.sin(T * f.f * 2.2 + f.ph * 2)), 2) * 0.9
    }
    for (const m of this.mists) {
      m.s.x += m.speed * dt
      if (m.s.x > w + u * 3.5) m.s.x = -u * 3.5
      if (m.s.x < -u * 3.5) m.s.x = w + u * 3.5
    }

    // ---- emission ----
    if (lit) {
      this.acc.flame += dt * (18 + 80 * k)
      this.acc.core += dt * (8 + 34 * k)
      this.acc.smoke += dt * (1.2 + 3.5 * k)
      this.acc.spark += dt * (1.5 + 16 * k)
    }
    if (this.burst > 0) {
      this.acc.spark += dt * 90
      this.burst = Math.max(0, this.burst - dt * 3)
    }
    if (this.flare > 0.05) this.acc.spark += dt * 40 * this.flare
    for (const kind of ['flame', 'core', 'smoke', 'spark'] as const) {
      while (this.acc[kind] >= 1) {
        this.acc[kind]--
        this.spawn(kind, k)
      }
    }

    // ---- simulation ----
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i]
      p.age += dt
      const t = p.age / p.life
      if (t >= 1) {
        this.release(p)
        this.particles.splice(i, 1)
        continue
      }
      const s = p.sprite
      s.x += p.vx * dt
      s.y += p.vy * dt
      if (p.kind === 'flame' || p.kind === 'core') {
        // pull to the centre line as the tongue rises -> cone shape, with sway
        p.vx += (-(s.x - cx) * 7 + Math.sin(T * 8 + p.phase + s.y * 0.04) * u * 1.2) * dt
        p.vx *= 1 - 2.2 * dt
        s.rotation = Math.atan2(p.vx, -p.vy) * 0.9
        const grow = Math.min(1, t * 8)
        const shrink = 1 - Math.pow(t, 1.4) * 0.8
        s.scale.set(p.size * shrink, p.size * shrink * (1.15 + 0.5 * k))
        s.tint = p.kind === 'core' ? ramp(CORE_RAMP, t) : ramp(FLAME_RAMP, t)
        const peak = p.kind === 'core' ? 0.3 : 0.26
        s.alpha = Math.pow(1 - t, 0.9) * peak * grow
      } else if (p.kind === 'smoke') {
        p.vx += Math.sin(T * 0.7 + p.phase) * 10 * dt
        s.rotation += dt * 0.15
        s.tint = ramp([0x8a6a58, 0x55616b, 0x3a4650], t)
        s.scale.set(p.size * (1 + t * 3.2))
        s.alpha = Math.sin(Math.PI * Math.pow(t, 0.7)) * (0.09 + 0.05 * k)
      } else {
        p.vx += (Math.sin(T * 3 + p.phase) * u * 0.9 + u * 0.1) * dt
        p.vy += u * 0.1 * dt
        s.tint = ramp([0xffe08a, 0xff9a2e, 0xff4a12], t)
        s.scale.set(p.size * (1 - t * 0.6))
        s.alpha = (1 - t) * (0.6 + 0.4 * Math.sin(T * 22 + p.phase * 5))
      }
    }
  }

  destroy() {
    this.app.destroy(true, { children: true, texture: true })
  }
}
