import { Container, Sprite } from 'pixi.js'
import { combine, createGrass, createSky, drawMoon, drawStars } from './common'
import { makeCanvas, rand, seeded } from '../util'
import type { Ambient, Env, SceneCtx, SceneDef, Tex } from './types'

const geo = (c: SceneCtx) => {
  const horizon = Math.max(c.h * 0.22, c.baseY - 2.7 * c.u)
  const shore = c.baseY - 0.6 * c.u
  const mx = c.w * 0.68
  const my = Math.max(c.u * 0.9, horizon - 1.7 * c.u)
  return { horizon, shore, mx, my }
}

function drawBeach(ctx: SceneCtx): HTMLCanvasElement {
  const { w, h, dpr, u, baseY, cx } = ctx
  const { horizon, shore, mx, my } = geo(ctx)
  const c = makeCanvas(w * dpr, h * dpr)
  const g = c.getContext('2d')!
  g.scale(dpr, dpr)
  const rnd = seeded(23)
  const sr = (a: number, b: number) => a + rnd() * (b - a)

  // sky
  const sk = g.createLinearGradient(0, 0, 0, horizon)
  sk.addColorStop(0, '#01040c')
  sk.addColorStop(0.55, '#081a30')
  sk.addColorStop(0.9, '#16445a')
  sk.addColorStop(1, '#2b6b78')
  g.fillStyle = sk
  g.fillRect(0, 0, w, h)
  drawStars(g, rnd, w, horizon * 0.95, 240, 1.4)
  drawMoon(g, mx, my, u, 'rgba(190,225,240,0.42)')

  // sea
  const sea = g.createLinearGradient(0, horizon, 0, shore)
  sea.addColorStop(0, '#1d5668')
  sea.addColorStop(0.25, '#0f3a4c')
  sea.addColorStop(1, '#061c2a')
  g.fillStyle = sea
  g.fillRect(0, horizon, w, shore - horizon + 2)
  // moonlight column on the water
  const col = g.createLinearGradient(0, horizon, 0, shore)
  col.addColorStop(0, 'rgba(190,230,240,0.16)')
  col.addColorStop(1, 'rgba(190,230,240,0.015)')
  g.fillStyle = col
  g.beginPath()
  g.moveTo(mx - u * 0.25, horizon)
  g.lineTo(mx + u * 0.25, horizon)
  g.lineTo(mx + u * 1.3, shore)
  g.lineTo(mx - u * 1.3, shore)
  g.closePath()
  g.fill()
  for (let i = 0; i < 90; i++) {
    const t = Math.pow(rnd(), 1.4)
    const y = horizon + t * (shore - horizon)
    const half = u * (0.25 + 1.05 * t)
    const x = mx + sr(-half, half)
    g.fillStyle = `rgba(215,240,245,${0.1 + 0.4 * (1 - t) * rnd()})`
    g.fillRect(x, y, u * (0.1 + 0.4 * t) * sr(0.5, 1.2), Math.max(1, u * 0.012))
  }
  // horizon glow line
  const hg = g.createLinearGradient(0, horizon - u * 0.25, 0, horizon + u * 0.1)
  hg.addColorStop(0, 'rgba(120,190,200,0)')
  hg.addColorStop(0.7, 'rgba(120,190,200,0.28)')
  hg.addColorStop(1, 'rgba(120,190,200,0)')
  g.fillStyle = hg
  g.fillRect(0, horizon - u * 0.25, w, u * 0.35)

  // distant headland (left) with a lighthouse
  g.fillStyle = '#071a24'
  g.beginPath()
  g.moveTo(-10, horizon + 2)
  g.lineTo(-10, horizon - u * 0.5)
  g.bezierCurveTo(w * 0.08, horizon - u * 0.78, w * 0.16, horizon - u * 0.3, w * 0.3, horizon + 2)
  g.closePath()
  g.fill()
  const lx = w * 0.075
  const ly = horizon - u * 0.66
  g.fillStyle = '#0a2430'
  g.beginPath()
  g.moveTo(lx - u * 0.04, ly + u * 0.2)
  g.lineTo(lx - u * 0.025, ly)
  g.lineTo(lx + u * 0.025, ly)
  g.lineTo(lx + u * 0.04, ly + u * 0.2)
  g.closePath()
  g.fill()

  // sand
  const sand = g.createLinearGradient(0, shore, 0, h)
  sand.addColorStop(0, '#2a3a40')
  sand.addColorStop(0.06, '#4a4d46')
  sand.addColorStop(0.3, '#37362f')
  sand.addColorStop(1, '#0d0c09')
  g.fillStyle = sand
  g.beginPath()
  g.moveTo(0, shore + u * 0.12)
  g.quadraticCurveTo(cx, shore - u * 0.12, w, shore + u * 0.12)
  g.lineTo(w, h)
  g.lineTo(0, h)
  g.closePath()
  g.fill()
  // wet sand sheen
  const wet = g.createLinearGradient(0, shore - u * 0.1, 0, shore + u * 0.5)
  wet.addColorStop(0, 'rgba(120,170,185,0.0)')
  wet.addColorStop(0.3, 'rgba(120,170,185,0.2)')
  wet.addColorStop(1, 'rgba(120,170,185,0)')
  g.fillStyle = wet
  g.fillRect(0, shore - u * 0.1, w, u * 0.6)

  // sand texture
  for (let i = 0; i < 700; i++) {
    const x = rnd() * w
    const y = shore + u * 0.4 + rnd() * (h - shore)
    g.fillStyle = `rgba(${rnd() < 0.5 ? '170,160,130' : '10,9,6'},${0.05 + rnd() * 0.1})`
    g.fillRect(x, y, sr(1, 3), sr(0.6, 1.4))
  }
  // dune ripples
  g.strokeStyle = 'rgba(0,0,0,0.18)'
  g.lineWidth = 1.2
  for (let i = 0; i < 16; i++) {
    const y = baseY + u * (0.8 + i * 0.18) + sr(-4, 4)
    if (y > h) break
    const x0 = sr(-0.1, 0.5) * w
    g.beginPath()
    g.moveTo(x0, y)
    g.quadraticCurveTo(x0 + w * 0.2, y - u * 0.05, x0 + w * sr(0.3, 0.6), y + u * 0.02)
    g.stroke()
  }

  // fire pit: ash ring + dark packed sand
  g.save()
  g.translate(cx, baseY + 0.25 * u)
  g.scale(1, 0.36)
  const pit = g.createRadialGradient(0, 0, 0, 0, 0, u * 2.6)
  pit.addColorStop(0, 'rgba(14,10,8,0.95)')
  pit.addColorStop(0.55, 'rgba(24,20,15,0.6)')
  pit.addColorStop(1, 'rgba(24,20,15,0)')
  g.fillStyle = pit
  g.beginPath()
  g.arc(0, 0, u * 2.6, 0, Math.PI * 2)
  g.fill()
  g.restore()

  // rocks on the sides
  const rock = (x: number, y: number, rw: number, rh: number) => {
    g.fillStyle = '#0a1217'
    g.beginPath()
    g.ellipse(x, y, rw, rh, 0, 0, Math.PI * 2)
    g.fill()
    g.fillStyle = 'rgba(120,150,165,0.18)'
    g.beginPath()
    g.ellipse(x - rw * 0.2, y - rh * 0.3, rw * 0.6, rh * 0.45, 0, 0, Math.PI * 2)
    g.fill()
  }
  rock(w * 0.08, baseY + u * 1.1, u * 0.9, u * 0.5)
  rock(w * 0.16, baseY + u * 1.25, u * 0.5, u * 0.28)
  rock(w * 0.93, baseY + u * 0.75, u * 0.8, u * 0.45)
  rock(w * 0.86, baseY + u * 1.4, u * 0.55, u * 0.3)

  // driftwood
  g.save()
  g.translate(w * 0.82, baseY + u * 1.9)
  g.rotate(-0.08)
  g.fillStyle = '#17120c'
  g.beginPath()
  g.roundRect(-u * 1.1, -u * 0.08, u * 2.2, u * 0.16, u * 0.08)
  g.fill()
  g.strokeStyle = '#17120c'
  g.lineWidth = u * 0.04
  g.beginPath()
  g.moveTo(-u * 0.4, 0)
  g.lineTo(-u * 0.7, -u * 0.3)
  g.moveTo(u * 0.3, 0)
  g.lineTo(u * 0.5, -u * 0.25)
  g.stroke()
  g.restore()

  return c
}

function createWaves(ctx: SceneCtx, parent: Container, tex: Tex): Ambient {
  const { shore, mx, horizon } = geo(ctx)
  const { u, w } = ctx
  const waves = Array.from({ length: 4 }, (_, i) => {
    const s = new Sprite(tex.smoke)
    s.anchor.set(0.5)
    s.tint = 0xcfe9ef
    s.position.x = w / 2
    s.scale.set((w * 1.5) / 128, (u * 0.22) / 128)
    parent.addChild(s)
    return { s, off: i / 4 }
  })
  const glints = Array.from({ length: 22 }, () => {
    const s = new Sprite(tex.soft)
    s.anchor.set(0.5)
    s.blendMode = 'add'
    s.tint = 0xd5f3ff
    const t = Math.pow(Math.random(), 1.4)
    s.position.set(mx + rand(-1, 1) * u * (0.25 + 1.0 * t), horizon + t * (shore - horizon))
    s.scale.set(rand(0.2, 0.6) * u * (0.2 + t) / 128, u * 0.025 / 128)
    parent.addChild(s)
    return { s, ph: rand(0, 6.28), sp: rand(0.8, 2.2), base: 0.8 - 0.4 * t }
  })
  const beacon = new Sprite(tex.soft)
  beacon.anchor.set(0.5)
  beacon.blendMode = 'add'
  beacon.tint = 0xfff0b0
  beacon.position.set(w * 0.075, horizon - u * 0.66)
  beacon.scale.set((u * 0.5) / 128)
  parent.addChild(beacon)
  return {
    update(env: Env) {
      for (const wv of waves) {
        const p = (env.T * 0.09 + wv.off) % 1
        const e = 1 - Math.pow(1 - p, 2)
        wv.s.y = shore - u * 0.75 + e * u * 0.8
        wv.s.x = w / 2 + Math.sin(env.T * 0.3 + wv.off * 6) * u * 0.3
        wv.s.alpha = Math.sin(Math.PI * Math.pow(p, 0.8)) * 0.3
      }
      for (const gl of glints) gl.s.alpha = gl.base * Math.max(0, Math.sin(env.T * gl.sp + gl.ph)) ** 2
      beacon.alpha = Math.pow(Math.max(0, Math.sin(env.T * 0.9)), 8) * 0.9
    },
  }
}

export const beachScene: SceneDef = {
  id: 'beach',
  label: 'Playa',
  drawBackdrop: drawBeach,
  createAmbient(ctx, layers, tex) {
    const { horizon } = geo(ctx)
    const sea = new Container()
    layers.back.addChild(sea)
    const grassY: [number, number] = [ctx.baseY + ctx.u * 1.2, ctx.h + ctx.u * 0.1]
    const clear = (x: number, y: number) => Math.abs(x - ctx.cx) < ctx.u * 2.2 && y < ctx.baseY + ctx.u * 2.2
    return combine(
      createSky(ctx, layers.back, tex, horizon, 30),
      createWaves(ctx, sea, tex),
      createGrass(ctx, layers.front, 34, grassY[0] + ctx.u * 0.3, grassY[1], [0x1b2a1c, 0x24331f, 0x141f14], [0.3, 0.55], clear),
    )
  },
}
