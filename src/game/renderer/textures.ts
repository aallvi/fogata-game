import { makeCanvas, seeded } from './util'

/** Soft radial blob (white), tinted at use. */
export function softCanvas(): HTMLCanvasElement {
  const c = makeCanvas(128, 128)
  const g = c.getContext('2d')!
  const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64)
  gr.addColorStop(0, 'rgba(255,255,255,1)')
  gr.addColorStop(0.2, 'rgba(255,255,255,0.65)')
  gr.addColorStop(0.5, 'rgba(255,255,255,0.18)')
  gr.addColorStop(0.8, 'rgba(255,255,255,0.03)')
  gr.addColorStop(1, 'rgba(255,255,255,0)')
  g.fillStyle = gr
  g.fillRect(0, 0, 128, 128)
  return c
}

/** Teardrop flame tongue: wide soft base tapering to a tip. */
export function flameCanvas(): HTMLCanvasElement {
  const W = 96
  const H = 192
  const c = makeCanvas(W, H)
  const g = c.getContext('2d')!
  const steps = 48
  for (let i = 0; i < steps; i++) {
    const t = i / (steps - 1) // 0 = base, 1 = tip
    const y = H * (0.92 - t * 0.86)
    const r = W * 0.5 * Math.pow(Math.sin(Math.PI * Math.pow(1 - t, 0.75) * 0.5 + 0.0001), 1.1) * (1 - t * 0.2)
    const a = 0.1 * (1 - t * 0.55)
    const gr = g.createRadialGradient(W / 2, y, 0, W / 2, y, Math.max(2, r))
    gr.addColorStop(0, `rgba(255,255,255,${a * 2.2})`)
    gr.addColorStop(0.5, `rgba(255,255,255,${a})`)
    gr.addColorStop(1, 'rgba(255,255,255,0)')
    g.fillStyle = gr
    g.fillRect(0, y - r, W, r * 2)
  }
  return c
}

export function smokeCanvas(): HTMLCanvasElement {
  const c = makeCanvas(128, 128)
  const g = c.getContext('2d')!
  const rnd = seeded(5)
  for (let i = 0; i < 9; i++) {
    const x = 64 + (rnd() - 0.5) * 50
    const y = 64 + (rnd() - 0.5) * 50
    const r = 28 + rnd() * 22
    const gr = g.createRadialGradient(x, y, 0, x, y, r)
    gr.addColorStop(0, 'rgba(255,255,255,0.35)')
    gr.addColorStop(1, 'rgba(255,255,255,0)')
    g.fillStyle = gr
    g.fillRect(0, 0, 128, 128)
  }
  return c
}

/** Horizontal streak (bright head on the right fading to the left): shooting star. */
export function streakCanvas(): HTMLCanvasElement {
  const c = makeCanvas(256, 8)
  const g = c.getContext('2d')!
  const gr = g.createLinearGradient(0, 0, 256, 0)
  gr.addColorStop(0, 'rgba(255,255,255,0)')
  gr.addColorStop(0.85, 'rgba(255,255,255,0.55)')
  gr.addColorStop(1, 'rgba(255,255,255,1)')
  g.fillStyle = gr
  g.beginPath()
  g.ellipse(128, 4, 128, 2.2, 0, 0, Math.PI * 2)
  g.fill()
  return c
}

/** Tileable-ish cloudy noise used as heat-haze displacement map (neutral grey = no shift). */
export function noiseCanvas(): HTMLCanvasElement {
  const S = 128
  const c = makeCanvas(S, S)
  const g = c.getContext('2d')!
  const img = g.createImageData(S, S)
  const rnd = seeded(77)
  // sum of a few periodic sinusoids -> seamless
  const waves = Array.from({ length: 6 }, () => ({ fx: Math.floor(rnd() * 3) + 1, fy: Math.floor(rnd() * 4) + 1, p: rnd() * 6.28, q: rnd() * 6.28 }))
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      let vx = 0
      let vy = 0
      waves.forEach((w, i) => {
        const a = Math.sin((x / S) * Math.PI * 2 * w.fx + (y / S) * Math.PI * 2 * w.fy + w.p)
        const b = Math.cos((x / S) * Math.PI * 2 * w.fx * (i % 2 ? 1 : 2) - (y / S) * Math.PI * 2 * w.fy + w.q)
        vx += a
        vy += b
      })
      const o = (y * S + x) * 4
      img.data[o] = 128 + (vx / waves.length) * 120
      img.data[o + 1] = 128 + (vy / waves.length) * 120
      img.data[o + 2] = 128
      img.data[o + 3] = 255
    }
  }
  g.putImageData(img, 0, 0)
  return c
}

export function vignetteCanvas(w: number, h: number): HTMLCanvasElement {
  const c = makeCanvas(w / 2, h / 2)
  const g = c.getContext('2d')!
  const r = Math.hypot(c.width, c.height) / 2
  const gr = g.createRadialGradient(c.width / 2, c.height * 0.55, r * 0.35, c.width / 2, c.height * 0.55, r)
  gr.addColorStop(0, 'rgba(0,0,0,0)')
  gr.addColorStop(1, 'rgba(0,4,8,0.6)')
  g.fillStyle = gr
  g.fillRect(0, 0, c.width, c.height)
  return c
}
