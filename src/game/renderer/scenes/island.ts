import { Container, Graphics } from 'pixi.js'
import { combine, createSky, drawMilkyWay, drawMoon, drawStars } from './common'
import { backdrop, clearing, glow, ground, layer, light, rare, shape, vgrad } from './kit'
import type { Ambient, SceneCtx, SceneDef, Tex } from './types'
import { rand } from '../util'

/** Tropical island: swaying palms, bioluminescent surf, a sailboat, a crab, a sea turtle heading to the water, a whale spout. */

const geo = (c: SceneCtx) => {
  const horizon = Math.max(c.h * 0.32, c.baseY - 2.1 * c.u)
  const shore = c.baseY - 0.6 * c.u
  return { horizon, shore }
}

function drawIsland(ctx: SceneCtx): HTMLCanvasElement {
  const { w, h, u, baseY } = ctx
  const { horizon, shore } = geo(ctx)
  const { c, g, rnd, sr } = backdrop(ctx, 1212)

  vgrad(g, w, 0, horizon, ['#01040e', '#06142c', '#0e2c4a', '#1a4a62'], h)
  drawStars(g, rnd, w, horizon * 0.95, 260, 1.3)
  drawMilkyWay(g, rnd, w * 0.3, horizon * 0.4, 1.2, horizon * 1.6, u * 1.1, 0.7)
  drawMoon(g, w * 0.78, horizon * 0.3, u * 0.75, 'rgba(200,240,240,0.35)')
  // a far islet with palms on the horizon
  g.fillStyle = '#05101c'
  g.beginPath()
  g.ellipse(w * 0.2, horizon + 1, u * 0.7, u * 0.12, 0, Math.PI, 0)
  g.fill()

  vgrad(g, w, horizon, shore, ['#0e3a50', '#082636', '#041420'], shore + u, horizon)
  for (let i = 0; i < 70; i++) {
    const t = Math.pow(rnd(), 1.4)
    g.fillStyle = `rgba(210,240,250,${0.06 + 0.3 * (1 - t) * rnd()})`
    g.fillRect(w * 0.78 + sr(-1, 1) * u * (0.2 + t), horizon + t * (shore - horizon), u * (0.1 + 0.3 * t), 1)
  }
  // wet sand band
  vgrad(g, w, shore - u * 0.05, shore + u * 0.4, ['#1a2a30', '#3a3628'], shore + u * 0.4, shore - u * 0.05)
  ground(g, ctx, ['#6a5a40', '#3a3020', '#0a0805'], 'rgba(255,240,210,0.2)', 0.4)
  // sand speckles + shells
  for (let i = 0; i < 180; i++) {
    g.fillStyle = `rgba(255,240,210,${rnd() * 0.12})`
    g.fillRect(sr(0, w), sr(baseY - u * 0.2, h), 1.2, 1.2)
  }
  for (const [x, y] of [[0.2, 1.8], [0.78, 1.4], [0.6, 2.4]]) {
    g.fillStyle = 'rgba(230,210,190,0.35)'
    g.beginPath()
    g.ellipse(w * x, baseY + u * y, u * 0.06, u * 0.04, 0.4, 0, Math.PI * 2)
    g.fill()
  }
  clearing(g, ctx, '50,40,28')
  // coconuts + a hammock rope stub? keep it simple: a half-buried log
  g.fillStyle = '#1a120a'
  g.beginPath()
  g.roundRect(w * 0.62, baseY + u * 1.9, u * 1.6, u * 0.18, u * 0.09)
  g.fill()
  glow(g, 0, 0, 1, '0,0,0', 0)
  return c
}

/** Palm drawn in Pixi so the fronds can sway. Origin = base of trunk. */
function makePalm(u: number, hgt: number, lean: number, col: number) {
  const c = new Container()
  const trunk = new Graphics()
  const tx = lean * hgt, ty = -hgt
  trunk.moveTo(-u * 0.11, 0).quadraticCurveTo(lean * hgt * 0.2, -hgt * 0.5, tx - u * 0.035, ty).lineTo(tx + u * 0.035, ty).quadraticCurveTo(lean * hgt * 0.2 + u * 0.1, -hgt * 0.5, u * 0.11, 0).closePath().fill(col)
  for (let i = 1; i < 12; i++) {
    const t = i / 12
    const x = 2 * (1 - t) * t * lean * hgt * 0.2 + t * t * tx
    trunk.moveTo(x - u * 0.06, -hgt * t).lineTo(x + u * 0.06, -hgt * t - u * 0.02).stroke({ color: 0x000000, width: 1, alpha: 0.4 })
  }
  c.addChild(trunk)
  const crown = new Container()
  crown.position.set(tx, ty)
  c.addChild(crown)
  const fronds: Graphics[] = []
  for (let i = 0; i < 7; i++) {
    const f = new Graphics()
    const L = hgt * (0.38 + (i % 3) * 0.06)
    f.moveTo(0, 0).quadraticCurveTo(L * 0.5, -L * 0.3, L, L * 0.25).stroke({ color: col, width: Math.max(1, u * 0.025) })
    for (let k = 1; k < 10; k++) {
      const t = k / 10
      const px = L * t, py = -L * 0.3 * 2 * t * (1 - t) + L * 0.25 * t * t
      const l = L * 0.18 * (1 - t * 0.6)
      f.moveTo(px, py).lineTo(px + l * 0.3, py + l).moveTo(px, py).lineTo(px - l * 0.1, py + l * 0.9).stroke({ color: col, width: 1.2 })
    }
    f.rotation = -Math.PI / 2 + (i - 3) * 0.55 + (i % 2 ? 0.1 : -0.1)
    crown.addChild(f)
    fronds.push(f)
  }
  crown.addChild(new Graphics().circle(0, u * 0.03, u * 0.06).fill(col))
  return { c, crown, fronds }
}

function createIslandLife(ctx: SceneCtx, back: Container, front: Container, tex: Tex): Ambient {
  const { u, w } = ctx
  const { horizon, shore } = geo(ctx)
  const palms = [
    { x: w * 0.06, hgt: u * 3.4, lean: 0.25, col: 0x050806, layer: front },
    { x: w * 0.92, hgt: u * 2.6, lean: -0.3, col: 0x050806, layer: front },
    { x: w * 0.82, hgt: u * 1.8, lean: -0.15, col: 0x08100c, layer: back },
  ].map((p) => {
    const m = makePalm(u, p.hgt, p.lean, p.col)
    m.c.position.set(p.x, p.layer === front ? ctx.baseY + u * 1.4 : shore + u * 0.3)
    p.layer.addChild(m.c)
    return { ...m, ph: rand(0, 6) }
  })
  // bioluminescent surf: blue crest lines that light up as waves break
  const waves = Array.from({ length: 3 }, (_, i) => {
    const s = light(back, tex.soft, w / 2, shore, u, 0x2ae0ff, 0)
    s.scale.set((w * 1.4) / 128, (u * 0.12) / 128)
    const sparkle = Array.from({ length: 12 }, () => light(back, tex.soft, rand(0, w), shore, u * 0.08, 0x8af8ff, 0))
    return { s, sparkle, off: i / 3 }
  })
  // sailboat with a mast light
  const boat = layer(back)
  shape(boat, (g) => {
    g.poly([-u * 0.2, 0, u * 0.2, 0, u * 0.15, u * 0.05, -u * 0.15, u * 0.05]).fill(0x04080e)
    g.poly([0, -u * 0.5, 0, -u * 0.02, u * 0.18, -u * 0.04]).fill({ color: 0x8aa0b0, alpha: 0.35 })
    g.poly([-u * 0.02, -u * 0.4, -u * 0.02, -u * 0.04, -u * 0.15, -u * 0.04]).fill({ color: 0x8aa0b0, alpha: 0.25 })
  })
  light(boat, tex.soft, 0, -u * 0.52, u * 0.06, 0xfff0d0, 1)
  boat.scale.set(0.8)
  let bx = rand(0.3, 0.6) * w
  // whale spout far out
  const spout = Array.from({ length: 10 }, () => ({ s: light(back, tex.soft, 0, 0, u * 0.1, 0xc8e0f0, 0), vx: 0, vy: 0 }))
  let sx = 0
  // crab and turtle on the sand
  const crab = shape(front, () => {})
  crab.visible = false
  const turtle = shape(front, () => {})
  turtle.visible = false

  return combine(
    {
      update(env) {
        for (const p of palms) {
          p.crown.rotation = Math.sin(env.T * 0.8 + p.ph) * 0.04 + env.wind * 0.1
          p.fronds.forEach((f, i) => (f.scale.y = 1 + Math.sin(env.T * 1.6 + i + p.ph) * 0.08 + env.wind * 0.1))
        }
        for (const wv of waves) {
          const p = (env.T * 0.08 + wv.off) % 1
          const y = shore - u * 0.55 + (1 - Math.pow(1 - p, 2)) * u * 0.6
          const a = p > 0.6 ? Math.sin(Math.PI * (p - 0.6) / 0.4) * 0.65 : 0.05
          wv.s.y = y
          wv.s.alpha = a
          for (const s of wv.sparkle) { s.y = y + rand(-2, 2); s.alpha = a * (Math.random() < 0.3 ? 1 : 0.3) }
        }
        bx += u * 0.05 * env.dt
        if (bx > w + u) bx = -u
        boat.position.set(bx, horizon + (shore - horizon) * 0.25 + Math.sin(env.T * 0.9) * 1.5)
        boat.rotation = Math.sin(env.T * 0.7) * 0.05
      },
    },
    rare([40, 100], [3, 3], {
      start() { sx = rand(0.1, 0.9) * w; for (const p of spout) { p.s.position.set(sx, horizon + u * 0.1); p.vx = rand(-0.15, 0.15) * u; p.vy = -rand(0.5, 0.8) * u } },
      step(t, _e, dt) { for (const p of spout) { p.vy += u * 0.6 * dt; p.s.x += p.vx * dt; p.s.y += p.vy * dt; p.s.alpha = 0.6 * (1 - t) } },
      end() { for (const p of spout) p.s.alpha = 0 },
    }, 15),
    rare([25, 60], [6, 9], {
      start() { crab.visible = true },
      step(t, env) {
        crab.clear()
        const L = u * 0.14
        crab.ellipse(0, -L * 0.3, L * 0.5, L * 0.3).fill(0x3a1a10)
        for (const s of [-1, 1]) {
          for (let k = 0; k < 3; k++) crab.moveTo(s * L * 0.3, -L * 0.2).lineTo(s * L * (0.7 + k * 0.1), L * 0.1 + Math.sin(env.T * 20 + k) * L * 0.08).stroke({ color: 0x3a1a10, width: 1.2 })
          crab.circle(s * L * 0.6, -L * 0.6, L * 0.15).fill(0x4a2010)
        }
        const go = t < 0.4 || t > 0.6
        const p = t < 0.4 ? t / 0.4 * 0.5 : t > 0.6 ? 0.5 + (t - 0.6) / 0.4 * 0.5 : 0.5
        crab.position.set(w * 0.08 + p * w * 0.4, ctx.baseY + u * (1.2 + Math.sin(p * 6) * 0.1) + (go ? Math.sin(env.T * 30) : 0))
      },
      end() { crab.visible = false },
    }),
    rare([90, 200], [40, 50], {
      start() { turtle.visible = true },
      step(t, env) {
        turtle.clear()
        const L = u * 0.38
        const fl = Math.sin(env.T * 3) * 0.3
        turtle.ellipse(0, 0, L * 0.5, L * 0.32).fill(0x1a1a10)
        turtle.ellipse(0, -L * 0.04, L * 0.38, L * 0.22).fill({ color: 0x3a3a22, alpha: 0.6 })
        turtle.ellipse(0, -L * 0.42, L * 0.12, L * 0.14).fill(0x1a1a10)
        for (const [sx2, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) turtle.ellipse(sx2 * L * 0.45, sy * L * 0.22 + fl * sy * L * 0.1, L * 0.2, L * 0.07).fill(0x1a1a10)
        turtle.rotation = 0
        const sy0 = ctx.baseY + u * 2.4, sy1 = shore + u * 0.1
        turtle.position.set(w * 0.86 - t * w * 0.06, sy0 + (sy1 - sy0) * t)
        turtle.scale.set(1 - t * 0.6)
        turtle.alpha = t > 0.9 ? (1 - t) * 10 : 1
      },
      end() { turtle.visible = false },
    }),
  )
}

export const islandScene: SceneDef = {
  id: 'island',
  label: 'Isla',
  drawBackdrop: drawIsland,
  createAmbient(ctx, layers, tex) {
    const { horizon } = geo(ctx)
    return combine(createSky(ctx, layers.back, tex, horizon, 30), createIslandLife(ctx, layers.back, layers.front, tex))
  },
}

