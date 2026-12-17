import { combine, createFireflies, createGrass, createSky, drawMoon, drawStars } from './common'
import { backdrop, clearZone, clearing, glow, ground, layer, light, pine, quadruped, rare, rocks, shape, vgrad } from './kit'
import type { Ambient, SceneCtx, SceneDef, Tex } from './types'
import type { Container } from 'pixi.js'
import { rand } from '../util'

/** Mountain lake: far shore with a cabin, mirror water, rowboat, jumping fish, a deer that comes to drink. */

const geo = (c: SceneCtx) => {
  const horizon = Math.max(c.h * 0.27, c.baseY - 2.3 * c.u)
  const shore = c.baseY - 0.5 * c.u
  return { horizon, shore, mx: c.w * 0.72, my: Math.max(c.u * 0.8, horizon * 0.32), cabin: { x: c.w * 0.24, y: horizon } }
}

function drawLake(ctx: SceneCtx): HTMLCanvasElement {
  const { w, h, u } = ctx
  const { horizon, shore, mx, my, cabin } = geo(ctx)
  const { c, g, rnd, sr } = backdrop(ctx, 404)
  const fu = Math.min(u, h / 12)

  vgrad(g, w, 0, horizon, ['#02050d', '#0a1a30', '#1a3550', '#2c4a5e'], h)
  drawStars(g, rnd, w, horizon * 0.9, 190, 1.3)
  drawMoon(g, mx, my, u * 0.85)

  // far mountains
  g.fillStyle = '#101f30'
  g.beginPath()
  g.moveTo(0, horizon)
  for (let x = 0; x <= w + 8; x += 8) g.lineTo(x, horizon - u * (0.7 + 0.5 * Math.sin(x * 0.005 + 2) + 0.2 * Math.sin(x * 0.017)))
  g.lineTo(w, horizon)
  g.fill()

  // water + mirrored sky
  vgrad(g, w, horizon, shore, ['#24405a', '#122a40', '#081826'], shore + u, horizon)
  // mirrored moon (stretched, soft)
  g.save()
  g.translate(mx, horizon + (horizon - my) * 0.55)
  g.scale(0.7, 1.8)
  glow(g, 0, 0, u * 0.6, '220,235,240', 0.5)
  g.restore()
  for (let i = 0; i < 70; i++) {
    const t = Math.pow(rnd(), 1.3)
    const y = horizon + t * (shore - horizon)
    g.fillStyle = `rgba(210,230,240,${0.08 + 0.35 * (1 - t) * rnd()})`
    g.fillRect(mx + sr(-1, 1) * u * (0.2 + 0.8 * t), y, u * (0.08 + 0.3 * t), Math.max(1, u * 0.01))
  }

  // far shore pines + their reflection
  const trees: [number, number][] = []
  for (let x = -u * 0.2; x < w + u * 0.2; x += sr(0.1, 0.24) * u) trees.push([x, fu * sr(0.5, 1.2)])
  for (const [x, th] of trees) pine(g, x, horizon + u * 0.04, th, '#12261f', '#0a1712', rnd, 0.24)
  g.save()
  g.globalAlpha = 0.35
  g.translate(0, 2 * horizon + u * 0.08)
  g.scale(1, -0.8)
  for (const [x, th] of trees) pine(g, x, horizon + u * 0.04, th, '#0c1c1a', '#081412', rnd, 0.24)
  g.restore()

  // cabin on the far shore (window light is animated)
  g.fillStyle = '#0a1410'
  const cw = u * 0.34
  g.fillRect(cabin.x - cw / 2, cabin.y - u * 0.2, cw, u * 0.2)
  g.beginPath()
  g.moveTo(cabin.x - cw * 0.62, cabin.y - u * 0.2)
  g.lineTo(cabin.x, cabin.y - u * 0.38)
  g.lineTo(cabin.x + cw * 0.62, cabin.y - u * 0.2)
  g.fill()
  g.fillRect(cabin.x + cw * 0.2, cabin.y - u * 0.42, u * 0.04, u * 0.12)

  // mist on the water
  const mist = g.createLinearGradient(0, horizon - u * 0.1, 0, horizon + u * 0.5)
  mist.addColorStop(0, 'rgba(140,170,190,0)')
  mist.addColorStop(0.4, 'rgba(140,170,190,0.16)')
  mist.addColorStop(1, 'rgba(140,170,190,0)')
  g.fillStyle = mist
  g.fillRect(0, horizon - u * 0.1, w, u * 0.6)

  // small dock on the right
  g.fillStyle = '#120d09'
  const dx = w * 0.8
  const dy = shore - u * 0.05
  g.beginPath()
  g.moveTo(dx, dy)
  g.lineTo(dx + u * 0.9, dy - u * 0.35)
  g.lineTo(dx + u * 1.05, dy - u * 0.33)
  g.lineTo(dx + u * 0.25, dy + u * 0.04)
  g.fill()
  for (const k of [0.25, 0.55, 0.85]) g.fillRect(dx + u * k, dy - u * (0.38 * k) - u * 0.02, u * 0.03, u * 0.2)

  ground(g, ctx, ['#1c2a1c', '#102014', '#030a05'], 'rgba(160,200,210,0.2)')
  clearing(g, ctx)
  // reeds along the shore
  g.strokeStyle = '#0a160e'
  g.lineCap = 'round'
  for (let i = 0; i < 90; i++) {
    const x = rnd() < 0.5 ? sr(0, w * 0.3) : sr(w * 0.62, w)
    const y = shore + sr(0.1, 0.5) * u
    const len = u * sr(0.25, 0.6)
    g.lineWidth = sr(0.8, 1.8)
    g.beginPath()
    g.moveTo(x, y)
    g.quadraticCurveTo(x + sr(-3, 3), y - len * 0.6, x + sr(-6, 6), y - len)
    g.stroke()
  }
  rocks(g, ctx, '#0a120c', [[0.06, 1.3, 0.8, 0.4], [0.9, 1.5, 0.7, 0.36]], 'rgba(120,150,150,0.12)')
  return c
}

function createLakeLife(ctx: SceneCtx, back: Container, tex: Tex): Ambient {
  const { u, w } = ctx
  const { horizon, shore, mx, cabin } = geo(ctx)
  // shimmer on the moon path
  const glints = Array.from({ length: 18 }, () => {
    const t = Math.pow(Math.random(), 1.3)
    return { s: light(back, tex.soft, mx + rand(-1, 1) * u * (0.2 + 0.8 * t), horizon + t * (shore - horizon), u * (0.1 + 0.4 * t), 0xd5f0ff, 0, 5), ph: rand(0, 6.28), sp: rand(0.8, 2) }
  })
  // cabin window: on, sometimes off for a while
  const win = light(back, tex.soft, cabin.x - u * 0.05, cabin.y - u * 0.1, u * 0.14, 0xffc070, 0.9)
  const winRef = light(back, tex.soft, cabin.x - u * 0.05, cabin.y + u * 0.18, u * 0.12, 0xffb060, 0.3, 0.6)
  winRef.scale.y *= 2.4
  let winOn = true
  let winT = rand(20, 60)

  // rowboat with a lantern drifting across
  const boatL = layer(back)
  shape(boatL, (g) => {
    g.poly([-u * 0.3, -u * 0.04, u * 0.3, -u * 0.04, u * 0.22, u * 0.04, -u * 0.22, u * 0.04]).fill(0x0a0d10)
    g.circle(-u * 0.05, -u * 0.12, u * 0.05).fill(0x0a0d10) // rower
    g.rect(-u * 0.08, -u * 0.1, u * 0.06, u * 0.07).fill(0x0a0d10)
    g.moveTo(-u * 0.05, -u * 0.08).lineTo(-u * 0.35, u * 0.06).stroke({ color: 0x0a0d10, width: 1.5 })
  })
  const lantern = light(boatL, tex.soft, u * 0.2, -u * 0.12, u * 0.22, 0xffb860, 1)
  const lanternRef = light(boatL, tex.soft, u * 0.2, u * 0.12, u * 0.2, 0xffa050, 0.35, 0.5)
  lanternRef.scale.y *= 2.5
  boatL.visible = false
  let bdir = 1
  const boatY = horizon + (shore - horizon) * 0.45

  // fish jump: a splash + ripple ring
  const ring = shape(back, () => {})
  let fx = 0
  let fy = 0

  // deer on the far shore, walks in, drinks, leaves
  const deerG = shape(back, () => {})
  deerG.visible = false
  let ddir = 1

  return combine(
    {
      update(env) {
        for (const gl of glints) gl.s.alpha = 0.55 * Math.max(0, Math.sin(env.T * gl.sp + gl.ph)) ** 2
        winT -= env.dt
        if (winT <= 0) { winOn = !winOn; winT = winOn ? rand(40, 120) : rand(6, 18) }
        const tgt = winOn ? 0.9 : 0
        win.alpha += (tgt - win.alpha) * Math.min(1, env.dt * 4)
        winRef.alpha = win.alpha * 0.35
      },
    },
    rare([40, 90], [38, 55], {
      start() { bdir = Math.random() < 0.5 ? 1 : -1; boatL.visible = true; boatL.scale.set(bdir, 1) },
      step(t, env) {
        boatL.position.set(bdir === 1 ? -u + t * (w + 2 * u) : w + u - t * (w + 2 * u), boatY + Math.sin(env.T * 1.2) * u * 0.01)
        lantern.alpha = 0.85 + 0.15 * Math.sin(env.T * 9)
      },
      end() { boatL.visible = false },
    }, 12),
    rare([12, 30], [1.6, 1.6], {
      start() { fx = rand(w * 0.1, w * 0.9); fy = rand(horizon + u * 0.3, shore - u * 0.3) },
      step(t) {
        const d = 0.4 + (fy - horizon) / (shore - horizon)
        ring.clear()
        if (t < 0.15) ring.ellipse(fx, fy - Math.sin((t / 0.15) * Math.PI) * u * 0.15 * d, u * 0.03 * d, u * 0.015 * d).fill({ color: 0xc8dce8, alpha: 0.8 })
        const r = t * u * 0.5 * d
        ring.ellipse(fx, fy, r, r * 0.25).stroke({ color: 0xc8e0f0, width: 1, alpha: 0.5 * (1 - t) })
        ring.ellipse(fx, fy, r * 0.6, r * 0.15).stroke({ color: 0xc8e0f0, width: 1, alpha: 0.4 * (1 - t) })
      },
      end() { ring.clear() },
    }),
    rare([70, 150], [26, 34], {
      start() { ddir = Math.random() < 0.5 ? 1 : -1; deerG.visible = true; deerG.scale.set(ddir, 1) },
      step(t, env) {
        // walk in (0-.35), drink (.35-.7), walk out
        const x0 = ddir === 1 ? -u * 0.4 : w + u * 0.4
        const xs = ddir === 1 ? w * 0.42 : w * 0.6
        const walking = t < 0.35 || t > 0.7
        let x = xs
        if (t < 0.35) x = x0 + (xs - x0) * (t / 0.35)
        else if (t > 0.7) x = xs + (xs - x0) * ((t - 0.7) / 0.3)
        deerG.position.set(x, horizon + u * 0.06)
        quadruped(deerG, u * 0.3, u * 0.3, 0x0a1510, walking ? env.T * 7 : 0, { neck: walking ? 0.35 : -0.35, ears: true, tail: 0.05 })
      },
      end() { deerG.visible = false },
    }),
  )
}

export const lakeScene: SceneDef = {
  id: 'lake',
  label: 'Orilla del lago',
  drawBackdrop: drawLake,
  createAmbient(ctx, layers, tex) {
    const { horizon, shore } = geo(ctx)
    return combine(
      createSky(ctx, layers.back, tex, horizon, 24),
      createLakeLife(ctx, layers.back, tex),
      createFireflies(ctx, layers.front, tex, 14, -0.6, 2),
      createGrass(ctx, layers.front, 50, shore + ctx.u * 1.1, ctx.h + ctx.u * 0.1, [0x16261a, 0x1c3020, 0x0f1c12], [0.25, 0.55], clearZone(ctx)),
    )
  },
}
