import { Container, Graphics, Sprite } from 'pixi.js'
import { RENDER_CONFIG } from '../../config/renderer.config'
import { rand } from '../util'
import type { Ambient, Env, SceneCtx, Tex } from './types'

export function drawStars(g: CanvasRenderingContext2D, rnd: () => number, w: number, maxY: number, n: number, rMax = 1.3) {
  for (let i = 0; i < n; i++) {
    const sx = rnd() * w
    const sy = rnd() * maxY
    const r = 0.3 + rnd() * (rMax - 0.3)
    g.fillStyle = `rgba(220,235,255,${0.25 + rnd() * 0.65})`
    g.beginPath()
    g.arc(sx, sy, r, 0, Math.PI * 2)
    g.fill()
  }
}

export function drawMoon(g: CanvasRenderingContext2D, mx: number, my: number, u: number, halo = 'rgba(170,215,230,0.38)') {
  const h = g.createRadialGradient(mx, my, 0, mx, my, u * 3.2)
  h.addColorStop(0, halo)
  h.addColorStop(0.25, 'rgba(120,180,200,0.14)')
  h.addColorStop(1, 'rgba(90,150,170,0)')
  g.fillStyle = h
  g.fillRect(mx - u * 3.2, my - u * 3.2, u * 6.4, u * 6.4)
  const disc = g.createRadialGradient(mx - u * 0.1, my - u * 0.1, 0, mx, my, u * 0.34)
  disc.addColorStop(0, '#fbfffd')
  disc.addColorStop(1, '#cfe0e0')
  g.fillStyle = disc
  g.beginPath()
  g.arc(mx, my, u * 0.34, 0, Math.PI * 2)
  g.fill()
  g.fillStyle = 'rgba(150,170,175,0.35)'
  for (const [dx, dy, r] of [[-0.1, -0.06, 0.08], [0.1, 0.08, 0.06], [0.02, -0.14, 0.04]]) {
    g.beginPath()
    g.arc(mx + dx * u, my + dy * u, r * u, 0, Math.PI * 2)
    g.fill()
  }
}

/** Twinkling stars + occasional shooting star over the sky area. */
export function createSky(ctx: SceneCtx, parent: Container, tex: Tex, skyH: number, twinkles = 26): Ambient {
  const stars: { s: Sprite; ph: number; sp: number; base: number }[] = []
  for (let i = 0; i < twinkles; i++) {
    const s = new Sprite(tex.soft)
    s.anchor.set(0.5)
    s.blendMode = 'add'
    s.tint = 0xdfeaff
    s.position.set(rand(0, ctx.w), rand(0, skyH * 0.85))
    s.scale.set(rand(4, 9) / 128)
    parent.addChild(s)
    stars.push({ s, ph: rand(0, 6.28), sp: rand(0.8, 2.6), base: rand(0.25, 0.7) })
  }
  const trail = new Sprite(tex.streak)
  trail.anchor.set(1, 0.5)
  trail.blendMode = 'add'
  trail.visible = false
  const head = new Sprite(tex.soft)
  head.anchor.set(0.5)
  head.blendMode = 'add'
  head.visible = false
  parent.addChild(trail, head)

  let next = rand(6, 14)
  let t = -1
  let dur = 1
  let x0 = 0
  let y0 = 0
  let ang = 0
  let len = 0
  return {
    update(env: Env) {
      for (const st of stars) st.s.alpha = st.base * (0.45 + 0.55 * Math.sin(env.T * st.sp + st.ph) ** 2)
      if (t < 0) {
        next -= env.dt
        if (next <= 0) {
          const [a, b] = RENDER_CONFIG.shootingStarEvery
          next = rand(a, b)
          t = 0
          dur = rand(0.7, 1.1)
          x0 = rand(ctx.w * 0.25, ctx.w * 0.95)
          y0 = rand(skyH * 0.05, skyH * 0.4)
          ang = Math.PI * rand(0.82, 0.95) // heading left & slightly down
          len = ctx.w * rand(0.3, 0.45)
        }
        return
      }
      t += env.dt / dur
      if (t >= 1) {
        t = -1
        trail.visible = false
        head.visible = false
        return
      }
      const e = t * (2 - t)
      const px = x0 + Math.cos(ang) * len * e
      const py = y0 - Math.sin(ang) * len * e * -1
      const fade = Math.sin(Math.PI * t)
      trail.visible = head.visible = true
      trail.position.set(px, py)
      trail.rotation = ang
      trail.scale.set((ctx.u * 1.4) / 256, 0.5 + ctx.u * 0.004)
      trail.alpha = fade * 0.9
      head.position.set(px, py)
      head.scale.set((ctx.u * 0.13) / 128 * 4)
      head.alpha = fade
    },
  }
}

/** Drifting translucent bands (mist / low clouds). */
export function createDrifters(
  ctx: SceneCtx, parent: Container, tex: Tex, count: number,
  opts: { tint: number; alpha: number; yFrom: number; yStep: number; wU: number; hU: number; speed: [number, number] },
): Ambient {
  const items: { s: Sprite; speed: number }[] = []
  for (let i = 0; i < count; i++) {
    const s = new Sprite(tex.smoke)
    s.anchor.set(0.5)
    s.tint = opts.tint
    s.alpha = opts.alpha
    s.position.set(rand(0, ctx.w), opts.yFrom + opts.yStep * i)
    s.scale.set((ctx.u * opts.wU) / 128, (ctx.u * opts.hU) / 128)
    parent.addChild(s)
    items.push({ s, speed: rand(opts.speed[0], opts.speed[1]) * (Math.random() < 0.5 ? -1 : 1) })
  }
  const pad = ctx.u * opts.wU * 0.5
  return {
    update(env: Env) {
      for (const m of items) {
        m.s.x += (m.speed + env.wind * ctx.u * 1.6) * env.dt
        if (m.s.x > ctx.w + pad) m.s.x = -pad
        if (m.s.x < -pad) m.s.x = ctx.w + pad
      }
    },
  }
}

export function createFireflies(ctx: SceneCtx, parent: Container, tex: Tex, count: number, yMin: number, yMax: number, tint = 0xd4ff7a): Ambient {
  const flies: { s: Sprite; bx: number; by: number; ax: number; ph: number; f: number }[] = []
  for (let i = 0; i < count; i++) {
    const s = new Sprite(tex.soft)
    s.anchor.set(0.5)
    s.blendMode = 'add'
    s.tint = tint
    s.scale.set(rand(10, 16) / 128)
    parent.addChild(s)
    flies.push({ s, bx: rand(0.05, 0.95) * ctx.w, by: ctx.baseY + rand(yMin, yMax) * ctx.u, ax: rand(0.3, 0.9) * ctx.u, ph: rand(0, 6.28), f: rand(0.3, 0.8) })
  }
  return {
    update(env: Env) {
      for (const f of flies) {
        f.s.x = f.bx + Math.sin(env.T * f.f + f.ph) * f.ax + env.wind * ctx.u * 0.25
        f.s.y = f.by + Math.cos(env.T * f.f * 1.3 + f.ph) * f.ax * 0.5
        f.s.alpha = Math.pow(Math.max(0, Math.sin(env.T * f.f * 2.2 + f.ph * 2)), 2) * 0.9
      }
    },
  }
}

export function combine(...parts: Ambient[]): Ambient {
  return { update: (env) => parts.forEach((p) => p.update(env)) }
}

/** Foreground grass blades that sway with the wind. */
export function createGrass(
  ctx: SceneCtx, parent: Container, count: number, yMin: number, yMax: number, colors: number[], lenU: [number, number],
  avoid?: (x: number, y: number) => boolean,
): Ambient {
  const blades: { g: Graphics; ph: number; f: number; k: number }[] = []
  for (let i = 0; i < count; i++) {
    let x = rand(-0.02, 1.02) * ctx.w
    let y = rand(yMin, yMax)
    if (avoid?.(x, y)) { x = rand(0, 0.25) * ctx.w + (Math.random() < 0.5 ? 0 : ctx.w * 0.75); y = rand(yMin, yMax) }
    const depth = (y - yMin) / Math.max(1, yMax - yMin)
    const len = ctx.u * rand(lenU[0], lenU[1]) * (0.6 + depth * 0.7)
    const bw = Math.max(0.8, len * 0.05)
    const g = new Graphics()
    g.moveTo(-bw, 0).quadraticCurveTo(-bw * 0.5, -len * 0.6, len * 0.05, -len).quadraticCurveTo(bw * 0.4, -len * 0.55, bw, 0).closePath().fill(colors[Math.floor(Math.random() * colors.length)])
    g.position.set(x, y)
    parent.addChild(g)
    blades.push({ g, ph: rand(0, 6.28), f: rand(0.8, 1.8), k: 0.5 + depth * 0.7 })
  }
  return {
    update(env: Env) {
      for (const b of blades) b.g.rotation = Math.sin(env.T * b.f + b.ph) * 0.05 + env.wind * 0.32 * b.k
    },
  }
}
