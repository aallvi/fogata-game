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

/**
 * Milky Way band: diffuse glow, clumpy star clouds, a dense star field and a dark
 * dust rift wandering along its spine. (x, y) = centre, ang = tilt, len/wid in px.
 */
export function drawMilkyWay(g: CanvasRenderingContext2D, rnd: () => number, x: number, y: number, ang: number, len: number, wid: number, k = 1) {
  const sr = (a: number, b: number) => a + rnd() * (b - a)
  const gs = () => (rnd() + rnd() + rnd() - 1.5) / 1.5
  g.save()
  g.translate(x, y)
  g.rotate(ang)
  for (const [ww, a] of [[1, 0.07], [0.55, 0.09], [0.25, 0.08]] as const) {
    const band = g.createLinearGradient(0, -wid * ww, 0, wid * ww)
    band.addColorStop(0, 'rgba(170,175,230,0)')
    band.addColorStop(0.5, `rgba(195,192,235,${a * k})`)
    band.addColorStop(1, 'rgba(170,175,230,0)')
    g.fillStyle = band
    g.fillRect(-len / 2, -wid * ww, len, wid * ww * 2)
  }
  // star clouds (warmer toward the core, at +x)
  for (let i = 0; i < 46; i++) {
    const cx = sr(-len / 2, len / 2)
    const cy = gs() * wid * 0.35
    const r = wid * sr(0.15, 0.55)
    const warm = (cx / len + 0.5) ** 2
    const cl = g.createRadialGradient(cx, cy, 0, cx, cy, r)
    cl.addColorStop(0, `rgba(${Math.round(200 + 40 * warm)},${Math.round(195 + 15 * warm)},${Math.round(235 - 40 * warm)},${sr(0.04, 0.09) * k})`)
    cl.addColorStop(1, 'rgba(200,195,235,0)')
    g.fillStyle = cl
    g.fillRect(cx - r, cy - r, r * 2, r * 2)
  }
  for (let i = 0; i < 1400; i++) {
    g.fillStyle = `rgba(235,235,255,${(0.12 + rnd() * 0.45) * k})`
    const s = sr(0.4, 1.2)
    g.fillRect(sr(-len / 2, len / 2), gs() * wid * 0.55, s, s)
  }
  // dark dust rift
  let ry = 0
  for (let i = 0; i < 60; i++) {
    const cx = -len * 0.45 + (i / 60) * len * 0.8
    ry += (rnd() - 0.5) * wid * 0.06
    const r = wid * sr(0.06, 0.16)
    const d = g.createRadialGradient(cx, ry, 0, cx, ry, r)
    d.addColorStop(0, `rgba(2,3,10,${0.35 * k})`)
    d.addColorStop(1, 'rgba(2,3,10,0)')
    g.fillStyle = d
    g.fillRect(cx - r, ry - r, r * 2, r * 2)
  }
  g.restore()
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

/** Soft glow points that pulse independently (distant town / street lights). */
export function createTwinkles(
  parent: Container, tex: Tex, pts: { x: number; y: number }[], tints: number[], px: [number, number],
  base = 0.25, amp = 0.35,
): Ambient {
  const lights = pts.map((p) => {
    const s = new Sprite(tex.soft)
    s.anchor.set(0.5)
    s.blendMode = 'add'
    s.tint = tints[Math.floor(Math.random() * tints.length)]
    s.position.set(p.x, p.y)
    s.scale.set(rand(px[0], px[1]) / 128)
    parent.addChild(s)
    return { s, ph: rand(0, 6.28), sp: rand(0.6, 2) }
  })
  return { update(env: Env) { for (const l of lights) l.s.alpha = base + amp * Math.max(0, Math.sin(env.T * l.sp + l.ph)) } }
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
