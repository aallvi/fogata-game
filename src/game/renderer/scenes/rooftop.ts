import { Container, Graphics, Text } from 'pixi.js'
import { combine, createSky, drawMoon, drawStars } from './common'
import { backdrop, clearing, glow, layer, light, rare, shape, vgrad } from './kit'
import type { Ambient, SceneCtx, SceneDef, Tex } from './types'
import { rand } from '../util'

/** City rooftop: neon sign that flickers, string lights, a water tower, planes and a helicopter, windows across the street, far fireworks. */

const geo = (c: SceneCtx) => {
  const roof = c.baseY - 0.5 * c.u
  const skyline = Math.max(c.h * 0.42, roof - 1.2 * c.u)
  return { roof, skyline, sign: { x: c.w * 0.26, y: skyline - 1.9 * c.u }, tower: { x: c.w * 0.82, y: roof - 0.35 * c.u } }
}

interface Bld { x: number; w: number; top: number; near: boolean }

function buildings(c: SceneCtx): Bld[] {
  const { skyline, roof } = geo(c)
  const out: Bld[] = []
  let x = -c.u * 0.2
  let i = 0
  while (x < c.w) {
    const bw = c.u * (0.5 + ((i * 37) % 7) / 7 * 0.8)
    const near = i % 3 === 0
    const top = near ? skyline - c.u * (1.4 + ((i * 13) % 5) * 0.35) : skyline - c.u * (0.3 + ((i * 29) % 6) * 0.3)
    out.push({ x, w: bw, top, near })
    x += bw + c.u * 0.05
    i++
  }
  return out.filter((b) => b.top < roof)
}

function drawRooftop(ctx: SceneCtx): HTMLCanvasElement {
  const { w, h, u, baseY } = ctx
  const { roof, skyline, sign, tower } = geo(ctx)
  const { c, g, rnd, sr } = backdrop(ctx, 909)

  vgrad(g, w, 0, skyline, ['#05050f', '#121230', '#3a2a48', '#6a3a48'], h)
  drawStars(g, rnd, w, skyline * 0.5, 40, 1)
  drawMoon(g, w * 0.7, skyline * 0.18, u * 0.7, 'rgba(220,190,210,0.25)')

  // far skyline + near buildings with windows
  g.fillStyle = '#1a1628'
  for (let x = 0; x < w; x += sr(0.2, 0.5) * u) g.fillRect(x, skyline - sr(0.2, 1.0) * u, sr(0.2, 0.5) * u, u * 2)
  for (const b of buildings(ctx)) {
    g.fillStyle = b.near ? '#0c0b16' : '#141222'
    g.fillRect(b.x, b.top, b.w, roof - b.top + u)
    for (let y = b.top + u * 0.1; y < roof; y += u * 0.16) {
      for (let x = b.x + u * 0.06; x < b.x + b.w - u * 0.08; x += u * 0.13) {
        if (rnd() > (b.near ? 0.2 : 0.12)) continue
        g.fillStyle = rnd() < 0.8 ? `rgba(255,200,130,${sr(0.4, 0.85)})` : `rgba(160,200,255,${sr(0.3, 0.7)})`
        g.fillRect(x, y, u * 0.05, u * 0.07)
      }
    }
  }
  // neon sign frame (the letters are animated)
  g.strokeStyle = '#1a1420'
  g.lineWidth = u * 0.03
  g.strokeRect(sign.x - u * 0.95, sign.y - u * 0.3, u * 1.9, u * 0.6)
  g.beginPath()
  g.moveTo(sign.x - u * 0.6, sign.y + u * 0.3)
  g.lineTo(sign.x - u * 0.6, sign.y + u * 0.9)
  g.moveTo(sign.x + u * 0.6, sign.y + u * 0.3)
  g.lineTo(sign.x + u * 0.6, sign.y + u * 0.9)
  g.stroke()

  // glow of the streets below
  const street = g.createLinearGradient(0, roof - u * 1.2, 0, roof)
  street.addColorStop(0, 'rgba(255,150,80,0)')
  street.addColorStop(1, 'rgba(255,150,80,0.25)')
  g.fillStyle = street
  g.fillRect(0, roof - u * 1.2, w, u * 1.2)

  // our roof: parapet + gravel
  vgrad(g, w, roof, h, ['#2a2628', '#1a1718', '#070606'], h, roof)
  g.fillStyle = '#121012'
  g.fillRect(0, roof - u * 0.18, w, u * 0.2)
  g.fillStyle = 'rgba(255,190,140,0.15)'
  g.fillRect(0, roof - u * 0.18, w, 1.5)
  for (let i = 0; i < 260; i++) {
    const y = sr(roof + u * 0.1, h)
    g.fillStyle = `rgba(${sr(60, 110)},${sr(56, 100)},${sr(54, 96)},${sr(0.1, 0.3)})`
    g.fillRect(sr(0, w), y, 1.5, 1.2)
  }
  clearing(g, ctx, '30,26,26', 2.8)

  // water tower on the right
  const tx = tower.x, ty = tower.y
  g.fillStyle = '#0e0c0e'
  for (const lx of [-0.35, -0.1, 0.15, 0.38]) g.fillRect(tx + lx * u, ty - u * 0.9, u * 0.04, u * 0.95)
  g.strokeStyle = '#0e0c0e'
  g.lineWidth = 1.5
  g.beginPath()
  g.moveTo(tx - u * 0.35, ty - u * 0.2)
  g.lineTo(tx + u * 0.4, ty - u * 0.7)
  g.moveTo(tx + u * 0.4, ty - u * 0.2)
  g.lineTo(tx - u * 0.35, ty - u * 0.7)
  g.stroke()
  g.fillStyle = '#1a1412'
  g.fillRect(tx - u * 0.48, ty - u * 1.75, u * 1.0, u * 0.9)
  g.beginPath()
  g.moveTo(tx - u * 0.55, ty - u * 1.75)
  g.lineTo(tx, ty - u * 2.15)
  g.lineTo(tx + u * 0.57, ty - u * 1.75)
  g.fill()
  g.strokeStyle = 'rgba(0,0,0,0.4)'
  for (let k = 0; k < 4; k++) {
    g.beginPath()
    g.moveTo(tx - u * 0.48, ty - u * (1.6 - k * 0.22))
    g.lineTo(tx + u * 0.52, ty - u * (1.6 - k * 0.22))
    g.stroke()
  }
  // AC unit + vent pipe + potted plants on the left
  g.fillStyle = '#16141a'
  g.fillRect(w * 0.02, baseY + u * 0.1, u * 0.7, u * 0.5)
  g.strokeStyle = 'rgba(255,255,255,0.06)'
  for (let k = 0; k < 5; k++) {
    g.beginPath()
    g.moveTo(w * 0.02 + u * 0.08, baseY + u * (0.18 + k * 0.08))
    g.lineTo(w * 0.02 + u * 0.62, baseY + u * (0.18 + k * 0.08))
    g.stroke()
  }
  for (const [px, py] of [[0.12, 1.6], [0.88, 1.3], [0.93, 1.8]]) {
    const x = w * px, y = baseY + u * py
    g.fillStyle = '#2a1a14'
    g.beginPath()
    g.moveTo(x - u * 0.2, y - u * 0.3)
    g.lineTo(x + u * 0.2, y - u * 0.3)
    g.lineTo(x + u * 0.15, y)
    g.lineTo(x - u * 0.15, y)
    g.fill()
    g.fillStyle = '#0c1a10'
    for (let k = 0; k < 7; k++) {
      g.beginPath()
      g.ellipse(x + sr(-0.2, 0.2) * u, y - u * sr(0.4, 0.75), u * 0.08, u * 0.2, sr(-0.7, 0.7), 0, Math.PI * 2)
      g.fill()
    }
  }
  glow(g, w * 0.5, roof, u * 0.1, '255,180,120', 0)
  return c
}

function createRooftopLife(ctx: SceneCtx, back: Container, front: Container, tex: Tex): Ambient {
  const { u, w } = ctx
  const { sign, skyline, roof } = geo(ctx)

  // neon: letters with flicker, one letter dies now and then
  const neon = new Container()
  neon.position.set(sign.x, sign.y)
  back.addChild(neon)
  const word = 'HOTEL'
  const letters = [...word].map((ch, i) => {
    const t = new Text({ text: ch, style: { fontFamily: 'Georgia, serif', fontSize: u * 0.42, fill: 0xff4a8a, fontWeight: '700' } })
    t.anchor.set(0.5)
    t.x = (i - (word.length - 1) / 2) * u * 0.34
    neon.addChild(t)
    return t
  })
  const halo = light(back, tex.soft, sign.x, sign.y, u * 2.4, 0xff3a7a, 0.35, 1.6)
  let dead = -1
  let deadT = rand(8, 20)

  // windows across that switch
  const blds = buildings(ctx)
  const wins = Array.from({ length: 16 }, () => {
    const b = blds[Math.floor(Math.random() * blds.length)]
    const s = light(back, tex.soft, b.x + rand(0.15, 0.85) * b.w, rand(b.top + u * 0.15, roof - u * 0.3), u * 0.12, Math.random() < 0.8 ? 0xffd08a : 0x9ac8ff, 0)
    return { s, on: Math.random() < 0.5, t: rand(3, 25) }
  })
  // a TV flickering blue in one window
  const tvB = blds.find((b) => b.near) ?? blds[0]
  const tv = light(back, tex.soft, tvB.x + tvB.w * 0.5, tvB.top + u * 0.6, u * 0.16, 0x7ab0ff, 0.6)

  // string lights across the front: catenary between two poles
  const bulbs: { s: ReturnType<typeof light>; x: number; y: number; ph: number }[] = []
  const strand = new Graphics()
  front.addChild(strand)
  const y0 = ctx.baseY - u * 2.4
  const N = 16
  for (let i = 0; i <= N; i++) {
    const f = i / N
    const x = -u * 0.2 + f * (w + u * 0.4)
    const y = y0 + Math.sin(f * Math.PI) * u * 0.7
    bulbs.push({ s: light(front, tex.soft, x, y, u * 0.26, i % 4 === 0 ? 0xffc8a0 : 0xffe0a0, 0.9), x, y, ph: rand(0, 6) })
  }

  // airplane: blinking nav lights crossing high
  const plane = layer(back)
  const pRed = light(plane, tex.soft, -u * 0.12, 0, u * 0.08, 0xff3020, 1)
  const pGreen = light(plane, tex.soft, u * 0.12, 0, u * 0.08, 0x30ff60, 1)
  const pStrobe = light(plane, tex.soft, 0, -u * 0.02, u * 0.14, 0xffffff, 0)
  plane.visible = false
  let pdir = 1

  // helicopter with a searchlight sweeping the streets
  const heli = layer(back)
  const beam = light(heli, tex.soft, 0, u * 1.2, u * 0.7, 0xe0f0ff, 0.12, 0.4)
  beam.scale.y = (u * 2.4) / 128
  shape(heli, (g) => {
    g.ellipse(0, 0, u * 0.12, u * 0.06).fill(0x08080c)
    g.rect(u * 0.08, -u * 0.015, u * 0.22, u * 0.025).fill(0x08080c)
  })
  const rotor = shape(heli, (g) => g.rect(-u * 0.2, -u * 0.08, u * 0.4, u * 0.012).fill({ color: 0x08080c, alpha: 0.7 }))
  const heliRed = light(heli, tex.soft, u * 0.3, 0, u * 0.08, 0xff2a20, 1)
  heli.visible = false

  // far fireworks: a burst of sparks behind the skyline
  const sparks = Array.from({ length: 22 }, () => ({ s: light(back, tex.soft, 0, 0, u * 0.08, 0xffffff, 0), a: 0, v: 0 }))
  let fx = 0, fy = 0
  const fcol = [0xff6a6a, 0x8affc0, 0xffd76a, 0x9ab8ff, 0xff9af0]

  return combine(
    {
      update(env) {
        deadT -= env.dt
        if (deadT <= 0) { dead = dead < 0 ? Math.floor(rand(0, word.length)) : -1; deadT = dead < 0 ? rand(10, 25) : rand(2, 6) }
        letters.forEach((l, i) => {
          const buzz = Math.sin(env.T * 40 + i) > 0.96 ? 0.3 : 1
          l.alpha = i === dead ? (Math.sin(env.T * 23) > 0.7 ? 0.6 : 0.08) : 0.9 * buzz
        })
        halo.alpha = 0.3 + 0.05 * Math.sin(env.T * 50)
        for (const wl of wins) {
          wl.t -= env.dt
          if (wl.t <= 0) { wl.on = !wl.on; wl.t = rand(4, 30) }
          wl.s.alpha += ((wl.on ? 0.8 : 0) - wl.s.alpha) * Math.min(1, env.dt * 6)
        }
        tv.alpha = 0.35 + 0.35 * Math.abs(Math.sin(env.T * 3.1) * Math.sin(env.T * 7.3))
        strand.clear()
        strand.moveTo(bulbs[0].x, bulbs[0].y)
        for (const b of bulbs) {
          const sway = Math.sin(env.T * 1.2 + b.x * 0.01) * u * 0.03 * Math.sin((b.x / w) * Math.PI) + env.wind * u * 0.05
          b.s.position.set(b.x + sway * 0.3, b.y + sway)
          b.s.alpha = 0.75 + 0.15 * Math.sin(env.T * 2 + b.ph)
          strand.lineTo(b.s.x, b.s.y - u * 0.03)
        }
        strand.stroke({ color: 0x0a0808, width: 1 })
      },
    },
    rare([25, 60], [14, 20], {
      start() { pdir = Math.random() < 0.5 ? 1 : -1; plane.visible = true },
      step(t, env) {
        plane.position.set(pdir === 1 ? -u + t * (w + 2 * u) : w + u - t * (w + 2 * u), skyline * (0.15 + t * 0.08))
        pStrobe.alpha = (env.T % 1.2) < 0.08 ? 1 : 0
        pRed.alpha = pGreen.alpha = 0.9
      },
      end() { plane.visible = false },
    }, 5),
    rare([60, 150], [18, 26], {
      start() { heli.visible = true },
      step(t, env) {
        heli.position.set(w * (1.1 - t * 1.2), skyline - u * 1.2 + Math.sin(env.T * 0.8) * u * 0.1)
        rotor.scale.x = Math.cos(env.T * 40)
        beam.rotation = Math.sin(env.T * 0.6) * 0.35
        beam.position.set(-Math.sin(beam.rotation) * u * 1.2, Math.cos(beam.rotation) * u * 1.2)
        heliRed.alpha = (env.T % 1) < 0.15 ? 1 : 0.1
      },
      end() { heli.visible = false },
    }, 30),
    rare([40, 100], [2.2, 2.6], {
      start() {
        fx = rand(0.15, 0.85) * w
        fy = rand(0.35, 0.6) * skyline
        const col = fcol[Math.floor(rand(0, fcol.length))]
        sparks.forEach((p, i) => { p.a = (i / sparks.length) * Math.PI * 2; p.v = rand(0.5, 0.7) * u; p.s.tint = col })
      },
      step(t) {
        for (const p of sparks) {
          const r = p.v * Math.sqrt(t) * 1.4
          p.s.position.set(fx + Math.cos(p.a) * r, fy + Math.sin(p.a) * r + t * t * u * 0.4)
          p.s.alpha = t < 0.1 ? t * 10 : (1 - t) * 0.9
        }
      },
      end() { for (const p of sparks) p.s.alpha = 0 },
    }),
  )
}

export const rooftopScene: SceneDef = {
  id: 'rooftop',
  label: 'Azotea',
  drawBackdrop: drawRooftop,
  createAmbient(ctx, layers, tex) {
    const { skyline } = geo(ctx)
    return combine(
      createSky(ctx, layers.back, tex, skyline * 0.5, 8),
      createRooftopLife(ctx, layers.back, layers.front, tex),
    )
  },
}
