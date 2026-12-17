import { Container, Graphics } from 'pixi.js'
import { combine, createFireflies, createSky, drawMoon, drawStars } from './common'
import { backdrop, bird, clearing, glow, ground, haze, layer, light, rare, shape, tree, vgrad } from './kit'
import type { Ambient, SceneCtx, SceneDef, Tex } from './types'
import { rand } from '../util'

/** Wheat field at harvest: big orange moon, a windmill, a farmhouse, a truck on the far road, heat lightning. */

const geo = (c: SceneCtx) => {
  const horizon = Math.max(c.h * 0.3, c.baseY - 2.1 * c.u)
  const fieldTop = horizon + 0.15 * c.u
  const roadY = horizon + 0.55 * c.u
  const mill = { x: c.w * 0.74, y: horizon + 0.05 * c.u, hgt: 1.15 * c.u }
  const house = { x: c.w * 0.2, y: horizon + 0.2 * c.u }
  return { horizon, fieldTop, roadY, mill, house, moon: { x: c.w * 0.32, y: horizon - 0.75 * c.u } }
}

function drawWheat(ctx: SceneCtx): HTMLCanvasElement {
  const { w, h, u } = ctx
  const { horizon, roadY, mill, house, moon } = geo(ctx)
  const { c, g, rnd, sr } = backdrop(ctx, 505)

  vgrad(g, w, 0, horizon, ['#03050f', '#0f1530', '#2c2c4c', '#5a4650'], h)
  drawStars(g, rnd, w, horizon * 0.75, 150, 1.2)
  // big low harvest moon
  glow(g, moon.x, moon.y, u * 2.2, '255,170,90', 0.22)
  drawMoon(g, moon.x, moon.y, u * 1.2, 'rgba(255,170,100,0.3)')
  g.fillStyle = 'rgba(255,130,40,0.45)'
  g.beginPath()
  g.arc(moon.x, moon.y, u * 1.2 * 0.34, 0, Math.PI * 2)
  g.fill()

  // far rolling hills with tree rows
  g.fillStyle = '#16182a'
  g.beginPath()
  g.moveTo(0, horizon + u * 0.2)
  for (let x = 0; x <= w + 8; x += 8) g.lineTo(x, horizon - u * (0.15 + 0.12 * Math.sin(x * 0.007 + 1) + 0.06 * Math.sin(x * 0.02)))
  g.lineTo(w, horizon + u * 0.2)
  g.fill()
  for (let x = sr(0, u * 0.3); x < w; x += sr(0.12, 0.5) * u) {
    if (rnd() < 0.4) tree(g, x, horizon - u * (0.12 + 0.12 * Math.sin(x * 0.007 + 1)), u * sr(0.22, 0.4), '#10121f', rnd)
  }
  haze(g, w, horizon + u * 0.2, u * 0.6, '120,100,130', 0.3)

  // fields: stripes of crops toward the horizon
  vgrad(g, w, horizon, h, ['#2a2418', '#3c3016', '#2a200e', '#120c06'], h, horizon)
  for (let i = 0; i < 14; i++) {
    const y = horizon + u * 0.1 + Math.pow(i / 14, 1.6) * (h - horizon)
    g.fillStyle = i % 2 ? 'rgba(120,96,40,0.12)' : 'rgba(20,14,6,0.18)'
    g.fillRect(0, y, w, u * 0.04 * (1 + i * 0.3))
  }
  // far road
  g.fillStyle = '#18140e'
  g.fillRect(0, roadY - u * 0.03, w, u * 0.06)

  // farmhouse + barn
  g.fillStyle = '#0e0c12'
  g.fillRect(house.x - u * 0.3, house.y - u * 0.3, u * 0.42, u * 0.3)
  g.beginPath()
  g.moveTo(house.x - u * 0.36, house.y - u * 0.3)
  g.lineTo(house.x - u * 0.09, house.y - u * 0.5)
  g.lineTo(house.x + u * 0.18, house.y - u * 0.3)
  g.fill()
  g.fillRect(house.x + u * 0.25, house.y - u * 0.4, u * 0.5, u * 0.4)
  g.beginPath()
  g.moveTo(house.x + u * 0.2, house.y - u * 0.4)
  g.lineTo(house.x + u * 0.5, house.y - u * 0.6)
  g.lineTo(house.x + u * 0.8, house.y - u * 0.4)
  g.fill()
  // silo
  g.fillRect(house.x + u * 0.82, house.y - u * 0.65, u * 0.16, u * 0.65)
  g.beginPath()
  g.arc(house.x + u * 0.9, house.y - u * 0.65, u * 0.08, Math.PI, 0)
  g.fill()

  // windmill tower (blades are animated)
  g.fillStyle = '#0c0b12'
  g.beginPath()
  g.moveTo(mill.x - u * 0.12, mill.y)
  g.lineTo(mill.x - u * 0.04, mill.y - mill.hgt)
  g.lineTo(mill.x + u * 0.04, mill.y - mill.hgt)
  g.lineTo(mill.x + u * 0.12, mill.y)
  g.fill()

  // hay bales
  for (const [bx, by, r] of [[0.58, 0.45, 0.09], [0.64, 0.5, 0.11], [0.12, 0.85, 0.16]]) {
    const y = horizon + u * by
    g.fillStyle = '#2a2010'
    g.beginPath()
    g.ellipse(w * bx, y, u * r * 1.2, u * r, 0, 0, Math.PI * 2)
    g.fill()
    g.strokeStyle = 'rgba(255,190,110,0.18)'
    g.lineWidth = 1
    g.beginPath()
    g.ellipse(w * bx - u * r * 0.2, y - u * r * 0.1, u * r * 0.6, u * r * 0.55, 0, 0, Math.PI * 2)
    g.stroke()
  }

  ground(g, ctx, ['#3a2e16', '#241c0c', '#080602'], 'rgba(255,180,110,0.18)', 0.45)
  clearing(g, ctx, '44,32,18')

  // scarecrow left
  const sx = w * 0.1
  const sy = ctx.baseY + u * 0.1
  g.strokeStyle = '#0a0806'
  g.lineWidth = u * 0.04
  g.beginPath()
  g.moveTo(sx, sy)
  g.lineTo(sx, sy - u * 1.3)
  g.moveTo(sx - u * 0.4, sy - u * 0.95)
  g.lineTo(sx + u * 0.4, sy - u * 1.0)
  g.stroke()
  g.fillStyle = '#0a0806'
  g.beginPath()
  g.arc(sx, sy - u * 1.3, u * 0.12, 0, Math.PI * 2)
  g.fill()
  g.beginPath()
  g.moveTo(sx - u * 0.22, sy - u * 1.36)
  g.lineTo(sx, sy - u * 1.58)
  g.lineTo(sx + u * 0.22, sy - u * 1.36)
  g.fill()
  g.fillRect(sx - u * 0.16, sy - u * 1.0, u * 0.32, u * 0.42)
  return c
}

/** Dense wheat stalks with heads, swaying with the wind. */
function createWheatField(ctx: SceneCtx, parent: Container): Ambient {
  const { u, w, h, cx, baseY } = ctx
  const yMin = baseY + u * 0.3
  const stalks: { g: Graphics; ph: number; k: number }[] = []
  const cols = [0x8a6a2a, 0x9a7a34, 0x6e5220, 0xa8863c, 0x5a4418]
  for (let i = 0; i < 150; i++) {
    const y = rand(yMin, h + u * 0.2)
    let x = rand(-0.02, 1.02) * w
    if (Math.abs(x - cx) < u * 2.3 && y < baseY + u * 2) x = Math.random() < 0.5 ? rand(0, cx - u * 2.3) : rand(cx + u * 2.3, w)
    const depth = (y - yMin) / (h - yMin)
    const len = u * rand(0.5, 0.9) * (0.6 + depth * 0.8)
    const col = cols[Math.floor(Math.random() * cols.length)]
    const g = new Graphics()
    g.moveTo(0, 0).quadraticCurveTo(len * 0.04, -len * 0.5, 0, -len).stroke({ color: col, width: Math.max(1, len * 0.025) })
    g.ellipse(len * 0.02, -len * 1.04, len * 0.04, len * 0.12).fill(col)
    for (let k = 0; k < 3; k++) g.moveTo(0, -len * (1.08 + k * 0.04)).lineTo(len * 0.08, -len * (1.2 + k * 0.05)).stroke({ color: col, width: 0.8 })
    g.position.set(x, y)
    parent.addChild(g)
    stalks.push({ g, ph: x * 0.01, k: 0.5 + depth * 0.6 })
  }
  stalks.sort((a, b) => a.g.y - b.g.y).forEach((s, i) => parent.setChildIndex(s.g, i))
  return {
    update(env) {
      // a travelling wave through the field + gusts
      for (const s of stalks) s.g.rotation = Math.sin(env.T * 1.3 - s.ph) * 0.06 + env.wind * 0.35 * s.k
    },
  }
}

function createFarmLife(ctx: SceneCtx, back: Container, tex: Tex): Ambient {
  const { u, w } = ctx
  const { horizon, roadY, mill, house, moon } = geo(ctx)
  const blades = shape(back, (g) => {
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2
      const c = Math.cos(a), s = Math.sin(a)
      const L = u * 0.55, W = u * 0.07
      g.poly([c * u * 0.05 - s * W * 0.3, s * u * 0.05 + c * W * 0.3, c * L - s * W, s * L + c * W, c * L + s * W * 0.2, s * L - c * W * 0.2, c * u * 0.05, s * u * 0.05]).fill(0x0e0d14)
    }
    g.circle(0, 0, u * 0.04).fill(0x0e0d14)
  }, mill.x, mill.y - mill.hgt)
  const windows = [
    light(back, tex.soft, house.x - u * 0.18, house.y - u * 0.14, u * 0.12, 0xffc070, 0.9),
    light(back, tex.soft, house.x - u * 0.02, house.y - u * 0.14, u * 0.1, 0xffc070, 0.7),
  ]
  const wstate = windows.map(() => ({ on: true, t: rand(10, 50) }))

  // pickup truck on the far road
  const truckL = layer(back)
  shape(truckL, (g) => {
    g.rect(-u * 0.12, -u * 0.06, u * 0.24, u * 0.05).fill(0x0a0a0e)
    g.rect(0, -u * 0.1, u * 0.09, u * 0.05).fill(0x0a0a0e)
  })
  light(truckL, tex.soft, u * 0.5, -u * 0.04, u * 0.12, 0xfff0c8, 0.3, 7)
  light(truckL, tex.soft, u * 0.12, -u * 0.04, u * 0.08, 0xfff0c8, 1)
  light(truckL, tex.soft, -u * 0.12, -u * 0.04, u * 0.05, 0xff2a1a, 0.9)
  truckL.visible = false
  let tdir = 1

  // heat lightning: flashes inside a cloud bank on the horizon
  const flash = light(back, tex.soft, w * 0.7, horizon - u * 0.4, u * 3, 0xd8c8ff, 0, 0.35)
  flash.scale.x = (w * 0.9) / 128
  // owl crossing the moon
  const owl = shape(back, () => {})
  owl.visible = false

  return combine(
    { update(env) { blades.rotation += env.dt * (0.6 + Math.abs(env.wind) * 1.4) } },
    {
      update(env) {
        windows.forEach((s, i) => {
          const st = wstate[i]
          st.t -= env.dt
          if (st.t <= 0) { st.on = !st.on; st.t = st.on ? rand(30, 90) : rand(8, 30) }
          s.alpha += ((st.on ? 0.85 : 0) - s.alpha) * Math.min(1, env.dt * 5)
        })
      },
    },
    rare([25, 60], [9, 14], {
      start() { tdir = Math.random() < 0.5 ? 1 : -1; truckL.visible = true; truckL.scale.set(tdir * 0.9, 0.9) },
      step(t) { truckL.position.set(tdir === 1 ? -u + t * (w + 2 * u) : w + u - t * (w + 2 * u), roadY) },
      end() { truckL.visible = false },
    }, 6),
    rare([30, 80], [1.4, 2.2], {
      start() { flash.x = rand(w * 0.2, w * 0.8) },
      step(t) {
        const f = (p: number, d: number) => Math.max(0, 1 - Math.abs(t - p) / d)
        flash.alpha = 0.5 * Math.max(f(0.1, 0.06), f(0.3, 0.05) * 0.6, f(0.55, 0.08) * 0.8)
      },
      end() { flash.alpha = 0 },
    }),
    rare([45, 110], [6, 8], {
      start() { owl.visible = true },
      step(t, env) {
        owl.position.set(moon.x - u * 2.5 + t * u * 5, moon.y + u * 0.6 - Math.sin(t * Math.PI) * u * 0.9)
        bird(owl, u * 0.28, 0x08080c, env.T * 9)
      },
      end() { owl.visible = false },
    }),
  )
}

export const wheatScene: SceneDef = {
  id: 'wheat',
  label: 'Trigal',
  drawBackdrop: drawWheat,
  createAmbient(ctx, layers, tex) {
    const { horizon } = geo(ctx)
    return combine(
      createSky(ctx, layers.back, tex, horizon, 18),
      createFarmLife(ctx, layers.back, tex),
      createFireflies(ctx, layers.front, tex, 10, -1, 1.5, 0xffe08a),
      createWheatField(ctx, layers.front),
    )
  },
}
