import { Container, Sprite } from 'pixi.js'
import { combine, createSky, drawStars } from './common'
import { backdrop, bird, clearing, ground, haze, light, particles, quadruped, range, rare, shape, vgrad } from './kit'
import type { Ambient, SceneCtx, SceneDef, Tex } from './types'
import { lerpColor } from '../util'

/** Arctic tundra under a living aurora: a glowing tent, an inuksuk, an arctic fox, a snowy owl, drifting snow, aurora surges. */

const geo = (c: SceneCtx) => {
  const horizon = Math.max(c.h * 0.42, c.baseY - 1.6 * c.u)
  return { horizon, tent: { x: c.w * 0.22, y: horizon + 0.35 * c.u } }
}

function drawTundra(ctx: SceneCtx): HTMLCanvasElement {
  const { w, h, u, baseY } = ctx
  const { horizon, tent } = geo(ctx)
  const { c, g, rnd, sr } = backdrop(ctx, 1313)

  vgrad(g, w, 0, horizon, ['#010308', '#041020', '#0a2030', '#183a44'], h)
  drawStars(g, rnd, w, horizon, 260, 1.3)
  range(g, w, h, horizon, u * 0.8, '#2a3a52', 0.4, 1.4)
  range(g, w, h, horizon + u * 0.12, u * 0.35, '#3c4c66', 2.7, 2)
  haze(g, w, horizon + u * 0.2, u * 0.6, '120,200,180', 0.12)
  vgrad(g, w, horizon + u * 0.1, h, ['#6a7c98', '#4a5a76', '#18202e'], h, horizon + u * 0.15)
  for (let i = 0; i < 26; i++) {
    g.strokeStyle = 'rgba(255,255,255,0.08)'
    g.lineWidth = 1
    const y = sr(horizon + u * 0.3, h)
    const x = sr(0, w)
    g.beginPath()
    g.moveTo(x, y)
    g.quadraticCurveTo(x + u * 0.5, y - u * 0.05, x + u * sr(0.8, 1.6), y)
    g.stroke()
  }
  // tent
  g.fillStyle = '#3a1c10'
  g.beginPath()
  g.moveTo(tent.x - u * 0.38, tent.y)
  g.lineTo(tent.x, tent.y - u * 0.42)
  g.lineTo(tent.x + u * 0.38, tent.y)
  g.fill()
  g.strokeStyle = '#120a06'
  g.lineWidth = 1.5
  g.beginPath()
  g.moveTo(tent.x - u * 0.05, tent.y - u * 0.5)
  g.lineTo(tent.x + u * 0.04, tent.y - u * 0.36)
  g.moveTo(tent.x + u * 0.05, tent.y - u * 0.5)
  g.lineTo(tent.x - u * 0.04, tent.y - u * 0.36)
  g.stroke()
  // sled next to it
  g.fillStyle = '#120c08'
  g.fillRect(tent.x + u * 0.5, tent.y - u * 0.08, u * 0.5, u * 0.05)
  g.fillRect(tent.x + u * 0.5, tent.y - u * 0.02, u * 0.55, u * 0.015)

  ground(g, ctx, ['#7a8cac', '#4a5a78', '#121a28'], 'rgba(220,240,255,0.45)', 0.45)
  for (let i = 0; i < 200; i++) {
    g.fillStyle = `rgba(230,245,255,${rnd() * 0.25})`
    g.fillRect(sr(0, w), sr(baseY - u * 0.3, h), 1.2, 1.2)
  }
  clearing(g, ctx, '38,40,48', 2.8)
  // inuksuk (stacked stone figure) on the right
  const ix = w * 0.86, iy = baseY + u * 0.4
  g.fillStyle = '#141820'
  const stone = (x: number, y: number, ww: number, hh: number) => { g.beginPath(); g.roundRect(ix + x * u - ww * u / 2, iy - y * u, ww * u, hh * u, u * 0.03); g.fill() }
  stone(-0.18, 0.45, 0.14, 0.45)
  stone(0.18, 0.45, 0.14, 0.45)
  stone(0, 0.62, 0.7, 0.16)
  stone(0, 0.85, 0.2, 0.22)
  stone(0, 0.97, 0.9, 0.12)
  stone(0, 1.2, 0.18, 0.22)
  g.fillStyle = 'rgba(200,230,255,0.15)'
  g.fillRect(ix - u * 0.45, iy - u * 0.97, u * 0.9, 1.5)
  return c
}

/** Aurora curtains: tall soft streaks along a slowly morphing curve, with a travelling brightness wave. */
function createAurora(ctx: SceneCtx, parent: Container, tex: Tex) {
  const { u, w } = ctx
  const { horizon } = geo(ctx)
  const N = 46
  const rays: { s: Sprite; f: number; top: Sprite }[] = []
  for (let i = 0; i < N; i++) {
    const s = new Sprite(tex.soft)
    s.anchor.set(0.5, 1)
    s.blendMode = 'add'
    parent.addChild(s)
    const top = new Sprite(tex.soft)
    top.anchor.set(0.5, 1)
    top.blendMode = 'add'
    parent.addChild(top)
    rays.push({ s, f: i / (N - 1), top })
  }
  let surge = 0
  const api = {
    surge: (v: number) => (surge = v),
    update(env: { T: number }) {
      for (const r of rays) {
        const x = -w * 0.1 + r.f * w * 1.2
        const base = horizon * (0.55 + 0.12 * Math.sin(r.f * 5 + env.T * 0.07) + 0.06 * Math.sin(r.f * 13 - env.T * 0.11))
        const wave = 0.5 + 0.5 * Math.sin(r.f * 9 - env.T * 0.6) * Math.sin(r.f * 3.3 + env.T * 0.23)
        const hgt = u * (1.6 + 1.4 * wave + surge * 1.2)
        r.s.position.set(x + Math.sin(env.T * 0.3 + r.f * 7) * u * 0.15, base)
        r.s.scale.set((u * 0.9) / 128, hgt / 128)
        r.s.tint = lerpColor(0x30ff9a, 0x50ffd0, wave)
        r.s.alpha = (0.1 + 0.22 * wave) * (1 + surge * 1.5)
        r.top.position.set(r.s.x, base - hgt * 0.45)
        r.top.scale.set((u * 1.1) / 128, (hgt * 0.9) / 128)
        r.top.tint = lerpColor(0x7a4aff, 0xff4ab0, 0.5 + 0.5 * Math.sin(r.f * 4 + env.T * 0.2))
        r.top.alpha = (0.03 + 0.08 * wave) * (1 + surge * 2)
      }
    },
  }
  return api
}

function createTundraLife(ctx: SceneCtx, back: Container, front: Container, tex: Tex): Ambient {
  const { u, w, h } = ctx
  const { horizon, tent } = geo(ctx)
  const aurora = createAurora(ctx, back, tex)
  const tentGlow = light(back, tex.soft, tent.x, tent.y - u * 0.15, u * 0.7, 0xff9a40, 0.45)
  const fox = shape(back, () => {})
  fox.visible = false
  let fdir = 1
  const owl = shape(back, () => {})
  owl.visible = false

  return combine(
    { update(env) { aurora.update(env); tentGlow.alpha = 0.4 + 0.08 * Math.sin(env.T * 4) } },
    rare([40, 90], [10, 14], {
      step(t) { aurora.surge(Math.sin(Math.PI * t)) },
      end() { aurora.surge(0) },
    }, 8),
    rare([45, 110], [16, 22], {
      start() { fdir = Math.random() < 0.5 ? 1 : -1; fox.visible = true; fox.scale.set(fdir, 1) },
      step(t, env) {
        const sit = t > 0.4 && t < 0.62
        const p = t < 0.4 ? t / 0.4 * 0.42 : t > 0.62 ? 0.42 + (t - 0.62) / 0.38 * 0.58 : 0.42
        fox.position.set(fdir === 1 ? -u + p * (w + 2 * u) : w + u - p * (w + 2 * u), horizon + u * 0.75)
        quadruped(fox, u * 0.32, u * 0.22, 0xe8f0fa, sit ? 0 : env.T * 11, { neck: sit ? 0.5 : 0.25, ears: true, tail: 0.25 })
      },
      end() { fox.visible = false },
    }, 20),
    rare([60, 140], [7, 9], {
      start() { owl.visible = true },
      step(t, env) {
        owl.position.set(w * 1.1 - t * w * 1.2, horizon * 0.8 - Math.sin(t * Math.PI) * u * 0.5)
        bird(owl, u * 0.45, 0xdde6f0, env.T * 5)
      },
      end() { owl.visible = false },
    }),
    particles(ctx, front, tex.soft, 30, { tint: 0xe8f4ff, px: [4, 8], fall: [0.02, 0.08], sway: 0.1, alpha: [0.2, 0.45], y0: ctx.baseY - u, y1: h, windK: 5 }),
  )
}

export const tundraScene: SceneDef = {
  id: 'tundra',
  label: 'Tundra',
  drawBackdrop: drawTundra,
  createAmbient(ctx, layers, tex) {
    const { horizon } = geo(ctx)
    return combine(createSky(ctx, layers.back, tex, horizon * 0.5, 22), createTundraLife(ctx, layers.back, layers.front, tex))
  },
}

