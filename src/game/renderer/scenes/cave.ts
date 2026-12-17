import { Container, Graphics } from 'pixi.js'
import { combine, createSky, drawMoon, drawStars } from './common'
import { backdrop, bird, clearing, glow, light, pulse, range, rare, shape, vgrad, type G } from './kit'
import type { Ambient, SceneCtx, SceneDef, Tex } from './types'
import { rand } from '../util'

/** Inside a cave looking out: dripping stalactites, glowworms, cave paintings lit by the fire, bats leaving, a storm outside, eyes in the dark. */

const geo = (c: SceneCtx) => {
  const mouthY = c.baseY - 1.9 * c.u
  return { mouth: { x: c.w * 0.6, y: mouthY, rx: c.w * 0.36, ry: Math.min(1.7 * c.u, mouthY * 0.75) }, floor: c.baseY - 0.4 * c.u }
}

function mouthPath(g: G | Graphics, m: ReturnType<typeof geo>['mouth'], floor: number) {
  // irregular arch: rounded top, ragged sides, open to the floor line
  const pts: [number, number][] = []
  for (let i = 0; i <= 24; i++) {
    const a = Math.PI + (i / 24) * Math.PI
    const j = 1 + 0.07 * Math.sin(i * 2.3) + 0.04 * Math.sin(i * 5.1)
    pts.push([m.x + Math.cos(a) * m.rx * j, m.y + Math.sin(a) * m.ry * j])
  }
  g.moveTo(m.x - m.rx, floor)
  for (const [x, y] of pts) g.lineTo(x, y)
  g.lineTo(m.x + m.rx, floor)
}

function drawCave(ctx: SceneCtx): HTMLCanvasElement {
  const { w, h, u, baseY } = ctx
  const { mouth, floor } = geo(ctx)
  const { c, g, rnd, sr } = backdrop(ctx, 1010)

  // the world outside
  const top = mouth.y - mouth.ry
  vgrad(g, w, top, floor, ['#04081a', '#0e1c3a', '#2a3a5a'], floor)
  drawStars(g, rnd, w, floor - u * 0.6, 160, 1.2)
  drawMoon(g, mouth.x + mouth.rx * 0.45, top + mouth.ry * 0.45, u * 0.6)
  range(g, w, h, floor - u * 0.25, u * 0.6, '#0e1628', 2.1, 1.6)
  range(g, w, h, floor - u * 0.05, u * 0.3, '#080e1a', 4.4, 2.2)

  // cave rock with the mouth cut out
  g.save()
  g.beginPath()
  g.rect(0, 0, w, h)
  mouthPath(g, mouth, floor)
  g.closePath()
  const rock = g.createRadialGradient(mouth.x, mouth.y, mouth.rx * 0.6, mouth.x, mouth.y, Math.max(w, h))
  rock.addColorStop(0, '#2a2018')
  rock.addColorStop(0.35, '#17110d')
  rock.addColorStop(1, '#070504')
  g.fillStyle = rock
  g.fill('evenodd')
  g.restore()
  // rock texture: strata + blotches
  g.save()
  g.beginPath()
  g.rect(0, 0, w, h)
  mouthPath(g, mouth, floor)
  g.closePath()
  g.clip('evenodd')
  for (let i = 0; i < 120; i++) {
    g.fillStyle = `rgba(${rnd() < 0.5 ? '60,46,34' : '10,8,6'},${sr(0.08, 0.25)})`
    g.beginPath()
    g.ellipse(sr(0, w), sr(0, floor), u * sr(0.2, 0.9), u * sr(0.05, 0.2), sr(-0.4, 0.4), 0, Math.PI * 2)
    g.fill()
  }
  g.restore()
  // rim light from the moonlit opening
  g.beginPath()
  mouthPath(g, mouth, floor)
  g.strokeStyle = 'rgba(150,170,210,0.25)'
  g.lineWidth = 2
  g.stroke()

  // stalactites along the ceiling
  for (let i = 0; i < 22; i++) {
    const x = sr(0, w)
    const base = Math.max(0, mouth.y - mouth.ry * Math.sqrt(Math.max(0, 1 - ((x - mouth.x) / mouth.rx) ** 2)) - u * 0.1)
    const len = u * sr(0.2, 0.9)
    const bw = u * sr(0.06, 0.16)
    g.fillStyle = '#120d0a'
    g.beginPath()
    g.moveTo(x - bw, base - 2)
    g.quadraticCurveTo(x - bw * 0.3, base + len * 0.6, x, base + len)
    g.quadraticCurveTo(x + bw * 0.3, base + len * 0.6, x + bw, base - 2)
    g.fill()
  }

  // floor
  vgrad(g, w, floor - u * 0.1, h, ['#2a2018', '#1a130e', '#060403'], h, floor)
  g.fillStyle = 'rgba(140,160,200,0.08)'
  g.beginPath()
  g.ellipse(mouth.x, floor + u * 0.1, mouth.rx * 0.9, u * 0.25, 0, 0, Math.PI * 2)
  g.fill()
  clearing(g, ctx, '36,26,18', 3)
  // stalagmites + boulders
  for (const [x, y, s] of [[0.06, 0.4, 1.1], [0.14, 0.7, 0.6], [0.92, 0.3, 1.3], [0.84, 0.9, 0.5]]) {
    const bx = w * x, by = baseY + u * y, H = u * s
    g.fillStyle = '#0e0a07'
    g.beginPath()
    g.moveTo(bx - H * 0.3, by)
    g.quadraticCurveTo(bx - H * 0.1, by - H * 0.5, bx, by - H)
    g.quadraticCurveTo(bx + H * 0.12, by - H * 0.5, bx + H * 0.3, by)
    g.fill()
  }
  glow(g, w * 0.5, floor, 1, '0,0,0', 0)
  return c
}

/** Paintings on the left wall: hands, deer, a hunter, sun. Drawn in Pixi so the fire can light them. */
function paintings(u: number): Graphics {
  const g = new Graphics()
  const ochre = 0xc0602a
  const red = 0x9a2a1a
  for (const [x, y, r] of [[0, 0, 1], [0.35, 0.1, 0.8]]) {
    const s = u * 0.14 * r
    g.ellipse(u * x, u * y, s * 0.55, s * 0.7).fill({ color: red, alpha: 0.9 })
    for (let f = 0; f < 5; f++) {
      const a = -Math.PI / 2 + (f - 2) * 0.35
      g.moveTo(u * x, u * y).lineTo(u * x + Math.cos(a) * s * 1.4, u * y + Math.sin(a) * s * 1.4).stroke({ color: red, width: s * 0.28, alpha: 0.9 })
    }
  }
  const deer = (x: number, y: number, s: number) => {
    g.ellipse(x, y, s * 0.5, s * 0.2).fill({ color: ochre, alpha: 0.9 })
    for (const lx of [-0.35, -0.2, 0.25, 0.4]) g.moveTo(x + lx * s, y).lineTo(x + lx * s + s * 0.05, y + s * 0.45).stroke({ color: ochre, width: s * 0.06 })
    g.moveTo(x + s * 0.4, y - s * 0.1).lineTo(x + s * 0.6, y - s * 0.4).stroke({ color: ochre, width: s * 0.1 })
    g.moveTo(x + s * 0.6, y - s * 0.4).lineTo(x + s * 0.5, y - s * 0.75).moveTo(x + s * 0.6, y - s * 0.4).lineTo(x + s * 0.8, y - s * 0.7).stroke({ color: ochre, width: s * 0.04 })
  }
  deer(u * 0.2, u * 0.6, u * 0.5)
  deer(u * 0.9, u * 0.4, u * 0.35)
  // stick hunter with spear
  const hx = u * 0.75, hy = u * 0.9
  g.circle(hx, hy - u * 0.25, u * 0.04).fill({ color: red, alpha: 0.9 })
  g.moveTo(hx, hy - u * 0.2).lineTo(hx, hy).moveTo(hx, hy).lineTo(hx - u * 0.06, hy + u * 0.14).moveTo(hx, hy).lineTo(hx + u * 0.06, hy + u * 0.14)
    .moveTo(hx, hy - u * 0.15).lineTo(hx + u * 0.12, hy - u * 0.2).moveTo(hx - u * 0.1, hy - u * 0.05).lineTo(hx + u * 0.25, hy - u * 0.35).stroke({ color: red, width: u * 0.02 })
  g.circle(u * 1.1, -u * 0.1, u * 0.09).stroke({ color: ochre, width: u * 0.02 })
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2
    g.moveTo(u * 1.1 + Math.cos(a) * u * 0.12, -u * 0.1 + Math.sin(a) * u * 0.12).lineTo(u * 1.1 + Math.cos(a) * u * 0.18, -u * 0.1 + Math.sin(a) * u * 0.18).stroke({ color: ochre, width: u * 0.015 })
  }
  return g
}

function createCaveLife(ctx: SceneCtx, back: Container, front: Container, tex: Tex): Ambient {
  const { u, w } = ctx
  const { mouth, floor } = geo(ctx)
  const art = paintings(u)
  art.position.set(w * 0.03, ctx.baseY - u * 2.2)
  art.rotation = -0.06
  back.addChild(art)

  // glowworms on the ceiling
  const worms = Array.from({ length: 30 }, () => {
    let x = rand(0, w)
    let y = rand(0, mouth.y - mouth.ry * 0.6)
    if (Math.abs(x - mouth.x) < mouth.rx * 0.9 && y > mouth.y - mouth.ry * 1.1) { x = rand(0, 1) < 0.5 ? rand(0, w * 0.12) : rand(w * 0.9, w); y = rand(0, ctx.baseY - u * 2) }
    return light(back, tex.soft, x, y, rand(5, 10), 0x6affd8, 0.5)
  })

  // drips from stalactite tips
  const drops = Array.from({ length: 5 }, () => ({ s: light(front, tex.soft, 0, 0, u * 0.07, 0xc0d8ff, 0), x: 0, y0: 0, y: 0, v: 0, wait: rand(0, 4), splash: 0 }))
  const tipY = () => rand(0, mouth.y - mouth.ry * 0.7) + u * 0.6

  // bats swarm out of the cave
  const bats = Array.from({ length: 9 }, () => {
    const g = new Graphics()
    g.visible = false
    front.addChild(g)
    return { g, ph: rand(0, 6), off: rand(-1, 1), d: rand(0, 0.35) }
  })

  // storm outside: rain streaks inside the mouth + lightning
  const rainL = new Container()
  back.addChild(rainL)
  const mask = new Graphics()
  mouthPath(mask, mouth, floor)
  mask.closePath().fill(0xffffff)
  back.addChild(mask)
  rainL.mask = mask
  const rain = Array.from({ length: 50 }, () => {
    const s = light(rainL, tex.soft, rand(0, w), rand(0, floor), u * 0.04, 0xb0c4e0, 0)
    s.scale.y = (u * 0.5) / 128
    s.blendMode = 'normal'
    return s
  })
  const flash = light(rainL, tex.soft, mouth.x, mouth.y, mouth.rx * 2.6, 0xd8e4ff, 0)

  // eyes in the dark (right wall)
  const eyes = [light(back, tex.soft, w * 0.9, ctx.baseY - u * 1.4, u * 0.08, 0xffd040, 0), light(back, tex.soft, w * 0.9 + u * 0.1, ctx.baseY - u * 1.4, u * 0.08, 0xffd040, 0)]

  return combine(
    { update(env) { art.alpha = 0.2 + 0.6 * Math.min(1, env.k) * env.flick } },
    pulse(worms, 0.15, 0.75, [0.3, 1]),
    {
      update(env) {
        const dt = Math.min(env.dt, 0.1)
        for (const d of drops) {
          if (d.wait > 0) {
            d.wait -= dt
            if (d.wait <= 0) { d.x = rand(w * 0.05, w * 0.95); d.y0 = d.y = tipY(); d.v = 0; d.splash = 0 }
            d.s.alpha = 0
            continue
          }
          if (d.splash > 0) {
            d.splash -= dt
            d.s.scale.set((u * 0.2 * (1 - d.splash / 0.3)) / 128, (u * 0.04) / 128)
            d.s.alpha = d.splash / 0.3 * 0.6
            if (d.splash <= 0) d.wait = rand(1.5, 5)
            continue
          }
          d.v += u * 9 * dt
          d.y += d.v * dt
          d.s.position.set(d.x, d.y)
          d.s.scale.set((u * 0.05) / 128, (u * 0.09) / 128)
          d.s.alpha = 0.7
          if (d.y > ctx.baseY + u * 0.8) { d.splash = 0.3; d.s.y = ctx.baseY + u * 0.8 }
        }
      },
    },
    rare([45, 110], [5, 6.5], {
      start() { for (const b of bats) b.g.visible = true },
      step(t, env) {
        for (const b of bats) {
          const p = Math.max(0, (t - b.d) / (1 - b.d))
          // from deep inside (bottom-left) out through the mouth, growing smaller
          const x = w * 0.05 + p * (mouth.x - w * 0.05 + b.off * mouth.rx * 0.6)
          const y = ctx.baseY - u * 1.2 - p * (mouth.ry * 0.9) + Math.sin(env.T * 9 + b.ph) * u * 0.08
          b.g.position.set(x, y)
          b.g.visible = p > 0 && p < 1
          bird(b.g, u * 0.28 * (1 - p * 0.7), 0x050404, env.T * 22 + b.ph)
        }
      },
      end() { for (const b of bats) b.g.visible = false },
    }, 8),
    rare([70, 160], [20, 30], {
      start() { for (const s of rain) s.alpha = 0 },
      step(t, env, dt) {
        const k = Math.min(1, t * 6, (1 - t) * 6)
        for (const s of rain) {
          s.y += u * 10 * dt
          s.x += u * 1.5 * dt
          if (s.y > floor) { s.y = rand(mouth.y - mouth.ry, mouth.y); s.x = rand(mouth.x - mouth.rx, mouth.x + mouth.rx) }
          s.alpha = 0.25 * k
        }
        const ph = (env.T % 7) / 7
        flash.alpha = k * (ph < 0.02 || (ph > 0.05 && ph < 0.065) ? 0.8 : 0)
      },
      end() { for (const s of rain) s.alpha = 0; flash.alpha = 0 },
    }),
    rare([40, 90], [5, 7], {
      step(t, env) {
        const blink = (env.T % 2.2) < 0.12 ? 0 : 1
        const a = Math.min(1, t * 5, (1 - t) * 5) * blink * 0.9 * (1.1 - Math.min(1, env.k))
        for (const e of eyes) e.alpha = a
      },
      end() { for (const e of eyes) e.alpha = 0 },
    }),
  )
}

export const caveScene: SceneDef = {
  id: 'cave',
  label: 'Cueva',
  drawBackdrop: drawCave,
  createAmbient(ctx, layers, tex) {
    const { mouth, floor } = geo(ctx)
    const sky = new Container()
    layers.back.addChild(sky)
    const m = shape(layers.back, (g) => { mouthPath(g, mouth, floor); g.closePath().fill(0xffffff) })
    sky.mask = m
    return combine(
      createSky(ctx, sky, tex, floor - ctx.u * 0.5, 16),
      createCaveLife(ctx, layers.back, layers.front, tex),
    )
  },
}
