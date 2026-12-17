import { Container, Graphics, Sprite, type Texture } from 'pixi.js'
import { makeCanvas, rand, seeded } from '../util'
import type { Ambient, Env, SceneCtx, Tex } from './types'

/** Shared building blocks for scene backdrops (2D canvas) and ambience (Pixi). */

export type G = CanvasRenderingContext2D

/** New backdrop canvas scaled to dpr + a seeded rng. */
export function backdrop(ctx: SceneCtx, seed: number) {
  const c = makeCanvas(ctx.w * ctx.dpr, ctx.h * ctx.dpr)
  const g = c.getContext('2d')!
  g.scale(ctx.dpr, ctx.dpr)
  const rnd = seeded(seed)
  const sr = (a: number, b: number) => a + rnd() * (b - a)
  return { c, g, rnd, sr }
}

/** Vertical gradient from y0 to y1 with evenly spaced stops, filling [0, fillTo]. */
export function vgrad(g: G, w: number, y0: number, y1: number, stops: string[], fillTo = y1, fillFrom = 0) {
  const gr = g.createLinearGradient(0, y0, 0, y1)
  stops.forEach((s, i) => gr.addColorStop(i / Math.max(1, stops.length - 1), s))
  g.fillStyle = gr
  g.fillRect(0, fillFrom, w, fillTo - fillFrom)
}

export function glow(g: G, x: number, y: number, r: number, rgb: string, a: number) {
  const gl = g.createRadialGradient(x, y, 0, x, y, r)
  gl.addColorStop(0, `rgba(${rgb},${a})`)
  gl.addColorStop(0.35, `rgba(${rgb},${a * 0.35})`)
  gl.addColorStop(1, `rgba(${rgb},0)`)
  g.fillStyle = gl
  g.fillRect(x - r, y - r, r * 2, r * 2)
}

/** Ridge line y(x) from a few sines: base - amp * shape. */
export const ridgeY = (x: number, base: number, amp: number, seed: number, f = 1) =>
  base - amp * (0.5 + 0.5 * Math.sin(x * 0.006 * f + seed) * Math.cos(x * 0.0021 * f + seed * 2) + 0.18 * Math.sin(x * 0.02 * f + seed * 3))

/** Filled mountain/dune silhouette down to the bottom. */
export function range(g: G, w: number, h: number, base: number, amp: number, fill: string | CanvasGradient, seed: number, f = 1) {
  g.beginPath()
  g.moveTo(0, h)
  for (let x = 0; x <= w + 8; x += 8) g.lineTo(x, ridgeY(x, base, amp, seed, f))
  g.lineTo(w, h)
  g.closePath()
  g.fillStyle = fill
  g.fill()
}

/** Horizontal haze band fading up from y. */
export function haze(g: G, w: number, y: number, hgt: number, rgb: string, a: number) {
  const gr = g.createLinearGradient(0, y - hgt, 0, y)
  gr.addColorStop(0, `rgba(${rgb},0)`)
  gr.addColorStop(1, `rgba(${rgb},${a})`)
  g.fillStyle = gr
  g.fillRect(0, y - hgt, w, hgt)
}

/** Foreground ground: gentle curve around the fire down to the bottom edge. */
export function ground(g: G, ctx: SceneCtx, colors: [string, string, string], rim?: string, lift = 0.5) {
  const { w, h, u, cx, baseY } = ctx
  const gy = baseY - lift * u
  const path = () => {
    g.beginPath()
    g.moveTo(0, gy + u * 0.45)
    g.quadraticCurveTo(w * 0.3, gy - u * 0.05, cx, gy + u * 0.08)
    g.quadraticCurveTo(w * 0.75, gy + u * 0.2, w, gy + u * 0.4)
  }
  path()
  g.lineTo(w, h)
  g.lineTo(0, h)
  g.closePath()
  const gr = g.createLinearGradient(0, gy - u * 0.2, 0, h)
  gr.addColorStop(0, colors[0])
  gr.addColorStop(0.3, colors[1])
  gr.addColorStop(1, colors[2])
  g.fillStyle = gr
  g.fill()
  if (rim) {
    path()
    g.strokeStyle = rim
    g.lineWidth = 1.4
    g.stroke()
  }
  return gy
}

/** Darkened clearing + ash bed under the pyre. */
export function clearing(g: G, ctx: SceneCtx, rgb = '40,32,22', r = 3.2) {
  const { u, cx, baseY } = ctx
  g.save()
  g.translate(cx, baseY + 0.25 * u)
  g.scale(1, 0.36)
  const pit = g.createRadialGradient(0, 0, 0, 0, 0, u * r)
  pit.addColorStop(0, `rgba(${rgb},0.9)`)
  pit.addColorStop(0.5, `rgba(${rgb},0.5)`)
  pit.addColorStop(1, `rgba(${rgb},0)`)
  g.fillStyle = pit
  g.beginPath()
  g.arc(0, 0, u * r, 0, Math.PI * 2)
  g.fill()
  const ash = g.createRadialGradient(0, 0, 0, 0, 0, u * 1.8)
  ash.addColorStop(0, 'rgba(14,10,8,0.95)')
  ash.addColorStop(1, 'rgba(20,14,10,0)')
  g.fillStyle = ash
  g.beginPath()
  g.arc(0, 0, u * 1.8, 0, Math.PI * 2)
  g.fill()
  g.restore()
}

export function rocks(g: G, ctx: SceneCtx, color: string, list: [number, number, number, number][], hi?: string) {
  const { w, u, baseY } = ctx
  for (const [rx, ry, a, b] of list) {
    const x = w * rx, y = baseY + u * ry
    g.fillStyle = color
    g.beginPath()
    // flat-bottomed boulder: dome on top, slightly flattened base
    g.ellipse(x, y, u * a, u * b, 0, Math.PI, 0)
    g.ellipse(x, y, u * a, u * b * 0.35, 0, 0, Math.PI)
    g.fill()
    if (hi) {
      // soft rim light on the upper-left of the dome
      const gr = g.createLinearGradient(x - u * a, y - u * b, x + u * a * 0.3, y)
      gr.addColorStop(0, hi)
      gr.addColorStop(1, 'rgba(0,0,0,0)')
      g.fillStyle = gr
      g.beginPath()
      g.ellipse(x, y, u * a, u * b, 0, Math.PI, 0)
      g.closePath()
      g.fill()
    }
  }
}

/** Layered conifer silhouette (light side on the left). */
export function pine(g: G, x: number, by: number, th: number, light: string, dark: string, rnd: () => number, widthK = 0.2) {
  const n = 8
  const tw = th * widthK
  const top = by - th
  g.fillStyle = dark
  g.fillRect(x - th * 0.014, by - th * 0.12, th * 0.028, th * 0.12)
  const right: [number, number][] = []
  for (let i = 0; i < n; i++) {
    const f = (i + 1) / n
    const ry = top + th * 0.9 * f + th * 0.012
    const half = tw * (0.22 + 0.78 * f) * (0.9 + rnd() * 0.2)
    right.push([x + half, ry], [x + half * 0.42, ry - th * 0.012])
  }
  g.beginPath()
  g.moveTo(x, top)
  for (const [px, py] of right) g.lineTo(px, py)
  for (let i = right.length - 1; i >= 0; i--) g.lineTo(2 * x - right[i][0], right[i][1])
  g.closePath()
  const gr = g.createLinearGradient(x - tw, 0, x + tw, 0)
  gr.addColorStop(0, light)
  gr.addColorStop(0.55, dark)
  gr.addColorStop(1, dark)
  g.fillStyle = gr
  g.fill()
}

/** Round-crowned tree silhouette. */
export function tree(g: G, x: number, by: number, th: number, color: string, rnd: () => number) {
  g.fillStyle = color
  g.beginPath()
  g.moveTo(x - th * 0.04, by)
  g.quadraticCurveTo(x - th * 0.02, by - th * 0.5, x - th * 0.06, by - th * 0.7)
  g.lineTo(x + th * 0.06, by - th * 0.7)
  g.quadraticCurveTo(x + th * 0.02, by - th * 0.5, x + th * 0.04, by)
  g.fill()
  for (let i = 0; i < 9; i++) {
    g.beginPath()
    g.ellipse(x + (rnd() - 0.5) * th * 0.6, by - th * (0.8 + (rnd() - 0.3) * 0.3), th * (0.18 + rnd() * 0.16), th * (0.13 + rnd() * 0.1), 0, 0, Math.PI * 2)
    g.fill()
  }
}

// ---------------------------------------------------------------- ambience

/** Additive soft light sprite. */
export function light(parent: Container, tex: Texture, x: number, y: number, px: number, tint: number, alpha = 1, sx = 1): Sprite {
  const s = new Sprite(tex)
  s.anchor.set(0.5)
  s.blendMode = 'add'
  s.tint = tint
  s.alpha = alpha
  s.position.set(x, y)
  s.scale.set((px * sx) / 128, px / 128)
  parent.addChild(s)
  return s
}

/** A Graphics added to `parent` (handy for animated silhouettes). */
export function shape(parent: Container, draw: (g: Graphics) => void, x = 0, y = 0): Graphics {
  const g = new Graphics()
  draw(g)
  g.position.set(x, y)
  parent.addChild(g)
  return g
}

/** `?events=fast`: rare scene events fire almost back to back (to try them out). */
const FAST_EVENTS = (() => {
  try {
    return new URLSearchParams(location.search).get('events') === 'fast'
  } catch {
    return false
  }
})()

/**
 * Rare scripted event: waits a random time in `every` (s), then runs for a random
 * duration in `dur` calling `step(t 0..1)`; `start` sets it up, `end` hides it.
 */
export function rare(
  every: [number, number], dur: [number, number],
  h: { start?: () => void; step: (t: number, env: Env, dt: number) => void; end?: () => void },
  firstIn?: number,
): Ambient {
  if (FAST_EVENTS) {
    every = [1, 3]
    firstIn = rand(0.5, 2)
  }
  let wait = firstIn ?? rand(every[0] * 0.3, every[1] * 0.6)
  let t = -1
  let d = 1
  return {
    update(env) {
      const dt = Math.min(env.dt, 0.1)
      if (t < 0) {
        wait -= dt
        if (wait > 0) return
        t = 0
        d = rand(dur[0], dur[1])
        h.start?.()
      }
      t += dt / d
      if (t >= 1) {
        t = -1
        wait = rand(every[0], every[1])
        h.end?.()
        return
      }
      h.step(t, env, dt)
    },
  }
}

/** Falling / rising particles (snow, ash, spores, leaves). Negative `fall` = rising. */
export function particles(
  ctx: SceneCtx, parent: Container, tex: Texture, n: number,
  o: { tint: number | number[]; px: [number, number]; fall: [number, number]; sway: number; alpha: [number, number]; y0?: number; y1?: number; add?: boolean; twinkle?: number; windK?: number },
): Ambient {
  const y0 = o.y0 ?? -10
  const y1 = o.y1 ?? ctx.h + 10
  const tints = Array.isArray(o.tint) ? o.tint : [o.tint]
  const ps = Array.from({ length: n }, () => {
    const s = new Sprite(tex)
    s.anchor.set(0.5)
    if (o.add) s.blendMode = 'add'
    s.tint = tints[Math.floor(Math.random() * tints.length)]
    const px = rand(o.px[0], o.px[1])
    s.scale.set(px / 128)
    s.position.set(rand(0, ctx.w), rand(y0, y1))
    parent.addChild(s)
    return { s, v: rand(o.fall[0], o.fall[1]) * ctx.u, ph: rand(0, 6.28), f: rand(0.4, 1.2), a: rand(o.alpha[0], o.alpha[1]) }
  })
  const wk = o.windK ?? 1.2
  return {
    update(env) {
      const dt = Math.min(env.dt, 0.1)
      for (const p of ps) {
        p.s.y += p.v * dt
        p.s.x += (Math.sin(env.T * p.f + p.ph) * o.sway + env.wind * wk) * ctx.u * dt
        if (p.v > 0 && p.s.y > y1) { p.s.y = y0; p.s.x = rand(0, ctx.w) }
        if (p.v < 0 && p.s.y < y0) { p.s.y = y1; p.s.x = rand(0, ctx.w) }
        if (p.s.x > ctx.w + 10) p.s.x = -10
        if (p.s.x < -10) p.s.x = ctx.w + 10
        p.s.alpha = o.twinkle ? p.a * (1 - o.twinkle + o.twinkle * Math.sin(env.T * p.f * 3 + p.ph) ** 2) : p.a
      }
    },
  }
}

/** Blinks a sprite: on for `on` seconds every `period`. */
export function blinker(s: Sprite, period: number, on: number, hi = 1, lo = 0.05, phase = Math.random() * period): Ambient {
  return { update: (env) => { s.alpha = (env.T + phase) % period < on ? hi : lo } }
}

/** Slow pulse between lo..hi. */
export function pulse(items: Sprite[], lo: number, hi: number, speed: [number, number] = [0.4, 1.2]): Ambient {
  const ps = items.map((s) => ({ s, ph: rand(0, 6.28), sp: rand(speed[0], speed[1]) }))
  return { update: (env) => { for (const p of ps) p.s.alpha = lo + (hi - lo) * (0.5 + 0.5 * Math.sin(env.T * p.sp + p.ph)) } }
}

/** Avoid-zone for grass: keeps the area around the pyre clear. */
export const clearZone = (ctx: SceneCtx, rx = 2.2, ry = 2) => (x: number, y: number) => Math.abs(x - ctx.cx) < ctx.u * rx && y < ctx.baseY + ctx.u * ry

/** Small silhouette animal walking pose: legs offset by phase. */
export function quadruped(g: Graphics, len: number, hgt: number, color: number, step: number, opts: { neck?: number; tail?: number; ears?: boolean } = {}) {
  g.clear()
  const L = len
  const H = hgt
  const legW = Math.max(1, L * 0.06)
  const sw = Math.sin(step) * L * 0.08
  for (const [lx, s] of [[-L * 0.32, sw], [-L * 0.22, -sw], [L * 0.24, -sw], [L * 0.34, sw]] as const) {
    g.moveTo(lx, -H * 0.55).lineTo(lx + s, 0).stroke({ color, width: legW })
  }
  g.ellipse(0, -H * 0.68, L * 0.42, H * 0.2).fill(color)
  const nk = opts.neck ?? 0.35
  g.moveTo(L * 0.3, -H * 0.75).lineTo(L * 0.46, -H * (0.75 + nk)).stroke({ color, width: L * 0.09 })
  g.ellipse(L * 0.52, -H * (0.78 + nk), L * 0.1, H * 0.08).fill(color)
  if (opts.ears) g.poly([L * 0.46, -H * (0.84 + nk), L * 0.48, -H * (0.98 + nk), L * 0.52, -H * (0.86 + nk)]).fill(color)
  if (opts.tail) g.moveTo(-L * 0.4, -H * 0.72).quadraticCurveTo(-L * 0.6, -H * 0.6, -L * (0.5 + opts.tail), -H * 0.45).stroke({ color, width: L * 0.07 })
}

/** Simple flying-bird silhouette (V wings) with flap. */
export function bird(g: Graphics, span: number, color: number, flap: number) {
  g.clear()
  const y = Math.sin(flap) * span * 0.25
  g.moveTo(-span / 2, y).quadraticCurveTo(-span * 0.2, -span * 0.12, 0, 0).quadraticCurveTo(span * 0.2, -span * 0.12, span / 2, y).stroke({ color, width: Math.max(1, span * 0.08) })
}

export const layer = (parent: Container) => {
  const c = new Container()
  parent.addChild(c)
  return c
}

export type { Ambient, Env, SceneCtx, Tex }
