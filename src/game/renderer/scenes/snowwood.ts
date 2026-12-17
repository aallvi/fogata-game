import { Container } from 'pixi.js'
import { combine, createDrifters, createSky, drawStars } from './common'
import { backdrop, clearing, ground, layer, light, particles, quadruped, rare, shape, vgrad, type G } from './kit'
import type { Ambient, SceneCtx, SceneDef, Tex } from './types'
import { rand } from '../util'

/** Snowy pine forest: steady snowfall, a cabin with a smoking chimney, a deer, a hare, snow sliding off branches. */

const geo = (c: SceneCtx) => {
  const horizon = Math.max(c.h * 0.3, c.baseY - 2 * c.u)
  return { horizon, cabin: { x: c.w * 0.78, y: horizon + 0.35 * c.u }, midY: horizon + 0.75 * c.u }
}

/** Pine with snow lying on each tier. */
function snowPine(g: G, x: number, by: number, th: number, rnd: () => number, dark = '#0c1620', snow = '#b8c8dc', wk = 0.22) {
  const n = 7
  const tw = th * wk
  const top = by - th
  g.fillStyle = dark
  g.fillRect(x - th * 0.015, by - th * 0.1, th * 0.03, th * 0.1)
  for (let i = n - 1; i >= 0; i--) {
    const f = (i + 1) / n
    const y = top + th * 0.9 * f
    const half = tw * (0.2 + 0.8 * f) * (0.9 + rnd() * 0.2)
    const ty = y - th * 0.9 / n * 1.6
    g.fillStyle = dark
    g.beginPath()
    g.moveTo(x, ty)
    g.lineTo(x + half, y)
    g.lineTo(x - half, y)
    g.closePath()
    g.fill()
    // snow cap: lighter band along the upper slope, thick on the moon side
    g.fillStyle = snow
    g.beginPath()
    g.moveTo(x, ty)
    g.lineTo(x - half * 0.95, y - th * 0.012)
    g.quadraticCurveTo(x - half * 0.4, y - th * 0.05, x, y - th * 0.06)
    g.quadraticCurveTo(x + half * 0.4, y - th * 0.03, x + half * 0.9, y - th * 0.006)
    g.closePath()
    g.globalAlpha = 0.8
    g.fill()
    g.globalAlpha = 1
  }
}

function drawSnow(ctx: SceneCtx): HTMLCanvasElement {
  const { w, h, u, baseY } = ctx
  const { horizon, cabin, midY } = geo(ctx)
  const { c, g, rnd, sr } = backdrop(ctx, 808)
  const fu = Math.min(u, h / 12)

  vgrad(g, w, 0, horizon, ['#060a16', '#121c32', '#2a3852', '#4a5a74'], h)
  drawStars(g, rnd, w, horizon * 0.6, 60, 1)
  // overcast glow where the moon hides
  const mg = g.createRadialGradient(w * 0.3, horizon * 0.25, 0, w * 0.3, horizon * 0.25, u * 2.5)
  mg.addColorStop(0, 'rgba(200,215,240,0.35)')
  mg.addColorStop(1, 'rgba(200,215,240,0)')
  g.fillStyle = mg
  g.fillRect(0, 0, w, horizon)

  // distant snowy slope + far pines
  vgrad(g, w, horizon - u * 0.3, h, ['#5a6a84', '#3a4862', '#1a2232'], h, horizon - u * 0.2)
  for (let i = 0; i < 28; i++) snowPine(g, sr(-0.05, 1.05) * w, horizon + sr(-0.1, 0.15) * u, fu * sr(0.6, 1.1), rnd, '#1e2a3a', '#7a8aa4')
  const fog = g.createLinearGradient(0, horizon - u, 0, horizon + u * 0.3)
  fog.addColorStop(0, 'rgba(120,140,170,0)')
  fog.addColorStop(1, 'rgba(120,140,170,0.35)')
  g.fillStyle = fog
  g.fillRect(0, horizon - u, w, u * 1.3)

  // cabin
  const cx0 = cabin.x, cy0 = cabin.y
  g.fillStyle = '#1a1412'
  g.fillRect(cx0 - u * 0.45, cy0 - u * 0.38, u * 0.9, u * 0.38)
  g.fillStyle = '#c8d6e8'
  g.beginPath()
  g.moveTo(cx0 - u * 0.58, cy0 - u * 0.36)
  g.lineTo(cx0, cy0 - u * 0.75)
  g.lineTo(cx0 + u * 0.58, cy0 - u * 0.36)
  g.lineTo(cx0 + u * 0.5, cy0 - u * 0.32)
  g.lineTo(cx0 - u * 0.5, cy0 - u * 0.32)
  g.fill()
  g.fillStyle = '#1a1412'
  g.fillRect(cx0 + u * 0.2, cy0 - u * 0.82, u * 0.1, u * 0.25)
  g.fillStyle = '#c8d6e8'
  g.fillRect(cx0 + u * 0.18, cy0 - u * 0.86, u * 0.14, u * 0.05)
  g.fillStyle = '#2a1a10'
  g.fillRect(cx0 - u * 0.08, cy0 - u * 0.26, u * 0.16, u * 0.26)

  // mid pines (left group)
  for (let i = 0; i < 7; i++) snowPine(g, sr(0, 0.45) * w, midY + sr(-0.1, 0.2) * u, fu * sr(1.4, 2.2), rnd, '#0e1824', '#9aacc4')
  snowPine(g, w * 0.62, midY - u * 0.05, fu * 1.6, rnd, '#0e1824', '#9aacc4')

  ground(g, ctx, ['#8a9ab4', '#4a5a74', '#141c2a'], 'rgba(230,240,255,0.5)', 0.45)
  // blue snow shadows + sparkle dots
  for (let i = 0; i < 200; i++) {
    const y = sr(baseY - u * 0.2, h)
    const x = sr(0, w)
    g.fillStyle = `rgba(230,240,255,${rnd() * 0.25})`
    g.fillRect(x, y, 1.2, 1.2)
  }
  clearing(g, ctx, '40,40,48', 2.8)
  // snow drifts in the foreground
  g.fillStyle = '#56657e'
  for (const [x, y, a, b] of [[0.05, 1.6, 1.2, 0.4], [0.95, 1.4, 1.0, 0.35], [0.7, 2.4, 1.6, 0.4]]) {
    g.beginPath()
    g.ellipse(w * x, baseY + u * y, u * a, u * b, 0, Math.PI, 0)
    g.fill()
  }
  // framing pines
  snowPine(g, -u * 0.1, h * 1.02, h * 0.68, rnd, '#060c14', '#7a8ca8', 0.17)
  snowPine(g, w + u * 0.15, h * 1.02, h * 0.6, rnd, '#060c14', '#7a8ca8', 0.17)
  return c
}

function createWinterLife(ctx: SceneCtx, back: Container, tex: Tex): Ambient {
  const { u, w } = ctx
  const { cabin, midY, horizon } = geo(ctx)
  const win = [light(back, tex.soft, cabin.x - u * 0.28, cabin.y - u * 0.2, u * 0.22, 0xffb860, 0.9), light(back, tex.soft, cabin.x + u * 0.28, cabin.y - u * 0.2, u * 0.22, 0xffb860, 0.9)]
  // chimney smoke puffs
  const puffs = Array.from({ length: 10 }, (_, i) => {
    const s = light(back, tex.smoke, 0, 0, u * 0.3, 0xa8b4c8, 0)
    s.blendMode = 'normal'
    return { s, t: i / 10 }
  })
  const deer = shape(back, () => {})
  deer.visible = false
  let ddir = 1
  const hare = shape(back, () => {})
  hare.visible = false
  // snow sliding off a branch: a puff of particles
  const clump = Array.from({ length: 14 }, () => ({ s: light(back, tex.soft, 0, 0, u * 0.12, 0xe0ecff, 0), vx: 0, vy: 0 }))
  let cx0 = 0, cy0 = 0

  return combine(
    {
      update(env) {
        for (const [i, s] of win.entries()) s.alpha = 0.8 + 0.1 * Math.sin(env.T * 3 + i * 2)
        for (const p of puffs) {
          p.t = (p.t + env.dt * 0.08) % 1
          p.s.position.set(cabin.x + u * 0.25 + p.t * u * 0.6 + env.wind * p.t * u, cabin.y - u * 0.85 - p.t * u * 1.4)
          p.s.scale.set((u * (0.15 + p.t * 0.7)) / 128)
          p.s.alpha = Math.sin(Math.PI * p.t) * 0.22
        }
      },
    },
    rare([50, 120], [22, 30], {
      start() { ddir = Math.random() < 0.5 ? 1 : -1; deer.visible = true; deer.scale.set(ddir, 1) },
      step(t, env) {
        const stop = t > 0.4 && t < 0.6
        const p = t < 0.4 ? t / 0.4 * 0.45 : t > 0.6 ? 0.45 + (t - 0.6) / 0.4 * 0.55 : 0.45
        const x = ddir === 1 ? -u + p * (w + 2 * u) : w + u - p * (w + 2 * u)
        deer.position.set(x, midY + u * 0.2)
        quadruped(deer, u * 0.45, u * 0.5, 0x10141c, stop ? 0 : env.T * 6, { neck: stop ? 0.5 : 0.35, ears: true, tail: 0.04 })
      },
      end() { deer.visible = false },
    }, 15),
    rare([30, 80], [6, 8], {
      start() { hare.visible = true },
      step(t) {
        const hop = Math.abs(Math.sin(t * Math.PI * 9))
        hare.clear()
        const L = u * 0.18
        hare.ellipse(0, -L * 0.4 - hop * L * 0.5, L * 0.5, L * 0.3).fill(0xdce6f2)
        hare.ellipse(L * 0.4, -L * 0.65 - hop * L * 0.5, L * 0.18, L * 0.15).fill(0xdce6f2)
        hare.ellipse(L * 0.38, -L * 1.0 - hop * L * 0.5, L * 0.05, L * 0.22).fill(0xdce6f2)
        hare.position.set(-u + t * (w * 0.55), ctx.baseY + u * 0.9)
      },
      end() { hare.visible = false },
    }),
    rare([10, 25], [2.5, 2.5], {
      start() {
        cx0 = rand(0.05, 0.45) * w
        cy0 = rand(horizon + u * 0.2, midY - u * 0.4)
        for (const p of clump) { p.s.position.set(cx0, cy0); p.vx = rand(-0.3, 0.3) * u; p.vy = rand(-0.2, 0.3) * u }
      },
      step(t, _env, dt) {
        for (const p of clump) {
          p.vy += u * 1.6 * dt
          p.s.x += p.vx * dt
          p.s.y += p.vy * dt
          p.s.alpha = 0.7 * (1 - t)
        }
      },
      end() { for (const p of clump) p.s.alpha = 0 },
    }),
  )
}

export const snowwoodScene: SceneDef = {
  id: 'snowwood',
  label: 'Bosque nevado',
  drawBackdrop: drawSnow,
  createAmbient(ctx, layers, tex) {
    const { horizon } = geo(ctx)
    const clouds = layer(layers.back)
    const far = layer(layers.back)
    return combine(
      createSky(ctx, layers.back, tex, horizon * 0.6, 8),
      createDrifters(ctx, clouds, tex, 5, { tint: 0x8a9ab4, alpha: 0.16, yFrom: horizon * 0.1, yStep: horizon * 0.15, wU: 7, hU: 1, speed: [3, 7] }),
      createWinterLife(ctx, layers.back, tex),
      particles(ctx, far, tex.soft, 70, { tint: 0xe8f0ff, px: [3, 6], fall: [0.25, 0.45], sway: 0.15, alpha: [0.35, 0.7] }),
      particles(ctx, layers.front, tex.soft, 40, { tint: 0xf0f6ff, px: [7, 13], fall: [0.5, 0.9], sway: 0.25, alpha: [0.5, 0.85] }),
    )
  },
}
