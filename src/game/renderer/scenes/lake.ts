import { Container, Graphics, Sprite, Texture } from 'pixi.js'
import { RENDER_CONFIG } from '../../config/renderer.config'
import { fbm, perlin2, ridged } from '../noise'
import { cachedTerrain, renderTerrain, skyTop, terrainCam, terrainRes, type TerrainResult, type TerrainSpec } from '../terrain'
import { makeCanvas, noise1, rand, seeded, smoothstep } from '../util'
import { combine, createGrass, createSky, drawStars } from './common'
import type { Ambient, Env, SceneCtx, SceneDef } from './types'

/**
 * Southern lake (Patagonia-like): camp on a pebble shore, a glassy lake, dark
 * forested shores, granite needles and a glacier behind, and an aurora australis
 * rippling over everything. The lake mirrors the world exactly: a second terrain
 * pass from a camera mirrored below the water, flipped about the horizon.
 */

const C = RENDER_CONFIG.lake
const camH = 0.45
const WL = 0

const N1 = perlin2(731)
const N2 = perlin2(842)
const N3 = perlin2(953)

function height(x: number, z: number): number {
  // pebble shore of the camp, dipping under the water a little past the fire
  const edge = 1.25 + 0.35 * N1(x * 0.5, 0.3) + Math.max(0, Math.abs(x) - 1.2) * 0.35
  let y = 0.12 + 0.02 * fbm(N2, x * 2, z * 2, 2) - 0.5 * smoothstep(edge - 0.4, edge + 0.6, z)
  // far shore and headlands
  const a = Math.abs(x) / z
  const shore = smoothstep(0, 3, z - (12 + 4 * N1(x * 0.07, 5.5)))
  const head = smoothstep(0.42, 0.75, a + 0.12 * N1(z * 0.15, 9.1)) * smoothstep(3, 8, z)
  const land = Math.max(shore, head)
  if (land > 0) {
    // forested hills
    y += land * (0.9 + 1.4 * (0.5 + 0.5 * fbm(N2, x * 0.18, z * 0.18, 4)))
    // granite needles and a glacier behind
    const m = smoothstep(17, 25, z)
    if (m > 0) {
      const r = ridged(N1, x * 0.11, z * 0.11, z > 30 ? 5 : 6, 2.1, 0.5)
      const spires = Math.pow(ridged(N3, x * 0.14, z * 0.07, 4), 4)
      const amp = Math.min(z, 30) * 0.28
      y += m * amp * (0.25 + 0.5 * r + 0.9 * spires * smoothstep(0.05, 0.5, N2(x * 0.04, 1.7)))
    }
  }
  return y
}
const MAXH = 21

const L = (() => {
  const v = [-0.6, 0.55, 0.25]
  const n = Math.hypot(v[0], v[1], v[2])
  return v.map((k) => k / n) as [number, number, number]
})()
const mix = (a: number, b: number, t: number) => a + (b - a) * t

/** Lit by moonlight from the left plus a green wash of aurora from above. */
function shade(o: Float32Array, x: number, z: number, y: number, nx: number, ny: number, nz: number) {
  const ndl = nx * L[0] + ny * L[1] + nz * L[2]
  const d = Math.max(0, Math.min(1, (ndl + 0.15) / 1.15))
  const dd = d * d
  const steep = 1 - ny
  let r: number
  let g: number
  let b: number
  if (z < 3) {
    // pebbles and tussock grass at the camp
    const grain = 1 + 0.12 * N2(x * 60, z * 120)
    const peb = 0.75 + 0.5 * Math.abs(N3(x * 14, z * 30))
    r = mix(14, 56, dd) * grain * peb
    g = mix(17, 58, dd) * grain * peb
    b = mix(22, 62, dd) * grain * peb
  } else {
    // forest
    r = mix(8, 34, dd)
    g = mix(14, 50, dd)
    b = mix(16, 46, dd)
    // granite above the tree line
    const rock = smoothstep(2.2, 3.4, y + 0.6 * N3(x * 0.6, z * 0.6))
    if (rock > 0) {
      r = mix(r, mix(26, 112, dd), rock)
      g = mix(g, mix(28, 116, dd), rock)
      b = mix(b, mix(36, 128, dd), rock)
    }
    // snow and glacier where it is not too steep
    const snow = smoothstep(3.8, 5, y + N3(x * 0.3, z * 0.3)) * (1 - smoothstep(0.45, 0.62, steep + 0.15 * N1(x * 1.3, z * 1.3)))
    if (snow > 0) {
      r = mix(r, mix(40, 176, dd), snow)
      g = mix(g, mix(56, 204, dd), snow)
      b = mix(b, mix(86, 214, dd), snow)
    }
  }
  // aurora glow from above
  g += ny * 10
  b += ny * 6
  const f = Math.min(0.8, (1 - Math.exp(-z * 0.035)) * 0.7)
  o[0] = mix(r, 22, f)
  o[1] = mix(g, 44, f)
  o[2] = mix(b, 62, f)
}

interface LakeRender { main: TerrainResult; mirror: TerrainResult }
const renders = new Map<string, LakeRender>()

function terrain(ctx: SceneCtx): LakeRender {
  const main = cachedTerrain('lake', ctx, () => renderTerrain(ctx.w, ctx.h, spec(ctx, false)))
  const key = `${ctx.w}x${ctx.h}/${ctx.u}/${ctx.baseY}/${ctx.cx}`
  let r = renders.get(key)
  if (!r || r.main !== main) {
    renders.clear()
    r = { main, mirror: renderTerrain(ctx.w, ctx.h, spec(ctx, true)) }
    renders.set(key, r)
  }
  return r
}

/**
 * Main pass: water occludes but stays transparent (the mirror image shows through).
 * Mirror pass: camera mirrored below the water; the water and the camp shore
 * (which would block the view from down there) are ignored.
 */
function spec(ctx: SceneCtx, mirror: boolean): TerrainSpec {
  const { horizon, focal } = terrainCam(ctx)
  const isWater = (y: number) => y <= WL
  return {
    height: mirror ? (x, z) => (z < 3.5 ? WL - 1 : height(x, z)) : height,
    shade, camH: mirror ? 2 * WL - camH : camH, horizonY: horizon, focal, cx: ctx.cx, zNear: 0.18, zFar: 80, maxH: MAXH,
    res: terrainRes(ctx.w), ...(mirror ? { skip: isWater } : { clear: isWater }),
  }
}

function drawSky(ctx: SceneCtx, top: number): HTMLCanvasElement {
  const { w, h, dpr, u } = ctx
  const { horizon } = terrainCam(ctx)
  const c = makeCanvas(w * dpr, h * dpr)
  const g = c.getContext('2d')!
  g.scale(dpr, dpr)
  const rnd = seeded(97)
  const sk = g.createLinearGradient(0, 0, 0, horizon)
  sk.addColorStop(0, '#01030a')
  sk.addColorStop(0.55, '#041222')
  sk.addColorStop(0.85, '#0a2a34')
  sk.addColorStop(1, '#123c40')
  g.fillStyle = sk
  g.fillRect(0, 0, w, h)
  drawStars(g, rnd, w, horizon, 320, 1.4)
  // the aurora's static green glow low in the sky (the rays move in the ambience)
  const ag = g.createLinearGradient(0, top - u * 2.2, 0, horizon)
  ag.addColorStop(0, 'rgba(60,220,140,0)')
  ag.addColorStop(0.6, 'rgba(60,220,140,0.16)')
  ag.addColorStop(1, 'rgba(40,160,120,0.05)')
  g.fillStyle = ag
  g.fillRect(0, top - u * 2.2, w, horizon - top + u * 2.2)
  return c
}

function drawLake(ctx: SceneCtx): HTMLCanvasElement {
  const { w, h, dpr, u, baseY, cx } = ctx
  const { horizon } = terrainCam(ctx)
  const { main, mirror } = terrain(ctx)
  const top = skyTop(main.skyline, 0, w).y
  const sky = drawSky(ctx, top)
  const c = makeCanvas(w * dpr, h * dpr)
  const g = c.getContext('2d')!
  g.drawImage(sky, 0, 0)
  g.scale(dpr, dpr)

  // mirror image: sky + mirrored terrain flipped about the horizon
  const f = makeCanvas(w * dpr, h * dpr)
  const fg = f.getContext('2d')!
  fg.translate(0, 2 * horizon * dpr)
  fg.scale(1, -1)
  fg.drawImage(sky, 0, 0)
  fg.drawImage(mirror.canvas, 0, 0, w * dpr, h * dpr)
  // water: slightly wavy strips of the mirror image, getting choppier up close
  const rnd = seeded(5)
  const y0 = Math.floor(horizon)
  for (let y = y0; y < h; y += 2) {
    const t = (y - horizon) / Math.max(1, h - horizon)
    const dx = Math.sin(y * 0.7 + rnd() * 0.6) * t * u * 0.04
    g.drawImage(f, 0, y * dpr, w * dpr, 2 * dpr, dx, y, w, 2)
  }
  // water absorbs light; darker and greener toward the camera (Fresnel)
  const wt = g.createLinearGradient(0, horizon, 0, h)
  wt.addColorStop(0, 'rgba(6,16,22,0.25)')
  wt.addColorStop(1, 'rgba(4,10,14,0.7)')
  g.fillStyle = wt
  g.fillRect(0, horizon, w, h - horizon)
  // faint glints of starlight on the ripples
  for (let i = 0; i < 160; i++) {
    const t = Math.pow(rnd(), 1.6)
    const y = horizon + t * (baseY - horizon)
    g.fillStyle = `rgba(170,230,210,${0.04 + rnd() * 0.08})`
    g.fillRect(rnd() * w, y, u * (0.05 + t * 0.3) * (0.5 + rnd()), 1)
  }

  g.drawImage(main.canvas, 0, 0, w, h)

  // ash on the pebbles
  g.save()
  g.translate(cx, baseY + 0.25 * u)
  g.scale(1, 0.36)
  const pit = g.createRadialGradient(0, 0, 0, 0, 0, u * 2.4)
  pit.addColorStop(0, 'rgba(14,10,8,0.95)')
  pit.addColorStop(0.55, 'rgba(22,20,18,0.55)')
  pit.addColorStop(1, 'rgba(22,20,18,0)')
  g.fillStyle = pit
  g.beginPath()
  g.arc(0, 0, u * 2.4, 0, Math.PI * 2)
  g.fill()
  g.restore()

  // a driftwood log on the beach and a few pale pebbles
  g.save()
  g.translate(w * 0.84, baseY + u * 1.55)
  g.rotate(0.12)
  const lg = g.createLinearGradient(0, -u * 0.1, 0, u * 0.1)
  lg.addColorStop(0, '#8a8478')
  lg.addColorStop(0.5, '#4a4640')
  lg.addColorStop(1, '#1a1816')
  g.fillStyle = lg
  // tapered, sun-bleached trunk with a broken branch and grain lines
  g.beginPath()
  g.moveTo(-u * 1.2, -u * 0.05)
  g.quadraticCurveTo(-u * 0.2, -u * 0.13, u * 1.1, -u * 0.1)
  g.quadraticCurveTo(u * 1.22, 0, u * 1.1, u * 0.1)
  g.quadraticCurveTo(-u * 0.2, u * 0.12, -u * 1.2, u * 0.04)
  g.closePath()
  g.fill()
  g.strokeStyle = '#3a3630'
  g.lineCap = 'round'
  g.lineWidth = u * 0.05
  g.beginPath()
  g.moveTo(-u * 0.3, -u * 0.08)
  g.lineTo(-u * 0.55, -u * 0.32)
  g.stroke()
  g.strokeStyle = 'rgba(20,18,16,0.5)'
  g.lineWidth = 1
  for (const k of [-0.04, 0.02, 0.06]) {
    g.beginPath()
    g.moveTo(-u * 1.1, u * k)
    g.quadraticCurveTo(0, u * (k - 0.03), u * 1.05, u * k)
    g.stroke()
  }
  g.restore()
  for (let i = 0; i < 70; i++) {
    const x = rnd() * w
    const y = baseY + u * 0.4 + rnd() * (h - baseY)
    if (Math.abs(x - cx) < u * 2.2 && y < baseY + u * 1.4) continue
    const r = u * (0.02 + rnd() * 0.05)
    g.fillStyle = `rgba(${150 + rnd() * 50},${150 + rnd() * 50},${150 + rnd() * 40},${0.25 + rnd() * 0.3})`
    g.beginPath()
    g.ellipse(x, y, r, r * 0.6, 0, Math.PI, 0)
    g.fill()
  }
  return c
}

/** Vertical gradient for one aurora ray: sharp green foot, violet fading crown. */
let rayTex: Texture | null = null
function auroraRay(): Texture {
  if (rayTex) return rayTex
  const c = makeCanvas(32, 256)
  const g = c.getContext('2d')!
  const v = g.createLinearGradient(0, 256, 0, 0)
  v.addColorStop(0, 'rgba(120,255,170,0)')
  v.addColorStop(0.06, 'rgba(140,255,180,1)')
  v.addColorStop(0.3, 'rgba(70,230,150,0.55)')
  v.addColorStop(0.65, 'rgba(120,120,220,0.2)')
  v.addColorStop(1, 'rgba(190,90,200,0)')
  g.fillStyle = v
  g.fillRect(0, 0, 32, 256)
  // soft sides
  g.globalCompositeOperation = 'destination-in'
  const hz = g.createLinearGradient(0, 0, 32, 0)
  hz.addColorStop(0, 'rgba(0,0,0,0)')
  hz.addColorStop(0.5, 'rgba(0,0,0,1)')
  hz.addColorStop(1, 'rgba(0,0,0,0)')
  g.fillStyle = hz
  g.fillRect(0, 0, 32, 256)
  return (rayTex = Texture.from(c))
}

/** Stencil masks: the sky above the terrain, and the open water (transparent in the main pass). */
function buildMasks(ctx: SceneCtx) {
  const { main } = terrain(ctx)
  const { w } = ctx
  const { horizon } = terrainCam(ctx)
  const sky = new Graphics()
  sky.moveTo(0, 0)
  for (let x = 0; x < main.skyline.length; x++) sky.lineTo(x, main.skyline[x])
  sky.lineTo(w, 0).closePath().fill(0xffffff)
  // water spans per column pair, read from the main render's alpha
  const water = new Graphics()
  const cv = main.canvas
  const res = cv.width / w
  const y0 = Math.max(0, Math.floor(horizon * res))
  const data = cv.getContext('2d', { willReadFrequently: true })!.getImageData(0, y0, cv.width, cv.height - y0).data
  const rows = cv.height - y0
  const step = Math.max(1, Math.round(2 * res))
  for (let ci = 0; ci < cv.width; ci += step) {
    let start = -1
    for (let r = 0; r <= rows; r++) {
      const open = r < rows && data[(r * cv.width + ci) * 4 + 3] < 128
      if (open && start < 0) start = r
      else if (!open && start >= 0) {
        water.rect(ci / res, (y0 + start) / res, step / res, (r - start) / res)
        start = -1
      }
    }
  }
  water.fill(0xffffff)
  return { sky, water }
}

function createAurora(ctx: SceneCtx, parent: Container): Ambient {
  const { w, u } = ctx
  const { horizon } = terrainCam(ctx)
  const { main } = terrain(ctx)
  const top = skyTop(main.skyline, 0, w).y
  const mk = buildMasks(ctx)
  const skyBox = new Container()
  const waterBox = new Container()
  const skyMask = mk.sky
  const waterMask = mk.water
  skyBox.mask = skyMask
  waterBox.mask = waterMask
  parent.addChild(skyBox, skyMask, waterBox, waterMask)
  const tex = auroraRay()
  const baseY = top + u * 0.3
  const n = C.rays
  const rays = Array.from({ length: n }, (_, i) => {
    const t = i / (n - 1)
    const mkRay = (box: Container) => {
      const s = new Sprite(tex)
      s.anchor.set(0.5, 1)
      s.blendMode = 'add'
      box.addChild(s)
      return s
    }
    return { t, s: mkRay(skyBox), r: mkRay(waterBox), len: rand(0.9, 1.7), ph: rand(0, 100), wd: rand(0.18, 0.4) }
  })
  return {
    update(env: Env) {
      const T = env.T * C.speed
      for (const ray of rays) {
        const { t } = ray
        // curtain: a slowly folding band across the sky
        const x = -0.1 * w + t * 1.2 * w + Math.sin(T * 0.7 + t * 9) * u * 0.12
        const y = baseY + Math.sin(t * 3.2 + T * 0.35) * u * 0.45 + Math.sin(t * 11 - T) * u * 0.08
        const pulse = 0.55 + 0.45 * Math.sin(T * 1.3 - t * 7)
        const a = C.alpha * pulse * (0.35 + 0.65 * noise1(T * 1.1 + ray.ph))
        const hgt = u * ray.len * (0.85 + 0.3 * noise1(T * 0.7 + ray.ph * 2))
        ray.s.position.set(x, y)
        ray.s.scale.set((u * ray.wd) / 32, hgt / 256)
        ray.s.alpha = a
        // its reflection hangs upside down from the mirrored base line
        ray.r.position.set(x, 2 * horizon - y)
        ray.r.scale.set((u * ray.wd) / 32, -hgt / 256)
        ray.r.alpha = a * 0.45
      }
    },
  }
}

export const lakeScene: SceneDef = {
  id: 'lake',
  label: 'Lago',
  drawBackdrop: drawLake,
  createAmbient(ctx, layers, tex) {
    const { main } = terrain(ctx)
    const aur = new Container()
    layers.back.addChild(aur)
    return combine(
      createSky(ctx, layers.back, tex, skyTop(main.skyline, 0, ctx.w).y * 0.9, 30),
      createAurora(ctx, aur),
      // tussock grass on the shore
      createGrass(ctx, layers.front, 26, ctx.baseY + ctx.u * 0.9, ctx.h, [0x4a4a2a, 0x5c5a34, 0x3a3c24], [0.2, 0.4], (x, y) => Math.abs(x - ctx.cx) < ctx.u * 2.3 && y < ctx.baseY + ctx.u * 2),
    )
  },
}
