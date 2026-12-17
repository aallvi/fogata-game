import { Container, Graphics } from 'pixi.js'
import { combine, createSky, drawMilkyWay, drawStars } from './common'
import { backdrop, bird, clearing, glow, ground, layer, light, rare, rocks, shape, vgrad } from './kit'
import type { Ambient, SceneCtx, SceneDef, Tex } from './types'
import { rand } from '../util'

/** The top of the world: a sea of clouds below, peaks poking through, prayer flags, meteor showers, lightning inside the clouds, a condor. */

const geo = (c: SceneCtx) => {
  const sea = Math.max(c.h * 0.46, c.baseY - 1.5 * c.u) // top of the cloud sea
  return { sea }
}

function drawSummit(ctx: SceneCtx): HTMLCanvasElement {
  const { w, h, u, baseY } = ctx
  const { sea } = geo(ctx)
  const { c, g, rnd, sr } = backdrop(ctx, 2020)

  vgrad(g, w, 0, sea, ['#000106', '#03061a', '#0c1236', '#1e2650'], h)
  drawStars(g, rnd, w, sea, 520, 1.5)
  drawMilkyWay(g, rnd, w * 0.5, sea * 0.45, -1.35, Math.hypot(w, sea) * 1.3, u * 1.7, 1.3)
  // far peaks above the clouds
  for (const [px, ph, pw, col] of [[0.15, 0.9, 1.4, '#141a34'], [0.55, 1.3, 1.6, '#18203e'], [0.85, 0.7, 1.1, '#121830']] as const) {
    const x = w * px
    g.fillStyle = col
    g.beginPath()
    g.moveTo(x - u * pw, sea + u * 0.2)
    g.lineTo(x - u * pw * 0.1, sea - u * ph)
    g.lineTo(x + u * pw * 0.15, sea - u * ph * 0.95)
    g.lineTo(x + u * pw, sea + u * 0.2)
    g.fill()
    g.fillStyle = 'rgba(210,220,250,0.55)'
    g.beginPath()
    g.moveTo(x - u * pw * 0.1, sea - u * ph)
    g.lineTo(x + u * pw * 0.15, sea - u * ph * 0.95)
    g.lineTo(x + u * pw * 0.35, sea - u * ph * 0.6)
    g.lineTo(x, sea - u * ph * 0.7)
    g.lineTo(x - u * pw * 0.35, sea - u * ph * 0.55)
    g.fill()
  }
  // the cloud sea: moonlit billows
  vgrad(g, w, sea - u * 0.1, baseY, ['#4a5280', '#363e6a', '#1e2444'], baseY, sea)
  for (let i = 0; i < 160; i++) {
    const t = rnd()
    const y = sea - u * 0.1 + t * (baseY - sea) * 0.9
    const r = u * (0.2 + t * 0.7) * sr(0.6, 1.2)
    const x = sr(-r, w + r)
    const cg = g.createRadialGradient(x, y - r * 0.3, 0, x, y, r)
    cg.addColorStop(0, `rgba(205,215,245,${0.4 - t * 0.2})`)
    cg.addColorStop(0.6, `rgba(120,130,180,${0.12 - t * 0.06})`)
    cg.addColorStop(1, 'rgba(120,130,180,0)')
    g.fillStyle = cg
    g.fillRect(x - r, y - r, r * 2, r * 2)
  }
  glow(g, w * 0.5, sea, u * 3, '200,210,255', 0.12)

  ground(g, ctx, ['#3a3c4a', '#202230', '#06060a'], 'rgba(220,230,255,0.4)', 0.5)
  // snow patches and granite cracks
  for (let i = 0; i < 8; i++) {
    g.fillStyle = 'rgba(200,210,235,0.1)'
    g.beginPath()
    const x = sr(0, w), y = sr(baseY + u * 0.2, h)
    if (Math.abs(x - ctx.cx) < u * 2 && y < baseY + u) continue
    g.ellipse(x, y, u * sr(0.2, 0.6), u * sr(0.05, 0.12), 0, 0, Math.PI * 2)
    g.fill()
  }
  clearing(g, ctx, '34,34,42')
  rocks(g, ctx, '#0e0e14', [[0.05, 1.4, 1.0, 0.5], [0.95, 1.2, 0.9, 0.45]], 'rgba(220,230,255,0.12)')
  // summit cairn + flag poles
  const kx = w * 0.88, ky = baseY + u * 0.2
  g.fillStyle = '#16161e'
  for (const [dx, dy, r] of [[0, 0, 0.3], [0.02, -0.3, 0.24], [-0.01, -0.52, 0.18], [0.01, -0.68, 0.12]]) {
    g.beginPath()
    g.ellipse(kx + dx * u, ky + dy * u, u * r, u * r * 0.6, 0, 0, Math.PI * 2)
    g.fill()
  }
  g.strokeStyle = '#0a0a10'
  g.lineWidth = Math.max(1, u * 0.025)
  g.beginPath()
  g.moveTo(kx, ky - u * 0.7)
  g.lineTo(kx, ky - u * 2.3)
  g.moveTo(w * 0.08, baseY + u * 0.5)
  g.lineTo(w * 0.08, baseY - u * 1.9)
  g.stroke()
  return c
}

const FLAG_COLORS = [0x3a6ad8, 0xe8e8f0, 0xd83a3a, 0x3ab85a, 0xe8c83a]

function createSummitLife(ctx: SceneCtx, back: Container, front: Container, tex: Tex): Ambient {
  const { u, w, baseY } = ctx
  const { sea } = geo(ctx)
  // prayer flags on a rope between the two poles
  const p0 = { x: w * 0.08, y: baseY - u * 1.9 }
  const p1 = { x: w * 0.88, y: baseY + u * 0.2 - u * 2.3 }
  const rope = new Graphics()
  front.addChild(rope)
  const N = 14
  const flags = Array.from({ length: N }, (_, i) => {
    const g = new Graphics()
    front.addChild(g)
    return { g, f: (i + 0.5) / N, col: FLAG_COLORS[i % FLAG_COLORS.length] }
  })
  const along = (f: number, sag: number) => ({ x: p0.x + (p1.x - p0.x) * f, y: p0.y + (p1.y - p0.y) * f + Math.sin(f * Math.PI) * sag })

  // meteor shower: several streaks radiating from one point
  const meteors = Array.from({ length: 8 }, () => {
    const s = light(back, tex.streak, 0, 0, 1, 0xe8f0ff, 0)
    s.anchor.set(1, 0.5)
    return { s, d: 0, a: 0, len: 0, x: 0, y: 0 }
  })
  let rad = { x: 0, y: 0 }

  // lightning inside the clouds below
  const cflash = light(back, tex.soft, 0, 0, u * 3, 0xd0d8ff, 0, 1.6)
  // plane below the cloud tops: lights shining through the haze
  const plane = layer(back)
  light(plane, tex.soft, 0, 0, u * 0.5, 0xffffff, 0.2)
  const strobe = light(plane, tex.soft, 0, 0, u * 0.18, 0xffffff, 0)
  const red = light(plane, tex.soft, -u * 0.12, 0, u * 0.1, 0xff3020, 0.6)
  plane.visible = false
  // condor soaring in wide circles
  const condor = shape(back, () => {})
  condor.visible = false

  return combine(
    {
      update(env) {
        const sag = u * 0.8 + env.wind * u * 0.2
        rope.clear()
        rope.moveTo(p0.x, p0.y)
        for (let k = 1; k <= 20; k++) { const p = along(k / 20, sag); rope.lineTo(p.x, p.y) }
        rope.stroke({ color: 0x0a0a10, width: 1 })
        for (const fl of flags) {
          const p = along(fl.f, sag)
          const flap = Math.sin(env.T * 4 + fl.f * 12) * 0.25 + env.wind * 0.5
          const fw = u * 0.18, fh = u * 0.24
          fl.g.clear()
          fl.g.moveTo(-fw / 2, 0).lineTo(fw / 2, 0).lineTo(fw / 2 + flap * fw, fh).lineTo(-fw / 2 + flap * fw, fh * (0.95 + Math.sin(env.T * 5 + fl.f * 7) * 0.05)).closePath().fill({ color: fl.col, alpha: 0.55 })
          fl.g.position.set(p.x, p.y)
        }
      },
    },
    rare([45, 100], [5, 6], {
      start() {
        rad = { x: rand(0.3, 0.8) * w, y: rand(0.05, 0.2) * sea }
        meteors.forEach((m) => { m.d = rand(0, 0.7); m.a = rand(0.4, 2.7); m.len = rand(0.8, 1.8) * u })
      },
      step(t) {
        for (const m of meteors) {
          const p = (t - m.d) / 0.25
          if (p < 0 || p > 1) { m.s.alpha = 0; continue }
          const dist = u * (0.6 + p * 2.2)
          m.s.position.set(rad.x + Math.cos(m.a) * dist, rad.y + Math.sin(m.a) * dist)
          m.s.rotation = m.a
          m.s.scale.set(m.len / 256, 0.5)
          m.s.alpha = Math.sin(Math.PI * p)
        }
      },
      end() { for (const m of meteors) m.s.alpha = 0 },
    }, 12),
    rare([25, 60], [1.2, 1.6], {
      start() { cflash.position.set(rand(0.1, 0.9) * w, sea + rand(0.3, 1) * u) },
      step(t) { cflash.alpha = (t < 0.12 ? 0.55 : t > 0.25 && t < 0.35 ? 0.35 : 0) },
      end() { cflash.alpha = 0 },
    }),
    rare([50, 120], [20, 28], {
      start() { plane.visible = true },
      step(t, env) {
        plane.position.set(-u + t * (w + 2 * u), sea + u * 0.35 + Math.sin(t * 3) * u * 0.1)
        strobe.alpha = (env.T % 1.3) < 0.08 ? 0.6 : 0
        red.alpha = 0.5
      },
      end() { plane.visible = false },
    }, 40),
    rare([60, 140], [18, 24], {
      start() { condor.visible = true },
      step(t, env) {
        const a = t * Math.PI * 2.4
        condor.position.set(w * 0.5 + Math.cos(a) * w * 0.4, sea * 0.55 + Math.sin(a) * u * 0.5)
        condor.scale.set(0.7 + 0.3 * Math.sin(a))
        bird(condor, u * 0.7, 0x05060c, Math.sin(env.T * 0.5) * 0.4) // soaring, barely flapping
        condor.alpha = Math.min(1, t * 6, (1 - t) * 6)
      },
      end() { condor.visible = false },
    }, 25),
  )
}

export const summitScene: SceneDef = {
  id: 'summit',
  label: 'Sobre las nubes',
  drawBackdrop: drawSummit,
  createAmbient(ctx, layers, tex) {
    const { sea } = geo(ctx)
    const clouds = layer(layers.back)
    // slow cloud billows drifting over the sea
    const billows = Array.from({ length: 7 }, (_, i) => {
      const s = light(clouds, tex.smoke, rand(0, ctx.w), sea + (i / 7) * (ctx.baseY - sea) * 0.8, ctx.u * 2, 0xb8c4ea, 0.16)
      s.blendMode = 'normal'
      s.scale.set((ctx.u * rand(4, 7)) / 128, (ctx.u * rand(0.8, 1.4)) / 128)
      return { s, v: rand(3, 8) * (Math.random() < 0.5 ? -1 : 1) }
    })
    return combine(
      createSky(ctx, layers.back, tex, sea, 50),
      {
        update(env) {
          for (const b of billows) {
            b.s.x += b.v * env.dt
            if (b.s.x > ctx.w + ctx.u * 3) b.s.x = -ctx.u * 3
            if (b.s.x < -ctx.u * 3) b.s.x = ctx.w + ctx.u * 3
          }
        },
      },
      createSummitLife(ctx, layers.back, layers.front, tex),
    )
  },
}
