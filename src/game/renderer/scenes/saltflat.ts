import { Container, Graphics } from 'pixi.js'
import { combine, createSky, drawMilkyWay, drawStars } from './common'
import { backdrop, clearing, light, quadruped, rare, shape, vgrad } from './kit'
import type { Ambient, SceneCtx, SceneDef, Tex } from './types'
import { makeCanvas, rand, seeded } from '../util'

/** Flooded salt flat: the whole sky mirrored at your feet; vicuñas and a far 4x4 crossing, each with its reflection. */

const geo = (c: SceneCtx) => {
  const horizon = Math.max(c.h * 0.4, c.baseY - 1.7 * c.u)
  const crust = c.baseY - 0.35 * c.u // where the wet mirror ends and dry salt starts
  return { horizon, crust }
}

function drawSalt(ctx: SceneCtx): HTMLCanvasElement {
  const { w, h, u, cx } = ctx
  const { horizon, crust } = geo(ctx)
  const { c, g, sr } = backdrop(ctx, 1515)

  // sky on its own canvas so it can be mirrored
  const sky = makeCanvas(w * ctx.dpr, horizon * ctx.dpr)
  const s = sky.getContext('2d')!
  s.scale(ctx.dpr, ctx.dpr)
  const r2 = seeded(77)
  vgrad(s, w, 0, horizon, ['#010208', '#060a1e', '#14183a', '#2a2448'], horizon)
  drawStars(s, r2, w, horizon, 420, 1.4)
  drawMilkyWay(s, r2, w * 0.5, horizon * 0.5, -1.25, Math.hypot(w, horizon) * 1.2, u * 1.4, 1.1)
  // andean volcano silhouettes with snow tips
  const peak = (px: number, ph: number, pw: number) => {
    s.fillStyle = '#0c0e1c'
    s.beginPath()
    s.moveTo(px - pw, horizon)
    s.lineTo(px - pw * 0.12, horizon - ph)
    s.lineTo(px + pw * 0.1, horizon - ph)
    s.lineTo(px + pw, horizon)
    s.fill()
    s.fillStyle = 'rgba(200,205,230,0.5)'
    s.beginPath()
    s.moveTo(px - pw * 0.12, horizon - ph)
    s.lineTo(px + pw * 0.1, horizon - ph)
    s.lineTo(px + pw * 0.3, horizon - ph * 0.7)
    s.lineTo(px - pw * 0.3, horizon - ph * 0.72)
    s.fill()
  }
  peak(w * 0.18, u * 0.55, u * 1.2)
  peak(w * 0.38, u * 0.35, u * 0.8)
  peak(w * 0.8, u * 0.7, u * 1.4)
  s.fillStyle = '#0a0c18'
  s.fillRect(0, horizon - u * 0.06, w, u * 0.06)

  g.drawImage(sky, 0, 0, w, horizon)
  // mirror
  g.save()
  g.translate(0, horizon * 2)
  g.scale(1, -1)
  g.globalAlpha = 0.85
  g.drawImage(sky, 0, 0, w, horizon)
  g.restore()
  // darken + tint the reflection toward the viewer
  const tint = g.createLinearGradient(0, horizon, 0, crust)
  tint.addColorStop(0, 'rgba(20,30,60,0.1)')
  tint.addColorStop(1, 'rgba(10,14,30,0.45)')
  g.fillStyle = tint
  g.fillRect(0, horizon, w, crust - horizon)
  g.fillStyle = 'rgba(200,210,240,0.25)'
  g.fillRect(0, horizon, w, 1)

  // dry salt crust: pale hexagonal plates with raised edges
  const crustPath = () => {
    g.beginPath()
    g.moveTo(0, crust + u * 0.3)
    g.quadraticCurveTo(cx, crust - u * 0.2, w, crust + u * 0.3)
    g.lineTo(w, h)
    g.lineTo(0, h)
    g.closePath()
  }
  crustPath()
  const cg = g.createLinearGradient(0, crust, 0, h)
  cg.addColorStop(0, '#5a5a6e')
  cg.addColorStop(0.4, '#3a3a4a')
  cg.addColorStop(1, '#101016')
  g.fillStyle = cg
  g.fill()
  g.save()
  crustPath()
  g.clip()
  g.strokeStyle = 'rgba(230,230,245,0.12)'
  g.lineWidth = 1.2
  for (let row = 0; row < 14; row++) {
    const t = row / 14
    const y = crust + Math.pow(t, 1.5) * (h - crust)
    const cell = u * (0.25 + t * 1.2)
    for (let x = -cell + (row % 2) * cell * 0.5; x < w + cell; x += cell) {
      const jx = sr(-0.15, 0.15) * cell
      g.beginPath()
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * Math.PI * 2
        const px = x + jx + Math.cos(a) * cell * 0.5
        const py = y + Math.sin(a) * cell * 0.5 * (0.25 + t * 0.3)
        if (k === 0) g.moveTo(px, py)
        else g.lineTo(px, py)
      }
      g.closePath()
      g.stroke()
    }
  }
  g.restore()
  clearing(g, ctx, '40,40,50', 2.8)
  return c
}

function createSaltLife(ctx: SceneCtx, back: Container, tex: Tex): Ambient {
  const { u, w } = ctx
  const { horizon } = geo(ctx)
  const mirror = () => {
    const m = new Graphics()
    m.scale.y = -1
    m.alpha = 0.55
    back.addChild(m)
    return m
  }
  // vicuñas: three slender camelids walking along the horizon, mirrored
  const herd = [0, 1, 2].map(() => {
    const g = new Graphics()
    back.addChild(g)
    return { g, m: mirror(), ph: rand(0, 6) }
  })
  for (const h of herd) h.g.visible = h.m.visible = false
  let hdir = 1

  // 4x4 far away: headlights + reflection
  const car = new Container()
  back.addChild(car)
  light(car, tex.soft, 0, -u * 0.04, u * 0.12, 0xfff0d0, 1)
  light(car, tex.soft, u * 0.6, -u * 0.04, u * 0.12, 0xfff0d0, 0.25, 8)
  const refl = light(car, tex.soft, 0, u * 0.08, u * 0.1, 0xfff0d0, 0.4, 0.6)
  refl.scale.y *= 3
  car.visible = false
  let cdir = 1

  // gentle shimmer lines on the water
  const glints = Array.from({ length: 16 }, () => {
    const s = light(back, tex.soft, rand(0, w), rand(horizon + u * 0.1, geo(ctx).crust), u * 0.3, 0xc0d0ff, 0, 6)
    s.scale.y = (u * 0.02) / 128
    return { s, ph: rand(0, 6), sp: rand(0.3, 0.8) }
  })

  return combine(
    { update(env) { for (const gl of glints) gl.s.alpha = 0.25 * Math.max(0, Math.sin(env.T * gl.sp + gl.ph)) ** 4 } },
    rare([50, 120], [30, 40], {
      start() { hdir = Math.random() < 0.5 ? 1 : -1; for (const h of herd) h.g.visible = h.m.visible = true },
      step(t, env) {
        herd.forEach((h, i) => {
          const x = hdir === 1 ? -u + t * (w + 2 * u) - i * u * 0.5 : w + u - t * (w + 2 * u) + i * u * 0.5
          const graze = Math.sin(env.T * 0.4 + h.ph) > 0.6
          for (const g of [h.g, h.m]) {
            g.position.set(x, horizon)
            g.scale.x = hdir
            quadruped(g, u * 0.24, u * 0.3, 0x0a0a14, graze ? 0 : env.T * 6 + h.ph, { neck: graze ? -0.2 : 0.6, ears: true })
          }
          h.m.scale.y = -1
        })
      },
      end() { for (const h of herd) h.g.visible = h.m.visible = false },
    }, 10),
    rare([40, 90], [18, 24], {
      start() { cdir = Math.random() < 0.5 ? 1 : -1; car.visible = true; car.scale.x = cdir },
      step(t) { car.position.set(cdir === 1 ? -u + t * (w + 2 * u) : w + u - t * (w + 2 * u), horizon - 1) },
      end() { car.visible = false },
    }, 30),
  )
}

export const saltflatScene: SceneDef = {
  id: 'saltflat',
  label: 'Salar',
  drawBackdrop: drawSalt,
  createAmbient(ctx, layers, tex) {
    const { horizon, crust } = geo(ctx)
    // the sky ambience twice: once up, once mirrored under the horizon (masked to the water)
    const up = new Container()
    const down = new Container()
    down.scale.y = -1
    down.y = horizon * 2
    down.alpha = 0.7
    layers.back.addChild(up, down)
    down.mask = shape(layers.back, (g) => g.rect(0, horizon, ctx.w, crust - horizon).fill(0xffffff))
    return combine(
      createSky(ctx, up, tex, horizon, 34),
      createSky(ctx, down, tex, horizon, 34),
      createSaltLife(ctx, layers.back, tex),
    )
  },
}
