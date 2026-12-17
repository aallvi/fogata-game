import { Container, Graphics } from 'pixi.js'
import { combine, createGrass, createSky, drawMoon, drawStars } from './common'
import { backdrop, bird, clearZone, clearing, glow, ground, light, rare, shape, vgrad, type G } from './kit'
import type { Ambient, SceneCtx, SceneDef, Tex } from './types'
import { rand } from '../util'

/** Temple ruins under a full moon: moths around the fire, an owl on a column, spirit lights, a constellation that draws itself. */

const geo = (c: SceneCtx) => {
  const horizon = Math.max(c.h * 0.4, c.baseY - 1.7 * c.u)
  const cols = [
    { x: c.w * 0.12, top: horizon - 2.6 * c.u, r: 0.2, broken: false },
    { x: c.w * 0.3, top: horizon - 1.7 * c.u, r: 0.18, broken: true },
    { x: c.w * 0.72, top: horizon - 2.5 * c.u, r: 0.18, broken: false },
    { x: c.w * 0.9, top: horizon - 1.2 * c.u, r: 0.2, broken: true },
  ]
  return { horizon, cols, moon: { x: c.w * 0.5, y: horizon - 2.2 * c.u } }
}

function column(g: G, x: number, top: number, bottom: number, r: number, broken: boolean, u: number, rnd: () => number) {
  const R = r * u
  const body = g.createLinearGradient(x - R, 0, x + R, 0)
  body.addColorStop(0, '#6a6a74')
  body.addColorStop(0.35, '#4a4a54')
  body.addColorStop(1, '#16161c')
  g.fillStyle = body
  if (broken) {
    g.beginPath()
    g.moveTo(x - R, bottom)
    g.lineTo(x - R, top + R * 0.6)
    g.lineTo(x - R * 0.4, top + R * 0.1)
    g.lineTo(x + R * 0.1, top + R * 0.7)
    g.lineTo(x + R * 0.5, top)
    g.lineTo(x + R, top + R * 0.4)
    g.lineTo(x + R, bottom)
    g.fill()
  } else {
    g.fillRect(x - R, top, R * 2, bottom - top)
    g.fillStyle = '#3a3a44'
    g.fillRect(x - R * 1.5, top - R * 0.5, R * 3, R * 0.5)
    g.fillRect(x - R * 1.3, top, R * 2.6, R * 0.25)
  }
  g.strokeStyle = 'rgba(0,0,0,0.25)'
  g.lineWidth = 1
  for (let k = -2; k <= 2; k++) {
    g.beginPath()
    g.moveTo(x + k * R * 0.4, top + R)
    g.lineTo(x + k * R * 0.4, bottom)
    g.stroke()
  }
  g.fillStyle = '#2a2a30'
  g.fillRect(x - R * 1.4, bottom - R * 0.4, R * 2.8, R * 0.4)
  // vines
  g.strokeStyle = '#0e1e12'
  g.lineWidth = 1.5
  g.beginPath()
  let vy = top + R * 2
  g.moveTo(x - R, vy)
  while (vy < bottom) {
    vy += R * 0.8
    g.quadraticCurveTo(x + (rnd() - 0.3) * R * 2, vy - R * 0.4, x + (rnd() - 0.5) * R * 1.6, vy)
  }
  g.stroke()
  g.fillStyle = '#12261a'
  for (let i = 0; i < 10; i++) {
    g.beginPath()
    g.ellipse(x + (rnd() - 0.5) * R * 2, top + R * 2 + rnd() * (bottom - top - R * 2), R * 0.18, R * 0.1, rnd() * 3, 0, Math.PI * 2)
    g.fill()
  }
}

function drawRuins(ctx: SceneCtx): HTMLCanvasElement {
  const { w, h, u } = ctx
  const { horizon, cols, moon } = geo(ctx)
  const { c, g, rnd, sr } = backdrop(ctx, 1717)

  vgrad(g, w, 0, horizon, ['#03050e', '#0a1430', '#1e2c50', '#36466a'], h)
  drawStars(g, rnd, w, horizon * 0.9, 170, 1.3)
  glow(g, moon.x, moon.y, u * 3.5, '200,215,255', 0.22)
  drawMoon(g, moon.x, moon.y, u * 1.6, 'rgba(210,225,255,0.4)')
  // distant jungle hills
  g.fillStyle = '#0c1424'
  g.beginPath()
  g.moveTo(0, horizon)
  for (let x = 0; x <= w + 8; x += 8) g.lineTo(x, horizon - u * (0.3 + 0.15 * Math.sin(x * 0.01) + 0.08 * Math.sin(x * 0.033)))
  g.lineTo(w, horizon + u)
  g.lineTo(0, horizon + u)
  g.fill()
  // stepped temple on the far hill
  for (let i = 0; i < 5; i++) {
    g.fillStyle = i % 2 ? '#121a2c' : '#141e30'
    const tw = u * (1.6 - i * 0.28)
    g.fillRect(w * 0.5 - tw / 2, horizon - u * (0.35 + i * 0.16), tw, u * 0.17)
  }

  vgrad(g, w, horizon, h, ['#1a2028', '#12161c', '#050608'], h, horizon)
  // broken arch between the two right columns' gap (left side)
  g.strokeStyle = '#3a3a44'
  g.lineWidth = u * 0.25
  g.beginPath()
  g.arc(w * 0.21, horizon - u * 1.6, w * 0.09, Math.PI, Math.PI * 1.7)
  g.stroke()
  for (const cl of cols) column(g, cl.x, cl.top, horizon + u * 0.4, cl.r, cl.broken, u, rnd)
  // a lintel still lying across two columns
  g.fillStyle = '#4a4a54'
  g.fillRect(cols[2].x - u * 0.3, cols[2].top - u * 0.32, u * 1.2, u * 0.2)
  ground(g, ctx, ['#2a3028', '#181c18', '#050605'], 'rgba(200,215,255,0.2)', 0.45)
  // flagstones
  g.strokeStyle = 'rgba(0,0,0,0.3)'
  g.lineWidth = 1
  for (let row = 0; row < 8; row++) {
    const y = ctx.baseY - u * 0.2 + row * row * u * 0.06
    g.beginPath()
    g.moveTo(0, y)
    g.lineTo(w, y)
    g.stroke()
    for (let x = sr(0, u); x < w; x += u * (0.6 + row * 0.15)) {
      g.beginPath()
      g.moveTo(x, y)
      g.lineTo(x, y + u * 0.06 * (2 * row + 1))
      g.stroke()
    }
  }
  clearing(g, ctx, '34,34,30')
  // fallen column drum + statue head half buried
  g.fillStyle = '#3a3a42'
  g.beginPath()
  g.ellipse(w * 0.84, ctx.baseY + u * 1.3, u * 0.5, u * 0.22, -0.2, 0, Math.PI * 2)
  g.fill()
  g.fillStyle = '#26262c'
  g.fillRect(w * 0.84 - u * 0.5, ctx.baseY + u * 1.3, u * 1, u * 0.3)
  const hx = w * 0.13, hy = ctx.baseY + u * 1.4
  g.fillStyle = '#4a4a52'
  g.beginPath()
  g.ellipse(hx, hy, u * 0.4, u * 0.45, 0.2, Math.PI * 1.05, Math.PI * 2.05)
  g.fill()
  g.fillStyle = 'rgba(0,0,0,0.4)'
  g.fillRect(hx - u * 0.2, hy - u * 0.25, u * 0.1, u * 0.03)
  g.fillRect(hx + u * 0.05, hy - u * 0.25, u * 0.1, u * 0.03)
  g.fillRect(hx - u * 0.04, hy - u * 0.2, u * 0.05, u * 0.12)
  return c
}

/** Constellation of a fox that draws itself line by line, then fades. */
const FOX: [number, number][] = [[0, 0], [0.12, -0.18], [0.2, -0.05], [0.32, -0.12], [0.55, -0.1], [0.75, 0.05], [0.95, -0.05], [0.7, 0.2], [0.3, 0.18]]

function createRuinLife(ctx: SceneCtx, back: Container, front: Container, tex: Tex): Ambient {
  const { u, w } = ctx
  const { horizon, cols } = geo(ctx)
  // moths orbiting the fire
  const moths = Array.from({ length: 7 }, () => ({ s: light(front, tex.soft, 0, 0, u * 0.08, 0xfff0d0, 0.7), r: rand(0.6, 1.4) * u, sp: rand(1.2, 2.6) * (Math.random() < 0.5 ? -1 : 1), ph: rand(0, 6), h: rand(1.3, 2.6) }))
  // owl perched on the tall right column
  const owlEyes = [light(back, tex.soft, cols[2].x - u * 0.05, cols[2].top - u * 0.48, u * 0.07, 0xffd040, 0), light(back, tex.soft, cols[2].x + u * 0.05, cols[2].top - u * 0.48, u * 0.07, 0xffd040, 0)]
  const owl = shape(back, (g) => {
    g.ellipse(0, -u * 0.18, u * 0.12, u * 0.18).fill(0x0a0c14)
    g.circle(0, -u * 0.4, u * 0.1).fill(0x0a0c14)
    g.poly([-u * 0.09, -u * 0.46, -u * 0.06, -u * 0.56, -u * 0.02, -u * 0.47]).fill(0x0a0c14)
    g.poly([u * 0.09, -u * 0.46, u * 0.06, -u * 0.56, u * 0.02, -u * 0.47]).fill(0x0a0c14)
  }, cols[2].x, cols[2].top - u * 0.08)
  const flyer = shape(back, () => {})
  flyer.visible = false
  // spirit lights drifting between columns
  const spirits = Array.from({ length: 3 }, () => ({ s: light(back, tex.soft, 0, 0, u * 0.3, 0xb8d8ff, 0), c: light(back, tex.soft, 0, 0, u * 0.08, 0xffffff, 0), ph: rand(0, 6) }))
  // constellation
  const cons = new Graphics()
  back.addChild(cons)
  const stars = FOX.map(() => light(back, tex.soft, 0, 0, u * 0.12, 0xd8e8ff, 0))
  let cx0 = 0, cy0 = 0

  return combine(
    {
      update(env) {
        for (const m of moths) {
          const a = env.T * m.sp + m.ph
          m.s.position.set(ctx.cx + Math.cos(a) * m.r + Math.sin(env.T * 7 + m.ph) * u * 0.05, ctx.baseY - u * m.h + Math.sin(a * 1.7) * u * 0.3)
          m.s.alpha = 0.35 + 0.5 * Math.min(1, env.k) * (0.5 + 0.5 * Math.sin(env.T * 13 + m.ph))
        }
        const blink = (env.T % 4) < 0.15 ? 0 : 0.9
        for (const e of owlEyes) e.alpha = owl.visible ? blink : 0
      },
    },
    rare([70, 160], [6, 7], {
      start() { owl.visible = false; flyer.visible = true },
      step(t, env) {
        flyer.position.set(cols[2].x + t * w * 0.6, cols[2].top - u * 0.3 - Math.sin(t * Math.PI) * u * 0.8 - t * u)
        bird(flyer, u * 0.55, 0x0a0c14, env.T * 6)
      },
      end() { flyer.visible = false },
    }, 40),
    rare([90, 160], [30, 40], { step() {}, end() { owl.visible = true } }, 120),
    rare([30, 70], [14, 20], {
      step(t, env) {
        spirits.forEach((sp, i) => {
          const x = w * (0.2 + i * 0.3) + Math.sin(env.T * 0.5 + sp.ph) * u * 0.8
          const y = horizon - u * (0.2 + 0.4 * (0.5 + 0.5 * Math.sin(env.T * 0.7 + sp.ph)))
          const a = Math.min(1, t * 4, (1 - t) * 4) * (0.6 + 0.4 * Math.sin(env.T * 3 + i))
          sp.s.position.set(x, y)
          sp.c.position.set(x, y)
          sp.s.alpha = a * 0.5
          sp.c.alpha = a * 0.8
        })
      },
      end() { for (const sp of spirits) sp.s.alpha = sp.c.alpha = 0 },
    }, 12),
    rare([60, 140], [10, 12], {
      start() { cx0 = rand(0.1, 0.45) * w; cy0 = rand(0.12, 0.3) * horizon },
      step(t) {
        const S = u * 2.4
        const n = FOX.length
        const shown = Math.min(n, Math.floor(t / 0.5 * n) + 1)
        const fade = t < 0.75 ? 1 : (1 - t) / 0.25
        cons.clear()
        FOX.forEach(([x, y], i) => {
          stars[i].position.set(cx0 + x * S, cy0 + y * S)
          stars[i].alpha = i < shown ? 0.9 * fade : 0
        })
        cons.moveTo(cx0 + FOX[0][0] * S, cy0 + FOX[0][1] * S)
        for (let i = 1; i < shown; i++) cons.lineTo(cx0 + FOX[i][0] * S, cy0 + FOX[i][1] * S)
        if (shown === n) cons.lineTo(cx0 + FOX[0][0] * S, cy0 + FOX[0][1] * S)
        cons.stroke({ color: 0xbcd4ff, width: 1, alpha: 0.5 * fade })
      },
      end() { cons.clear(); for (const s of stars) s.alpha = 0 },
    }, 25),
  )
}

export const ruinsScene: SceneDef = {
  id: 'ruins',
  label: 'Ruinas',
  drawBackdrop: drawRuins,
  createAmbient(ctx, layers, tex) {
    const { horizon } = geo(ctx)
    return combine(
      createSky(ctx, layers.back, tex, horizon, 26),
      createRuinLife(ctx, layers.back, layers.front, tex),
      createGrass(ctx, layers.front, 55, ctx.baseY + ctx.u * 0.9, ctx.h + ctx.u * 0.1, [0x1a2a1c, 0x223424, 0x14201a], [0.25, 0.5], clearZone(ctx)),
    )
  },
}
