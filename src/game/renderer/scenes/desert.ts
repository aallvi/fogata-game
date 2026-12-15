import { Container, Sprite } from 'pixi.js'
import { RENDER_CONFIG } from '../../config/renderer.config'
import { fbm, perlin2, ridged } from '../noise'
import { cachedTerrain, renderTerrain, skyTop, terrainCam, terrainRGB, terrainRes, type TerrainResult } from '../terrain'
import { makeCanvas, rand, seeded, smoothstep } from '../util'
import { combine, createDrifters, createGrass, createSky, drawMilkyWay, drawStars } from './common'
import type { Ambient, Env, SceneCtx, SceneDef, Tex } from './types'

/**
 * High desert (Atacama-like) under the darkest sky of the game: a blazing Milky Way,
 * a thin crescent moon low in the west, moonlit dunes with sharp slip faces, distant
 * volcanoes and, on a far ridge, observatory domes that now and then fire a laser.
 */

const C = RENDER_CONFIG.desert
// the camp sits on top of a big dune, overlooking the dune field
const camH = 1
const PERCH = 0.7

const N1 = perlin2(411)
const N2 = perlin2(522)
const N3 = perlin2(633)

/** Stratovolcano cone with radial erosion gullies. */
function cone(x: number, z: number, x0: number, z0: number, h: number, r: number): number {
  const dx = x - x0
  const dz = (z - z0) * 0.8
  const d = Math.sqrt(dx * dx + dz * dz)
  if (d > r) return 0
  const t = 1 - d / r
  const gul = ridged(N3, Math.atan2(dz, dx) * 5, d * 0.25, 3)
  return h * Math.pow(t, 1.5) * (0.9 + 0.1 * gul) - (d < r * 0.06 ? (r * 0.06 - d) * 0.6 : 0)
}

function height(x: number, z: number): number {
  // fine wind ripples on the flat sand of the camp
  const rip = 0.5 + 0.5 * N3(x * 0.8, z * 0.8)
  let y = 0.0025 * rip * Math.sin(z * 30 + x * 14 + 4 * N2(x * 1.2, z * 1.2)) + 0.04 * fbm(N2, x * 0.5, z * 0.5, 2)
  y += PERCH * (1 - smoothstep(0.85, 2.4, z + 0.25 * N1(x * 0.7, 2.2)))
  // transverse dunes: long gentle windward slope, crest, steep slip face
  const dn = smoothstep(1.6, 3.5, z)
  if (dn > 0) {
    // windward ramp and slip face joined by a smooth-min, so the brink stays crisp but not jagged
    const dune = (p: number) => {
      const s = p - Math.floor(p)
      const a = s / 0.7
      const b = (1 - s) / 0.3
      const k = 0.12
      const hh = Math.max(0, Math.min(1, 0.5 + (0.5 * (b - a)) / k))
      return b + (a - b) * hh - k * hh * (1 - hh)
    }
    const prof = 0.9 * dune(z * 0.24 - x * 0.28 + 0.9 * fbm(N1, x * 0.1, z * 0.1, 3)) + 0.1 * dune(z * 0.4 + x * 0.3 + 0.8 * N2(x * 0.15, z * 0.15))
    const amp = (0.45 + 0.55 * (0.5 + 0.5 * N2(x * 0.06, z * 0.06))) * Math.min(2.2, 0.25 + z * 0.16)
    y += dn * amp * prof * (1 - smoothstep(24, 34, z))
  }
  // distant range and volcanoes
  if (z > 26) {
    const far = smoothstep(30, 44, z)
    y += far * (2.2 + 3.5 * ridged(N1, x * 0.05, z * 0.05, 5))
    y += cone(x, z, -9, 58, 15, 18) + cone(x, z, 10, 64, 11, 15) + cone(x, z, 26, 52, 7, 11)
  }
  return y
}
const MAXH = 21

// thin moonlight from low in the west (screen right) + diffuse starlight
const L = (() => {
  const v = [0.75, 0.35, 0.4]
  const n = Math.hypot(v[0], v[1], v[2])
  return v.map((k) => k / n) as [number, number, number]
})()
const mix = (a: number, b: number, t: number) => a + (b - a) * t

function shade(o: Float32Array, x: number, z: number, y: number, nx: number, ny: number, nz: number) {
  const ndl = nx * L[0] + ny * L[1] + nz * L[2]
  const d = Math.max(0, Math.min(1, (ndl + 0.1) / 1.1))
  const dd = d * d
  // moonlit sand → cool violet in the slip-face shadows
  let r = mix(30, 150, dd) + ny * 8
  let g = mix(28, 124, dd) + ny * 9
  let b = mix(48, 108, dd) + ny * 18
  // darker gravel on the far flats
  if (z > 20) {
    const k = smoothstep(20, 34, z) * 0.35
    r *= 1 - k
    g *= 1 - k
    b *= 1 - k * 0.6
  }
  // snow on the volcano tops
  const snow = smoothstep(9.5, 11.5, y + 1.5 * N3(x * 0.4, z * 0.4)) * smoothstep(0.35, 0.7, ny)
  if (snow > 0) {
    r = mix(r, mix(60, 160, d), snow)
    g = mix(g, mix(64, 166, d), snow)
    b = mix(b, mix(98, 196, d), snow)
  }
  if (z < 1.6) {
    const grain = 1 + 0.06 * N2(x * 120, z * 260)
    r *= grain
    g *= grain
    b *= grain
  }
  // very clear air: little haze, violet
  const f = Math.min(0.8, (1 - Math.exp(-z * 0.022)) * 0.75)
  o[0] = mix(r, 40, f)
  o[1] = mix(g, 36, f)
  o[2] = mix(b, 72, f)
}

function terrain(ctx: SceneCtx): TerrainResult {
  return cachedTerrain('desert', ctx, () => {
    const { horizon, focal } = terrainCam(ctx)
    return renderTerrain(ctx.w, ctx.h, {
      height, shade, camH, horizonY: horizon, focal, cx: ctx.cx, zNear: 0.18, zFar: 90, maxH: MAXH, res: terrainRes(ctx.w),
    })
  })
}

/** Observatory domes sit on the highest far ridge on the left. */
function observatory(ctx: SceneCtx) {
  const { skyline } = terrain(ctx)
  const p = skyTop(skyline, ctx.w * 0.04, ctx.w * 0.3)
  return { x: p.x, y: p.y + 1, s: ctx.u * 0.032 }
}

/** Candelabra cactus: ribbed trunk with arms curving up, moonlit on the right. */
function drawCactus(g: CanvasRenderingContext2D, x: number, y: number, hgt: number, rnd: () => number) {
  const tw = hgt * 0.09
  const limb = (x0: number, y0: number, x1: number, y1: number, wd: number) => {
    g.lineWidth = wd
    g.beginPath()
    g.moveTo(x0, y0)
    g.quadraticCurveTo(x1, y0, x1, y0 - Math.abs(x1 - x0) * 0.6)
    g.lineTo(x1, y1)
    g.stroke()
  }
  g.save()
  g.lineCap = 'round'
  const arms: [number, number, number, number][] = []
  const n = 2 + Math.floor(rnd() * 3)
  for (let i = 0; i < n; i++) {
    const side = i % 2 ? 1 : -1
    const ay = y - hgt * (0.3 + rnd() * 0.3)
    const ax = x + side * hgt * (0.14 + rnd() * 0.12)
    arms.push([ay, ax, ay - hgt * (0.25 + rnd() * 0.3), tw * 0.8])
  }
  const paint = (col: string, dx: number, k: number) => {
    g.strokeStyle = col
    limb(x + dx, y, x + dx, y - hgt, tw * k)
    for (const [ay, ax, top, wd] of arms) limb(x + dx, ay, ax + dx, top, wd * k)
  }
  paint('#0b0f0d', 0, 1)
  // moon rim on the right edge
  g.globalAlpha = 0.5
  paint('rgba(150,140,125,0.5)', tw * 0.3, 0.22)
  g.globalAlpha = 1
  // ribs
  g.strokeStyle = 'rgba(0,0,0,0.5)'
  g.lineWidth = Math.max(0.6, tw * 0.06)
  for (const off of [-0.22, 0.12]) {
    g.beginPath()
    g.moveTo(x + tw * off, y)
    g.lineTo(x + tw * off, y - hgt * 0.97)
    g.stroke()
  }
  // spines catching light at the tips
  g.fillStyle = 'rgba(200,190,170,0.35)'
  for (const [, ax, top] of [[0, x, y - hgt] as const, ...arms]) {
    g.beginPath()
    g.ellipse(ax, top - tw * 0.1, tw * 0.25, tw * 0.12, 0, 0, Math.PI * 2)
    g.fill()
  }
  g.restore()
}

function drawDesert(ctx: SceneCtx): HTMLCanvasElement {
  const { w, h, dpr, u, baseY, cx } = ctx
  const { horizon } = terrainCam(ctx)
  const ter = terrain(ctx)
  const c = makeCanvas(w * dpr, h * dpr)
  const g = c.getContext('2d')!
  g.scale(dpr, dpr)
  const rnd = seeded(71)
  const sr = (a: number, b: number) => a + rnd() * (b - a)
  const top = skyTop(ter.skyline, 0, w).y

  const sk = g.createLinearGradient(0, 0, 0, horizon)
  sk.addColorStop(0, '#000105')
  sk.addColorStop(0.6, '#030615')
  sk.addColorStop(0.9, '#0d0f26')
  sk.addColorStop(1, '#1d1a32')
  g.fillStyle = sk
  g.fillRect(0, 0, w, h)
  drawStars(g, rnd, w, horizon, 420, 1.4)
  drawMilkyWay(g, rnd, w * 0.55, top * 0.55, -1.05, Math.hypot(w, h) * 1.1, u * 1.15, 1.25)
  // faint green airglow above the horizon
  const ag = g.createLinearGradient(0, top - u * 1.2, 0, horizon)
  ag.addColorStop(0, 'rgba(60,110,70,0)')
  ag.addColorStop(0.7, 'rgba(60,110,70,0.08)')
  ag.addColorStop(1, 'rgba(90,70,90,0.12)')
  g.fillStyle = ag
  g.fillRect(0, top - u * 1.2, w, horizon - top + u * 1.2)
  // thin crescent moon setting in the west
  const mx = w * 0.8
  const my = top - u * 0.5
  const halo = g.createRadialGradient(mx, my, 0, mx, my, u * 1.4)
  halo.addColorStop(0, 'rgba(230,210,170,0.18)')
  halo.addColorStop(1, 'rgba(230,210,170,0)')
  g.fillStyle = halo
  g.fillRect(mx - u * 1.4, my - u * 1.4, u * 2.8, u * 2.8)
  const mr = u * 0.2
  g.fillStyle = 'rgba(244,231,200,0.07)' // earthshine on the dark side
  g.beginPath()
  g.arc(mx, my, mr, 0, Math.PI * 2)
  g.fill()
  g.fillStyle = '#f4e7c8'
  g.beginPath()
  g.arc(mx, my, mr, -1.75, 1.75)
  g.arc(mx - mr * 0.38, my, mr * 0.98, 1.4, -1.4, true)
  g.closePath()
  g.fill()

  g.drawImage(ter.canvas, 0, 0, w, h)

  // observatory domes on the far ridge
  const ob = observatory(ctx)
  for (let i = 0; i < 3; i++) {
    const dx = ob.x + (i - 1) * ob.s * 3.2
    const dy = ob.y + Math.abs(i - 1) * ob.s * 0.3
    g.fillStyle = '#3a3a48'
    g.fillRect(dx - ob.s, dy - ob.s * 0.9, ob.s * 2, ob.s * 0.9)
    g.fillStyle = '#b4b6c8'
    g.beginPath()
    g.arc(dx, dy - ob.s * 0.9, ob.s, Math.PI, 0)
    g.fill()
  }

  // sand pit around the fire
  g.save()
  g.translate(cx, baseY + 0.25 * u)
  g.scale(1, 0.36)
  const pit = g.createRadialGradient(0, 0, 0, 0, 0, u * 2.4)
  pit.addColorStop(0, 'rgba(14,10,8,0.95)')
  pit.addColorStop(0.55, 'rgba(30,24,22,0.55)')
  pit.addColorStop(1, 'rgba(30,24,22,0)')
  g.fillStyle = pit
  g.beginPath()
  g.arc(0, 0, u * 2.4, 0, Math.PI * 2)
  g.fill()
  g.restore()

  // cacti and stones
  const cacti: [number, number, number, number][] = [[0.09, 1.5, 2.6, 3], [0.88, 0.55, 1.5, 5], [0.72, -0.25, 0.55, 7], [0.3, -0.35, 0.35, 9]]
  for (const [rx, ry, s, seed] of cacti) {
    const x = w * rx
    const y = baseY + u * ry
    const sh = g.createRadialGradient(x - u * s * 0.25, y, 0, x - u * s * 0.25, y, u * s * 0.45)
    sh.addColorStop(0, 'rgba(10,8,20,0.5)')
    sh.addColorStop(1, 'rgba(10,8,20,0)')
    g.save()
    g.translate(0, y)
    g.scale(1, 0.25)
    g.translate(0, -y)
    g.fillStyle = sh
    g.fillRect(x - u * s, y - u * s * 0.5, u * s * 1.5, u * s)
    g.restore()
    drawCactus(g, x, y, u * s, seeded(seed))
  }
  for (let i = 0; i < 9; i++) {
    const x = sr(0, w)
    const y = sr(baseY + u * 0.6, h)
    if (Math.abs(x - cx) < u * 2.3 && y < baseY + u * 1.6) continue
    const r = u * sr(0.05, 0.16)
    const [cr, cg, cb] = terrainRGB(ter, w, x, y)
    g.fillStyle = `rgb(${cr * 0.35},${cg * 0.33},${cb * 0.4})`
    g.beginPath()
    g.ellipse(x, y, r, r * 0.55, 0, Math.PI, 0)
    g.fill()
    g.fillStyle = `rgba(${cr},${cg},${cb},0.55)`
    g.beginPath()
    g.ellipse(x + r * 0.25, y - r * 0.25, r * 0.5, r * 0.22, 0, Math.PI, 0)
    g.fill()
  }
  return c
}

/** Now and then an observatory fires its orange laser guide star into the zenith. */
function createLaser(ctx: SceneCtx, parent: Container, tex: Tex): Ambient {
  const ob = observatory(ctx)
  const beam = new Sprite(tex.streak)
  beam.anchor.set(0, 0.5)
  beam.blendMode = 'add'
  beam.tint = 0xffb040
  beam.position.set(ob.x, ob.y - ob.s * 1.6)
  beam.rotation = -Math.PI / 2 + 0.28
  beam.scale.set((ob.y * 1.2) / 256, 0.12 + ctx.u * 0.0015)
  beam.alpha = 0
  const spot = new Sprite(tex.soft)
  spot.anchor.set(0.5)
  spot.blendMode = 'add'
  spot.tint = 0xffc060
  spot.scale.set((ctx.u * 0.12) / 128)
  spot.position.set(ob.x, ob.y - ob.s * 1.6)
  spot.alpha = 0
  parent.addChild(beam, spot)
  let wait = rand(C.laserEvery[0] * 0.3, C.laserEvery[1] * 0.5)
  let t = -1
  return {
    update(env: Env) {
      if (t < 0) {
        wait -= env.dt
        if (wait <= 0) t = 0
        return
      }
      t += env.dt / C.laserFor
      if (t >= 1) {
        t = -1
        wait = rand(C.laserEvery[0], C.laserEvery[1])
        beam.alpha = spot.alpha = 0
        return
      }
      const a = smoothstep(0, 0.08, t) * (1 - smoothstep(0.9, 1, t))
      beam.alpha = a * (0.16 + 0.03 * Math.sin(env.T * 3))
      spot.alpha = a * 0.6
    },
  }
}

export const desertScene: SceneDef = {
  id: 'desert',
  label: 'Desierto',
  drawBackdrop: drawDesert,
  createAmbient(ctx, layers, tex) {
    const { u } = ctx
    const { skyline } = terrain(ctx)
    const top = skyTop(skyline, 0, ctx.w).y
    const { horizon } = terrainCam(ctx)
    const sand = new Container()
    layers.back.addChild(sand)
    const clear = (x: number, y: number) => Math.abs(x - ctx.cx) < u * 2.4 && y < ctx.baseY + u * 2
    return combine(
      createSky(ctx, layers.back, tex, top * 0.95, 44),
      createLaser(ctx, layers.back, tex),
      // sand blown low over the dunes
      createDrifters(ctx, sand, tex, 3, { tint: 0xa89080, alpha: 0.05, yFrom: horizon + u * 0.6, yStep: u * 0.35, wU: 4, hU: 0.18, speed: [6, 12] }),
      createGrass(ctx, layers.front, 12, ctx.baseY + u * 1, ctx.h, [0x5a4a30, 0x6e5c3a, 0x45392a], [0.12, 0.25], clear),
    )
  },
}
