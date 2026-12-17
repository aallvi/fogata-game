import { Container, Graphics } from 'pixi.js'
import { combine, createSky, drawMilkyWay, drawStars } from './common'
import { backdrop, clearing, glow, layer, light, particles, quadruped, rare, vgrad } from './kit'
import type { Ambient, SceneCtx, SceneDef, Tex } from './types'
import { rand } from '../util'

/** Desert dunes under the Milky Way: a camel caravan on the ridge, satellites, sand blowing, a tumbleweed, a tent far away. */

const geo = (c: SceneCtx) => {
  const horizon = Math.max(c.h * 0.36, c.baseY - 1.9 * c.u)
  const ridge = (x: number) => horizon - c.u * (0.25 + 0.2 * Math.sin(x * 0.006 + 0.5) + 0.08 * Math.sin(x * 0.019))
  return { horizon, ridge, tent: { x: c.w * 0.16, y: horizon + 0.35 * c.u } }
}

function dune(g: CanvasRenderingContext2D, w: number, h: number, yAt: (x: number) => number, lit: string, shade: string, rim: string) {
  g.beginPath()
  g.moveTo(0, h)
  for (let x = 0; x <= w + 6; x += 6) g.lineTo(x, yAt(x))
  g.lineTo(w, h)
  g.closePath()
  const gr = g.createLinearGradient(0, 0, w, 0)
  gr.addColorStop(0, lit)
  gr.addColorStop(1, shade)
  g.fillStyle = gr
  g.fill()
  g.beginPath()
  for (let x = 0; x <= w + 6; x += 6) g.lineTo(x, yAt(x))
  g.strokeStyle = rim
  g.lineWidth = 1.2
  g.stroke()
}

function drawDunes(ctx: SceneCtx): HTMLCanvasElement {
  const { w, h, u, cx, baseY } = ctx
  const { horizon, ridge, tent } = geo(ctx)
  const { c, g, rnd, sr } = backdrop(ctx, 707)

  vgrad(g, w, 0, horizon, ['#020309', '#070a1c', '#141634', '#2e2440'], h)
  drawStars(g, rnd, w, horizon, 380, 1.4)
  drawMilkyWay(g, rnd, w * 0.55, horizon * 0.45, -1.05, Math.hypot(w, horizon) * 1.3, u * 1.5, 1.2)
  // thin crescent moon low on the left
  const mx = w * 0.12, my = horizon * 0.35
  g.fillStyle = '#f6efd8'
  g.beginPath()
  g.arc(mx, my, u * 0.16, 0, Math.PI * 2)
  g.fill()
  g.globalCompositeOperation = 'destination-out'
  g.beginPath()
  g.arc(mx + u * 0.06, my - u * 0.03, u * 0.15, 0, Math.PI * 2)
  g.fill()
  g.globalCompositeOperation = 'source-over'
  glow(g, mx, my, u * 0.8, '240,230,200', 0.12)
  // zodiacal glow at the horizon
  const zg = g.createLinearGradient(0, horizon - u, 0, horizon)
  zg.addColorStop(0, 'rgba(120,80,110,0)')
  zg.addColorStop(1, 'rgba(160,100,110,0.3)')
  g.fillStyle = zg
  g.fillRect(0, horizon - u, w, u)

  // far dunes, then nearer ones, each warmer and lighter on the moon side
  dune(g, w, h, (x) => ridge(x), '#3a2a30', '#1e1620', 'rgba(220,180,160,0.25)')
  // oasis palms on the far ridge
  for (const px of [0.7, 0.73, 0.78]) {
    const x = w * px, y = ridge(x)
    const th = u * sr(0.35, 0.5)
    g.strokeStyle = '#120c12'
    g.lineWidth = Math.max(1, u * 0.02)
    g.beginPath()
    g.moveTo(x, y)
    g.quadraticCurveTo(x + u * 0.05, y - th * 0.6, x + u * 0.02, y - th)
    g.stroke()
    for (let k = 0; k < 6; k++) {
      const a = -Math.PI / 2 + (k - 2.5) * 0.5
      g.beginPath()
      g.moveTo(x + u * 0.02, y - th)
      g.quadraticCurveTo(x + Math.cos(a) * th * 0.35, y - th + Math.sin(a) * th * 0.25 - u * 0.03, x + Math.cos(a) * th * 0.45, y - th + th * 0.15)
      g.stroke()
    }
  }
  dune(g, w, h, (x) => horizon + u * (0.25 + 0.18 * Math.sin(x * 0.004 + 2.2) + 0.05 * Math.sin(x * 0.015)), '#4a3426', '#22160e', 'rgba(240,200,160,0.22)')
  // bedouin tent with a lantern (glow animated)
  g.fillStyle = '#140c08'
  g.beginPath()
  g.moveTo(tent.x - u * 0.4, tent.y)
  g.lineTo(tent.x - u * 0.2, tent.y - u * 0.28)
  g.lineTo(tent.x + u * 0.25, tent.y - u * 0.3)
  g.lineTo(tent.x + u * 0.45, tent.y)
  g.fill()
  dune(g, w, h, (x) => baseY - u * (0.45 + 0.25 * Math.sin((x - cx) * 0.0025 + 1.6)), '#5a3e2a', '#2a1a10', 'rgba(255,210,170,0.2)')
  // sand ripples
  g.strokeStyle = 'rgba(0,0,0,0.18)'
  g.lineWidth = 1
  for (let i = 0; i < 70; i++) {
    const y = sr(baseY, h)
    const x = sr(0, w)
    if (Math.abs(x - cx) < u * 2 && y < baseY + u * 1) continue
    const L = u * sr(0.3, 0.9) * (0.5 + (y - baseY) / (h - baseY))
    g.beginPath()
    g.moveTo(x, y)
    g.quadraticCurveTo(x + L / 2, y - L * 0.08, x + L, y)
    g.stroke()
  }
  vgrad(g, w, h * 0.85, h, ['rgba(0,0,0,0)', 'rgba(8,4,2,0.75)'], h, h * 0.85)
  clearing(g, ctx, '42,26,16')
  // dry twiggy shrubs: branching strokes from a low mound
  const twig = (x: number, y: number, len: number, a: number, d: number) => {
    const x2 = x + Math.cos(a) * len
    const y2 = y + Math.sin(a) * len
    g.lineWidth = Math.max(0.6, d * 1.1)
    g.beginPath()
    g.moveTo(x, y)
    g.lineTo(x2, y2)
    g.stroke()
    if (d > 0.4) for (const s of [-0.45, 0.4]) twig(x2, y2, len * sr(0.55, 0.75), a + s + sr(-0.15, 0.15), d * 0.65)
  }
  g.strokeStyle = '#1a100a'
  g.lineCap = 'round'
  for (const [x, y, r] of [[0.08, 1.4, 0.5], [0.9, 1.1, 0.4], [0.95, 2.0, 0.6]]) {
    const bx = w * x, by = baseY + u * y
    g.fillStyle = 'rgba(20,12,8,0.6)'
    g.beginPath()
    g.ellipse(bx, by, u * r * 0.6, u * r * 0.12, 0, 0, Math.PI * 2)
    g.fill()
    for (let k = 0; k < 5; k++) twig(bx + sr(-0.1, 0.1) * u, by, u * r * sr(0.35, 0.5), -Math.PI / 2 + (k - 2) * 0.38, 1.6)
  }
  return c
}

function createDesertLife(ctx: SceneCtx, back: Container, front: Container, tex: Tex): Ambient {
  const { u, w, h } = ctx
  const { ridge, tent, horizon } = geo(ctx)
  const lantern = light(back, tex.soft, tent.x + u * 0.05, tent.y - u * 0.08, u * 0.28, 0xffb050, 0.9)

  // satellites: slow steady dots crossing the sky, now and then a flare
  const sat = light(back, tex.soft, 0, 0, 5, 0xffffff, 0)
  let sa = { x0: 0, y0: 0, x1: 0, y1: 0 }

  // caravan: 4 camels + a walker along the far ridge
  const caravan = layer(back)
  const camels = [0, 1, 2, 3].map(() => {
    const g = new Graphics()
    caravan.addChild(g)
    return g
  })
  caravan.visible = false
  let cdir = 1
  const drawCamel = (g: Graphics, step: number, s: number) => {
    quadruped(g, u * 0.34 * s, u * 0.32 * s, 0x0a070c, step, { neck: 0.3, tail: 0.05 })
    g.ellipse(-u * 0.02 * s, -u * 0.3 * s, u * 0.08 * s, u * 0.06 * s).fill(0x0a070c) // hump
  }

  // tumbleweed bouncing across the foreground
  const weed = new Graphics()
  for (let i = 0; i < 9; i++) weed.circle(0, 0, u * (0.08 + i * 0.012)).stroke({ color: 0x3a2a1a, width: 1, alpha: 0.7 })
  for (let i = 0; i < 8; i++) weed.moveTo(0, 0).lineTo(Math.cos(i) * u * 0.18, Math.sin(i * 1.7) * u * 0.18).stroke({ color: 0x2a1c10, width: 1 })
  weed.visible = false
  front.addChild(weed)

  return combine(
    { update(env) { lantern.alpha = 0.75 + 0.15 * Math.sin(env.T * 6) + 0.1 * Math.sin(env.T * 13) } },
    rare([18, 45], [16, 24], {
      start() {
        const fromLeft = Math.random() < 0.5
        sa = { x0: fromLeft ? -10 : w + 10, y0: rand(0.05, 0.35) * horizon, x1: fromLeft ? w + 10 : -10, y1: rand(0.1, 0.5) * horizon }
      },
      step(t) {
        sat.position.set(sa.x0 + (sa.x1 - sa.x0) * t, sa.y0 + (sa.y1 - sa.y0) * t)
        const flare = Math.max(0, 1 - Math.abs(t - 0.5) / 0.05)
        sat.alpha = 0.7 * Math.min(1, t * 10, (1 - t) * 10) + flare * 0.3
        sat.scale.set((5 + flare * 14) / 128)
      },
      end() { sat.alpha = 0 },
    }, 4),
    rare([60, 140], [40, 55], {
      start() { cdir = Math.random() < 0.5 ? 1 : -1; caravan.visible = true },
      step(t, env) {
        camels.forEach((g, i) => {
          const x = cdir === 1 ? -u * 2 + t * (w + u * 3) - i * u * 0.45 : w + u * 2 - t * (w + u * 3) + i * u * 0.45
          g.position.set(x, ridge(x) + u * 0.02)
          g.scale.x = cdir
          drawCamel(g, env.T * 3 + i, i === 3 ? 0.7 : 1)
        })
      },
      end() { caravan.visible = false },
    }, 20),
    rare([40, 90], [5, 7], {
      start() { weed.visible = true },
      step(t, env) {
        const dir = env.wind >= 0 ? 1 : -1
        const x = dir === 1 ? -u + t * (w + 2 * u) : w + u - t * (w + 2 * u)
        weed.position.set(x, h * 0.86 - Math.abs(Math.sin(t * 14)) * u * 0.35)
        weed.rotation += 0.12 * dir
      },
      end() { weed.visible = false },
    }),
    // low sand streaks carried by the wind
    particles(ctx, front, tex.soft, 26, { tint: 0xc09a70, px: [4, 9], fall: [-0.01, 0.01], sway: 0.05, alpha: [0.08, 0.2], y0: ctx.baseY + u * 0.4, y1: h, windK: 6 }),
  )
}

export const dunesScene: SceneDef = {
  id: 'dunes',
  label: 'Dunas',
  drawBackdrop: drawDunes,
  createAmbient(ctx, layers, tex) {
    const { horizon } = geo(ctx)
    return combine(
      createSky(ctx, layers.back, tex, horizon, 40),
      createDesertLife(ctx, layers.back, layers.front, tex),
    )
  },
}
