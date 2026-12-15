import { combine, createDrifters, createGrass, createSky, createTwinkles, drawMoon, drawStars } from './common'
import { Container, Graphics, Sprite } from 'pixi.js'
import { RENDER_CONFIG } from '../../config/renderer.config'
import { makeCanvas, rand, seeded } from '../util'
import type { Ambient, Env, SceneCtx, SceneDef, Tex } from './types'

/** Hill on the edge of town at night: skyline, far highway and an avenue with traffic below. */

const geo = (c: SceneCtx) => {
  const horizon = Math.max(c.h * 0.24, c.baseY - 2.3 * c.u)
  const ridge = c.baseY - 0.55 * c.u
  const cityBase = horizon + 0.5 * c.u
  const farY = cityBase + 0.26 * c.u
  const roadY = ridge - 0.4 * c.u
  return { horizon, ridge, cityBase, farY, roadY }
}

interface Bld { x: number; w: number; top: number }

/** Deterministic skyline shared by the backdrop and the ambience (aviation lights, windows). */
function buildCity(c: SceneCtx) {
  const { cityBase } = geo(c)
  const rnd = seeded(77)
  const sr = (a: number, b: number) => a + rnd() * (b - a)
  const center = c.w * 0.58
  const row = (hMin: number, hMax: number, wMin: number, wMax: number): Bld[] => {
    const out: Bld[] = []
    let x = -c.u * 0.3
    while (x < c.w + c.u * 0.3) {
      const bw = sr(wMin, wMax) * c.u
      const near = 1 - Math.min(1, Math.abs(x + bw / 2 - center) / (c.w * 0.55))
      const bh = sr(hMin, hMax) * c.u * (0.4 + 0.8 * near)
      out.push({ x, w: bw, top: cityBase - bh })
      x += bw + sr(0, 0.05) * c.u
    }
    return out
  }
  const back = row(0.45, 1.35, 0.16, 0.36)
  const front = row(0.15, 0.6, 0.13, 0.28)
  const towers = [...back].sort((a, b) => a.top - b.top).slice(0, 3)
    .map((b) => ({ x: b.x + b.w / 2, y: b.top - 0.16 * c.u }))
  return { back, front, towers, cityBase }
}

function drawCity(ctx: SceneCtx): HTMLCanvasElement {
  const { w, h, dpr, u, baseY, cx } = ctx
  const { horizon, ridge, cityBase, farY, roadY } = geo(ctx)
  const city = buildCity(ctx)
  const c = makeCanvas(w * dpr, h * dpr)
  const g = c.getContext('2d')!
  g.scale(dpr, dpr)
  const rnd = seeded(53)
  const sr = (a: number, b: number) => a + rnd() * (b - a)
  const glow = (x: number, y: number, r: number, rgb: string, a: number) => {
    const gl = g.createRadialGradient(x, y, 0, x, y, r)
    gl.addColorStop(0, `rgba(${rgb},${a})`)
    gl.addColorStop(0.35, `rgba(${rgb},${a * 0.35})`)
    gl.addColorStop(1, `rgba(${rgb},0)`)
    g.fillStyle = gl
    g.fillRect(x - r, y - r, r * 2, r * 2)
  }

  // sky: deep blue fading into the warm light-pollution dome over the city
  const sk = g.createLinearGradient(0, 0, 0, cityBase)
  sk.addColorStop(0, '#02030a')
  sk.addColorStop(0.45, '#0a1029')
  sk.addColorStop(0.78, '#2a2440')
  sk.addColorStop(1, '#5a3c3e')
  g.fillStyle = sk
  g.fillRect(0, 0, w, h)
  drawStars(g, rnd, w, horizon * 0.7, 80, 1.1)
  drawMoon(g, w * 0.15, Math.min(horizon * 0.28, u * 1.3), u * 0.7, 'rgba(200,190,220,0.25)')
  const dome = g.createRadialGradient(w * 0.58, cityBase, 0, w * 0.58, cityBase, w * 0.7)
  dome.addColorStop(0, 'rgba(255,150,80,0.28)')
  dome.addColorStop(0.5, 'rgba(200,110,90,0.1)')
  dome.addColorStop(1, 'rgba(120,80,110,0)')
  g.fillStyle = dome
  g.fillRect(0, 0, w, cityBase)

  // skyline: back row (hazy) then front row (darker, more windows)
  const blds = (list: Bld[], color: string, winP: number, winA: number) => {
    for (const b of list) {
      g.fillStyle = color
      g.fillRect(b.x, b.top, b.w, cityBase - b.top + 1)
      const cw = u * 0.05
      const rh = u * 0.062
      for (let y = b.top + u * 0.05; y < cityBase - u * 0.04; y += rh) {
        for (let x = b.x + u * 0.03; x < b.x + b.w - u * 0.03; x += cw) {
          if (rnd() > winP) continue
          const warm = rnd() < 0.8
          g.fillStyle = warm ? `rgba(255,205,130,${winA * sr(0.5, 1)})` : `rgba(170,210,255,${winA * sr(0.5, 1)})`
          g.fillRect(x, y, u * 0.022, u * 0.03)
        }
      }
    }
  }
  blds(city.back, '#1a1830', 0.16, 0.45)
  for (const t of city.towers) {
    g.strokeStyle = '#1a1830'
    g.lineWidth = Math.max(1, u * 0.012)
    g.beginPath()
    g.moveTo(t.x, t.y + 0.16 * u)
    g.lineTo(t.x, t.y)
    g.stroke()
  }
  const mist = g.createLinearGradient(0, cityBase - u * 0.9, 0, cityBase)
  mist.addColorStop(0, 'rgba(150,100,110,0)')
  mist.addColorStop(1, 'rgba(150,100,110,0.22)')
  g.fillStyle = mist
  g.fillRect(0, cityBase - u * 0.9, w, u * 0.9)
  blds(city.front, '#0e0d1c', 0.24, 0.8)

  // city floor down to the avenue, scattered street lights
  const floor = g.createLinearGradient(0, cityBase, 0, roadY)
  floor.addColorStop(0, '#0d0c19')
  floor.addColorStop(1, '#07070f')
  g.fillStyle = floor
  g.fillRect(0, cityBase, w, ridge - cityBase + u)
  for (let i = 0; i < 70; i++) {
    const y = sr(cityBase + u * 0.04, roadY - u * 0.22)
    if (Math.abs(y - farY) < u * 0.05) continue
    glow(sr(0, w), y, sr(2, 5), rnd() < 0.85 ? '255,180,100' : '190,220,255', 0.6)
  }
  // far highway: faint lamp line
  g.strokeStyle = 'rgba(40,36,50,0.9)'
  g.lineWidth = Math.max(1, u * 0.03)
  g.beginPath()
  g.moveTo(0, farY)
  g.lineTo(w, farY)
  g.stroke()
  for (let x = sr(0, u * 0.3); x < w; x += u * 0.32) glow(x, farY - u * 0.03, u * 0.07, '255,170,90', 0.35)

  // the avenue
  const rTop = roadY - u * 0.15
  const rBot = roadY + u * 0.11
  g.fillStyle = '#16161e'
  g.fillRect(0, rTop, w, rBot - rTop)
  g.fillStyle = '#25242b' // sidewalks
  g.fillRect(0, rTop - u * 0.025, w, u * 0.025)
  g.fillRect(0, rBot, w, u * 0.03)
  g.strokeStyle = 'rgba(220,200,150,0.35)'
  g.lineWidth = Math.max(1, u * 0.008)
  g.setLineDash([u * 0.12, u * 0.14])
  g.beginPath()
  g.moveTo(0, roadY + u * 0.005)
  g.lineTo(w, roadY + u * 0.005)
  g.stroke()
  g.setLineDash([])
  // street lamps: poles behind the far sidewalk + sodium pools on the asphalt
  const lampStep = u * 0.95
  for (let x = sr(0, lampStep); x < w + lampStep; x += lampStep) {
    const top = rTop - u * 0.4
    g.strokeStyle = '#0b0b12'
    g.lineWidth = Math.max(1, u * 0.014)
    g.beginPath()
    g.moveTo(x, rTop)
    g.lineTo(x, top)
    g.lineTo(x + u * 0.08, top)
    g.stroke()
    g.save()
    g.translate(x + u * 0.08, roadY)
    g.scale(1, 0.32)
    glow(0, 0, u * 0.55, '255,160,70', 0.32)
    g.restore()
    glow(x + u * 0.08, top + u * 0.01, u * 0.12, '255,190,110', 0.9)
  }

  // slope under the avenue down to our hill
  const slope = g.createLinearGradient(0, rBot, 0, ridge + u * 0.5)
  slope.addColorStop(0, '#0c0b12')
  slope.addColorStop(1, '#060609')
  g.fillStyle = slope
  g.fillRect(0, rBot + u * 0.03, w, ridge + u * 0.6 - rBot)
  // shrubs along the slope
  g.fillStyle = '#08080c'
  for (let i = 0; i < 26; i++) {
    g.beginPath()
    g.ellipse(sr(0, w), sr(rBot + u * 0.12, ridge + u * 0.1), u * sr(0.12, 0.3), u * sr(0.06, 0.12), 0, 0, Math.PI * 2)
    g.fill()
  }

  // hilltop ground (dry grass), lit a bit by the city glow
  const ridgePath = () => {
    g.beginPath()
    g.moveTo(0, ridge + u * 0.55)
    g.quadraticCurveTo(w * 0.3, ridge - u * 0.1, cx, ridge + u * 0.05)
    g.quadraticCurveTo(w * 0.75, ridge + u * 0.2, w, ridge + u * 0.5)
  }
  ridgePath()
  g.lineTo(w, h)
  g.lineTo(0, h)
  g.closePath()
  const gg = g.createLinearGradient(0, ridge - u * 0.3, 0, h)
  gg.addColorStop(0, '#2a2420')
  gg.addColorStop(0.3, '#1a1614')
  gg.addColorStop(1, '#060505')
  g.fillStyle = gg
  g.fill()
  ridgePath()
  g.strokeStyle = 'rgba(255,170,110,0.18)'
  g.lineWidth = 1.4
  g.stroke()

  // clearing + ash
  g.save()
  g.translate(cx, baseY + 0.25 * u)
  g.scale(1, 0.36)
  const pit = g.createRadialGradient(0, 0, 0, 0, 0, u * 3.2)
  pit.addColorStop(0, 'rgba(40,32,22,0.9)')
  pit.addColorStop(0.5, 'rgba(32,28,22,0.5)')
  pit.addColorStop(1, 'rgba(26,22,20,0)')
  g.fillStyle = pit
  g.beginPath()
  g.arc(0, 0, u * 3.2, 0, Math.PI * 2)
  g.fill()
  const ash = g.createRadialGradient(0, 0, 0, 0, 0, u * 1.8)
  ash.addColorStop(0, 'rgba(14,10,8,0.95)')
  ash.addColorStop(1, 'rgba(20,14,10,0)')
  g.fillStyle = ash
  g.beginPath()
  g.arc(0, 0, u * 1.8, 0, Math.PI * 2)
  g.fill()
  g.restore()

  // old fence post + rocks
  g.fillStyle = '#070606'
  const fx = w * 0.12
  const fy = ridge + u * 0.55
  g.fillRect(fx, fy - u * 0.55, u * 0.06, u * 0.6)
  g.fillRect(fx + u * 0.7, fy - u * 0.45, u * 0.05, u * 0.5)
  g.strokeStyle = 'rgba(10,9,9,0.9)'
  g.lineWidth = 1
  g.beginPath()
  g.moveTo(fx, fy - u * 0.45)
  g.lineTo(fx + u * 0.72, fy - u * 0.38)
  g.moveTo(fx, fy - u * 0.25)
  g.lineTo(fx + u * 0.72, fy - u * 0.2)
  g.stroke()
  g.fillStyle = '#0b0a0a'
  for (const [rx, ry, a, b] of [[0.08, 1.25, 0.8, 0.42], [0.2, 1.55, 0.45, 0.25], [0.82, 1.6, 0.75, 0.38]]) {
    g.beginPath()
    g.ellipse(w * rx, baseY + u * ry, u * a, u * b, 0, 0, Math.PI * 2)
    g.fill()
  }

  return c
}

// ---------------------------------------------------------------- traffic

type Kind = 'car' | 'bus' | 'truck'

interface Vehicle {
  c: Container
  kind: Kind
  len: number
  speed: number
  cur: number
  active: boolean
}

interface Lane { y: number; dir: 1 | -1; scale: number; pool: Vehicle[]; live: Vehicle[]; next: number }

const CAR_COLORS = [0x2c313c, 0x3e2626, 0x2e3a33, 0x4a4c52, 0x1e2232, 0x5a4a30, 0x5c5f66]
const BUS_COLORS = [0x2f4a3a, 0x5a3a22, 0x2a3e5a]
const TRAILER_COLORS = [0x3a3d44, 0x5a2a22, 0x2a3a4a, 0x6a6a6e]
const pick = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)]

/** Builds a vehicle facing +x, origin at the centre of its wheels' baseline. */
function makeVehicle(kind: Kind, u: number, tex: Tex): Vehicle {
  const c = new Container()
  const g = new Graphics()
  c.addChild(g)
  const light = (tint: number, x: number, y: number, px: number, alpha: number, sx = 1) => {
    const s = new Sprite(tex.soft)
    s.anchor.set(0.5)
    s.blendMode = 'add'
    s.tint = tint
    s.alpha = alpha
    s.position.set(x, y)
    s.scale.set((px * sx) / 128, px / 128)
    c.addChild(s)
  }
  const wheels = (xs: number[], r: number) => { for (const x of xs) g.circle(x, -r, r).fill(0x050506) }
  let len: number
  if (kind === 'car') {
    len = u * 0.36
    const L = len
    const col = pick(CAR_COLORS)
    g.roundRect(-L / 2, -u * 0.085, L, u * 0.06, u * 0.015).fill(col)
    g.poly([-L * 0.3, -u * 0.083, -L * 0.17, -u * 0.135, L * 0.15, -u * 0.135, L * 0.28, -u * 0.083]).fill(col)
    g.poly([-L * 0.24, -u * 0.088, -L * 0.14, -u * 0.126, L * 0.12, -u * 0.126, L * 0.22, -u * 0.088]).fill({ color: 0x55606e, alpha: 0.75 })
    wheels([-L * 0.3, L * 0.3], u * 0.024)
    light(0xffe8b0, L / 2 + u * 0.4, -u * 0.04, u * 0.12, 0.2, 7) // beam on the road
    light(0xfff0c8, L / 2, -u * 0.06, u * 0.08, 1)
    light(0xff2a1a, -L / 2, -u * 0.06, u * 0.06, 0.9)
  } else if (kind === 'bus') {
    len = u * 0.8
    const L = len
    g.roundRect(-L / 2, -u * 0.25, L, u * 0.225, u * 0.025).fill(pick(BUS_COLORS))
    for (let i = 0; i < 7; i++) g.rect(-L / 2 + u * 0.05 + i * u * 0.095, -u * 0.22, u * 0.075, u * 0.075).fill({ color: 0xf3d892, alpha: 0.8 })
    g.rect(L / 2 - u * 0.05, -u * 0.22, u * 0.035, u * 0.12).fill({ color: 0x6a7480, alpha: 0.8 })
    wheels([-L * 0.32, L * 0.3], u * 0.028)
    light(0xffd890, -u * 0.02, -u * 0.18, u * 0.3, 0.25, 3) // cabin glow
    light(0xffb040, L / 2 - u * 0.02, -u * 0.235, u * 0.05, 0.8) // route sign
    light(0xffe8b0, L / 2 + u * 0.4, -u * 0.04, u * 0.13, 0.2, 7)
    light(0xfff0c8, L / 2, -u * 0.06, u * 0.085, 1)
    light(0xff2a1a, -L / 2, -u * 0.07, u * 0.065, 0.9)
  } else {
    len = u * 0.92
    const L = len
    const tw = L * 0.74
    g.rect(-L / 2, -u * 0.28, tw, u * 0.24).fill(pick(TRAILER_COLORS))
    g.roundRect(-L / 2 + tw + u * 0.02, -u * 0.2, L - tw - u * 0.02, u * 0.175, u * 0.02).fill(0x2a2c31)
    g.rect(L / 2 - u * 0.06, -u * 0.18, u * 0.045, u * 0.07).fill({ color: 0x6a7480, alpha: 0.8 })
    wheels([-L * 0.42, -L * 0.3, L * 0.12, L * 0.36], u * 0.03)
    for (let x = -L / 2 + u * 0.03; x < -L / 2 + tw; x += u * 0.13) light(0xffa030, x, -u * 0.28, u * 0.05, 0.85)
    light(0xffe8b0, L / 2 + u * 0.4, -u * 0.04, u * 0.13, 0.2, 7)
    light(0xfff0c8, L / 2, -u * 0.07, u * 0.085, 1)
    light(0xff2a1a, -L / 2, -u * 0.07, u * 0.065, 0.9)
  }
  c.visible = false
  return { c, kind, len, speed: 0, cur: 0, active: false }
}

function createTraffic(ctx: SceneCtx, parent: Container, tex: Tex): Ambient {
  const T = RENDER_CONFIG.traffic
  const { u, w } = ctx
  const { roadY } = geo(ctx)
  const mkLane = (y: number, dir: 1 | -1, scale: number): Lane => {
    const layer = new Container()
    parent.addChild(layer)
    const kinds: Kind[] = ['car', 'car', 'car', 'car', 'bus', 'truck', 'truck']
    const pool = kinds.map((k) => {
      const v = makeVehicle(k, u, tex)
      v.c.scale.set(dir * scale, scale)
      v.c.y = y
      layer.addChild(v.c)
      return v
    })
    return { y, dir, scale, pool, live: [], next: rand(0, 2) }
  }
  // far lane drawn first so the near lane passes in front
  const lanes = [mkLane(roadY - u * 0.045, -1, 0.9), mkLane(roadY + u * 0.075, 1, 1)]

  const rollKind = (): Kind => {
    const r = Math.random()
    return r < T.mix.car ? 'car' : r < T.mix.car + T.mix.bus ? 'bus' : 'truck'
  }
  const entryX = (l: Lane, v: Vehicle) => (l.dir === 1 ? -v.len : w + v.len)

  const spawn = (l: Lane) => {
    const want = rollKind()
    const v = l.pool.find((p) => !p.active && p.kind === want) ?? l.pool.find((p) => !p.active)
    if (!v) return
    const last = l.live[l.live.length - 1]
    // keep room behind the previous vehicle
    if (last && (last.c.x - entryX(l, v)) * l.dir < (last.len + v.len) * 0.5 * l.scale + T.follow * u * 2) return
    const [a, b] = T.speed[v.kind]
    v.speed = v.cur = rand(a, b) * l.scale
    v.active = true
    v.c.visible = true
    v.c.x = entryX(l, v)
    l.live.push(v)
  }

  // far highway: tiny headlights (white one way, red the other)
  const { farY } = geo(ctx)
  const dots = Array.from({ length: T.farLights }, (_, i) => {
    const right = i % 2 === 0
    const s = new Sprite(tex.soft)
    s.anchor.set(0.5)
    s.blendMode = 'add'
    s.tint = right ? 0xfff2d0 : 0xff4030
    s.alpha = right ? 0.8 : 0.65
    s.scale.set(rand(3.5, 5.5) / 128)
    s.position.set(rand(0, w), farY + (right ? u * 0.012 : -u * 0.012))
    parent.addChildAt(s, 0)
    return { s, v: rand(0.35, 0.6) * u * (right ? 1 : -1) }
  })

  return {
    update(env: Env) {
      const dt = Math.min(env.dt, 0.1)
      for (const d of dots) {
        d.s.x += d.v * dt
        if (d.s.x > w + 6) d.s.x = -6
        if (d.s.x < -6) d.s.x = w + 6
      }
      for (const l of lanes) {
        l.next -= dt
        if (l.next <= 0) {
          spawn(l)
          l.next = rand(T.gap[0], T.gap[1])
        }
        for (let i = 0; i < l.live.length; i++) {
          const v = l.live[i]
          const ahead = l.live[i - 1]
          let target = v.speed
          if (ahead) {
            const gap = (ahead.c.x - v.c.x) * l.dir - (ahead.len + v.len) * 0.5 * l.scale
            if (gap < T.follow * u) target = Math.min(target, ahead.cur * 0.9)
            else if (gap < T.follow * u * 2.5) target = Math.min(target, ahead.cur)
          }
          v.cur += (target - v.cur) * Math.min(1, dt * 2.5)
          v.c.x += l.dir * v.cur * u * dt
        }
        while (l.live.length) {
          const v = l.live[0]
          const out = l.dir === 1 ? v.c.x > w + v.len : v.c.x < -v.len
          if (!out) break
          v.active = false
          v.c.visible = false
          l.live.shift()
        }
      }
    },
  }
}

/** Blinking red beacons on the tallest towers + windows that switch on/off now and then. */
function createCityLife(ctx: SceneCtx, parent: Container, tex: Tex): Ambient {
  const city = buildCity(ctx)
  const beacons = city.towers.map((t) => {
    const s = new Sprite(tex.soft)
    s.anchor.set(0.5)
    s.blendMode = 'add'
    s.tint = 0xff3020
    s.position.set(t.x, t.y)
    s.scale.set((ctx.u * 0.12) / 128)
    parent.addChild(s)
    return { s, ph: rand(0, 2) }
  })
  const windows = Array.from({ length: 14 }, () => {
    const b = pick(city.front)
    const s = new Sprite(tex.soft)
    s.anchor.set(0.5)
    s.blendMode = 'add'
    s.tint = Math.random() < 0.8 ? 0xffd08a : 0xb8dcff
    s.position.set(b.x + rand(0.15, 0.85) * b.w, rand(b.top + ctx.u * 0.06, city.cityBase - ctx.u * 0.06))
    s.scale.set((ctx.u * 0.05) / 128)
    s.alpha = 0
    parent.addChild(s)
    return { s, on: Math.random() < 0.5, t: rand(2, 20) }
  })
  return {
    update(env: Env) {
      for (const b of beacons) {
        const p = (env.T + b.ph) % 2
        b.s.alpha = p < 0.25 ? 0.95 : 0.08
      }
      for (const wl of windows) {
        wl.t -= env.dt
        if (wl.t <= 0) {
          wl.on = !wl.on
          wl.t = rand(4, 30)
        }
        const target = wl.on ? 0.85 : 0
        wl.s.alpha += (target - wl.s.alpha) * Math.min(1, env.dt * 6)
      }
    },
  }
}

export const cityScene: SceneDef = {
  id: 'city',
  label: 'Ciudad',
  drawBackdrop: drawCity,
  createAmbient(ctx, layers, tex) {
    const { horizon, cityBase, roadY, ridge } = geo(ctx)
    const clouds = new Container()
    layers.back.addChild(clouds)
    const street = Array.from({ length: 10 }, () => ({ x: rand(0, ctx.w), y: rand(cityBase + ctx.u * 0.05, roadY - ctx.u * 0.25) }))
    const clear = (x: number, y: number) => Math.abs(x - ctx.cx) < ctx.u * 2.2 && y < ctx.baseY + ctx.u * 2
    return combine(
      createSky(ctx, layers.back, tex, horizon, 14),
      createDrifters(ctx, clouds, tex, 4, { tint: 0x8a6070, alpha: 0.12, yFrom: horizon * 0.25, yStep: horizon * 0.18, wU: 6, hU: 0.9, speed: [4, 10] }),
      createCityLife(ctx, layers.back, tex),
      createTwinkles(layers.back, tex, street, [0xffb060, 0xffb060, 0xffb060, 0xc0e0ff], [4, 8], 0.2, 0.3),
      createTraffic(ctx, layers.back, tex),
      createDrifters(ctx, layers.front, tex, 2, { tint: 0x9a8090, alpha: 0.05, yFrom: ridge - ctx.u * 0.5, yStep: ctx.u * 0.7, wU: 8, hU: 1.1, speed: [3, 7] }),
      createGrass(ctx, layers.front, 70, ridge + ctx.u * 0.9, ctx.h + ctx.u * 0.1, [0x2a2418, 0x33291c, 0x1e1a12, 0x3a3020], [0.25, 0.5], clear),
    )
  },
}
