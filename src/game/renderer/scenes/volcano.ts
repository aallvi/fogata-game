import { Container, Graphics } from 'pixi.js'
import { combine, createDrifters, createSky, drawStars } from './common'
import { backdrop, clearing, glow, ground, layer, light, particles, rare, rocks, vgrad } from './kit'
import type { Ambient, SceneCtx, SceneDef, Tex } from './types'
import { rand } from '../util'

/** Slope of a volcano: glowing crater and lava rivers, ash falling, eruptions throwing lava bombs, lightning in the plume. */

const geo = (c: SceneCtx) => {
  const horizon = Math.max(c.h * 0.4, c.baseY - 1.8 * c.u)
  const crater = { x: c.w * 0.62, y: horizon - 1.9 * c.u, rw: 0.35 * c.u }
  return { horizon, crater }
}

function drawVolcano(ctx: SceneCtx): HTMLCanvasElement {
  const { w, h, u } = ctx
  const { horizon, crater } = geo(ctx)
  const { c, g, rnd, sr } = backdrop(ctx, 1616)

  vgrad(g, w, 0, horizon, ['#060306', '#1a0a10', '#4a1a14', '#7a3018'], h)
  drawStars(g, rnd, w, horizon * 0.45, 60, 1)
  // plume of ash lit from below
  for (let i = 0; i < 40; i++) {
    const t = i / 40
    const x = crater.x - t * u * 1.8 + Math.sin(t * 6) * u * 0.3
    const y = crater.y - t * horizon * 0.7
    const r = u * (0.4 + t * 1.6)
    const pl = g.createRadialGradient(x, y, 0, x, y, r)
    pl.addColorStop(0, `rgba(${Math.round(90 - t * 60)},${Math.round(40 - t * 20)},${Math.round(36 - t * 10)},${0.35 - t * 0.2})`)
    pl.addColorStop(1, 'rgba(20,10,10,0)')
    g.fillStyle = pl
    g.fillRect(x - r, y - r, r * 2, r * 2)
  }
  glow(g, crater.x, crater.y, u * 2.5, '255,90,30', 0.35)

  // the volcano cone
  g.beginPath()
  g.moveTo(crater.x - u * 3.2, horizon + u * 0.3)
  g.quadraticCurveTo(crater.x - u * 1.2, crater.y + u * 0.6, crater.x - crater.rw, crater.y)
  g.lineTo(crater.x + crater.rw, crater.y)
  g.quadraticCurveTo(crater.x + u * 1.3, crater.y + u * 0.6, crater.x + u * 3.4, horizon + u * 0.3)
  g.closePath()
  const cone = g.createLinearGradient(0, crater.y, 0, horizon)
  cone.addColorStop(0, '#2a1210')
  cone.addColorStop(1, '#120808')
  g.fillStyle = cone
  g.fill()
  // lava rivers (static base; animated glow on top)
  g.lineCap = 'round'
  for (const [dx, bend] of [[-0.6, -0.6], [0.4, 0.5], [0.05, 0.15]]) {
    g.strokeStyle = 'rgba(255,110,30,0.75)'
    g.lineWidth = Math.max(1.5, u * 0.04)
    g.beginPath()
    g.moveTo(crater.x + dx * crater.rw, crater.y + 2)
    g.quadraticCurveTo(crater.x + bend * u, crater.y + (horizon - crater.y) * 0.5, crater.x + dx * u * 2.4, horizon + u * 0.2)
    g.stroke()
    g.strokeStyle = 'rgba(255,200,90,0.6)'
    g.lineWidth = 1
    g.stroke()
  }
  g.fillStyle = '#ffb040'
  g.beginPath()
  g.ellipse(crater.x, crater.y + 1, crater.rw, u * 0.05, 0, 0, Math.PI * 2)
  g.fill()

  // nearer black lava field
  vgrad(g, w, horizon, h, ['#1a0c0a', '#120808', '#050303'], h, horizon + u * 0.25)
  for (let i = 0; i < 40; i++) {
    const y = sr(horizon + u * 0.3, ctx.baseY)
    const x = sr(0, w)
    g.strokeStyle = `rgba(255,${Math.round(sr(60, 120))},20,${sr(0.06, 0.2)})`
    g.lineWidth = 1
    g.beginPath()
    g.moveTo(x, y)
    g.lineTo(x + sr(-1, 1) * u * 0.3, y + sr(0, 0.08) * u)
    g.stroke()
  }
  ground(g, ctx, ['#2a1812', '#160c0a', '#040202'], 'rgba(255,120,60,0.3)', 0.45)
  clearing(g, ctx, '30,20,18')
  rocks(g, ctx, '#0c0606', [[0.08, 1.2, 0.9, 0.45], [0.2, 1.6, 0.45, 0.25], [0.9, 1.0, 0.7, 0.4], [0.84, 1.7, 0.6, 0.3]])
  // charred dead tree
  const tx = w * 0.1, ty = ctx.baseY + u * 0.6
  g.strokeStyle = '#070404'
  g.lineWidth = u * 0.06
  g.beginPath()
  g.moveTo(tx, ty)
  g.lineTo(tx + u * 0.05, ty - u * 1.6)
  g.moveTo(tx + u * 0.03, ty - u * 1.0)
  g.lineTo(tx + u * 0.4, ty - u * 1.4)
  g.moveTo(tx + u * 0.04, ty - u * 1.3)
  g.lineTo(tx - u * 0.3, ty - u * 1.7)
  g.stroke()
  return c
}

function createVolcanoLife(ctx: SceneCtx, back: Container, tex: Tex): Ambient {
  const { u } = ctx
  const { crater, horizon } = geo(ctx)
  const craterGlow = light(back, tex.soft, crater.x, crater.y, u * 2, 0xff6a20, 0.5)
  const sky = light(back, tex.soft, crater.x, crater.y - u, u * 6, 0xff4010, 0.12)
  // pulses travelling down the lava rivers
  const flows = [[-0.6, -0.6], [0.4, 0.5], [0.05, 0.15]].map(([dx, bend]) => ({
    dots: Array.from({ length: 5 }, (_, i) => ({ s: light(back, tex.soft, 0, 0, u * 0.18, 0xffc060, 0.6), t: i / 5 })),
    p0: { x: crater.x + dx * crater.rw, y: crater.y },
    p1: { x: crater.x + bend * u, y: crater.y + (horizon - crater.y) * 0.5 },
    p2: { x: crater.x + dx * u * 2.4, y: horizon + u * 0.2 },
  }))
  // eruption: lava bombs flying in arcs
  const bombs = Array.from({ length: 16 }, () => ({ s: light(back, tex.soft, 0, 0, u * 0.14, 0xffa040, 0), vx: 0, vy: 0, x: 0, y: 0 }))
  // lightning inside the plume
  const flash = light(back, tex.soft, crater.x - u, crater.y - u * 1.6, u * 3, 0xc0c8ff, 0)
  let boltLines: { x: number; y: number }[] = []
  const boltGraphics = new Graphics()
  back.addChild(boltGraphics)

  return combine(
    {
      update(env) {
        const breathe = 0.5 + 0.12 * Math.sin(env.T * 0.9) + 0.06 * Math.sin(env.T * 3.7)
        craterGlow.alpha = breathe
        sky.alpha = 0.1 + 0.04 * Math.sin(env.T * 0.9)
        for (const f of flows) {
          for (const d of f.dots) {
            d.t = (d.t + env.dt * 0.04) % 1
            const t = d.t, a = (1 - t) * (1 - t), b = 2 * (1 - t) * t, c2 = t * t
            d.s.position.set(a * f.p0.x + b * f.p1.x + c2 * f.p2.x, a * f.p0.y + b * f.p1.y + c2 * f.p2.y)
            d.s.alpha = 0.5 * Math.sin(Math.PI * t)
          }
        }
      },
    },
    rare([25, 60], [4, 4.5], {
      start() {
        for (const b of bombs) { b.x = crater.x + rand(-1, 1) * crater.rw; b.y = crater.y; b.vx = rand(-1.2, 1.2) * u; b.vy = -rand(1.6, 2.8) * u }
      },
      step(t, _env, dt) {
        craterGlow.alpha = 0.9
        sky.alpha = 0.25 * (1 - t)
        for (const b of bombs) {
          b.vy += u * 1.6 * dt
          b.x += b.vx * dt
          b.y += b.vy * dt
          b.s.position.set(b.x, b.y)
          b.s.alpha = b.y < horizon + u * 0.2 ? 0.95 * (1 - t * 0.6) : 0
        }
      },
      end() { for (const b of bombs) b.s.alpha = 0 },
    }, 6),
    rare([35, 80], [0.6, 0.6], {
      start() {
        boltLines = []
        let x = crater.x - u * rand(0.4, 1.6), y = crater.y - u * rand(1.8, 2.6)
        for (let i = 0; i < 7; i++) { boltLines.push({ x, y }); x += rand(-0.25, 0.25) * u; y += rand(0.12, 0.25) * u }
      },
      step(t) {
        const on = t < 0.15 || (t > 0.3 && t < 0.4)
        flash.alpha = on ? 0.45 : 0
        boltGraphics.clear()
        if (!on) return
        boltGraphics.moveTo(boltLines[0].x, boltLines[0].y)
        for (const p of boltLines) boltGraphics.lineTo(p.x, p.y)
        boltGraphics.stroke({ color: 0xe8ecff, width: 1.5, alpha: 0.9 })
      },
      end() { flash.alpha = 0; boltGraphics.clear() },
    }),
  )
}

export const volcanoScene: SceneDef = {
  id: 'volcano',
  label: 'Volcán',
  drawBackdrop: drawVolcano,
  createAmbient(ctx, layers, tex) {
    const { horizon } = geo(ctx)
    const smoke = layer(layers.back)
    return combine(
      createSky(ctx, layers.back, tex, horizon * 0.45, 10),
      createDrifters(ctx, smoke, tex, 4, { tint: 0x4a2a24, alpha: 0.18, yFrom: horizon * 0.15, yStep: horizon * 0.15, wU: 7, hU: 1.1, speed: [3, 7] }),
      createVolcanoLife(ctx, layers.back, tex),
      particles(ctx, layers.front, tex.soft, 45, { tint: [0x6a5a58, 0x8a7a74, 0x4a3a38], px: [3, 7], fall: [0.12, 0.3], sway: 0.25, alpha: [0.3, 0.6] }),
      particles(ctx, layers.front, tex.soft, 10, { tint: 0xff8a30, px: [4, 7], fall: [-0.3, -0.15], sway: 0.3, alpha: [0.4, 0.8], add: true, twinkle: 0.6, y0: ctx.baseY - ctx.u * 3, y1: ctx.h }),
    )
  },
}
