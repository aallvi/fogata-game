import { Container, Sprite } from 'pixi.js'
import { RENDER_CONFIG } from '../../config/renderer.config'
import { fbm, perlin2, ridged } from '../noise'
import { cachedTerrain, renderTerrain, skyTop, terrainCam, terrainRes, type TerrainResult } from '../terrain'
import { makeCanvas, rand, seeded, smoothstep } from '../util'
import { combine, createDrifters, createFireflies, createGrass, createSky, drawMoon, drawStars } from './common'
import type { Ambient, Env, SceneCtx, SceneDef, Tex } from './types'

/**
 * Araucaria forest at the foot of an active volcano: a snow-capped cone furrowed
 * by gullies, its crater glowing and breathing a slow plume of steam lit orange
 * from below. Umbrella-shaped araucarias frame the clearing of the camp.
 */

const C = RENDER_CONFIG.volcano
// the clearing sits on a rise above a forested valley
const camH = 0.95
const PERCH = 0.55

const N1 = perlin2(1171)
const N2 = perlin2(1282)
const N3 = perlin2(1393)

/** Main cone: x, z of the summit, height, base radius, crater radius. */
const CONE = { x: -2.5, z: 32, h: 15.5, r: 19, crater: 1.1 }

function cone(x: number, z: number, x0: number, z0: number, h: number, r: number, cr: number): number {
  const dx = x - x0
  const dz = (z - z0) * 0.85
  const d = Math.sqrt(dx * dx + dz * dz)
  if (d > r) return 0
  // concave stratovolcano profile + radial gullies cut down its flanks
  const t = 1 - d / r
  const ang = Math.atan2(dz, dx)
  const gul = ridged(N3, ang * 7 + 0.3 * N1(d * 0.2, 1), d * 0.18, 4)
  let y = h * Math.pow(t, 1.7) * (0.94 + 0.06 * gul) + 0.4 * fbm(N2, x * 0.3, z * 0.3, 3) * t
  // truncated top with a crater bowl
  if (d < cr * 1.6) y -= Math.max(0, cr * 1.6 - d) * 0.35
  return y
}

function height(x: number, z: number): number {
  // clearing of the camp: grass and volcanic soil
  let y = 0.035 * fbm(N2, x * 0.8, z * 0.8, 3) + PERCH * (1 - smoothstep(0.9, 2.6, z + 0.7 * fbm(N1, x * 0.35, 4.4, 3)))
  // forested valley and foothills; the canopy gives the forest its lumpy texture
  if (z > 1.5) {
    const crown = 0.5 + 0.5 * N3(x * 3.2, z * 3.2)
    y += smoothstep(1.5, 4, z) * 0.1 * crown * crown
  }
  const hills = smoothstep(4, 9, z) * (1 - smoothstep(20, 30, z))
  if (hills > 0) y += hills * (0.3 + 1.6 * (0.5 + 0.5 * fbm(N1, x * 0.12, z * 0.12, 4)))
  if (z > 14) {
    y += smoothstep(14, 24, z) * 1.5 * ridged(N1, x * 0.06, z * 0.06, 4)
    y += cone(x, z, CONE.x, CONE.z, CONE.h, CONE.r, CONE.crater) + cone(x, z, 16, 46, 7, 12, 0.6)
  }
  return y
}
const MAXH = 19

const L = (() => {
  const v = [0.65, 0.5, 0.3]
  const n = Math.hypot(v[0], v[1], v[2])
  return v.map((k) => k / n) as [number, number, number]
})()
const mix = (a: number, b: number, t: number) => a + (b - a) * t

function shade(o: Float32Array, x: number, z: number, y: number, nx: number, ny: number, nz: number) {
  const ndl = nx * L[0] + ny * L[1] + nz * L[2]
  const d = Math.max(0, Math.min(1, (ndl + 0.15) / 1.15))
  const dd = d * d
  let r: number
  let g: number
  let b: number
  if (z < 2) {
    // grass of the clearing
    const grain = 1 + 0.1 * N2(x * 70, z * 140)
    r = mix(14, 50, dd) * grain
    g = mix(20, 62, dd) * grain
    b = mix(18, 46, dd) * grain
  } else {
    // dark forest of araucarias and coigües
    r = mix(6, 24, dd)
    g = mix(10, 36, dd)
    b = mix(12, 34, dd)
    // dark basalt and scoria above the tree line
    const bare = smoothstep(3.2, 4.5, y + 0.8 * N3(x * 0.5, z * 0.5))
    if (bare > 0) {
      r = mix(r, mix(18, 66, dd), bare)
      g = mix(g, mix(17, 60, dd), bare)
      b = mix(b, mix(22, 66, dd), bare)
    }
    // snow cap, broken up by the gullies near its edge
    const snow = smoothstep(6.5, 8.5, y + 1.8 * N3(x * 0.8, z * 0.8)) * smoothstep(0.3, 0.6, ny)
    if (snow > 0) {
      r = mix(r, mix(54, 196, dd), snow)
      g = mix(g, mix(62, 206, dd), snow)
      b = mix(b, mix(96, 232, dd), snow)
    }
    // the summit is warmed by the glow of the crater
    const dx = x - CONE.x
    const dz = z - CONE.z
    const heat = Math.exp(-(dx * dx + dz * dz) / 9) * smoothstep(10, 14, y)
    r += heat * 70
    g += heat * 26
  }
  const f = Math.min(0.8, (1 - Math.exp(-z * 0.03)) * 0.7)
  o[0] = mix(r, 34, f)
  o[1] = mix(g, 40, f)
  o[2] = mix(b, 70, f)
}

function terrain(ctx: SceneCtx): TerrainResult {
  return cachedTerrain('volcano', ctx, () => {
    const { horizon, focal } = terrainCam(ctx)
    return renderTerrain(ctx.w, ctx.h, {
      height, shade, camH, horizonY: horizon, focal, cx: ctx.cx, zNear: 0.18, zFar: 70, maxH: MAXH, res: terrainRes(ctx.w),
    })
  })
}

/** Screen position of the crater. */
function crater(ctx: SceneCtx) {
  const { horizon, focal } = terrainCam(ctx)
  const y = height(CONE.x, CONE.z)
  return { x: ctx.cx + (CONE.x / CONE.z) * focal, y: horizon - ((y + 0.6 - camH) * focal) / CONE.z }
}

/**
 * Araucaria: tall bare trunk; whorls of near-horizontal branches whose leafy ends
 * curve upwards, stacked into a flat-topped umbrella crown.
 */
function drawAraucaria(g: CanvasRenderingContext2D, x: number, y: number, hgt: number, rnd: () => number, rim: string) {
  const tw = hgt * 0.03
  const dark = '#0a0c0b'
  g.fillStyle = dark
  g.beginPath()
  g.moveTo(x - tw, y)
  g.lineTo(x - tw * 0.45, y - hgt * 0.97)
  g.lineTo(x + tw * 0.45, y - hgt * 0.97)
  g.lineTo(x + tw, y)
  g.closePath()
  g.fill()
  g.lineCap = 'round'
  const crownW = hgt * (0.3 + rnd() * 0.1)
  const tiers = 5
  for (let t = 0; t < tiers; t++) {
    const k = t / (tiers - 1)
    const ty = y - hgt * (0.7 + 0.28 * k)
    const span = crownW * (1 - 0.6 * k) * (0.85 + rnd() * 0.3)
    for (const side of [-1, 1]) {
      for (let j = 0; j < 2; j++) {
        const reach = span * (j ? 1 : 0.6) * (0.85 + rnd() * 0.3)
        const droop = hgt * 0.02 * (j + 1)
        const ex = x + side * reach
        const ey = ty + droop
        const up = hgt * (0.05 + rnd() * 0.03)
        // bare inner branch
        g.strokeStyle = dark
        g.lineWidth = Math.max(1, tw * 0.35)
        g.beginPath()
        g.moveTo(x, ty)
        g.quadraticCurveTo(x + side * reach * 0.5, ty + droop * 1.2, ex - side * reach * 0.45, ey)
        g.stroke()
        // leafy rope curving up at the tip
        const path = () => {
          g.beginPath()
          g.moveTo(ex - side * reach * 0.5, ey)
          g.quadraticCurveTo(ex, ey + droop * 0.3, ex + side * reach * 0.05, ey - up)
        }
        g.lineWidth = Math.max(1.5, hgt * 0.028)
        path()
        g.stroke()
        g.strokeStyle = rim
        g.lineWidth = Math.max(0.6, hgt * 0.008)
        g.save()
        g.translate(0, -hgt * 0.01)
        path()
        g.stroke()
        g.restore()
      }
    }
  }
}

function drawVolcano(ctx: SceneCtx): HTMLCanvasElement {
  const { w, h, dpr, u, baseY, cx } = ctx
  const { horizon } = terrainCam(ctx)
  const ter = terrain(ctx)
  const c = makeCanvas(w * dpr, h * dpr)
  const g = c.getContext('2d')!
  g.scale(dpr, dpr)
  const rnd = seeded(131)
  const top = skyTop(ter.skyline, 0, w).y
  const cr = crater(ctx)

  const sk = g.createLinearGradient(0, 0, 0, horizon)
  sk.addColorStop(0, '#02030a')
  sk.addColorStop(0.6, '#081129')
  sk.addColorStop(0.9, '#1a2142')
  sk.addColorStop(1, '#2a2a44')
  g.fillStyle = sk
  g.fillRect(0, 0, w, h)
  drawStars(g, rnd, w, horizon, 260, 1.4)
  drawMoon(g, w * 0.85, Math.max(u * 0.7, top * 0.4), u * 0.7, 'rgba(200,210,240,0.3)')
  // the crater lights the underside of the sky around it
  const glow = g.createRadialGradient(cr.x, cr.y, 0, cr.x, cr.y, u * 2.4)
  glow.addColorStop(0, 'rgba(255,110,40,0.3)')
  glow.addColorStop(0.4, 'rgba(200,70,30,0.1)')
  glow.addColorStop(1, 'rgba(160,50,30,0)')
  g.fillStyle = glow
  g.fillRect(cr.x - u * 2.4, cr.y - u * 2.4, u * 4.8, u * 4.8)

  g.drawImage(ter.canvas, 0, 0, w, h)

  // lava trickle down a gully from the crater
  g.save()
  g.globalCompositeOperation = 'lighter'
  g.strokeStyle = 'rgba(255,120,40,0.5)'
  g.lineCap = 'round'
  g.lineWidth = Math.max(1, u * 0.025)
  g.beginPath()
  let lx = cr.x + u * 0.05
  let ly = cr.y + u * 0.12
  g.moveTo(lx, ly)
  for (let i = 0; i < 6; i++) {
    lx += u * (rnd() * 0.05 - 0.005)
    ly += u * 0.05
    g.lineTo(lx, ly)
  }
  g.stroke()
  g.restore()

  // clearing around the fire
  g.save()
  g.translate(cx, baseY + 0.25 * u)
  g.scale(1, 0.36)
  const pit = g.createRadialGradient(0, 0, 0, 0, 0, u * 2.4)
  pit.addColorStop(0, 'rgba(14,10,8,0.95)')
  pit.addColorStop(0.55, 'rgba(24,20,16,0.55)')
  pit.addColorStop(1, 'rgba(24,20,16,0)')
  g.fillStyle = pit
  g.beginPath()
  g.arc(0, 0, u * 2.4, 0, Math.PI * 2)
  g.fill()
  g.restore()

  // distant araucarias on the foothill ridge, then the big ones framing the camp
  for (let i = 0; i < 14; i++) {
    const x = rnd() * w
    if (Math.abs(x - cx) < u * 0.6) continue
    const y = ter.skyline[Math.min(ter.skyline.length - 1, Math.floor(x))]
    if (y < horizon - u * 0.2 || y > baseY - u * 0.8) continue
    drawAraucaria(g, x, y + u * 0.04, u * (0.35 + rnd() * 0.25), rnd, 'rgba(110,120,140,0.25)')
  }
  for (const [rx, ry, s, seed] of [[0.06, 0.9, 4.2, 3], [0.94, 0.5, 3.4, 5], [0.8, -0.35, 1.6, 7], [0.24, -0.3, 1.3, 9]]) {
    drawAraucaria(g, w * rx, baseY + u * ry, u * s, seeded(seed), 'rgba(140,150,170,0.3)')
  }
  return c
}

/** Pulsing crater glow + a steam plume lit orange from below, drifting with the wind. */
function createCrater(ctx: SceneCtx, parent: Container, tex: Tex): Ambient {
  const { u } = ctx
  const cr = crater(ctx)
  const glow = new Sprite(tex.soft)
  glow.anchor.set(0.5)
  glow.blendMode = 'add'
  glow.tint = 0xff6a20
  glow.position.set(cr.x, cr.y + u * 0.05)
  parent.addChild(glow)
  const puffs = Array.from({ length: C.plume }, (_, i) => {
    const s = new Sprite(tex.smoke)
    s.anchor.set(0.5)
    parent.addChild(s)
    const life = rand(C.plumeLife[0], C.plumeLife[1])
    return { s, life, age: (i / C.plume) * life, dx: rand(-0.15, 0.15) }
  })
  const sparks = Array.from({ length: C.sparks }, () => {
    const s = new Sprite(tex.soft)
    s.anchor.set(0.5)
    s.blendMode = 'add'
    s.tint = 0xffa040
    s.scale.set((u * 0.05) / 128)
    s.visible = false
    parent.addChild(s)
    return { s, t: -1, vx: 0, vy: 0 }
  })
  let burst = rand(C.burstEvery[0], C.burstEvery[1])
  return {
    update(env: Env) {
      const breathe = 0.75 + 0.25 * Math.sin(env.T * 0.6) * Math.sin(env.T * 0.23 + 1)
      glow.scale.set((u * 1.1 * breathe) / 128, (u * 0.6 * breathe) / 128)
      glow.alpha = 0.55 * breathe
      const push = 0.25 + env.wind * 0.8
      for (const p of puffs) {
        p.age += env.dt
        if (p.age > p.life) {
          p.age = 0
          p.dx = rand(-0.15, 0.15)
        }
        const t = p.age / p.life
        const x = cr.x + u * (p.dx + t * 2.2 * push)
        const y = cr.y - u * (0.1 + t * 1.6 - t * t * 0.5)
        p.s.position.set(x, y)
        const sz = u * (0.35 + t * 1.3)
        p.s.scale.set(sz / 128, (sz * 0.8) / 128)
        // orange near the vent, grey-blue moonlit steam higher up
        p.s.tint = t < 0.25 ? 0xd06a40 : 0x8890a8
        p.s.alpha = Math.sin(Math.PI * Math.pow(t, 0.7)) * (t < 0.25 ? 0.22 : 0.14)
      }
      burst -= env.dt
      if (burst <= 0) {
        burst = rand(C.burstEvery[0], C.burstEvery[1])
        for (const s of sparks) {
          s.t = 0
          s.vx = rand(-0.35, 0.35) * u
          s.vy = -rand(0.4, 0.9) * u
          s.s.position.set(cr.x, cr.y + u * 0.05)
          s.s.visible = true
        }
      }
      for (const s of sparks) {
        if (s.t < 0) continue
        s.t += env.dt / 2.2
        if (s.t >= 1) {
          s.t = -1
          s.s.visible = false
          continue
        }
        s.vy += u * 0.5 * env.dt
        s.s.x += s.vx * env.dt
        s.s.y += s.vy * env.dt
        s.s.alpha = 1 - s.t
      }
    },
  }
}

export const volcanoScene: SceneDef = {
  id: 'volcano',
  label: 'Volcán',
  drawBackdrop: drawVolcano,
  createAmbient(ctx, layers, tex) {
    const { u } = ctx
    const { skyline } = terrain(ctx)
    const vent = new Container()
    layers.back.addChild(vent)
    const clear = (x: number, y: number) => Math.abs(x - ctx.cx) < u * 2.4 && y < ctx.baseY + u * 2
    return combine(
      createSky(ctx, layers.back, tex, skyTop(skyline, 0, ctx.w).y * 0.9, 28),
      createCrater(ctx, vent, tex),
      // mist lying in the forested valley
      createDrifters(ctx, layers.back, tex, 2, { tint: 0x8890b0, alpha: 0.06, yFrom: terrainCam(ctx).horizon + u * 0.45, yStep: u * 0.3, wU: 6, hU: 0.4, speed: [2, 5] }),
      createFireflies(ctx, layers.front, tex, 7, -1.6, 1.2, 0xffd080),
      createGrass(ctx, layers.front, 34, ctx.baseY + u * 1, ctx.h, [0x1e2a1a, 0x283420, 0x162016], [0.25, 0.5], clear),
    )
  },
}
