import { Container, Graphics, Sprite } from 'pixi.js'
import { combine, createSky, drawStars } from './common'
import { backdrop, clearing, glow, ground, light, particles, rare, shape, vgrad, type G } from './kit'
import type { Ambient, SceneCtx, SceneDef, Tex } from './types'
import { lerpColor, rand } from '../util'

/** Bioluminescent mushroom forest: glowing caps that breathe, light waves running through them, rising spores, floating sky-jellies, a glowing snail, and the strange creature peeking. */

const geo = (c: SceneCtx) => ({ horizon: Math.max(c.h * 0.36, c.baseY - 1.9 * c.u) })

function giant(g: G, x: number, by: number, hgt: number, capW: number, stem: string, cap: string, rnd: () => number) {
  g.fillStyle = stem
  g.beginPath()
  g.moveTo(x - capW * 0.1, by)
  g.quadraticCurveTo(x - capW * 0.05 + (rnd() - 0.5) * capW * 0.2, by - hgt * 0.5, x - capW * 0.07, by - hgt)
  g.lineTo(x + capW * 0.07, by - hgt)
  g.quadraticCurveTo(x + capW * 0.05, by - hgt * 0.5, x + capW * 0.12, by)
  g.fill()
  g.fillStyle = cap
  g.beginPath()
  g.ellipse(x, by - hgt, capW * 0.5, capW * 0.22, 0, Math.PI, 0)
  g.quadraticCurveTo(x, by - hgt + capW * 0.08, x - capW * 0.5, by - hgt)
  g.fill()
  // gills
  g.strokeStyle = 'rgba(0,0,0,0.3)'
  g.lineWidth = 1
  for (let k = -4; k <= 4; k++) {
    g.beginPath()
    g.moveTo(x, by - hgt + capW * 0.03)
    g.lineTo(x + k * capW * 0.11, by - hgt + capW * 0.01)
    g.stroke()
  }
  // spots
  g.fillStyle = 'rgba(160,255,230,0.18)'
  for (let i = 0; i < 6; i++) {
    g.beginPath()
    g.ellipse(x + (rnd() - 0.5) * capW * 0.7, by - hgt - rnd() * capW * 0.15, capW * 0.04, capW * 0.025, 0, 0, Math.PI * 2)
    g.fill()
  }
}

function drawFungi(ctx: SceneCtx): HTMLCanvasElement {
  const { w, h, u } = ctx
  const { horizon } = geo(ctx)
  const { c, g, rnd, sr } = backdrop(ctx, 1818)
  vgrad(g, w, 0, horizon, ['#04020c', '#120828', '#26104a', '#3a1a5a'], h)
  drawStars(g, rnd, w, horizon * 0.8, 160, 1.2)
  // two small moons
  glow(g, w * 0.2, horizon * 0.25, u * 1.2, '190,160,255', 0.25)
  g.fillStyle = '#e8dcff'
  g.beginPath()
  g.arc(w * 0.2, horizon * 0.25, u * 0.18, 0, Math.PI * 2)
  g.fill()
  g.fillStyle = '#b8f0e0'
  g.beginPath()
  g.arc(w * 0.3, horizon * 0.18, u * 0.08, 0, Math.PI * 2)
  g.fill()

  vgrad(g, w, horizon, h, ['#1a0c2a', '#10081c', '#040208'], h, horizon - u * 0.1)
  // giant mushrooms in 3 depths
  const L = [
    { n: 6, hgt: [1.4, 2.4], cap: [1.0, 1.8], stem: '#2a1a40', capC: '#3a2258', by: horizon + u * 0.1 },
    { n: 4, hgt: [2.4, 3.6], cap: [1.6, 2.6], stem: '#1c1030', capC: '#2a1444', by: horizon + u * 0.6 },
  ]
  for (const l of L) {
    for (let i = 0; i < l.n; i++) {
      const x = (w * (i + 0.5)) / l.n + sr(-0.3, 0.3) * (w / l.n)
      if (l.n === 4 && Math.abs(x - ctx.cx) < u * 1.2) continue
      giant(g, x, l.by, u * sr(l.hgt[0], l.hgt[1]), u * sr(l.cap[0], l.cap[1]), l.stem, l.capC, rnd)
    }
    const fog = g.createLinearGradient(0, l.by - u * 2, 0, l.by)
    fog.addColorStop(0, 'rgba(80,200,200,0)')
    fog.addColorStop(1, 'rgba(80,200,200,0.12)')
    g.fillStyle = fog
    g.fillRect(0, l.by - u * 2, w, u * 2)
  }
  // the big one framing the right
  giant(g, w * 0.95, h * 1.02, h * 0.62, u * 3.2, '#0c0618', '#140a24', rnd)
  ground(g, ctx, ['#2a1a3a', '#160c22', '#05020a'], 'rgba(120,255,220,0.25)', 0.45)
  // moss sparkle
  for (let i = 0; i < 160; i++) {
    g.fillStyle = `rgba(120,255,220,${rnd() * 0.18})`
    g.fillRect(sr(0, w), sr(ctx.baseY - u * 0.3, h), 1.3, 1.3)
  }
  clearing(g, ctx, '30,22,40')
  return c
}

interface Shroom { cap: Graphics; glow: Sprite; x: number; base: number; tint: number }

function createShrooms(ctx: SceneCtx, parent: Container, tex: Tex) {
  const { u, w, h, cx, baseY } = ctx
  const tints = [0x3affd8, 0x5ab8ff, 0xb06aff, 0x6affa0]
  const list: Shroom[] = []
  const clusters = [[0.07, 1.0], [0.2, 1.7], [0.8, 0.9], [0.92, 1.5], [0.6, 2.3], [0.35, 2.5], [0.12, 2.6]]
  for (const [fx, fy] of clusters) {
    const n = 3 + Math.floor(Math.random() * 3)
    for (let i = 0; i < n; i++) {
      const x = w * fx + rand(-0.35, 0.35) * u
      if (Math.abs(x - cx) < u * 1.9 && fy < 1.8) continue
      const y = Math.min(h - 4, baseY + u * fy + rand(-0.1, 0.1) * u)
      const s = rand(0.12, 0.3) * u * (0.7 + fy * 0.2)
      const tint = tints[Math.floor(Math.random() * tints.length)]
      const g = new Graphics()
      g.moveTo(-s * 0.08, 0).quadraticCurveTo(-s * 0.05, -s * 0.6, -s * 0.06, -s * 1.1).lineTo(s * 0.06, -s * 1.1).quadraticCurveTo(s * 0.05, -s * 0.6, s * 0.1, 0).fill(lerpColor(tint, 0xffffff, 0.5))
      g.moveTo(-s * 0.5, -s * 1.1).bezierCurveTo(-s * 0.5, -s * 1.55, s * 0.5, -s * 1.55, s * 0.5, -s * 1.1).closePath().fill(tint)
      g.ellipse(0, -s * 1.1, s * 0.5, s * 0.06).fill(lerpColor(tint, 0x000000, 0.5))
      g.position.set(x, y)
      parent.addChild(g)
      const gl = light(parent, tex.soft, x, y - s * 1.2, s * 3, tint, 0.5)
      list.push({ cap: g, glow: gl, x, base: rand(0, 6), tint })
    }
  }
  return list
}

function createFungiLife(ctx: SceneCtx, back: Container, front: Container, tex: Tex): Ambient {
  const { u, w } = ctx
  const { horizon } = geo(ctx)
  const shrooms = createShrooms(ctx, front, tex)
  let wave = -1 // x of the light wave travelling through the forest
  // sky jellies: soft bells drifting
  const jellies = Array.from({ length: 3 }, () => {
    const c = new Container()
    const bell = light(c, tex.soft, 0, 0, u * 0.5, 0xc0a0ff, 0.35, 1.2)
    const core = light(c, tex.soft, 0, 0, u * 0.18, 0xf0e0ff, 0.6)
    const tent = shape(c, () => {})
    back.addChild(c)
    return { c, bell, core, tent, x: rand(0, w), y: rand(0.15, 0.5) * horizon, v: rand(0.06, 0.12) * u, ph: rand(0, 6) }
  })
  // glowing snail with a light trail
  const snail = shape(front, (g) => {
    g.ellipse(0, -u * 0.04, u * 0.14, u * 0.04).fill(0x2a5a5a)
    g.circle(-u * 0.02, -u * 0.1, u * 0.08).fill(0x5affd8)
    g.circle(-u * 0.02, -u * 0.1, u * 0.04).fill(0x1a3a3a)
    g.moveTo(u * 0.1, -u * 0.06).lineTo(u * 0.15, -u * 0.14).stroke({ color: 0x2a5a5a, width: 1.2 })
  })
  snail.visible = false
  const trail = Array.from({ length: 12 }, () => light(front, tex.soft, 0, 0, u * 0.1, 0x5affd8, 0, 2))
  // the strange creature peeking from behind the giant mushroom on the right
  const creature = shape(back, (g) => {
    g.ellipse(0, 0, u * 0.35, u * 0.5).fill(0x08040e)
    g.poly([-u * 0.25, -u * 0.3, -u * 0.4, -u * 0.8, -u * 0.1, -u * 0.42]).fill(0x08040e)
    g.poly([u * 0.25, -u * 0.3, u * 0.4, -u * 0.8, u * 0.1, -u * 0.42]).fill(0x08040e)
  }, w * 0.86, ctx.baseY - u * 0.9)
  creature.visible = false
  const eyes = [light(back, tex.soft, 0, 0, u * 0.12, 0x9aff6a, 0), light(back, tex.soft, 0, 0, u * 0.12, 0x9aff6a, 0)]

  return combine(
    {
      update(env) {
        if (wave >= 0) {
          wave += env.dt * w * 0.35
          if (wave > w * 1.3) wave = -1
        }
        for (const s of shrooms) {
          const near = wave >= 0 ? Math.max(0, 1 - Math.abs(s.x - wave) / (u * 1.2)) : 0
          s.glow.alpha = 0.3 + 0.2 * Math.sin(env.T * 0.8 + s.base) + near * 0.7
          s.cap.alpha = 0.7 + 0.3 * Math.sin(env.T * 0.8 + s.base) * 0.5 + near * 0.3
        }
        for (const j of jellies) {
          j.x += j.v * env.dt
          if (j.x > w + u) j.x = -u
          const bob = Math.sin(env.T * 0.9 + j.ph)
          j.c.position.set(j.x, j.y + bob * u * 0.15)
          j.bell.scale.set((u * 0.5 * (1 + bob * 0.1)) / 128 * 1.2, (u * 0.5 * (1 - bob * 0.1)) / 128)
          j.tent.clear()
          for (let k = -2; k <= 2; k++) j.tent.moveTo(k * u * 0.06, u * 0.05).quadraticCurveTo(k * u * 0.06 + Math.sin(env.T * 2 + k) * u * 0.06, u * 0.3, k * u * 0.05, u * 0.5).stroke({ color: 0xc0a0ff, width: 1, alpha: 0.4 })
        }
      },
    },
    rare([12, 30], [0.1, 0.1], { start() { wave = 0 }, step() {} }, 5),
    rare([60, 140], [40, 55], {
      start() { snail.visible = true },
      step(t, env) {
        const x = w * 0.05 + t * w * 0.45
        const y = ctx.baseY + u * 2.1
        snail.position.set(x, y)
        trail.forEach((s, i) => {
          s.position.set(x - u * 0.15 - i * u * 0.12, y - u * 0.01)
          s.alpha = (0.35 - i * 0.03) * (0.8 + 0.2 * Math.sin(env.T * 2 + i))
        })
      },
      end() { snail.visible = false; for (const s of trail) s.alpha = 0 },
    }, 20),
    rare([45, 110], [8, 10], {
      start() { creature.visible = true },
      step(t, env) {
        const peek = Math.min(1, t * 4, (1 - t) * 4)
        creature.x = w * 0.95 - peek * u * 0.5
        const blink = (env.T % 2.6) < 0.12 ? 0 : 1
        eyes[0].position.set(creature.x - u * 0.12, creature.y - u * 0.1)
        eyes[1].position.set(creature.x + u * 0.1, creature.y - u * 0.1)
        for (const e of eyes) e.alpha = peek * blink
      },
      end() { creature.visible = false; for (const e of eyes) e.alpha = 0 },
    }, 30),
    particles(ctx, front, tex.soft, 36, { tint: [0x5affd8, 0x9a8aff, 0x8affb0], px: [3, 7], fall: [-0.18, -0.06], sway: 0.25, alpha: [0.4, 0.85], add: true, twinkle: 0.5, y0: horizon * 0.6, y1: ctx.h }),
  )
}

export const fungiScene: SceneDef = {
  id: 'fungi',
  label: 'Bosque de hongos',
  drawBackdrop: drawFungi,
  createAmbient(ctx, layers, tex) {
    const { horizon } = geo(ctx)
    return combine(createSky(ctx, layers.back, tex, horizon * 0.8, 20), createFungiLife(ctx, layers.back, layers.front, tex))
  },
}
