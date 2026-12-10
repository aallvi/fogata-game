import { combine, createDrifters, createGrass, createSky, drawMoon, drawStars } from './common'
import { Container, Sprite } from 'pixi.js'
import { makeCanvas, rand, seeded } from '../util'
import type { Ambient, Env, SceneCtx, SceneDef, Tex } from './types'

const geo = (c: SceneCtx) => {
  const horizon = Math.max(c.h * 0.24, c.baseY - 2.3 * c.u)
  const ridge = c.baseY - 0.55 * c.u
  return { horizon, ridge }
}

function drawHill(ctx: SceneCtx): HTMLCanvasElement {
  const { w, h, dpr, u, baseY, cx } = ctx
  const { horizon, ridge } = geo(ctx)
  const c = makeCanvas(w * dpr, h * dpr)
  const g = c.getContext('2d')!
  g.scale(dpr, dpr)
  const rnd = seeded(41)
  const sr = (a: number, b: number) => a + rnd() * (b - a)

  // deep sky
  const sk = g.createLinearGradient(0, 0, 0, horizon)
  sk.addColorStop(0, '#010208')
  sk.addColorStop(0.5, '#080f26')
  sk.addColorStop(0.85, '#1b2650')
  sk.addColorStop(1, '#35456f')
  g.fillStyle = sk
  g.fillRect(0, 0, w, h)

  // milky way: diagonal soft band + dense dust of stars
  g.save()
  g.translate(w * 0.5, horizon * 0.4)
  g.rotate(-0.55)
  const band = g.createLinearGradient(0, -u * 1.6, 0, u * 1.6)
  band.addColorStop(0, 'rgba(160,170,230,0)')
  band.addColorStop(0.5, 'rgba(170,180,235,0.16)')
  band.addColorStop(1, 'rgba(160,170,230,0)')
  g.fillStyle = band
  g.fillRect(-w, -u * 1.6, w * 2, u * 3.2)
  for (let i = 0; i < 520; i++) {
    const x = sr(-w * 0.9, w * 0.9)
    const y = (rnd() + rnd() + rnd() - 1.5) * u * 1.1
    g.fillStyle = `rgba(230,235,255,${0.15 + rnd() * 0.5})`
    g.fillRect(x, y, sr(0.5, 1.4), sr(0.5, 1.4))
  }
  g.restore()
  drawStars(g, rnd, w, horizon * 0.95, 200, 1.5)
  drawMoon(g, w * 0.84, Math.min(horizon * 0.3, u * 1.5), u * 0.8, 'rgba(180,200,240,0.3)')

  // far mountains + haze
  const mount = (base: number, amp: number, color: string, seed: number) => {
    g.beginPath()
    g.moveTo(0, h)
    for (let x = 0; x <= w + 10; x += 10) {
      const y = base - amp * (0.5 + 0.5 * Math.sin(x * 0.006 + seed) * Math.cos(x * 0.0021 + seed * 2) + 0.18 * Math.sin(x * 0.02 + seed * 3))
      g.lineTo(x, y)
    }
    g.lineTo(w, h)
    g.closePath()
    g.fillStyle = color
    g.fill()
  }
  mount(horizon + u * 0.15, u * 0.9, '#141c3a', 1.3)
  const haze = g.createLinearGradient(0, horizon - u * 0.6, 0, horizon + u * 0.7)
  haze.addColorStop(0, 'rgba(90,110,170,0)')
  haze.addColorStop(1, 'rgba(90,110,170,0.35)')
  g.fillStyle = haze
  g.fillRect(0, horizon - u * 0.6, w, u * 1.3)
  mount(horizon + u * 0.7, u * 0.7, '#0c1330', 4.1)

  // valley floor with town lights
  const valley = g.createLinearGradient(0, horizon + u * 0.5, 0, ridge)
  valley.addColorStop(0, '#0a1128')
  valley.addColorStop(1, '#050913')
  g.fillStyle = valley
  g.fillRect(0, horizon + u * 0.6, w, ridge - horizon)
  const towns = [[0.18, 0.55, 14], [0.62, 0.8, 22], [0.86, 0.4, 9], [0.4, 0.95, 7]]
  for (const [tx, ty, n] of towns) {
    const ty0 = horizon + u * 0.7 + (ridge - horizon - u * 0.7) * ty
    for (let i = 0; i < n; i++) {
      const x = tx * w + (rnd() + rnd() - 1) * u * 0.9
      const y = ty0 + (rnd() - 0.5) * u * 0.28
      const r = sr(0.5, 1.2)
      const warm = rnd() < 0.8
      const gl = g.createRadialGradient(x, y, 0, x, y, r * 4)
      gl.addColorStop(0, warm ? 'rgba(255,200,110,0.9)' : 'rgba(180,220,255,0.8)')
      gl.addColorStop(0.3, warm ? 'rgba(255,170,80,0.35)' : 'rgba(150,200,255,0.3)')
      gl.addColorStop(1, 'rgba(255,170,80,0)')
      g.fillStyle = gl
      g.fillRect(x - r * 4, y - r * 4, r * 8, r * 8)
    }
  }
  // road of lights
  g.strokeStyle = 'rgba(255,190,110,0.4)'
  g.setLineDash([2, 5])
  g.lineWidth = 1.2
  g.beginPath()
  g.moveTo(0, ridge - u * 0.35)
  g.quadraticCurveTo(w * 0.4, horizon + u * 1.2, w, horizon + u * 0.9)
  g.stroke()
  g.setLineDash([])
  const fog = g.createLinearGradient(0, ridge - u * 1.6, 0, ridge)
  fog.addColorStop(0, 'rgba(80,100,160,0)')
  fog.addColorStop(1, 'rgba(80,100,160,0.28)')
  g.fillStyle = fog
  g.fillRect(0, ridge - u * 1.6, w, u * 1.6)

  // hilltop ground
  g.beginPath()
  g.moveTo(0, ridge + u * 0.55)
  g.quadraticCurveTo(w * 0.3, ridge - u * 0.1, cx, ridge + u * 0.05)
  g.quadraticCurveTo(w * 0.75, ridge + u * 0.2, w, ridge + u * 0.5)
  g.lineTo(w, h)
  g.lineTo(0, h)
  g.closePath()
  const gg = g.createLinearGradient(0, ridge - u * 0.3, 0, h)
  gg.addColorStop(0, '#1b2a2a')
  gg.addColorStop(0.3, '#121d1d')
  gg.addColorStop(1, '#040807')
  g.fillStyle = gg
  g.fill()
  // rim light from the moon on the ridge
  g.strokeStyle = 'rgba(150,170,220,0.25)'
  g.lineWidth = 1.4
  g.beginPath()
  g.moveTo(0, ridge + u * 0.55)
  g.quadraticCurveTo(w * 0.3, ridge - u * 0.1, cx, ridge + u * 0.05)
  g.quadraticCurveTo(w * 0.75, ridge + u * 0.2, w, ridge + u * 0.5)
  g.stroke()

  // clearing + ash
  g.save()
  g.translate(cx, baseY + 0.25 * u)
  g.scale(1, 0.36)
  const pit = g.createRadialGradient(0, 0, 0, 0, 0, u * 3.2)
  pit.addColorStop(0, 'rgba(40,32,22,0.9)')
  pit.addColorStop(0.5, 'rgba(30,30,22,0.5)')
  pit.addColorStop(1, 'rgba(20,30,22,0)')
  g.fillStyle = pit
  g.beginPath()
  g.arc(0, 0, u * 3.2, 0, Math.PI * 2)
  g.fill()
  const ash = g.createRadialGradient(0, 0, 0, 0, 0, u * 1.8)
  ash.addColorStop(0, 'rgba(14,10,8,0.95)')
  ash.addColorStop(1, 'rgba(20,14,10,0)')
  g.fillStyle = ash
  g.beginPath()
  g.arc(0, 0, u * 1.8, 0, Math.PI * 2)
  g.fill()
  g.restore()

  // lone tree on the right
  const tx = w * 0.86
  const ty = ridge + u * 0.4
  g.fillStyle = '#05080d'
  g.beginPath()
  g.moveTo(tx - u * 0.07, ty)
  g.quadraticCurveTo(tx - u * 0.03, ty - u * 0.7, tx - u * 0.1, ty - u * 1.15)
  g.lineTo(tx + u * 0.1, ty - u * 1.15)
  g.quadraticCurveTo(tx + u * 0.04, ty - u * 0.7, tx + u * 0.07, ty)
  g.closePath()
  g.fill()
  for (let i = 0; i < 9; i++) {
    g.beginPath()
    g.ellipse(tx + sr(-0.6, 0.6) * u, ty - u * (1.35 + sr(-0.1, 0.45)), u * sr(0.35, 0.65), u * sr(0.25, 0.4), 0, 0, Math.PI * 2)
    g.fill()
  }
  // rocks
  g.fillStyle = '#070d12'
  for (const [rx, ry, a, b] of [[0.1, 1.2, 0.8, 0.42], [0.2, 1.5, 0.45, 0.25], [0.78, 1.7, 0.7, 0.36]]) {
    g.beginPath()
    g.ellipse(w * rx, baseY + u * ry, u * a, u * b, 0, 0, Math.PI * 2)
    g.fill()
  }

  return c
}

function createTownLights(ctx: SceneCtx, parent: Container, tex: Tex): Ambient {
  const { horizon, ridge } = geo(ctx)
  const lights = Array.from({ length: 9 }, () => {
    const s = new Sprite(tex.soft)
    s.anchor.set(0.5)
    s.blendMode = 'add'
    s.tint = Math.random() < 0.8 ? 0xffc070 : 0xb0d8ff
    s.position.set(rand(0.1, 0.95) * ctx.w, rand(horizon + ctx.u * 0.75, ridge - ctx.u * 0.2))
    s.scale.set(rand(5, 9) / 128)
    parent.addChild(s)
    return { s, ph: rand(0, 6.28), sp: rand(0.6, 2) }
  })
  return { update(env: Env) { for (const l of lights) l.s.alpha = 0.25 + 0.35 * Math.max(0, Math.sin(env.T * l.sp + l.ph)) } }
}

export const hillScene: SceneDef = {
  id: 'hill',
  label: 'Cerro',
  drawBackdrop: drawHill,
  createAmbient(ctx, layers, tex) {
    const { horizon, ridge } = geo(ctx)
    const clouds = new Container()
    layers.back.addChild(clouds)
    const clear = (x: number, y: number) => Math.abs(x - ctx.cx) < ctx.u * 2.2 && y < ctx.baseY + ctx.u * 2
    return combine(
      createSky(ctx, layers.back, tex, horizon, 34),
      createDrifters(ctx, clouds, tex, 4, { tint: 0x5a6aa0, alpha: 0.13, yFrom: horizon * 0.25, yStep: horizon * 0.2, wU: 6, hU: 0.9, speed: [5, 12] }),
      createTownLights(ctx, layers.back, tex),
      createDrifters(ctx, layers.front, tex, 3, { tint: 0x8a9ac8, alpha: 0.06, yFrom: ridge - ctx.u * 0.6, yStep: ctx.u * 0.7, wU: 8, hU: 1.2, speed: [4, 9] }),
      createGrass(ctx, layers.front, 70, ridge + ctx.u * 0.9, ctx.h + ctx.u * 0.1, [0x16241f, 0x1c2e26, 0x0f1a16, 0x24382c], [0.25, 0.5], clear),
    )
  },
}
