import { Container, Graphics, Sprite, type Texture } from 'pixi.js'
import { lerpColor, rand, seeded } from './util'

/** Additive glow attached to a prop; alpha driven by fire light. */
export interface Warm {
  s: Sprite
  base: number
  ph: number
  /** 0 = steady, 1 = pulses like a live ember */
  pulse: number
}

const newSeed = () => Math.floor(rand(1, 2_000_000_000))

const BARKS: [number, number][] = [
  [0x2e1b0e, 0x6b4426], // oak-ish
  [0x241810, 0x55402e], // dark grey-brown
  [0x3b2412, 0x80552f], // warm
  [0x1f1610, 0x4a3a2c], // charred / old
  [0x33261a, 0x74603f], // pale dry
]

/** Irregular, crooked log with bark, knots, stubs and a cut end. */
export function drawLog(parent: Container, x: number, y: number, len: number, th: number, rot: number, soft: Texture, warm: Warm[], seed = newSeed()) {
  const r = seeded(seed)
  const rr = (a: number, b: number) => a + r() * (b - a)
  const [dark, light] = BARKS[Math.floor(r() * BARKS.length)]
  const g = new Graphics()

  // outline: tapered, lumpy, slightly bent
  const n = 12
  const taper = rr(-0.22, 0.22)
  const bend = rr(-0.18, 0.18) * th
  const lump = Array.from({ length: n + 1 }, () => rr(0.86, 1.12))
  const hAt = (t: number) => th * (1 + taper * (t - 0.5) * 2) * lump[Math.round(t * n)]
  const cy = (t: number) => Math.sin(t * Math.PI) * bend
  const top: number[] = []
  const bot: number[] = []
  for (let i = 0; i <= n; i++) {
    const t = i / n
    const px = -len / 2 + len * t + (i > 0 && i < n ? rr(-len * 0.012, len * 0.012) : 0)
    top.push(px, cy(t) - hAt(t) / 2 + rr(-th * 0.03, th * 0.03))
    bot.push(px, cy(t) + hAt(t) / 2 + rr(-th * 0.03, th * 0.03))
  }
  const pts = [...top]
  for (let i = n; i >= 0; i--) pts.push(bot[i * 2], bot[i * 2 + 1])

  // stubs of broken branches (behind body)
  const stubs = Math.floor(rr(1, 3.5))
  for (let i = 0; i < stubs; i++) {
    const t = rr(0.2, 0.8)
    const up = r() < 0.6 ? -1 : 1
    const sx = -len / 2 + len * t
    const sy = cy(t) + (up * hAt(t)) / 2
    const sl = th * rr(0.25, 0.55)
    const ang = rr(-0.5, 0.5)
    const ex = sx + Math.sin(ang) * sl
    const ey = sy + up * Math.cos(ang) * sl
    g.moveTo(sx, sy).lineTo(ex, ey).stroke({ width: th * rr(0.14, 0.22), color: dark, cap: 'round' })
    g.circle(ex, ey, th * 0.07).fill(lerpColor(light, 0xc9a06a, 0.4))
  }

  g.poly(pts).fill(dark)

  // lengthwise shading: lit top band, shadowed underside
  const band = (t0: number, t1: number, color: number, alpha: number, inset = 0) => {
    const p: number[] = []
    for (let i = 0; i <= n; i++) {
      const t = i / n
      const hh = hAt(t)
      p.push(-len / 2 + len * t, cy(t) + hh * (t0 - 0.5) + inset)
    }
    for (let i = n; i >= 0; i--) {
      const t = i / n
      const hh = hAt(t)
      p.push(-len / 2 + len * t, cy(t) + hh * (t1 - 0.5) - inset)
    }
    g.poly(p).fill({ color, alpha })
  }
  band(0.06, 0.42, light, 0.55)
  band(0.14, 0.3, lerpColor(light, 0xb08a5a, 0.5), 0.3)
  band(0.68, 0.96, 0x0c0603, 0.55)

  // bark furrows: broken wavy lines running along the log
  const furrows = Math.max(4, Math.round(th / 5))
  for (let f = 0; f < furrows; f++) {
    const v = (f + rr(0.2, 0.8)) / furrows
    let t = rr(0, 0.25)
    while (t < 0.95) {
      const segLen = rr(0.12, 0.35)
      const t2 = Math.min(1, t + segLen)
      g.moveTo(-len / 2 + len * t, cy(t) + hAt(t) * (v - 0.5))
      const steps = 4
      for (let s = 1; s <= steps; s++) {
        const tt = t + ((t2 - t) * s) / steps
        g.lineTo(-len / 2 + len * tt, cy(tt) + hAt(tt) * (v - 0.5) + rr(-th * 0.025, th * 0.025))
      }
      g.stroke({ width: Math.max(1, th * rr(0.025, 0.06)), color: 0x0e0804, alpha: rr(0.35, 0.7) })
      t = t2 + rr(0.03, 0.15)
    }
  }

  // knots
  const knots = Math.floor(rr(0, 3))
  for (let i = 0; i < knots; i++) {
    const t = rr(0.15, 0.85)
    const ky = cy(t) + hAt(t) * rr(-0.25, 0.25)
    const kx = -len / 2 + len * t
    g.ellipse(kx, ky, th * rr(0.1, 0.16), th * rr(0.07, 0.11)).fill(0x120905)
    g.ellipse(kx, ky, th * 0.07, th * 0.045).stroke({ width: 1, color: light, alpha: 0.6 })
  }

  // end cut (right end): ring wood, tilted
  const ex = len / 2
  const eh = hAt(1)
  const ecy = cy(1)
  const ew = th * rr(0.14, 0.26)
  g.ellipse(ex, ecy, ew, eh / 2).fill(lerpColor(0x9a7040, 0xc2975c, r()))
  g.ellipse(ex, ecy, ew, eh / 2).stroke({ width: 1, color: 0x3a2412 })
  for (let k = 1; k <= 3; k++) {
    g.ellipse(ex + rr(-1, 1), ecy + rr(-1, 1), (ew * k) / 3.6, (eh / 2) * (k / 3.6)).stroke({ width: 1, color: 0x6e4a28, alpha: 0.7 })
  }
  g.moveTo(ex, ecy).lineTo(ex + rr(-ew, ew) * 0.8, ecy + rr(-eh, eh) * 0.4).stroke({ width: 1, color: 0x3a2412, alpha: 0.7 })

  // left end: ragged broken or darker cut
  if (r() < 0.6) {
    const lx = -len / 2
    const lh = hAt(0)
    const lcy = cy(0)
    const jag: number[] = [lx, lcy - lh / 2]
    const k = 5
    for (let i = 1; i < k; i++) jag.push(lx + rr(-th * 0.1, th * 0.25), lcy - lh / 2 + (lh * i) / k)
    jag.push(lx, lcy + lh / 2, lx - th * 0.1, lcy)
    g.poly(jag).fill({ color: 0x150b05, alpha: 0.8 })
  } else {
    g.ellipse(-len / 2, cy(0), th * 0.12, hAt(0) / 2).fill({ color: 0x1b0f07, alpha: 0.85 })
  }

  g.position.set(x, y)
  g.rotation = rot
  parent.addChild(g)

  // glowing cracks + warm rim that react to the fire
  const rim = new Sprite(soft)
  rim.anchor.set(0.5)
  rim.blendMode = 'add'
  rim.tint = 0xff7a20
  rim.scale.set((len * 1.1) / 128, (th * 1.5) / 128)
  g.addChild(rim)
  warm.push({ s: rim, base: 0.5, ph: rand(0, 6), pulse: 0.15 })
  const cracks = Math.floor(rr(2, 5))
  for (let i = 0; i < cracks; i++) {
    const c = new Sprite(soft)
    c.anchor.set(0.5)
    c.blendMode = 'add'
    c.tint = 0xffb040
    c.position.set(-len * 0.4 + len * 0.8 * rr(0, 1), rr(-th * 0.15, th * 0.2))
    c.scale.set((rr(0.3, 0.7) * th) / 128, (rr(0.1, 0.18) * th) / 128)
    g.addChild(c)
    warm.push({ s: c, base: 1, ph: rand(0, 6), pulse: 1 })
  }
}

/** Thin crooked stick with twigs. */
export function drawBranch(parent: Container, x: number, y: number, len: number, th: number, rot: number, soft: Texture, warm: Warm[], seed = newSeed()) {
  const r = seeded(seed)
  const rr = (a: number, b: number) => a + r() * (b - a)
  const [dark, light] = BARKS[Math.floor(r() * BARKS.length)]
  const g = new Graphics()
  const n = 8
  const bend = rr(-0.12, 0.12) * len
  const wob = Array.from({ length: n + 1 }, () => rr(-th * 0.4, th * 0.4))
  const pAt = (t: number) => ({ x: -len / 2 + len * t, y: Math.sin(t * Math.PI) * bend + wob[Math.round(t * n)] })
  const wAt = (t: number) => th * (1.15 - 0.75 * t)

  const limb = (t0: number, ang: number, l: number, w: number, depth: number) => {
    const p = pAt(t0)
    const mx = p.x + Math.cos(ang) * l * 0.5 + rr(-l * 0.08, l * 0.08)
    const my = p.y + Math.sin(ang) * l * 0.5 + rr(-l * 0.08, l * 0.08)
    const tx = p.x + Math.cos(ang) * l
    const ty = p.y + Math.sin(ang) * l
    g.moveTo(p.x, p.y).quadraticCurveTo(mx, my, tx, ty).stroke({ width: w, color: dark, cap: 'round' })
    g.moveTo(p.x, p.y - w * 0.15).quadraticCurveTo(mx, my - w * 0.15, tx, ty - w * 0.1).stroke({ width: Math.max(1, w * 0.3), color: light, alpha: 0.5, cap: 'round' })
    if (depth > 0 && l > th * 3) {
      const f = rr(0.4, 0.7)
      limb(t0, ang + rr(-0.9, 0.9), l * f, w * 0.6, depth - 1)
    }
  }
  const twigs = Math.floor(rr(1, 4))
  for (let i = 0; i < twigs; i++) {
    const t = rr(0.2, 0.85)
    const side = r() < 0.5 ? -1 : 1
    limb(t, side * rr(0.5, 1.2) + (side < 0 ? -0 : 0), len * rr(0.15, 0.32), th * rr(0.4, 0.6), 1)
  }

  // main stem as segments with decreasing width
  for (let i = 0; i < n; i++) {
    const a = pAt(i / n)
    const b = pAt((i + 1) / n)
    g.moveTo(a.x, a.y).lineTo(b.x, b.y).stroke({ width: wAt((i + 0.5) / n), color: dark, cap: 'round', join: 'round' })
  }
  for (let i = 0; i < n; i++) {
    const a = pAt(i / n)
    const b = pAt((i + 1) / n)
    g.moveTo(a.x, a.y - wAt(i / n) * 0.22).lineTo(b.x, b.y - wAt((i + 1) / n) * 0.22).stroke({ width: Math.max(1, wAt(i / n) * 0.3), color: light, alpha: 0.55, cap: 'round' })
  }
  const base = pAt(0)
  g.circle(base.x, base.y, wAt(0) * 0.35).fill(lerpColor(light, 0xc9a06a, 0.5))

  g.position.set(x, y)
  g.rotation = rot
  parent.addChild(g)

  const w = new Sprite(soft)
  w.anchor.set(0.5)
  w.blendMode = 'add'
  w.tint = 0xff7a20
  w.scale.set((len * 1.0) / 128, (th * 3) / 128)
  g.addChild(w)
  warm.push({ s: w, base: 0.45, ph: rand(0, 6), pulse: 0.2 })
}

/** Angular, faceted stone with random silhouette. `rx`/`ry` = rough half extents. */
export function drawStone(parent: Container, x: number, y: number, rx: number, ry: number, seed: number, soft: Texture, warm: Warm[], palette: [number, number] = [0x2a2f38, 0x4c525c]) {
  const r = seeded(Math.floor(seed * 2_000_000_000) + 1)
  const rr = (a: number, b: number) => a + r() * (b - a)
  const g = new Graphics()
  const base = lerpColor(palette[0], palette[1], r())

  // random polygon silhouette: varied vertex count, uneven angles & radii, flat-ish base
  const nv = Math.floor(rr(6, 10))
  const stretch = rr(0.8, 1.25)
  const skew = rr(-0.25, 0.25)
  const verts: { x: number; y: number }[] = []
  let a = rr(0, 0.6)
  for (let i = 0; i < nv; i++) {
    const rad = rr(0.7, 1.08)
    let vx = Math.cos(a) * rx * rad * stretch
    let vy = Math.sin(a) * ry * rad
    if (vy > 0) vy *= 0.8 // flatter bottom, sits on the ground
    vx += -vy * skew
    verts.push({ x: vx, y: vy })
    a += ((Math.PI * 2) / nv) * rr(0.65, 1.35)
    if (a > Math.PI * 2 + 0.6) break
  }
  const cxo = rr(-rx * 0.1, rx * 0.1)
  const cyo = rr(-ry * 0.2, 0)

  // contact shadow
  g.ellipse(0, ry * 0.55, rx * 1.1, ry * 0.45).fill({ color: 0x000000, alpha: 0.4 })

  // facets: triangles fanned from an off-centre point, lit from upper-left
  const lx = -0.55
  const ly = -0.83
  for (let i = 0; i < verts.length; i++) {
    const p = verts[i]
    const q = verts[(i + 1) % verts.length]
    const mx = (p.x + q.x) / 2 - cxo
    const my = (p.y + q.y) / 2 - cyo
    const ml = Math.hypot(mx, my) || 1
    const d = (mx / ml) * lx + (my / ml) * ly // -1..1
    const tone = Math.max(0, Math.min(1, 0.45 + d * 0.5 + rr(-0.12, 0.12)))
    const col = lerpColor(lerpColor(base, 0x0a0c10, 0.5), lerpColor(base, 0xa6aeba, 0.55), tone)
    g.poly([cxo, cyo, p.x, p.y, q.x, q.y]).fill(col)
  }

  // top plane highlight (smaller inner polygon of upper vertices)
  const hl: number[] = []
  for (const v of verts) {
    if (v.y < ry * 0.15) hl.push(cxo + (v.x - cxo) * 0.72 - rx * 0.05, cyo + (v.y - cyo) * 0.72 - ry * 0.05)
  }
  if (hl.length >= 6) g.poly(hl).fill({ color: lerpColor(base, 0xb8c0cc, 0.55), alpha: 0.35 })

  // edge outline + cracks + speckles
  g.poly(verts.flatMap(v => [v.x, v.y])).stroke({ width: 1, color: 0x0a0b0e, alpha: 0.55 })
  const cracks = Math.floor(rr(0, 3))
  for (let i = 0; i < cracks; i++) {
    const v = verts[Math.floor(r() * verts.length)]
    g.moveTo(v.x * 0.9, v.y * 0.9).lineTo(cxo + rr(-rx * 0.3, rx * 0.3), cyo + rr(-ry * 0.3, ry * 0.3)).stroke({ width: 1, color: 0x0a0b0e, alpha: 0.5 })
  }
  for (let i = 0; i < 6; i++) {
    g.circle(rr(-rx * 0.6, rx * 0.6), rr(-ry * 0.5, ry * 0.4), rr(0.6, 1.4)).fill({ color: r() < 0.5 ? 0x0a0b0e : 0xc8ced8, alpha: 0.25 })
  }

  g.position.set(x, y)
  g.rotation = rr(-0.15, 0.15)
  parent.addChild(g)
  const w = new Sprite(soft)
  w.anchor.set(0.5)
  w.blendMode = 'add'
  w.tint = 0xff6a1a
  w.scale.set((rx * 2.6) / 128, (ry * 2.2) / 128)
  g.addChild(w)
  warm.push({ s: w, base: 0.7, ph: rand(0, 6), pulse: 0.1 })
}
