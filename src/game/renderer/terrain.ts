import { makeCanvas } from './util'
import type { SceneCtx } from './scenes/types'

/**
 * Tiny CPU "voxel space" renderer for scene backdrops: marches each screen column
 * through a heightfield front-to-back and shades every visible sample from its normal.
 * Runs once per backdrop (resize / scene change / zoom), not per frame.
 *
 * World: x lateral, z depth (into the screen), y up. Camera at (0, camH, 0) looking +z.
 * All columns share the same z schedule, so normals come almost for free from the
 * previous sample (along the ray) and the previous column (across).
 */
export interface TerrainSpec {
  height(x: number, z: number): number
  /** Write 0..255 rgb into out. n = unit normal. */
  shade(out: Float32Array, x: number, z: number, y: number, nx: number, ny: number, nz: number): void
  camH: number
  /** eye-level line in css px */
  horizonY: number
  /** focal length in css px */
  focal: number
  cx: number
  zNear: number
  zFar: number
  /** upper bound of height(), lets columns stop early */
  maxH: number
  /** relative z step (default 0.006) */
  step?: number
  /** samples ignored entirely (e.g. the water itself in a reflection pass) */
  skip?: (y: number) => boolean
  /** samples that occlude what lies behind but stay transparent (e.g. water drawn later) */
  clear?: (y: number) => boolean
  /** columns per css px (default 1) */
  res?: number
}

export interface TerrainResult {
  canvas: HTMLCanvasElement
  /** top of the terrain per css px column (css px) */
  skyline: Float32Array
}

export function renderTerrain(w: number, h: number, spec: TerrainSpec): TerrainResult {
  const res = spec.res ?? 1
  const W = Math.ceil(w * res)
  const H = Math.ceil(h * res)
  const c = makeCanvas(W, H)
  const g = c.getContext('2d', { willReadFrequently: true })!
  const img = g.createImageData(W, H)
  const px = img.data
  const sky = new Float32Array(W)
  const col = new Float32Array(3)
  const prev = new Float32Array(3)
  const { camH, horizonY, focal, zNear, zFar, maxH, height, shade, skip, clear } = spec
  const step = spec.step ?? 0.006

  const zsArr: number[] = []
  for (let z = zNear; z < zFar; z += z * step + 0.0005) zsArr.push(z)
  const zs = Float64Array.from(zsArr)
  const n = zs.length
  let hPrev = new Float64Array(n).fill(NaN)
  let hCur = new Float64Array(n).fill(NaN)
  const ddir = 1 / (res * focal)

  for (let ci = 0; ci < W; ci++) {
    const dir = ((ci + 0.5) / res - spec.cx) / focal
    let ybuf = H
    let hasPrev = false
    hCur.fill(NaN)
    for (let i = 0; i < n && ybuf > 0; i++) {
      const z = zs[i]
      if ((horizonY - ((maxH - camH) * focal) / z) * res >= ybuf) break
      const x = dir * z
      const y = height(x, z)
      if (skip && skip(y)) {
        hasPrev = false
        continue
      }
      hCur[i] = y
      const sy = (horizonY - ((y - camH) * focal) / z) * res
      if (sy < ybuf && clear && clear(y)) {
        ybuf = Math.max(0, Math.ceil(sy))
        hasPrev = false
      } else if (sy < ybuf) {
        // across: previous column at the same depth
        const ex = ddir * z
        const hl = hPrev[i]
        const hx = ((hl === hl ? y - hl : height(x + ex, z) - y)) / ex
        // along the ray (x and z both move): d/ds = hx·dir + hz
        let hz: number
        const hb = i > 0 ? hCur[i - 1] : NaN
        if (hb === hb) {
          const dz = z - zs[i - 1]
          hz = (y - hb) / dz - hx * dir
        } else {
          const e = Math.max(0.0015, z * 0.0035)
          hz = (height(x, z + e) - y) / e
        }
        const inv = 1 / Math.sqrt(hx * hx + 1 + hz * hz)
        shade(col, x, z, y, -hx * inv, inv, -hz * inv)
        const top = Math.max(0, Math.ceil(sy))
        const span = ybuf - top
        for (let r = top; r < ybuf; r++) {
          const t = hasPrev && span > 1 ? (r - top) / span : 0
          const o = (r * W + ci) * 4
          px[o] = col[0] + (prev[0] - col[0]) * t
          px[o + 1] = col[1] + (prev[1] - col[1]) * t
          px[o + 2] = col[2] + (prev[2] - col[2]) * t
          px[o + 3] = 255
        }
        // anti-aliased silhouette: partial coverage on the row above
        const pr = top - 1
        if (pr >= 0 && sy > pr) {
          const o = (pr * W + ci) * 4
          const a = (top - sy) * 255
          if (a > px[o + 3]) {
            px[o] = col[0]
            px[o + 1] = col[1]
            px[o + 2] = col[2]
            px[o + 3] = a
          }
        }
        ybuf = top
        prev.set(col)
        hasPrev = true
      } else hasPrev = false
    }
    sky[ci] = ybuf
    const t = hPrev
    hPrev = hCur
    hCur = t
  }
  g.putImageData(img, 0, 0)
  const skyline = new Float32Array(Math.ceil(w))
  for (let i = 0; i < skyline.length; i++) skyline[i] = sky[Math.min(W - 1, Math.floor(i * res))] / res
  return { canvas: c, skyline }
}

/** Shared camera for terrain scenes: eye level and focal length follow the fire unit (zoom). */
export const terrainCam = (c: SceneCtx) => ({ horizon: c.baseY - 2.3 * c.u, focal: c.u * 4.5 })

const caches = new Map<string, { key: string; t: TerrainResult }>()
/** Render once per scene + layout; both drawBackdrop and createAmbient read it. */
export function cachedTerrain(id: string, c: SceneCtx, make: () => TerrainResult): TerrainResult {
  const key = `${c.w}x${c.h}/${c.u}/${c.baseY}/${c.cx}`
  const hit = caches.get(id)
  if (hit?.key === key) return hit.t
  const t = make()
  caches.set(id, { key, t })
  return t
}

/** Columns per css px: full on phones, capped on wide screens to bound the cost. */
export const terrainRes = (w: number) => Math.min(1, 800 / w)

/** Highest terrain point (smallest y) in columns [a, b). */
export function skyTop(sk: Float32Array, a: number, b: number) {
  let best = { x: a, y: Infinity }
  for (let x = Math.max(0, Math.floor(a)); x < Math.min(sk.length, b); x++) if (sk[x] < best.y) best = { x, y: sk[x] }
  return best
}

/** Colour of the rendered terrain at a css px position. */
export function terrainRGB(t: TerrainResult, w: number, x: number, y: number): [number, number, number] {
  const res = t.canvas.width / w
  const sx = Math.min(t.canvas.width - 1, Math.max(0, Math.round(x * res)))
  const sy = Math.min(t.canvas.height - 1, Math.max(0, Math.round(y * res)))
  const d = t.canvas.getContext('2d', { willReadFrequently: true })!.getImageData(sx, sy, 1, 1).data
  return [d[0], d[1], d[2]]
}
