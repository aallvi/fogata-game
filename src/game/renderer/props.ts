import { Container, FillGradient, type GradientOptions, Graphics, Sprite, type Texture } from 'pixi.js'
import { lerpColor, rand, seeded } from './util'

/** Additive glow attached to a prop; alpha driven by fire light. */
export interface Warm {
  s: Sprite
  base: number
  ph: number
  /** 0 = steady, 1 = pulses like a live ember */
  pulse: number
}

/** Shared drawing context for props. */
export interface PropKit {
  soft: Texture
  warm: Warm[]
}

/** shadow, mid, light, highlight */
export type StonePalette = [number, number, number, number]

const INK = 0x120a05

const BARKS: { dark: number; mid: number; light: number }[] = [
  { dark: 0x2e1a0e, mid: 0x5a3820, light: 0x8e5e36 },
  { dark: 0x2a1f16, mid: 0x52402e, light: 0x806848 },
  { dark: 0x341c0c, mid: 0x67401f, light: 0x9e6a3a },
]

/** Alternative woods for the big logs. */
export type Wood = 'birch' | 'carved'
const BIRCH = { dark: 0x4a443c, mid: 0xd2cbbd, light: 0xf4efe4 }
const CARVED = { dark: 0x3a2410, mid: 0x8a5a2c, light: 0xc08a4c }

/** Recolors the scene's stone palette for a rock skin. */
export function rockPalette(pal: StonePalette, kind: string): StonePalette {
  if (kind === 'dark') return pal.map((c, i) => lerpColor(c, 0x050507, i === 3 ? 0.35 : 0.5)) as StonePalette
  if (kind === 'light') return pal.map((c) => lerpColor(c, 0xe0dcd2, 0.42)) as StonePalette
  return pal
}

const rgba = (c: number, a: number) => `rgba(${(c >> 16) & 255},${(c >> 8) & 255},${c & 255},${a})`

/** Gradient whose GPU texture is freed together with the graphics that uses it. */
function gradient(owner: Graphics, opts: GradientOptions) {
  const grad = new FillGradient(opts)
  owner.once('destroyed', () => grad.destroy())
  return grad
}

const glow = (parent: Container, kit: PropKit, x: number, y: number, sx: number, sy: number, tint: number, base: number, pulse: number) => {
  const s = new Sprite(kit.soft)
  s.anchor.set(0.5)
  s.blendMode = 'add'
  s.tint = tint
  s.position.set(x, y)
  s.scale.set(sx / 128, sy / 128)
  parent.addChild(s)
  kit.warm.push({ s, base, ph: rand(0, 6), pulse })
}

/**
 * Log from its outer (ground) end `(x0,y0)` to its inner end `(x1,y1)`, as in a teepee.
 * `char` 0..1 = how much of the inner part is burnt; `cut` shows the sawn end at the outer side.
 */
export function drawLog(parent: Container, x0: number, y0: number, x1: number, y1: number, th: number, kit: PropKit, o: { char?: number; cut?: boolean; seed?: number; wood?: Wood } = {}) {
  const r = seeded(o.seed ?? Math.floor(rand(1, 2e9)))
  const rr = (a: number, b: number) => a + r() * (b - a)
  const picked = BARKS[Math.floor(r() * BARKS.length)]
  const bark = o.wood === 'birch' ? BIRCH : o.wood === 'carved' ? CARVED : picked
  const birch = o.wood === 'birch'
  const len = Math.hypot(x1 - x0, y1 - y0)
  const ang = Math.atan2(y1 - y0, x1 - x0)
  // local frame: x from outer end (0) to inner end (len); `up` = the sign of local y that faces the sky
  const up = Math.cos(ang) < 0 ? 1 : -1
  const c = new Container()
  const g = new Graphics()
  c.addChild(g)

  const n = 16
  const h0 = th / 2
  const h1 = h0 * rr(0.74, 0.88)
  const lump = Array.from({ length: n + 1 }, () => rr(0.95, 1.05))
  const bend = rr(-0.08, 0.08) * th
  const half = (t: number) => (h0 + (h1 - h0) * t) * lump[Math.round(t * n)]
  const mid = (t: number) => Math.sin(t * Math.PI) * bend
  /** points along the log at fraction `v` of the half-height (-1..1 in local y) */
  const edge = (v: number, t0 = 0, t1 = 1, k = n) => {
    const pts: number[] = []
    for (let i = 0; i <= k; i++) {
      const t = t0 + ((t1 - t0) * i) / k
      pts.push(len * t, mid(t) + v * half(t))
    }
    return pts
  }
  const band = (a: number, b: number, t0 = 0, t1 = 1) => {
    const top = edge(a, t0, t1)
    const bot = edge(b, t0, t1)
    const pts = [...top]
    for (let i = bot.length - 2; i >= 0; i -= 2) pts.push(bot[i], bot[i + 1])
    return pts
  }

  // body: lit on the sky side, deep shadow underneath
  const body = band(-1, 1)
  const lit = up < 0 ? 0 : 1
  g.poly(body).fill(
    gradient(g, {
      type: 'linear',
      start: { x: 0, y: lit },
      end: { x: 0, y: 1 - lit },
      colorStops: [
        { offset: 0, color: bark.light },
        { offset: 0.3, color: bark.mid },
        { offset: 0.7, color: lerpColor(bark.mid, bark.dark, 0.6) },
        { offset: 1, color: lerpColor(bark.dark, INK, 0.5) },
      ],
      textureSpace: 'local',
    }),
  )
  // soft sheen along the top
  g.poly(band(up * 0.82, up * 0.5)).fill({ color: lerpColor(bark.light, 0xd8a870, 0.35), alpha: 0.35 })

  // bark furrows: long broken wavy lines
  const furrows = birch ? 0 : Math.max(3, Math.round(th / 6))
  if (birch) {
    // horizontal dark lenticels, the mark of birch bark
    const dashes = Math.max(6, Math.round(len / (th * 0.55)))
    for (let i = 0; i < dashes; i++) {
      const t = rr(0.04, 0.95)
      const kx = len * t
      const ky = mid(t) + rr(-0.8, 0.8) * half(t)
      const dl = th * rr(0.14, 0.34)
      g.moveTo(kx - dl / 2, ky).lineTo(kx + dl / 2, ky + rr(-1, 1) * th * 0.03).stroke({ width: Math.max(1, th * rr(0.04, 0.07)), color: 0x1e1a16, alpha: rr(0.5, 0.85), cap: 'round' })
    }
  }
  for (let f = 0; f < furrows; f++) {
    const v = -0.85 + (1.7 * (f + rr(0.2, 0.8))) / furrows
    let t = rr(0, 0.2)
    while (t < 0.92) {
      const t2 = Math.min(0.98, t + rr(0.15, 0.4))
      const pts = edge(v, t, t2, 5)
      g.moveTo(pts[0], pts[1])
      for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1] + rr(-th, th) * 0.02)
      const shade = v * up < 0 ? 0.25 : 0.5 // furrows read darker on the shadow side
      g.stroke({ width: Math.max(1, th * rr(0.03, 0.055)), color: INK, alpha: shade + rr(0, 0.2), cap: 'round' })
      t = t2 + rr(0.04, 0.14)
    }
  }

  // a knot or two
  const knots = Math.floor(rr(0, 2.5))
  for (let i = 0; i < knots; i++) {
    const t = rr(0.25, 0.75)
    const kx = len * t
    const ky = mid(t) + half(t) * rr(-0.4, 0.4)
    g.ellipse(kx, ky, th * rr(0.1, 0.14), th * rr(0.06, 0.09)).fill({ color: INK, alpha: 0.75 })
    g.ellipse(kx, ky, th * 0.14, th * 0.09).stroke({ width: 1, color: bark.light, alpha: 0.35 })
  }

  // carved runes that glow with the fire
  if (o.wood === 'carved') {
    const maxT = Math.min(0.62, 1 - (o.char ?? 0) - 0.08)
    const runes = Math.max(2, Math.floor((len * (maxT - 0.14)) / (th * 1.5)))
    for (let i = 0; i < runes; i++) {
      const t = 0.14 + ((maxT - 0.14) * (i + rr(0.2, 0.8))) / runes
      const kx = len * t
      const ky = mid(t) + up * half(t) * 0.1
      const s = Math.min(th * 0.32, half(t) * 0.55)
      const shape = Math.floor(r() * 3)
      const rune = () => {
        g.moveTo(kx, ky - s).lineTo(kx, ky + s)
        if (shape === 0) g.moveTo(kx - s * 0.7, ky - s * 0.2).lineTo(kx, ky - s).lineTo(kx + s * 0.7, ky - s * 0.2)
        else if (shape === 1) g.moveTo(kx - s * 0.7, ky + s * 0.6).lineTo(kx, ky).lineTo(kx + s * 0.7, ky + s * 0.6)
        else g.moveTo(kx - s * 0.6, ky - s * 0.5).lineTo(kx + s * 0.6, ky + s * 0.5)
      }
      rune()
      g.stroke({ width: Math.max(1.5, th * 0.1), color: INK, alpha: 0.9, cap: 'round', join: 'round' })
      rune()
      g.stroke({ width: Math.max(1, th * 0.045), color: 0xffb050, alpha: 0.9, cap: 'round', join: 'round' })
      glow(c, kit, kx, ky, th * 1.3, th * 1.1, 0xff9a30, 0.85, 0.8)
    }
  }

  // burnt inner end: fades into charcoal, with glowing cracks
  const ch = o.char ?? 0
  if (ch > 0) {
    const t0 = 1 - ch
    const coal = 0x1c120d
    g.poly(body).fill(
      gradient(g, {
        type: 'linear',
        start: { x: 0, y: 0 },
        end: { x: 1, y: 0 },
        colorStops: [
          { offset: 0, color: rgba(coal, 0) },
          { offset: Math.max(0, t0 - 0.05), color: rgba(coal, 0) },
          { offset: Math.min(1, t0 + 0.12), color: rgba(coal, 0.92) },
          { offset: 1, color: rgba(coal, 1) },
        ],
        textureSpace: 'local',
      }),
    )
    // grey ash bloom on the burnt top
    g.poly(band(up * 0.9, up * 0.35, t0 + 0.1, 0.99)).fill({ color: 0x5a4c44, alpha: 0.28 })
    const cracks = Math.max(2, Math.round((len * ch) / (th * 0.7)))
    for (let i = 0; i < cracks; i++) {
      const t = rr(t0 + 0.12, 0.97)
      const v = rr(-0.55, 0.55)
      const kx = len * t
      const ky = mid(t) + v * half(t)
      const kl = th * rr(0.25, 0.6)
      const kang = rr(-0.5, 0.5) + Math.PI / 2
      g.moveTo(kx - (Math.cos(kang) * kl) / 2, ky - (Math.sin(kang) * kl) / 2)
        .lineTo(kx + rr(-1, 1) * th * 0.06, ky)
        .lineTo(kx + (Math.cos(kang) * kl) / 2, ky + (Math.sin(kang) * kl) / 2)
        .stroke({ width: Math.max(1, th * 0.06), color: r() < 0.4 ? 0xffc04a : 0xff6a1a, alpha: 0.9, cap: 'round', join: 'round' })
      glow(c, kit, kx, ky, th * 0.9, th * 0.7, 0xff8a2a, 0.9, 1)
    }
  }

  // contour, slightly heavier on the shadow side
  g.poly(body).stroke({ width: Math.max(1, th * 0.05), color: INK, alpha: 0.7, join: 'round' })

  // sawn outer end: tilted disc with growth rings
  if (o.cut ?? true) {
    const ew = Math.max(2, th * rr(0.22, 0.3))
    const eh = h0 * 0.98
    const ey = mid(0)
    const wood = lerpColor(0xb88a52, 0xd4a66a, r())
    g.ellipse(0, ey, ew, eh).fill(
      gradient(g, {
        type: 'radial',
        center: { x: 0.45, y: 0.5 },
        innerRadius: 0,
        outerCenter: { x: 0.5, y: 0.5 },
        outerRadius: 0.5,
        colorStops: [
          { offset: 0, color: lerpColor(wood, 0x6e4626, 0.45) },
          { offset: 0.25, color: wood },
          { offset: 0.85, color: lerpColor(wood, 0x8a5e34, 0.4) },
          { offset: 1, color: 0x5a3a20 },
        ],
        textureSpace: 'local',
      }),
    )
    for (let k = 1; k <= 3; k++) g.ellipse(rr(-1, 1), ey, (ew * k) / 3.8, (eh * k) / 3.8).stroke({ width: 1, color: 0x6e4626, alpha: 0.55 })
    g.moveTo(0, ey).lineTo(ew * rr(-0.5, 0.5), ey + eh * rr(0.4, 0.8) * (r() < 0.5 ? -1 : 1)).stroke({ width: 1, color: 0x3a2412, alpha: 0.6 })
    g.ellipse(0, ey, ew, eh).stroke({ width: Math.max(1.5, th * 0.07), color: lerpColor(bark.dark, INK, 0.4) })
  }

  // warm rim facing the fire
  glow(c, kit, len * 0.62, mid(0.62), len * 0.95, th * 1.7, 0xff7a20, 0.45, 0.15)

  c.position.set(x0, y0)
  c.rotation = ang
  parent.addChild(c)
}

/**
 * Rounded river-stone boulder, softly shaded. `rx`/`ry` = half extents;
 * `toFire` = x direction (-1..1) towards the flames, for the warm rim light.
 */
export function drawStone(parent: Container, x: number, y: number, rx: number, ry: number, seed: number, kit: PropKit, pal: StonePalette, toFire = 0, moss = false) {
  const r = seeded(Math.floor(seed * 2e9) + 1)
  const rr = (a: number, b: number) => a + r() * (b - a)
  const [dark, mid, light, hi] = pal
  const tone = rr(-0.12, 0.12)
  const shift = (col: number) => (tone > 0 ? lerpColor(col, 0xffffff, tone * 0.5) : lerpColor(col, 0x000000, -tone))
  const c = new Container()
  const g = new Graphics()
  c.addChild(g)

  // smooth silhouette: low-frequency radius noise, flattened where it rests on the ground
  const nv = 28
  const k1 = rr(0, 6)
  const k2 = rr(0, 6)
  const a1 = rr(0.04, 0.08)
  const a2 = rr(0.02, 0.05)
  const flat = rr(0.5, 0.7)
  const pts: number[] = []
  for (let i = 0; i < nv; i++) {
    const a = (i / nv) * Math.PI * 2
    const rad = 1 + Math.sin(a * 2 + k1) * a1 + Math.sin(a * 3 + k2) * a2
    let vy = Math.sin(a) * ry * rad
    if (vy > 0) vy *= flat + (1 - flat) * (1 - Math.abs(Math.cos(a)))
    pts.push(Math.cos(a) * rx * rad, vy)
  }

  // soft contact shadow (stacked ellipses fake a blur)
  for (let i = 0; i < 4; i++) {
    const s = 1.25 - i * 0.1
    g.ellipse(0, ry * 0.42, rx * s, ry * 0.5 * s).fill({ color: 0x000000, alpha: 0.13 })
  }

  g.poly(pts).fill(
    gradient(g, {
      type: 'radial',
      center: { x: 0.36, y: 0.24 },
      innerRadius: 0,
      outerCenter: { x: 0.46, y: 0.4 },
      outerRadius: 0.72,
      colorStops: [
        { offset: 0, color: shift(hi) },
        { offset: 0.22, color: shift(light) },
        { offset: 0.55, color: shift(mid) },
        { offset: 1, color: shift(dark) },
      ],
      textureSpace: 'local',
    }),
  )
  // dark underside where it meets the ground
  g.ellipse(0, ry * 0.42, rx * 0.86, ry * 0.32).fill({ color: lerpColor(dark, 0x000000, 0.5), alpha: 0.35 })

  // subtle surface: a few speckles and maybe one crack
  const sp = Math.round(rr(5, 10))
  for (let i = 0; i < sp; i++) {
    const a = rr(0, Math.PI * 2)
    const d = rr(0.15, 0.7)
    g.circle(Math.cos(a) * rx * d, Math.sin(a) * ry * d * 0.75, rr(0.6, 1.3)).fill({ color: r() < 0.6 ? dark : hi, alpha: 0.35 })
  }
  if (r() < 0.45) {
    const sx = rr(-rx * 0.4, rx * 0.3)
    g.moveTo(sx, -ry * 0.55)
      .quadraticCurveTo(sx + rx * rr(-0.15, 0.15), -ry * 0.1, sx + rx * rr(-0.1, 0.2), ry * 0.25)
      .stroke({ width: 1.2, color: lerpColor(dark, 0x000000, 0.4), alpha: 0.6, cap: 'round' })
  }

  if (moss) {
    const blobs = Math.round(rr(5, 8))
    for (let i = 0; i < blobs; i++) {
      const a = rr(-2.7, -0.45)
      const d = rr(0.3, 0.82)
      const mx = Math.cos(a) * rx * d
      const my = Math.sin(a) * ry * d * 0.9
      const col = lerpColor(0x2a4a20, 0x62903c, r())
      g.ellipse(mx, my, rx * rr(0.12, 0.26), ry * rr(0.09, 0.2)).fill({ color: col, alpha: 0.92 })
      g.ellipse(mx - rx * 0.03, my - ry * 0.04, rx * rr(0.05, 0.1), ry * rr(0.03, 0.07)).fill({ color: 0x9cc868, alpha: 0.55 })
    }
  }

  g.poly(pts).stroke({ width: Math.max(1, rx * 0.045), color: 0x0c0a09, alpha: 0.65, join: 'round' })

  c.position.set(x, y)
  parent.addChild(c)
  // warm light on the side facing the fire
  glow(c, kit, toFire * rx * 0.35, -ry * 0.15, rx * 2.2, ry * 2.1, 0xff6a1a, 0.75, 0.1)
}

/** Thin stick lying on the ground. */
export function drawStick(parent: Container, x: number, y: number, len: number, th: number, rot: number, kit: PropKit) {
  const bark = BARKS[Math.floor(rand(0, BARKS.length))]
  const g = new Graphics()
  const bend = rand(-0.06, 0.06) * len
  g.moveTo(-len / 2, 0).quadraticCurveTo(0, bend, len / 2, 0).stroke({ width: th + 2, color: INK, alpha: 0.7, cap: 'round' })
  g.moveTo(-len / 2, 0).quadraticCurveTo(0, bend, len / 2, 0).stroke({ width: th, color: bark.mid, cap: 'round' })
  g.moveTo(-len / 2, -th * 0.25).quadraticCurveTo(0, bend - th * 0.25, len / 2, -th * 0.25).stroke({ width: th * 0.3, color: bark.light, alpha: 0.6, cap: 'round' })
  // little twig
  const tx = rand(-0.2, 0.25) * len
  g.moveTo(tx, bend * 0.5 - th * 0.3).quadraticCurveTo(tx + th, -th * 2, tx + th * 2.2, -th * 3).stroke({ width: th * 0.45, color: bark.dark, cap: 'round' })
  g.position.set(x, y)
  g.rotation = rot
  parent.addChild(g)
  glow(g, kit, 0, 0, len * 0.9, th * 4, 0xff7a20, 0.3, 0.1)
}

/** Ash bed under the pyre with a scatter of coals. */
export function drawHearth(parent: Container, cx: number, cy: number, rx: number, ry: number, kit: PropKit, bright = false) {
  const g = new Graphics()
  g.ellipse(cx, cy, rx * 1.12, ry * 1.12).fill(
    gradient(g, {
      type: 'radial',
      center: { x: 0.5, y: 0.5 },
      innerRadius: 0,
      outerCenter: { x: 0.5, y: 0.5 },
      outerRadius: 0.5,
      colorStops: [
        { offset: 0, color: rgba(0x140d0a, 1) },
        { offset: 0.55, color: rgba(0x2a221d, 1) },
        { offset: 0.8, color: rgba(0x4a423c, 0.85) },
        { offset: 1, color: rgba(0x4a423c, 0) },
      ],
      textureSpace: 'local',
    }),
  )
  for (let i = 0; i < (bright ? 92 : 46); i++) {
    const a = rand(0, Math.PI * 2)
    const d = Math.sqrt(rand(0, 1))
    const x = cx + Math.cos(a) * rx * d * 0.9
    const y = cy + Math.sin(a) * ry * d * 0.85
    const hot = Math.random() < (bright ? 0.7 : 0.4) && d < (bright ? 0.9 : 0.75)
    const col = hot ? (Math.random() < 0.6 ? 0xff6a1a : 0xffb040) : lerpColor(0x4a4038, 0x7a6e66, Math.random())
    const s = rand(0.012, 0.03) * rx
    g.ellipse(x, y, s * rand(1, 1.8), s).fill({ color: col, alpha: hot ? 0.95 : 0.7 })
  }
  parent.addChild(g)
  if (bright) {
    // crisp bright embers scattered over the bed + twinkling halos
    const spark = new Graphics()
    for (let i = 0; i < 70; i++) {
      const a = rand(0, Math.PI * 2)
      const d = Math.sqrt(rand(0, 1))
      const s = rand(0.014, 0.034) * rx
      spark.circle(cx + Math.cos(a) * rx * d, cy + Math.sin(a) * ry * d * 0.9, s).fill({ color: Math.random() < 0.5 ? 0xfff0b8 : 0xffc060, alpha: 1 })
    }
    parent.addChild(spark)
    for (let i = 0; i < 26; i++) glow(parent, kit, cx + rand(-rx, rx) * 0.9, cy + rand(-ry, ry) * 0.8, rx * 0.22, rx * 0.22, 0xffd27a, 1, 1)
  }
  for (let i = 0; i < (bright ? 11 : 6); i++) glow(parent, kit, cx + rand(-rx, rx) * 0.55, cy + rand(-ry, ry) * 0.45, rx * 0.5, ry * 0.65, 0xff5a12, 0.8, 1)
}
