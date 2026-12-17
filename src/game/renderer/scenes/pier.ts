import { Container, Graphics, Sprite } from 'pixi.js'
import { combine, createDrifters, createSky, drawMoon, drawStars } from './common'
import { backdrop, bird, blinker, clearZone, clearing, glow, ground, layer, light, rare, rocks, shape, vgrad } from './kit'
import { createGrass } from './common'
import type { Ambient, SceneCtx, SceneDef, Tex } from './types'
import { rand } from '../util'

/** Fishing pier: lighthouse sweeping its beam, moored boats bobbing, a trawler on the horizon, gulls, a harbour cat. */

const geo = (c: SceneCtx) => {
  const horizon = Math.max(c.h * 0.28, c.baseY - 2.3 * c.u)
  const shore = c.baseY - 0.45 * c.u
  return {
    horizon, shore,
    lh: { x: c.w * 0.84, y: horizon - 1.15 * c.u },
    // pier deck: from near-right (x0,y0) toward the vanishing point (x1,y1)
    pier: { x0: c.w * 1.05, y0: shore + 0.2 * c.u, x1: c.w * 0.62, y1: horizon + 0.35 * c.u },
  }
}

const pierAt = (p: ReturnType<typeof geo>['pier'], t: number) => ({ x: p.x0 + (p.x1 - p.x0) * t, y: p.y0 + (p.y1 - p.y0) * t, s: 1 - t * 0.8 })

function drawPier(ctx: SceneCtx): HTMLCanvasElement {
  const { w, h, u } = ctx
  const { horizon, shore, lh, pier } = geo(ctx)
  const { c, g, rnd, sr } = backdrop(ctx, 606)

  vgrad(g, w, 0, horizon, ['#02040b', '#08162a', '#173048', '#2a4a60'], h)
  drawStars(g, rnd, w, horizon * 0.85, 170, 1.3)
  drawMoon(g, w * 0.42, horizon * 0.32, u * 0.8)

  vgrad(g, w, horizon, shore, ['#1a3448', '#0c2232', '#05121c'], shore + u, horizon)
  for (let i = 0; i < 60; i++) {
    const t = Math.pow(rnd(), 1.5)
    g.fillStyle = `rgba(200,225,240,${0.05 + 0.2 * (1 - t) * rnd()})`
    g.fillRect(w * 0.42 + sr(-1, 1) * u * (0.2 + t), horizon + t * (shore - horizon), u * (0.1 + 0.3 * t), 1)
  }

  // harbour town on a far headland (left)
  g.fillStyle = '#0a1622'
  g.beginPath()
  g.moveTo(-5, horizon + 2)
  g.lineTo(-5, horizon - u * 0.35)
  g.bezierCurveTo(w * 0.15, horizon - u * 0.5, w * 0.3, horizon - u * 0.1, w * 0.45, horizon + 2)
  g.fill()
  for (let i = 0; i < 26; i++) {
    const x = sr(0, w * 0.38)
    const y = horizon - sr(0, 0.3) * u * (1 - x / (w * 0.45))
    glow(g, x, y, sr(2, 4), rnd() < 0.8 ? '255,190,110' : '190,220,255', 0.7)
    glow(g, x, horizon + (horizon - y) * 0.8 + 3, sr(2, 4), '255,190,110', 0.15)
  }

  // lighthouse on rocks (right)
  g.fillStyle = '#081420'
  g.beginPath()
  g.moveTo(lh.x - u * 0.9, horizon + 2)
  g.quadraticCurveTo(lh.x - u * 0.3, horizon - u * 0.35, lh.x + u * 0.1, horizon - u * 0.3)
  g.quadraticCurveTo(lh.x + u * 0.6, horizon - u * 0.3, w + 5, horizon + 2)
  g.fill()
  g.fillStyle = '#56606a'
  g.beginPath()
  g.moveTo(lh.x - u * 0.12, horizon - u * 0.28)
  g.lineTo(lh.x - u * 0.07, lh.y + u * 0.08)
  g.lineTo(lh.x + u * 0.07, lh.y + u * 0.08)
  g.lineTo(lh.x + u * 0.12, horizon - u * 0.28)
  g.fill()
  g.fillStyle = 'rgba(150,40,36,0.75)'
  for (const k of [0.3, 0.6]) g.fillRect(lh.x - u * 0.1, horizon - u * 0.28 - (horizon - u * 0.28 - lh.y) * k, u * 0.2, u * 0.08)
  g.fillStyle = '#1a2430'
  g.fillRect(lh.x - u * 0.09, lh.y - u * 0.06, u * 0.18, u * 0.14)
  g.beginPath()
  g.moveTo(lh.x - u * 0.1, lh.y - u * 0.06)
  g.lineTo(lh.x, lh.y - u * 0.17)
  g.lineTo(lh.x + u * 0.1, lh.y - u * 0.06)
  g.fill()

  ground(g, ctx, ['#2a2722', '#1a1814', '#060504'], 'rgba(180,200,220,0.16)', 0.4)
  // pebbles
  for (let i = 0; i < 160; i++) {
    const y = sr(shore + u * 0.3, h)
    const x = sr(0, w)
    if (Math.abs(x - ctx.cx) < u * 2 && y < ctx.baseY + u * 0.9) continue
    const d = (y - shore) / (h - shore)
    g.fillStyle = `rgba(${90 + rnd() * 40},${88 + rnd() * 30},${80 + rnd() * 30},${0.12 + d * 0.15})`
    g.beginPath()
    g.ellipse(x, y, u * 0.04 * (0.5 + d), u * 0.025 * (0.5 + d), 0, 0, Math.PI * 2)
    g.fill()
  }
  clearing(g, ctx, '34,30,26')

  // the pier: deck + posts, receding
  const N = 14
  for (let i = N; i >= 0; i--) {
    const a = pierAt(pier, i / N)
    const half = u * 0.55 * a.s
    g.fillStyle = '#0c0907'
    g.fillRect(a.x - half, a.y, u * 0.05 * a.s, u * 0.6 * a.s)
    g.fillRect(a.x + half - u * 0.05 * a.s, a.y - u * 0.05 * a.s, u * 0.05 * a.s, u * 0.6 * a.s)
  }
  const a0 = pierAt(pier, 0)
  const a1 = pierAt(pier, 1)
  g.fillStyle = '#1a130d'
  g.beginPath()
  g.moveTo(a0.x - u * 0.55, a0.y)
  g.lineTo(a1.x - u * 0.55 * a1.s, a1.y)
  g.lineTo(a1.x + u * 0.55 * a1.s, a1.y - u * 0.05 * a1.s)
  g.lineTo(a0.x + u * 0.55, a0.y - u * 0.05)
  g.fill()
  g.strokeStyle = 'rgba(0,0,0,0.5)'
  g.lineWidth = 1
  for (let i = 1; i < 30; i++) {
    const a = pierAt(pier, Math.pow(i / 30, 0.8))
    g.beginPath()
    g.moveTo(a.x - u * 0.55 * a.s, a.y)
    g.lineTo(a.x + u * 0.55 * a.s, a.y - u * 0.05 * a.s)
    g.stroke()
  }
  // pier lamp posts (glows animated)
  g.strokeStyle = '#0a0806'
  for (const t of [0.15, 0.55, 0.85]) {
    const a = pierAt(pier, t)
    const x = a.x - u * 0.5 * a.s
    g.lineWidth = Math.max(1, u * 0.025 * a.s)
    g.beginPath()
    g.moveTo(x, a.y)
    g.lineTo(x, a.y - u * 0.9 * a.s)
    g.stroke()
  }
  rocks(g, ctx, '#0c0b0a', [[0.06, 1.2, 0.8, 0.42], [0.18, 1.55, 0.4, 0.22]], 'rgba(160,170,180,0.1)')
  // coiled rope + crate on the shore
  g.fillStyle = '#100c08'
  g.fillRect(w * 0.08, ctx.baseY + u * 0.25, u * 0.45, u * 0.35)
  g.strokeStyle = 'rgba(160,130,90,0.25)'
  g.strokeRect(w * 0.08 + 2, ctx.baseY + u * 0.25 + 2, u * 0.45 - 4, u * 0.35 - 4)
  return c
}

function makeBoat(u: number, len: number, color: number): Graphics {
  const g = new Graphics()
  g.poly([-len / 2, -len * 0.1, len / 2, -len * 0.14, len * 0.38, len * 0.06, -len * 0.4, len * 0.06]).fill(color)
  g.rect(-len * 0.1, -len * 0.3, len * 0.25, len * 0.18).fill(color)
  g.moveTo(0, -len * 0.1).lineTo(0, -len * 0.95).stroke({ color, width: Math.max(1, u * 0.012) })
  g.moveTo(0, -len * 0.9).lineTo(len * 0.4, -len * 0.12).stroke({ color, width: 0.8 })
  return g
}

function createHarbour(ctx: SceneCtx, back: Container, front: Container, tex: Tex): Ambient {
  const { u, w } = ctx
  const { horizon, shore, lh, pier } = geo(ctx)
  // lighthouse beam: a long soft streak pivoting at the lamp, foreshortened as it turns
  const lamp = light(back, tex.soft, lh.x, lh.y, u * 0.35, 0xfff2c0, 1)
  const beam = new Sprite(tex.soft)
  beam.anchor.set(0, 0.5)
  beam.blendMode = 'add'
  beam.tint = 0xfff0c8
  beam.position.set(lh.x, lh.y)
  back.addChild(beam)

  const boats = [
    { x: pierAt(pier, 0.45).x - u * 1.1, y: pierAt(pier, 0.45).y + u * 0.1, len: u * 0.7 },
    { x: pierAt(pier, 0.75).x - u * 0.6, y: pierAt(pier, 0.75).y + u * 0.05, len: u * 0.4 },
    { x: w * 0.42, y: horizon + (shore - horizon) * 0.4, len: u * 0.45 },
  ].map((b, i) => {
    const g = makeBoat(u, b.len, 0x070b10)
    g.position.set(b.x, b.y)
    back.addChild(g)
    const lantern = i === 0 ? light(back, tex.soft, b.x + b.len * 0.1, b.y - b.len * 0.25, u * 0.12, 0xffc070, 0.8) : null
    return { g, y: b.y, ph: rand(0, 6), lantern, lx: b.x + b.len * 0.1 }
  })
  const lamps = [0.15, 0.55, 0.85].map((t) => {
    const a = pierAt(pier, t)
    return light(back, tex.soft, a.x - u * 0.5 * a.s, a.y - u * 0.92 * a.s, u * 0.3 * a.s, 0xffc890, 0.9)
  })
  const buoy = light(back, tex.soft, w * 0.55, horizon + (shore - horizon) * 0.2, u * 0.1, 0xff3a2a, 0)
  const buoy2 = light(back, tex.soft, w * 0.3, horizon + (shore - horizon) * 0.3, u * 0.1, 0x3aff6a, 0)

  // trawler on the horizon (deck lights + mast light)
  const trawler = layer(back)
  shape(trawler, (g) => {
    g.rect(-u * 0.25, -u * 0.05, u * 0.5, u * 0.05).fill(0x060a10)
    g.rect(-u * 0.05, -u * 0.14, u * 0.15, u * 0.09).fill(0x060a10)
    g.moveTo(u * 0.15, -u * 0.05).lineTo(u * 0.15, -u * 0.3).stroke({ color: 0x060a10, width: 1 })
  })
  for (const x of [-0.18, -0.08, 0.02, 0.2]) light(trawler, tex.soft, u * x, -u * 0.05, u * 0.07, 0xfff0d0, 0.9)
  light(trawler, tex.soft, u * 0.15, -u * 0.3, u * 0.06, 0x50ff70, 1)
  light(trawler, tex.soft, 0, -u * 0.02, u * 0.6, 0xffd8a0, 0.12, 3)
  trawler.visible = false
  let tdir = 1

  // gulls
  const gulls = [0, 1, 2].map(() => shape(back, () => {}))
  gulls.forEach((g) => (g.visible = false))
  // harbour cat walks the pier, sits, then leaves
  const cat = shape(front, () => {})
  cat.visible = false
  const drawCat = (sitting: boolean, step: number, s: number) => {
    const L = u * 0.28 * s
    cat.clear()
    const col = 0x050403
    if (sitting) {
      cat.ellipse(0, -L * 0.35, L * 0.22, L * 0.35).fill(col)
      cat.circle(L * 0.05, -L * 0.78, L * 0.14).fill(col)
      cat.poly([-L * 0.06, -L * 0.88, -L * 0.02, -L * 1.0, L * 0.04, -L * 0.88]).fill(col)
      cat.poly([L * 0.06, -L * 0.88, L * 0.12, -L * 1.0, L * 0.16, -L * 0.86]).fill(col)
      cat.moveTo(-L * 0.18, -L * 0.05).quadraticCurveTo(-L * 0.5, 0, -L * 0.45, -L * 0.3 + Math.sin(step) * L * 0.05).stroke({ color: col, width: L * 0.06 })
    } else {
      const sw = Math.sin(step) * L * 0.08
      for (const [lx, d] of [[-L * 0.3, sw], [-L * 0.2, -sw], [L * 0.2, -sw], [L * 0.3, sw]] as const) cat.moveTo(lx, -L * 0.3).lineTo(lx + d, 0).stroke({ color: col, width: L * 0.05 })
      cat.ellipse(0, -L * 0.38, L * 0.38, L * 0.13).fill(col)
      cat.circle(L * 0.42, -L * 0.5, L * 0.12).fill(col)
      cat.poly([L * 0.36, -L * 0.58, L * 0.4, -L * 0.72, L * 0.46, -L * 0.6]).fill(col)
      cat.moveTo(-L * 0.36, -L * 0.42).quadraticCurveTo(-L * 0.6, -L * 0.5, -L * 0.62, -L * 0.8).stroke({ color: col, width: L * 0.05 })
    }
  }

  return combine(
    {
      update(env) {
        const a = env.T * 0.7
        const facing = Math.cos(a) // +1 toward the viewer
        beam.scale.set((u * 6 * (0.35 + 0.65 * Math.abs(Math.sin(a)))) / 128, (u * 0.35) / 128)
        beam.rotation = Math.sin(a) > 0 ? Math.PI + 0.06 : -0.06
        beam.alpha = 0.25 + 0.2 * Math.abs(Math.sin(a))
        lamp.alpha = 0.6 + 0.4 * Math.max(0, facing) ** 6
        lamp.scale.set((u * (0.35 + 0.9 * Math.max(0, facing) ** 8)) / 128)
        for (const b of boats) {
          b.g.y = b.y + Math.sin(env.T * 0.9 + b.ph) * u * 0.02
          b.g.rotation = Math.sin(env.T * 0.7 + b.ph) * 0.04
          if (b.lantern) { b.lantern.y = b.g.y - u * 0.18; b.lantern.alpha = 0.7 + 0.2 * Math.sin(env.T * 7) }
        }
        // one lamp flickers like it is about to die
        lamps[1].alpha = Math.sin(env.T * 31) > 0.85 || Math.sin(env.T * 1.3) > 0.97 ? 0.15 : 0.85
      },
    },
    blinker(buoy, 3, 0.5, 0.9, 0.05),
    blinker(buoy2, 4, 0.5, 0.8, 0.05),
    rare([35, 80], [30, 45], {
      start() { tdir = Math.random() < 0.5 ? 1 : -1; trawler.visible = true; trawler.scale.set(tdir * 0.7, 0.7) },
      step(t, env) { trawler.position.set(tdir === 1 ? -u + t * (w + 2 * u) : w + u - t * (w + 2 * u), horizon + u * 0.02 + Math.sin(env.T) * 1) },
      end() { trawler.visible = false },
    }, 10),
    rare([20, 50], [7, 10], {
      start() { gulls.forEach((g) => (g.visible = true)) },
      step(t, env) {
        gulls.forEach((g, i) => {
          g.position.set(-u + t * (w + 2 * u) + i * u * 0.4, horizon * 0.6 + i * u * 0.2 + Math.sin(env.T * 2 + i) * u * 0.1)
          bird(g, u * (0.22 - i * 0.03), 0x0a1018, env.T * 8 + i * 1.5)
        })
      },
      end() { gulls.forEach((g) => (g.visible = false)) },
    }),
    rare([60, 140], [30, 40], {
      start() { cat.visible = true },
      step(t, env) {
        // walks from the end of the pier toward the shore, sits a while, walks back
        const walkIn = Math.min(1, t / 0.3)
        const walkOut = Math.max(0, (t - 0.75) / 0.25)
        const p = t < 0.75 ? 0.9 - 0.65 * walkIn : 0.25 + 0.65 * walkOut
        const a = pierAt(pier, p)
        const sitting = t >= 0.3 && t < 0.75
        cat.position.set(a.x, a.y - u * 0.02 * a.s)
        cat.scale.x = t < 0.75 ? 1 : -1
        drawCat(sitting, env.T * 6, a.s)
      },
      end() { cat.visible = false },
    }),
  )
}

export const pierScene: SceneDef = {
  id: 'pier',
  label: 'Muelle',
  drawBackdrop: drawPier,
  createAmbient(ctx, layers, tex) {
    const { horizon, shore } = geo(ctx)
    const clouds = layer(layers.back)
    return combine(
      createSky(ctx, layers.back, tex, horizon, 20),
      createDrifters(ctx, clouds, tex, 4, { tint: 0x5a7090, alpha: 0.12, yFrom: horizon * 0.2, yStep: horizon * 0.18, wU: 6, hU: 0.8, speed: [4, 9] }),
      createHarbour(ctx, layers.back, layers.back, tex),
      createDrifters(ctx, layers.front, tex, 2, { tint: 0x9ab0c8, alpha: 0.05, yFrom: shore, yStep: ctx.u * 0.6, wU: 8, hU: 1, speed: [3, 6] }),
      createGrass(ctx, layers.front, 24, shore + ctx.u * 1.4, ctx.h + ctx.u * 0.1, [0x1e2418, 0x262c1c], [0.25, 0.45], (x, y) => clearZone(ctx)(x, y) || x > ctx.w * 0.6),
    )
  },
}
