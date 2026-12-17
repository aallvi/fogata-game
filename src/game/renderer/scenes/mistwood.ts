import { Container } from 'pixi.js'
import { combine, createDrifters, createFireflies } from './common'
import { backdrop, bird, clearing, ground, layer, light, particles, rare, shape, vgrad, type G } from './kit'
import type { Ambient, SceneCtx, SceneDef, Tex } from './types'

/** Old-growth redwoods in fog: moonbeams through the canopy, falling leaves, an owl in a hollow, a will-o'-the-wisp. */

const geo = (c: SceneCtx) => ({ floor: c.baseY - 0.5 * c.u, hollow: { x: c.w * 0.14, y: c.baseY - 2.4 * c.u } })

function trunk(g: G, x: number, bw: number, top: number, bottom: number, col: string, rim: string, rnd: () => number) {
  g.fillStyle = col
  g.beginPath()
  g.moveTo(x - bw * 0.5, top)
  g.lineTo(x + bw * 0.5, top)
  g.quadraticCurveTo(x + bw * 0.55, bottom - bw * 0.6, x + bw * 0.9, bottom)
  g.lineTo(x - bw * 0.9, bottom)
  g.quadraticCurveTo(x - bw * 0.55, bottom - bw * 0.6, x - bw * 0.5, top)
  g.fill()
  // bark grooves + moon rim on the left
  g.strokeStyle = 'rgba(0,0,0,0.25)'
  g.lineWidth = Math.max(1, bw * 0.04)
  for (let i = 0; i < 5; i++) {
    const gx = x - bw * 0.35 + (i / 4) * bw * 0.7 + (rnd() - 0.5) * bw * 0.1
    g.beginPath()
    g.moveTo(gx, top)
    g.lineTo(gx + (rnd() - 0.5) * bw * 0.1, bottom - bw * 0.3)
    g.stroke()
  }
  g.strokeStyle = rim
  g.lineWidth = Math.max(1, bw * 0.05)
  g.beginPath()
  g.moveTo(x - bw * 0.48, top)
  g.quadraticCurveTo(x - bw * 0.53, bottom - bw * 0.6, x - bw * 0.85, bottom)
  g.stroke()
}

function drawMist(ctx: SceneCtx): HTMLCanvasElement {
  const { w, h, u } = ctx
  const { floor, hollow } = geo(ctx)
  const { c, g, rnd, sr } = backdrop(ctx, 1111)

  vgrad(g, w, 0, floor, ['#05090a', '#0e1818', '#22302e', '#34443c'], h)
  // depth layers of trunks, each farther = paler (fog)
  const layers = [
    { n: 9, bw: [0.12, 0.25], col: '#2a3836', rim: 'rgba(200,220,220,0.08)', fog: 0.28 },
    { n: 7, bw: [0.25, 0.45], col: '#18221f', rim: 'rgba(200,220,220,0.12)', fog: 0.16 },
    { n: 4, bw: [0.5, 0.8], col: '#0a100d', rim: 'rgba(200,230,220,0.2)', fog: 0.05 },
  ]
  for (const L of layers) {
    for (let i = 0; i < L.n; i++) {
      const x = (w * (i + 0.5)) / L.n + sr(-0.3, 0.3) * (w / L.n)
      if (L.n === 4 && Math.abs(x - ctx.cx) < u * 1.4) continue
      trunk(g, x, u * sr(L.bw[0], L.bw[1]), -5, floor + u * 0.2, L.col, L.rim, rnd)
    }
    const fog = g.createLinearGradient(0, 0, 0, floor + u * 0.3)
    fog.addColorStop(0, `rgba(150,175,170,${L.fog * 0.4})`)
    fog.addColorStop(0.7, `rgba(150,175,170,${L.fog * 0.6})`)
    fog.addColorStop(1, `rgba(150,175,170,${L.fog})`)
    g.fillStyle = fog
    g.fillRect(0, 0, w, floor + u * 0.3)
  }
  // the hollow tree (near, left)
  trunk(g, hollow.x, u * 1.1, -5, floor + u * 0.6, '#0e1410', 'rgba(200,230,220,0.22)', rnd)
  g.fillStyle = '#030504'
  g.beginPath()
  g.ellipse(hollow.x, hollow.y, u * 0.2, u * 0.3, 0, 0, Math.PI * 2)
  g.fill()

  ground(g, ctx, ['#2a3a2c', '#18241a', '#040806'], 'rgba(200,230,210,0.15)')
  clearing(g, ctx, '34,32,24')
  // ferns
  const fern = (x: number, y: number, len: number, a: number) => {
    g.strokeStyle = '#1e3a24'
    g.lineWidth = 1.2
    const ex = x + Math.cos(a) * len, ey = y + Math.sin(a) * len
    g.beginPath()
    g.moveTo(x, y)
    g.quadraticCurveTo((x + ex) / 2, (y + ey) / 2 - len * 0.2, ex, ey)
    g.stroke()
    for (let k = 1; k < 9; k++) {
      const t = k / 9
      const px = x + (ex - x) * t, py = y + (ey - y) * t - len * 0.2 * Math.sin(Math.PI * t)
      const l = len * 0.22 * (1 - t * 0.7)
      g.beginPath()
      g.moveTo(px, py)
      g.lineTo(px + Math.cos(a - 1.2) * l, py + Math.sin(a - 1.2) * l)
      g.moveTo(px, py)
      g.lineTo(px + Math.cos(a + 1.2) * l * 0.8, py + Math.sin(a + 1.2) * l * 0.8)
      g.stroke()
    }
  }
  for (const [fx, fy] of [[0.05, 1.5], [0.18, 1.9], [0.86, 1.3], [0.96, 1.8], [0.7, 2.6], [0.3, 2.7]]) {
    for (let k = 0; k < 6; k++) fern(w * fx, ctx.baseY + u * fy, u * sr(0.5, 0.9), -Math.PI / 2 + (k - 2.5) * 0.45)
  }
  // mushrooms at the base of the hollow tree
  for (let i = 0; i < 4; i++) {
    const mx = hollow.x + u * (0.3 + i * 0.14), my = floor + u * 0.55 + i * 2
    g.fillStyle = '#c8b8a0'
    g.fillRect(mx - 1, my - u * 0.08, 2, u * 0.08)
    g.fillStyle = '#8a4a30'
    g.beginPath()
    g.ellipse(mx, my - u * 0.08, u * 0.05, u * 0.025, 0, Math.PI, 0)
    g.fill()
  }
  return c
}

function createMistLife(ctx: SceneCtx, back: Container, front: Container, tex: Tex): Ambient {
  const { u, w, h } = ctx
  const { hollow, floor } = geo(ctx)
  // moonbeams: long diagonal soft shafts, slowly breathing
  const beams = [0.3, 0.55, 0.78].map((x, i) => {
    const s = light(back, tex.soft, w * x, floor * 0.45, u * 0.7, 0xd8f0e8, 0.12)
    s.scale.y = (floor * 1.3) / 128
    s.rotation = -0.28
    return { s, ph: i * 2 }
  })
  const eyes = [light(back, tex.soft, hollow.x - u * 0.06, hollow.y - u * 0.05, u * 0.09, 0xffd23a, 0), light(back, tex.soft, hollow.x + u * 0.06, hollow.y - u * 0.05, u * 0.09, 0xffd23a, 0)]
  const owl = shape(front, () => {})
  owl.visible = false
  // will-o'-the-wisp: drifts between the trunks
  const wisp = light(back, tex.soft, 0, 0, u * 0.35, 0x8ad8ff, 0)
  const wispCore = light(back, tex.soft, 0, 0, u * 0.1, 0xe0f8ff, 0)
  let wx0 = 0, wdir = 1

  return combine(
    { update(env) { for (const b of beams) b.s.alpha = 0.08 + 0.06 * Math.sin(env.T * 0.2 + b.ph) } },
    rare([25, 60], [12, 20], {
      step(t, env) {
        const blink = (env.T % 3.1) < 0.15 ? 0 : 1
        for (const e of eyes) e.alpha = Math.min(1, t * 4, (1 - t) * 4) * blink * 0.95
      },
      end() { for (const e of eyes) e.alpha = 0 },
    }, 6),
    rare([50, 120], [5, 6], {
      start() { owl.visible = true },
      step(t, env) {
        owl.position.set(hollow.x + t * (w * 0.9), hollow.y + Math.sin(t * Math.PI) * u * 0.6 - t * u * 1.5)
        bird(owl, u * 0.5 * (1 - t * 0.5), 0x060a08, env.T * 7)
      },
      end() { owl.visible = false },
    }),
    rare([40, 100], [16, 22], {
      start() { wdir = Math.random() < 0.5 ? 1 : -1; wx0 = wdir === 1 ? w * 0.25 : w * 0.85 },
      step(t, env) {
        const x = wx0 + wdir * t * w * 0.5 + Math.sin(env.T * 0.9) * u * 0.4
        const y = floor - u * 0.6 + Math.sin(env.T * 1.4) * u * 0.25
        const a = Math.min(1, t * 4, (1 - t) * 4) * (0.7 + 0.3 * Math.sin(env.T * 5))
        wisp.position.set(x, y)
        wispCore.position.set(x, y)
        wisp.alpha = a * 0.6
        wispCore.alpha = a
      },
      end() { wisp.alpha = wispCore.alpha = 0 },
    }, 25),
    particles(ctx, front, tex.soft, 14, { tint: [0x6a5a2a, 0x8a6a30, 0x4a5a2a], px: [5, 9], fall: [0.15, 0.3], sway: 0.6, alpha: [0.5, 0.8], y1: h }),
  )
}

export const mistwoodScene: SceneDef = {
  id: 'mistwood',
  label: 'Bosque de niebla',
  drawBackdrop: drawMist,
  createAmbient(ctx, layers, tex) {
    const { floor } = geo(ctx)
    const mist = layer(layers.back)
    return combine(
      createMistLife(ctx, layers.back, layers.front, tex),
      createDrifters(ctx, mist, tex, 6, { tint: 0xb0c8c0, alpha: 0.1, yFrom: floor * 0.4, yStep: floor * 0.12, wU: 7, hU: 1.4, speed: [3, 8] }),
      createDrifters(ctx, layers.front, tex, 4, { tint: 0xc0d4cc, alpha: 0.08, yFrom: floor + ctx.u * 0.2, yStep: ctx.u * 0.6, wU: 8, hU: 1.2, speed: [2, 6] }),
      createFireflies(ctx, layers.front, tex, 10, -1.2, 1.5, 0xc8ff9a),
    )
  },
}
