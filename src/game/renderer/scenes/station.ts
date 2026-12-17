import { Container, Graphics } from 'pixi.js'
import { combine, createGrass, createSky, drawMoon, drawStars } from './common'
import { backdrop, clearZone, clearing, glow, ground, layer, light, quadruped, rare, shape, vgrad } from './kit'
import type { Ambient, SceneCtx, SceneDef, Tex } from './types'

/** Abandoned railway station: a night train rushes by, crossing lights, a signal that changes, a dying lamp, a stray dog that comes to rest. */

const geo = (c: SceneCtx) => {
  const horizon = Math.max(c.h * 0.36, c.baseY - 1.9 * c.u)
  const platform = horizon + 0.35 * c.u
  const rail = c.baseY - 0.75 * c.u
  return { horizon, platform, rail, signal: { x: c.w * 0.9, y: rail - 1.2 * c.u }, lamp: { x: c.w * 0.34, y: platform - 1.05 * c.u } }
}

function drawStation(ctx: SceneCtx): HTMLCanvasElement {
  const { w, h, u } = ctx
  const { horizon, platform, rail, signal, lamp } = geo(ctx)
  const { c, g, rnd, sr } = backdrop(ctx, 1414)

  vgrad(g, w, 0, horizon, ['#03040a', '#0c1020', '#20223a', '#3a3448'], h)
  drawStars(g, rnd, w, horizon * 0.8, 140, 1.2)
  drawMoon(g, w * 0.82, horizon * 0.25, u * 0.6, 'rgba(220,210,200,0.28)')
  // distant town glow + lights
  const dome = g.createRadialGradient(w * 0.25, horizon, 0, w * 0.25, horizon, w * 0.5)
  dome.addColorStop(0, 'rgba(255,160,90,0.2)')
  dome.addColorStop(1, 'rgba(255,160,90,0)')
  g.fillStyle = dome
  g.fillRect(0, 0, w, horizon)
  g.fillStyle = '#121220'
  g.fillRect(0, horizon - u * 0.1, w, u * 0.3)
  for (let i = 0; i < 30; i++) glow(g, sr(0, w * 0.6), horizon - sr(0, 0.08) * u, sr(1.5, 3), '255,190,120', 0.6)

  // station building (left) + canopy over the platform
  const bx = w * 0.02, bw = w * 0.5, bt = platform - u * 1.5
  g.fillStyle = '#16141a'
  g.fillRect(bx, bt, bw, platform - bt)
  g.beginPath()
  g.moveTo(bx - u * 0.1, bt)
  g.lineTo(bx + bw * 0.5, bt - u * 0.45)
  g.lineTo(bx + bw + u * 0.1, bt)
  g.fill()
  // windows: dark, some broken (lighter shards)
  for (let i = 0; i < 4; i++) {
    const wx = bx + u * 0.25 + i * (bw - u * 0.4) / 4
    g.fillStyle = '#07070b'
    g.fillRect(wx, bt + u * 0.35, u * 0.35, u * 0.55)
    g.strokeStyle = 'rgba(150,150,170,0.25)'
    g.lineWidth = 1
    g.strokeRect(wx, bt + u * 0.35, u * 0.35, u * 0.55)
    if (i % 2 === 0) {
      g.fillStyle = 'rgba(130,140,170,0.15)'
      g.beginPath()
      g.moveTo(wx, bt + u * 0.35)
      g.lineTo(wx + u * 0.2, bt + u * 0.35)
      g.lineTo(wx + u * 0.05, bt + u * 0.6)
      g.fill()
    }
  }
  // stopped clock
  const ckx = bx + bw * 0.5, cky = bt - u * 0.15
  g.fillStyle = '#8a8478'
  g.beginPath()
  g.arc(ckx, cky, u * 0.14, 0, Math.PI * 2)
  g.fill()
  g.strokeStyle = '#1a1612'
  g.lineWidth = 1.5
  g.beginPath()
  g.moveTo(ckx, cky)
  g.lineTo(ckx + u * 0.06, cky - u * 0.07)
  g.moveTo(ckx, cky)
  g.lineTo(ckx - u * 0.02, cky + u * 0.1)
  g.stroke()
  // canopy
  g.fillStyle = '#0e0c10'
  g.fillRect(bx + bw, platform - u * 1.2, w * 0.4, u * 0.08)
  for (const px of [0.55, 0.72, 0.88]) g.fillRect(w * px, platform - u * 1.15, u * 0.05, u * 1.15)
  // name board
  g.fillStyle = '#1c2a3a'
  g.fillRect(w * 0.62, platform - u * 0.9, u * 0.9, u * 0.22)
  g.fillStyle = 'rgba(220,220,210,0.55)'
  g.font = `${u * 0.13}px Georgia, serif`
  g.textAlign = 'center'
  g.fillText('ESTACIÓN', w * 0.62 + u * 0.45, platform - u * 0.74)
  // platform edge
  g.fillStyle = '#2a2622'
  g.fillRect(0, platform, w, u * 0.12)
  g.fillStyle = 'rgba(220,190,90,0.35)'
  g.fillRect(0, platform + u * 0.02, w, u * 0.02)
  vgrad(g, w, platform + u * 0.12, rail, ['#14121a', '#0c0a0e'], rail, platform + u * 0.12)
  // lamp post
  g.strokeStyle = '#0a0a0c'
  g.lineWidth = Math.max(1, u * 0.03)
  g.beginPath()
  g.moveTo(lamp.x, platform)
  g.lineTo(lamp.x, lamp.y)
  g.lineTo(lamp.x + u * 0.15, lamp.y)
  g.stroke()
  // signal post
  g.beginPath()
  g.moveTo(signal.x, rail + u * 0.1)
  g.lineTo(signal.x, signal.y)
  g.stroke()
  g.fillStyle = '#0a0a0c'
  g.beginPath()
  g.roundRect(signal.x - u * 0.08, signal.y - u * 0.3, u * 0.16, u * 0.34, u * 0.05)
  g.fill()

  // the tracks: ballast, sleepers, two rails
  ground(g, ctx, ['#2a2620', '#1a1714', '#060505'], undefined, 0.4)
  g.fillStyle = '#1e1b18'
  g.fillRect(0, rail - u * 0.2, w, u * 0.38)
  g.fillStyle = '#120f0c'
  for (let x = sr(0, u * 0.3); x < w; x += u * 0.3) g.fillRect(x, rail - u * 0.12, u * 0.12, u * 0.26)
  g.fillStyle = '#6a6460'
  g.fillRect(0, rail - u * 0.08, w, u * 0.025)
  g.fillRect(0, rail + u * 0.08, w, u * 0.03)
  g.fillStyle = 'rgba(255,240,220,0.25)'
  g.fillRect(0, rail - u * 0.08, w, 1)
  g.fillRect(0, rail + u * 0.08, w, 1)
  clearing(g, ctx, '34,30,26')
  // crossing sign posts (lights animated)
  g.strokeStyle = '#0c0b0c'
  g.lineWidth = Math.max(1, u * 0.03)
  g.beginPath()
  g.moveTo(w * 0.06, ctx.baseY + u * 0.1)
  g.lineTo(w * 0.06, rail - u * 0.9)
  g.moveTo(w * 0.06 - u * 0.2, rail - u * 1.1)
  g.lineTo(w * 0.06 + u * 0.2, rail - u * 0.8)
  g.moveTo(w * 0.06 + u * 0.2, rail - u * 1.1)
  g.lineTo(w * 0.06 - u * 0.2, rail - u * 0.8)
  g.moveTo(w * 0.06 - u * 0.18, rail - u * 0.6)
  g.lineTo(w * 0.06 + u * 0.18, rail - u * 0.6)
  g.stroke()
  // old bench + suitcase forgotten on the platform
  g.fillStyle = '#100d0a'
  g.fillRect(w * 0.75, platform - u * 0.25, u * 0.7, u * 0.05)
  g.fillRect(w * 0.75, platform - u * 0.42, u * 0.7, u * 0.04)
  g.fillRect(w * 0.76, platform - u * 0.25, u * 0.03, u * 0.25)
  g.fillRect(w * 0.75 + u * 0.64, platform - u * 0.25, u * 0.03, u * 0.25)
  g.fillStyle = '#2a1a12'
  g.fillRect(w * 0.48, platform - u * 0.2, u * 0.26, u * 0.2)
  return c
}

function makeCar(u: number, len: number, tex: Tex, passenger: boolean): Container {
  const c = new Container()
  const g = new Graphics()
  g.roundRect(-len / 2, -u * 0.62, len, u * 0.55, u * 0.05).fill(passenger ? 0x1a2430 : 0x2a1a14)
  g.rect(-len / 2, -u * 0.12, len, u * 0.04).fill(0x08080a)
  for (const x of [-len * 0.35, -len * 0.25, len * 0.25, len * 0.35]) g.circle(x, -u * 0.05, u * 0.05).fill(0x050506)
  c.addChild(g)
  if (passenger) {
    for (let x = -len / 2 + u * 0.12; x < len / 2 - u * 0.15; x += u * 0.2) {
      const lit = Math.random() < 0.8
      g.rect(x, -u * 0.5, u * 0.14, u * 0.16).fill({ color: lit ? 0xf3d890 : 0x0a0e14, alpha: lit ? 0.9 : 1 })
      if (lit && Math.random() < 0.3) g.circle(x + u * 0.07, -u * 0.4, u * 0.035).fill(0x2a2018) // a passenger
    }
    const glowS = light(c, tex.soft, 0, -u * 0.4, len * 0.8, 0xffd890, 0.15, 1)
    glowS.scale.y = (u * 0.6) / 128
  }
  return c
}

function createStationLife(ctx: SceneCtx, back: Container, tex: Tex): Ambient {
  const { u, w } = ctx
  const { rail, signal, lamp, platform } = geo(ctx)
  const lampS = light(back, tex.soft, lamp.x + u * 0.15, lamp.y + u * 0.05, u * 0.5, 0xffc88a, 0.8)
  const pool = light(back, tex.soft, lamp.x + u * 0.15, platform, u * 1.2, 0xffb070, 0.15, 2)
  const red = light(back, tex.soft, signal.x, signal.y - u * 0.2, u * 0.16, 0xff2a1a, 0.9)
  const green = light(back, tex.soft, signal.x, signal.y - u * 0.05, u * 0.16, 0x2aff7a, 0)
  const xa = light(back, tex.soft, w * 0.06 - u * 0.14, rail - u * 0.6, u * 0.16, 0xff2010, 0)
  const xb = light(back, tex.soft, w * 0.06 + u * 0.14, rail - u * 0.6, u * 0.16, 0xff2010, 0)

  // train: loco + cars, built once
  const train = layer(back)
  const carLen = u * 2.2
  const head = new Graphics()
  head.roundRect(-carLen / 2, -u * 0.7, carLen, u * 0.63, u * 0.08).fill(0x202830)
  head.rect(carLen / 2 - u * 0.4, -u * 0.6, u * 0.25, u * 0.2).fill({ color: 0xf3d890, alpha: 0.7 })
  train.addChild(head)
  const beam = light(train, tex.soft, carLen / 2 + u * 1.4, -u * 0.25, u * 0.6, 0xfff4d0, 0.35, 6)
  light(train, tex.soft, carLen / 2, -u * 0.25, u * 0.2, 0xfff8e0, 1)
  let passenger = true
  const cars: Container[] = []
  const rebuild = () => {
    for (const c of cars) c.destroy({ children: true })
    cars.length = 0
    const n = passenger ? 5 : 8
    for (let i = 0; i < n; i++) {
      const c = makeCar(u, carLen, tex, passenger)
      c.x = -(i + 1) * (carLen + u * 0.08)
      train.addChild(c)
      cars.push(c)
    }
  }
  rebuild()
  train.visible = false
  let dir = 1
  const total = () => (cars.length + 1) * (carLen + u * 0.08)

  const dog = shape(back, () => {})
  dog.visible = false

  return combine(
    {
      update(env) {
        const dying = Math.sin(env.T * 0.7) > 0.8
        lampS.alpha = dying ? (Math.sin(env.T * 37) > 0.3 ? 0.8 : 0.1) : 0.8
        pool.alpha = lampS.alpha * 0.18
      },
    },
    rare([30, 70], [9, 9], {
      start() {
        passenger = Math.random() < 0.6
        rebuild()
        dir = Math.random() < 0.5 ? 1 : -1
        train.scale.x = dir
      },
      step(t, env) {
        // 0-.3 warning: signal green + crossing lights; .3-.85 train passes; then clear
        const warn = t < 0.92
        red.alpha = warn ? 0.05 : 0.9
        green.alpha = warn ? 0.9 : 0
        const blink = Math.floor(env.T * 3) % 2
        xa.alpha = warn ? (blink ? 0.95 : 0.05) : 0
        xb.alpha = warn ? (blink ? 0.05 : 0.95) : 0
        if (t > 0.3 && t < 0.9) {
          const p = (t - 0.3) / 0.6
          train.visible = true
          const span = w + total() + carLen
          train.position.set(dir === 1 ? -carLen + p * span : w + carLen - p * span, rail + u * 0.02 + Math.sin(env.T * 30) * 0.6)
          beam.alpha = 0.35
        } else train.visible = false
      },
      end() { train.visible = false; red.alpha = 0.9; green.alpha = 0; xa.alpha = xb.alpha = 0 },
    }, 8),
    rare([60, 140], [35, 45], {
      start() { dog.visible = true },
      step(t, env) {
        // trots along the platform, lies down near the bench, gets up and leaves
        const rest = t > 0.3 && t < 0.75
        const p = t < 0.3 ? t / 0.3 * 0.62 : t > 0.75 ? 0.62 + (t - 0.75) / 0.25 * 0.5 : 0.62
        dog.position.set(-u + p * (w + 2 * u), platform)
        dog.scale.x = 1
        if (rest) {
          dog.clear()
          const L = u * 0.4
          dog.ellipse(0, -L * 0.12, L * 0.42, L * 0.13).fill(0x0a0908)
          dog.ellipse(L * 0.38, -L * 0.18, L * 0.12, L * 0.1).fill(0x0a0908)
          dog.poly([L * 0.34, -L * 0.24, L * 0.38, -L * 0.36, L * 0.44, -L * 0.24]).fill(0x0a0908)
          dog.moveTo(-L * 0.4, -L * 0.1).quadraticCurveTo(-L * 0.55, -L * 0.1 + Math.sin(env.T * 6) * L * 0.08, -L * 0.62, -L * 0.2).stroke({ color: 0x0a0908, width: L * 0.06 })
        } else quadruped(dog, u * 0.4, u * 0.3, 0x0a0908, env.T * 9, { neck: 0.25, ears: true, tail: 0.15 })
      },
      end() { dog.visible = false },
    }, 25),
  )
}

export const stationScene: SceneDef = {
  id: 'station',
  label: 'Estación abandonada',
  drawBackdrop: drawStation,
  createAmbient(ctx, layers, tex) {
    const { horizon } = geo(ctx)
    return combine(
      createSky(ctx, layers.back, tex, horizon, 18),
      createStationLife(ctx, layers.back, tex),
      createGrass(ctx, layers.front, 50, ctx.baseY + ctx.u * 0.9, ctx.h + ctx.u * 0.1, [0x2a2a1a, 0x22261a, 0x34301e], [0.3, 0.6], clearZone(ctx)),
    )
  },
}
