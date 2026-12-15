import { seeded } from './util'

export type Noise2 = (x: number, y: number) => number

/** Seeded 2D Perlin gradient noise, roughly in -1..1. */
export function perlin2(seed: number): Noise2 {
  const rnd = seeded(seed)
  const p = new Uint8Array(512)
  const base = Array.from({ length: 256 }, (_, i) => i)
  for (let i = 255; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1))
    ;[base[i], base[j]] = [base[j], base[i]]
  }
  for (let i = 0; i < 512; i++) p[i] = base[i & 255]
  // gradient per lattice hash, pre-resolved (8 directions)
  const gx = new Float64Array(512)
  const gy = new Float64Array(512)
  for (let i = 0; i < 512; i++) {
    gx[i] = Math.cos(((p[i] & 7) * Math.PI) / 4)
    gy[i] = Math.sin(((p[i] & 7) * Math.PI) / 4)
  }
  return (x, y) => {
    const xi = Math.floor(x)
    const yi = Math.floor(y)
    const xf = x - xi
    const yf = y - yi
    const X = xi & 255
    const Y = yi & 255
    const pa = p[X] + Y
    const pb = p[X + 1] + Y
    const aa = pa
    const ab = pa + 1
    const ba = pb
    const bb = pb + 1
    const u = xf * xf * xf * (xf * (xf * 6 - 15) + 10)
    const v = yf * yf * yf * (yf * (yf * 6 - 15) + 10)
    const n00 = gx[aa] * xf + gy[aa] * yf
    const n10 = gx[ba] * (xf - 1) + gy[ba] * yf
    const n01 = gx[ab] * xf + gy[ab] * (yf - 1)
    const n11 = gx[bb] * (xf - 1) + gy[bb] * (yf - 1)
    const x1 = n00 + u * (n10 - n00)
    const x2 = n01 + u * (n11 - n01)
    return (x1 + v * (x2 - x1)) * 1.4
  }
}

/** Fractal sum, roughly -1..1. */
export function fbm(n: Noise2, x: number, y: number, oct: number, lac = 2, gain = 0.5): number {
  let a = 1
  let f = 1
  let s = 0
  let norm = 0
  for (let i = 0; i < oct; i++) {
    s += a * n(x * f, y * f)
    norm += a
    a *= gain
    f *= lac
  }
  return s / norm
}

/** Ridged multifractal 0..1: sharp crests, soft valleys (alpine look). */
export function ridged(n: Noise2, x: number, y: number, oct: number, lac = 2.05, gain = 0.5): number {
  let a = 1
  let f = 1
  let s = 0
  let norm = 0
  let prev = 1
  for (let i = 0; i < oct; i++) {
    let r = 1 - Math.abs(n(x * f, y * f))
    r *= r
    s += r * a * prev
    norm += a
    prev = Math.min(1, r * 1.6)
    a *= gain
    f *= lac
  }
  return s / norm
}
