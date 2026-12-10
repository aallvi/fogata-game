import { Container } from 'pixi.js'
import { createDrifters, createFireflies, createSky, combine, drawMoon, drawStars } from './common'
import { makeCanvas, seeded } from '../util'
import type { SceneDef } from './types'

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

function drawForest(ctx: { w: number; h: number; dpr: number; u: number; baseY: number; cx: number }): HTMLCanvasElement {
  const { w, h, dpr, u, baseY, cx } = ctx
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

  drawStars(g, rnd, w, horizon * 0.8, 130)

  // moon
  const mx = w * 0.76
  const my = Math.min(h * 0.14, u * 1.7)
  drawMoon(g, mx, my, u)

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

export const forestScene: SceneDef = {
  id: 'forest',
  label: 'Bosque',
  drawBackdrop: drawForest,
  createAmbient(ctx, layers, tex) {
    const horizon = ctx.baseY - 0.3 * ctx.u
    const mist = new Container()
    layers.back.addChild(mist)
    return combine(
      createSky(ctx, layers.back, tex, horizon, 22),
      createDrifters(ctx, mist, tex, 5, { tint: 0x9fd0d0, alpha: 0.07, yFrom: ctx.baseY + ctx.u * 0.5, yStep: -ctx.u * 0.35, wU: 7, hU: 1.4, speed: [3, 9] }),
      createFireflies(ctx, layers.front, tex, 16, -0.9, 2.2),
    )
  },
}
