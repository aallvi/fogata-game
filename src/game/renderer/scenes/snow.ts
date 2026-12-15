import { combine, createDrifters, createGrass, createSky, drawMoon, drawStars } from './common'
import { Container, Sprite } from 'pixi.js'
import { RENDER_CONFIG } from '../../config/renderer.config'
import { fbm, perlin2, ridged } from '../noise'
import { cachedTerrain, renderTerrain, skyTop, terrainCam, terrainRGB, terrainRes, type TerrainResult } from '../terrain'
import { makeCanvas, rand, seeded, smoothstep } from '../util'
import type { Ambient, Env, SceneCtx, SceneDef, Tex } from './types'

/**
 * Camp deep in the Andes at night. The mountains are a real heightfield (ridged
 * noise) rendered once on the CPU and shaded by the moon: smooth wind-packed snow
 * on gentle slopes, dark rock on the steep ones, cast shadows, valley haze and a
 * frozen lagoon. The camp sits on a snowy terrace in front.
 */

const C = RENDER_CONFIG.snow

const geo = (c: SceneCtx) => ({ ...terrainCam(c), camH: 0.35 })

const N1 = perlin2(101)
const N2 = perlin2(202)
const N3 = perlin2(303)
const LAKE = -0.62

/** Terrain height (world units). Camp terrace near the camera, valley, then the range. */
function heightRaw(x: number, z: number, oct = 7): number {
  // terrace edge falls to the valley floor
  const drop = smoothstep(1.0, 1.7, z)
  let y = 0
  if (drop < 1) {
    // camp terrace: soft undulating snow with wind ripples (sastrugi), flat around the fire
    const sas = 1 - Math.abs(N3(x * 5 + z * 2, z * 9 - x * 1.5))
    const camp = 0.04 * fbm(N2, x * 0.7, z * 0.9, 2) + 0.012 * sas * sas + 0.003 * N3(x * 18, z * 40)
    const pit = Math.exp(-((x * x) / 0.35 + ((z - 0.7) * (z - 0.7)) / 0.08))
    y = (camp * (1 - pit * 0.85) - pit * 0.01) * (1 - drop)
  }
  if (drop > 0) y += (LAKE + 0.03 + 0.16 * fbm(N2, x * 0.35, z * 0.35, 3)) * drop
  // walls of the valley (sides, close) and the main range (back, far)
  if (z < 3.5) return y
  const a = Math.abs(x) / z
  const side = smoothstep(0.24, 0.62, a + 0.08 * N1(z * 0.2, 3.1)) * smoothstep(3.5, 8, z)
  const back = smoothstep(11, 21, z + 3 * N1(x * 0.12, 7.7))
  const env = Math.max(side, back)
  if (env > 0.001) {
    const wx = x + 1.6 * N3(x * 0.08, z * 0.08)
    const wz = z + 1.6 * N3(x * 0.08 + 5, z * 0.08)
    const r = ridged(N1, wx * 0.12, wz * 0.12, Math.max(3, oct - (z > 34 ? 2 : z > 16 ? 1 : 0)), 2.05, 0.45)
    // broad snow-buried massifs carry the sharper ridges
    const mass = 0.5 + 0.5 * fbm(N2, x * 0.05 + 9, z * 0.05, 3)
    const amp = Math.min(z, 24) * 0.4
    // a dominant summit slightly right of centre
    const dx = x - 3
    const dz = z - 27
    const peak = 4.5 * Math.exp(-(dx * dx) / 40 - (dz * dz) / 60)
    y += env * (amp * (0.1 + 0.45 * mass + 0.55 * r) + peak)
  }
  return y
}
function height(x: number, z: number): number {
  return Math.max(heightRaw(x, z), LAKE)
}

/** upper bound of height(): 24·0.4·1.1 + 4.5 */
const MAXH = 15.2

// light comes from the moon, high on the left and slightly behind the range
const L = (() => {
  const v = [-0.68, 0.52, 0.3]
  const n = Math.hypot(v[0], v[1], v[2])
  return v.map((k) => k / n) as [number, number, number]
})()

/** Coarse height grid in (x/z, log z) for cheap shadow rays; world-space, built once. */
const SG = { na: 256, nz: 256, a0: -1.4, a1: 1.4, l0: Math.log(1), l1: Math.log(90), data: null as Float32Array | null }
function shadowGrid() {
  if (SG.data) return SG.data
  const d = new Float32Array(SG.na * SG.nz)
  for (let j = 0; j < SG.nz; j++) {
    const z = Math.exp(SG.l0 + ((SG.l1 - SG.l0) * j) / (SG.nz - 1))
    for (let i = 0; i < SG.na; i++) {
      const a = SG.a0 + ((SG.a1 - SG.a0) * i) / (SG.na - 1)
      d[j * SG.na + i] = Math.max(LAKE, heightRaw(a * z, z, 4))
    }
  }
  return (SG.data = d)
}
function gridH(x: number, z: number): number {
  const d = SG.data!
  const fi = ((x / z - SG.a0) / (SG.a1 - SG.a0)) * (SG.na - 1)
  const fj = ((Math.log(z) - SG.l0) / (SG.l1 - SG.l0)) * (SG.nz - 1)
  if (fi < 0 || fj < 0 || fi >= SG.na - 1 || fj >= SG.nz - 1) return LAKE
  const i = fi | 0
  const j = fj | 0
  const u = fi - i
  const v = fj - j
  const k = j * SG.na + i
  const a = d[k] + (d[k + 1] - d[k]) * u
  const b = d[k + SG.na] + (d[k + SG.na + 1] - d[k + SG.na]) * u
  return a + (b - a) * v
}

function inShadow(x: number, z: number, y: number): number {
  let t = 0.05 + z * 0.006
  let lit = 1
  for (let i = 0; i < 12; i++) {
    const px = x + L[0] * t
    const py = y + L[1] * t
    const pz = z + L[2] * t
    if (pz < 1) break
    const d = py - gridH(px, pz)
    if (d < 0) return 0
    lit = Math.min(lit, (d * 6) / t)
    t *= 1.5
  }
  return Math.min(1, lit)
}

const mix = (a: number, b: number, t: number) => a + (b - a) * t

function shade(o: Float32Array, x: number, z: number, y: number, nx: number, ny: number, nz: number) {
  const ndl = nx * L[0] + ny * L[1] + nz * L[2]
  const sh = ndl > 0 && z > 3 ? inShadow(x, z, y) : 1
  // snow scatters light: soft wrap-around terminator
  const d = Math.max(0, Math.min(1, (ndl + 0.15) / 1.15)) * (0.25 + 0.75 * sh)
  const dd = Math.pow(d, 1.25)
  // moonlit snow → cold blue in shadow
  let r = mix(36, 200, dd)
  let g = mix(48, 212, dd)
  let b = mix(92, 240, dd)
  // sky fill on up-facing snow
  r += ny * 10
  g += ny * 14
  b += ny * 22
  // rock where it's too steep for snow to stick
  const steep = 1 - ny
  const rock = y > LAKE + 0.2 ? smoothstep(0.5, 0.68, steep + 0.22 * N3(x * 1.7, z * 1.7 + y)) : 0
  if (rock > 0) {
    r = mix(r, mix(16, 72, dd), rock)
    g = mix(g, mix(18, 70, dd), rock)
    b = mix(b, mix(28, 86, dd), rock)
  }
  // frozen lagoon: dark polished ice reflecting the sky
  if (y <= LAKE + 1e-4) {
    // snow-dusted near the shore, clear black ice further in
    const ice = smoothstep(0, 0.05, LAKE - heightRaw(x, z))
    const streak = 0.5 + 0.5 * N3(x * 0.6, z * 4)
    r = mix(r * 0.8, mix(30, 58, streak), ice)
    g = mix(g * 0.8, mix(44, 74, streak), ice)
    b = mix(b * 0.85, mix(80, 118, streak), ice)
  }
  // fine snow grain close to the camera
  if (z < 2) {
    const grain = 1 + 0.035 * N2(x * 90, z * 220)
    r *= grain
    g *= grain
    b *= grain
  }
  // valley haze pooled low + atmospheric perspective
  const low = Math.exp(-(y - LAKE) * 1.1) * smoothstep(2, 9, z) * 0.12
  const far = 1 - Math.exp(-z * 0.03)
  const f = Math.min(0.85, far * 0.6 + low)
  o[0] = mix(r, 64, f)
  o[1] = mix(g, 80, f)
  o[2] = mix(b, 134, f)
}

function terrain(ctx: SceneCtx): TerrainResult {
  return cachedTerrain('snow', ctx, () => {
  const { horizon, focal, camH } = geo(ctx)
  shadowGrid()
  return renderTerrain(ctx.w, ctx.h, {
    height, shade, camH, horizonY: horizon, focal, cx: ctx.cx, zNear: 0.18, zFar: 70, maxH: MAXH, res: terrainRes(ctx.w),
  })
  })
}

function drawSnow(ctx: SceneCtx): HTMLCanvasElement {
  const { w, h, dpr, u, baseY, cx } = ctx
  const { horizon } = geo(ctx)
  const ter = terrain(ctx)
  const c = makeCanvas(w * dpr, h * dpr)
  const g = c.getContext('2d')!
  g.scale(dpr, dpr)
  const rnd = seeded(29)
  const sr = (a: number, b: number) => a + rnd() * (b - a)
  const top = skyTop(ter.skyline, 0, w).y

  // high-altitude sky: very dark, dense stars + milky way
  const sk = g.createLinearGradient(0, 0, 0, horizon)
  sk.addColorStop(0, '#000208')
  sk.addColorStop(0.5, '#040b24')
  sk.addColorStop(0.85, '#0f1d4a')
  sk.addColorStop(1, '#1e3066')
  g.fillStyle = sk
  g.fillRect(0, 0, w, h)
  g.save()
  g.translate(w * 0.45, top * 0.45)
  g.rotate(-0.7)
  const band = g.createLinearGradient(0, -u * 1.5, 0, u * 1.5)
  band.addColorStop(0, 'rgba(160,170,230,0)')
  band.addColorStop(0.5, 'rgba(175,185,240,0.13)')
  band.addColorStop(1, 'rgba(160,170,230,0)')
  g.fillStyle = band
  g.fillRect(-w, -u * 1.5, w * 2, u * 3)
  for (let i = 0; i < 480; i++) {
    g.fillStyle = `rgba(230,235,255,${0.15 + rnd() * 0.5})`
    g.fillRect(sr(-w * 0.9, w * 0.9), (rnd() + rnd() + rnd() - 1.5) * u, sr(0.5, 1.4), sr(0.5, 1.4))
  }
  g.restore()
  drawStars(g, rnd, w, horizon, 260, 1.5)
  drawMoon(g, w * 0.14, Math.min(top * 0.45, u * 1.1), u * 0.75, 'rgba(190,210,250,0.3)')
  // glow of moonlight scattered over the ridges
  const hz = g.createLinearGradient(0, top - u * 0.6, 0, horizon)
  hz.addColorStop(0, 'rgba(110,130,190,0)')
  hz.addColorStop(1, 'rgba(110,130,190,0.22)')
  g.fillStyle = hz
  g.fillRect(0, top - u * 0.6, w, horizon - top + u * 0.6)

  g.imageSmoothingQuality = 'high'
  g.drawImage(ter.canvas, 0, 0, w, h)

  // melted ring around the fire: wet earth + ash
  g.save()
  g.translate(cx, baseY + 0.25 * u)
  g.scale(1, 0.36)
  const pit = g.createRadialGradient(0, 0, 0, 0, 0, u * 2.6)
  pit.addColorStop(0, 'rgba(30,22,18,0.95)')
  pit.addColorStop(0.45, 'rgba(40,34,36,0.75)')
  pit.addColorStop(0.7, 'rgba(60,66,92,0.35)')
  pit.addColorStop(1, 'rgba(90,104,140,0)')
  g.fillStyle = pit
  g.beginPath()
  g.arc(0, 0, u * 2.6, 0, Math.PI * 2)
  g.fill()
  const ash = g.createRadialGradient(0, 0, 0, 0, 0, u * 1.7)
  ash.addColorStop(0, 'rgba(14,10,8,0.95)')
  ash.addColorStop(1, 'rgba(20,14,10,0)')
  g.fillStyle = ash
  g.beginPath()
  g.arc(0, 0, u * 1.7, 0, Math.PI * 2)
  g.fill()
  g.restore()

  // boulders half buried in snow
  for (const [rx, ry, s, seed] of [[0.06, 1.05, 0.95, 3], [0.22, 1.75, 0.42, 5], [0.93, 1.2, 0.8, 7], [0.8, 2.35, 0.34, 9]]) {
    const bx = w * rx
    const by = baseY + u * ry
    drawBoulder(g, bx, by, u * s, seeded(seed), terrainRGB(ter, w, bx - u * s * 1.3, by + u * s * 0.3))
  }
  return c
}

/**
 * Rounded boulder sunk in the snow: moonlit from the left, snow lying on its top,
 * its foot buried under a drift painted with the ground colour sampled beneath it.
 */
function drawBoulder(g: CanvasRenderingContext2D, x: number, y: number, s: number, rnd: () => number, ground: [number, number, number]) {
  const n = 14
  const pts: [number, number][] = []
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2
    const r = 0.82 + rnd() * 0.3
    // flatter base, slightly lumpy top
    const ry = Math.sin(a) < 0 ? 0.72 : 0.4
    pts.push([x + Math.cos(a) * s * r, y + Math.sin(a) * s * ry * r])
  }
  const blob = (dy = 0, k = 1) => {
    g.beginPath()
    const m = (i: number) => {
      const a = pts[i % n]
      const b = pts[(i + 1) % n]
      return [x + ((a[0] + b[0]) / 2 - x) * k, y + dy + ((a[1] + b[1]) / 2 - y) * k]
    }
    const m0 = m(n - 1)
    g.moveTo(m0[0], m0[1])
    for (let i = 0; i < n; i++) {
      const mi = m(i)
      g.quadraticCurveTo(x + (pts[i][0] - x) * k, y + dy + (pts[i][1] - y) * k, mi[0], mi[1])
    }
    g.closePath()
  }
  const [gr, gg, gb] = ground
  const rgb = (k: number, a = 1) => `rgba(${Math.round(gr * k)},${Math.round(gg * k)},${Math.round(gb * k)},${a})`
  // cold contact shadow on the right
  g.save()
  g.translate(x + s * 0.45, y + s * 0.15)
  g.scale(1, 0.25)
  const cs = g.createRadialGradient(0, 0, 0, 0, 0, s * 1.4)
  cs.addColorStop(0, 'rgba(20,28,62,0.6)')
  cs.addColorStop(1, 'rgba(20,28,62,0)')
  g.fillStyle = cs
  g.fillRect(-s * 1.4, -s * 1.4, s * 2.8, s * 2.8)
  g.restore()

  g.save()
  blob()
  const body = g.createLinearGradient(x - s * 0.9, y - s * 0.6, x + s * 0.8, y + s * 0.3)
  body.addColorStop(0, '#5f6880')
  body.addColorStop(0.4, '#30364a')
  body.addColorStop(1, '#0b0e16')
  g.fillStyle = body
  g.fill()
  g.clip()
  // cracks and facets
  g.lineCap = 'round'
  for (let i = 0; i < 4; i++) {
    const fx = x + (rnd() - 0.5) * s * 1.2
    const fy = y - s * (0.1 + rnd() * 0.4)
    g.strokeStyle = 'rgba(8,10,16,0.5)'
    g.lineWidth = Math.max(1, s * 0.025)
    g.beginPath()
    g.moveTo(fx, fy)
    g.quadraticCurveTo(fx + s * 0.1, fy + s * 0.15, fx + s * (rnd() * 0.3 - 0.1), fy + s * 0.35)
    g.stroke()
  }
  // rim light from the moon on the left edge
  const rim = g.createLinearGradient(x - s, 0, x - s * 0.4, 0)
  rim.addColorStop(0, 'rgba(170,185,225,0.35)')
  rim.addColorStop(1, 'rgba(170,185,225,0)')
  g.fillStyle = rim
  g.fillRect(x - s * 1.2, y - s, s, s * 2)
  // snow lying on top: a soft blanket whose lower edge melts into the rock
  g.save()
  blob(-s * 0.2, 0.92)
  g.clip()
  const cap = g.createLinearGradient(0, y - s * 0.75, 0, y - s * 0.05)
  cap.addColorStop(0, 'rgba(232,238,255,1)')
  cap.addColorStop(0.55, 'rgba(200,212,242,0.95)')
  cap.addColorStop(1, 'rgba(160,175,220,0)')
  g.fillStyle = cap
  g.fillRect(x - s * 1.2, y - s, s * 2.4, s)
  const capShade = g.createLinearGradient(x - s, 0, x + s, 0)
  capShade.addColorStop(0, 'rgba(60,72,120,0)')
  capShade.addColorStop(0.55, 'rgba(60,72,120,0.1)')
  capShade.addColorStop(1, 'rgba(40,50,96,0.6)')
  g.fillStyle = capShade
  g.fillRect(x - s * 1.2, y - s, s * 2.4, s)
  g.restore()
  g.restore()

  // drift burying its foot, same colour as the snow around it
  const dr = g.createLinearGradient(0, y - s * 0.05, 0, y + s * 0.4)
  dr.addColorStop(0, rgb(1.08))
  dr.addColorStop(0.5, rgb(1))
  dr.addColorStop(1, rgb(1, 0))
  g.fillStyle = dr
  g.beginPath()
  g.moveTo(x - s * 1.5, y + s * 0.35)
  g.bezierCurveTo(x - s * 1.1, y + s * 0.1, x - s * 0.7, y + s * 0.02, x - s * 0.2, y + s * 0.06)
  g.bezierCurveTo(x + s * 0.4, y + s * 0.1, x + s * 0.9, y + s * 0.08, x + s * 1.5, y + s * 0.35)
  g.closePath()
  g.fill()
}

/** Spindrift: wind blowing snow off a summit as a long translucent plume. */
function createPlume(ctx: SceneCtx, parent: Container, tex: Tex, src: { x: number; y: number }, size: number): Ambient {
  const { u } = ctx
  const puffs = Array.from({ length: C.plume }, (_, i) => {
    const s = new Sprite(tex.smoke)
    s.anchor.set(0.5)
    s.tint = 0xdce6ff
    s.alpha = 0
    parent.addChild(s)
    const life = rand(C.plumeLife[0], C.plumeLife[1])
    return { s, life, age: (i / C.plume) * life, dy: rand(-0.1, 0.15) }
  })
  return {
    update(env: Env) {
      const push = 0.35 + Math.max(-0.2, env.wind) * 0.6
      for (const p of puffs) {
        p.age += env.dt
        if (p.age > p.life) {
          p.age = 0
          p.dy = rand(-0.1, 0.15)
        }
        const t = p.age / p.life
        p.s.position.set(src.x + t * u * 2 * size * push, src.y + t * u * (0.25 + p.dy) * size)
        p.s.scale.set((u * size * (0.3 + t * 1.4)) / 128, (u * size * (0.15 + t * 0.4)) / 128)
        p.s.alpha = Math.sin(Math.PI * t) * 0.13
      }
    },
  }
}

/** Falling snow with wind drift; bigger flakes fall faster (closer to the camera). */
function createSnowfall(ctx: SceneCtx, parent: Container, tex: Tex): Ambient {
  const { u, w, h } = ctx
  const flakes = Array.from({ length: C.snowflakes }, () => {
    const s = new Sprite(tex.soft)
    s.anchor.set(0.5)
    s.tint = 0xeef4ff
    const depth = Math.random() ** 2
    s.scale.set((2.5 + depth * 6) / 128)
    s.alpha = 0.35 + depth * 0.5
    s.position.set(rand(0, w), rand(0, h))
    parent.addChild(s)
    return { s, vy: u * (0.12 + depth * 0.35), drift: 0.4 + depth, ph: rand(0, 6.28), f: rand(0.5, 1.4) }
  })
  return {
    update(env: Env) {
      for (const f of flakes) {
        f.s.y += f.vy * env.dt
        f.s.x += (env.wind * u * 0.9 * f.drift + Math.sin(env.T * f.f + f.ph) * u * 0.08) * env.dt
        if (f.s.y > h + 6) { f.s.y = -6; f.s.x = rand(0, w) }
        if (f.s.x > w + 6) f.s.x = -6
        if (f.s.x < -6) f.s.x = w + 6
      }
    },
  }
}

/** Sparkles: moonlight glinting on snow crystals near the camp. */
function createGlints(ctx: SceneCtx, parent: Container, tex: Tex): Ambient {
  const { u, w, h, baseY, cx } = ctx
  const pts = Array.from({ length: C.glints }, () => {
    const s = new Sprite(tex.soft)
    s.anchor.set(0.5)
    s.blendMode = 'add'
    s.tint = 0xe8f0ff
    let x = rand(0, w)
    const y = rand(baseY - u * 0.4, h)
    if (Math.abs(x - cx) < u * 1.6 && y < baseY + u * 0.9) x = x < cx ? x - u * 1.6 : x + u * 1.6
    s.position.set(x, y)
    s.scale.set(rand(3, 6) / 128)
    parent.addChild(s)
    return { s, ph: rand(0, 6.28), sp: rand(0.4, 1.2) }
  })
  return {
    update(env: Env) {
      for (const p of pts) p.s.alpha = Math.pow(Math.max(0, Math.sin(env.T * p.sp + p.ph)), 16) * 0.9
    },
  }
}

export const snowScene: SceneDef = {
  id: 'snow',
  label: 'Montaña',
  drawBackdrop: drawSnow,
  createAmbient(ctx, layers, tex) {
    const { horizon } = geo(ctx)
    const { u, w } = ctx
    const { skyline } = terrain(ctx)
    const main = skyTop(skyline, w * 0.35, w * 0.8)
    const left = skyTop(skyline, 0, w * 0.3)
    const clouds = new Container()
    layers.back.addChild(clouds)
    const clear = (x: number, y: number) => Math.abs(x - ctx.cx) < u * 2.4 && y < ctx.baseY + u * 2
    return combine(
      createSky(ctx, layers.back, tex, skyTop(skyline, 0, w).y * 0.9, 34),
      createPlume(ctx, layers.back, tex, { x: main.x, y: main.y + u * 0.04 }, 1),
      createPlume(ctx, layers.back, tex, { x: left.x, y: left.y + u * 0.04 }, 0.6),
      createDrifters(ctx, clouds, tex, 2, { tint: 0x8090c0, alpha: 0.06, yFrom: main.y + u * 0.3, yStep: u * 0.5, wU: 5, hU: 0.5, speed: [3, 7] }),
      createDrifters(ctx, layers.back, tex, 2, { tint: 0xa0b0d8, alpha: 0.035, yFrom: horizon + u * 0.5, yStep: u * 0.25, wU: 7, hU: 0.5, speed: [2, 5] }),
      createGlints(ctx, layers.back, tex),
      createGrass(ctx, layers.front, 10, ctx.baseY + u * 1.1, ctx.h, [0x6a5a3a, 0x7a6a48, 0x55482e], [0.1, 0.18], clear),
      createSnowfall(ctx, layers.front, tex),
    )
  },
}
