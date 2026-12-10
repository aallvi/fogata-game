export const rand = (a: number, b: number) => a + Math.random() * (b - a)
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t
export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v))
export const smoothstep = (a: number, b: number, v: number) => {
  const t = clamp((v - a) / (b - a))
  return t * t * (3 - 2 * t)
}
export const gauss = () => (Math.random() + Math.random() + Math.random() - 1.5) / 1.5

export function lerpColor(a: number, b: number, t: number): number {
  const r = lerp((a >> 16) & 255, (b >> 16) & 255, t)
  const g = lerp((a >> 8) & 255, (b >> 8) & 255, t)
  const bl = lerp(a & 255, b & 255, t)
  return (Math.round(r) << 16) | (Math.round(g) << 8) | Math.round(bl)
}

export function ramp(stops: number[], t: number): number {
  const x = Math.min(0.9999, Math.max(0, t)) * (stops.length - 1)
  const i = Math.floor(x)
  return lerpColor(stops[i], stops[i + 1], x - i)
}

export function seeded(seed: number) {
  let s = seed
  return () => {
    s = (s * 16807) % 2147483647
    return (s - 1) / 2147483646
  }
}

export function makeCanvas(w: number, h: number) {
  const c = document.createElement('canvas')
  c.width = Math.max(1, Math.round(w))
  c.height = Math.max(1, Math.round(h))
  return c
}

/** Smooth 1D value noise (0..1), cheap organic flicker. */
export function noise1(x: number): number {
  const i = Math.floor(x)
  const f = x - i
  const h = (n: number) => {
    const s = Math.sin(n * 127.1 + 311.7) * 43758.5453
    return s - Math.floor(s)
  }
  const t = f * f * (3 - 2 * f)
  return lerp(h(i), h(i + 1), t)
}
