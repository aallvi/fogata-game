import { Application, Container, DisplacementFilter, Rectangle, Sprite, Texture } from 'pixi.js'
import type { FireState } from '../../types/Fire'
import { effectiveIntensity } from '../engine/FireSimulation'
import { DEFAULT_SCENE, RENDER_CONFIG as RC, SCENE_FADE_MS, ZOOM_MAX, ZOOM_MIN, type SceneId } from '../config/renderer.config'
import { DEFAULT_EQUIPPED, FLAME_SKINS, type Equipped, type FlameSkinId } from '../config/shop.config'
import { FlameBody } from './flameShader'
import { drawHearth, drawLog, drawStick, drawStone, rockPalette, type PropKit, type Warm, type Wood } from './props'
import { SCENES } from './scenes'
import { GHIBLI_BACKDROPS, type ArtStyle } from './scenes/ghibli'
import type { Ambient, SceneCtx, Tex } from './scenes/types'
import { flameCanvas, noiseCanvas, smokeCanvas, softCanvas, streakCanvas, vignetteCanvas } from './textures'
import { clamp, gauss, lerp, lerpColor, makeCanvas, noise1, ramp, rand, smoothstep } from './util'

type Kind = 'flame' | 'core' | 'base' | 'smoke' | 'spark' | 'ember'
interface Particle {
  sprite: Sprite
  kind: Kind
  vx: number
  vy: number
  age: number
  life: number
  size: number
  phase: number
}

const tall = (kind: Kind) => kind === 'flame' || kind === 'core' || kind === 'base'

/* ---------- scene ---------- */

const GOLD_SPARK = [0xffffe0, 0xffd84a, 0xe09a10]
const SMOKE_HUES = [0xff4f9a, 0xff8a3a, 0x5aff7a, 0x3ab8ff, 0xa04aff, 0xff4f9a]

/** Thin soft ring (moon halo), white on transparent. */
function ringCanvas() {
  const c = makeCanvas(256, 256)
  const g = c.getContext('2d')!
  const gr = g.createRadialGradient(128, 128, 0, 128, 128, 128)
  gr.addColorStop(0, 'rgba(210,222,255,0)')
  gr.addColorStop(0.55, 'rgba(210,222,255,0)')
  gr.addColorStop(0.68, 'rgba(220,230,255,0.5)')
  gr.addColorStop(0.72, 'rgba(255,255,255,0.85)')
  gr.addColorStop(0.78, 'rgba(210,222,255,0.22)')
  gr.addColorStop(1, 'rgba(210,222,255,0)')
  g.fillStyle = gr
  g.fillRect(0, 0, 256, 256)
  return c
}

export class FireScene {
  private app = new Application()
  private bg = new Container()
  private ambBack = new Container()
  private world = new Container()
  private lightLayer = new Container()
  private backProps = new Container()
  private coalLayer = new Container()
  private flameLayer = new Container()
  private frontProps = new Container()
  private smokeLayer = new Container()
  private sparkLayer = new Container()
  private ambFront = new Container()
  private fxLayer = new Container()
  private vignette: Sprite | null = null

  private particles: Particle[] = []
  private pool: Record<Kind, Sprite[]> = { flame: [], core: [], base: [], smoke: [], spark: [], ember: [] }
  private tex!: Tex & { flame: Texture }

  private glowBig!: Sprite
  private glowFloor!: Sprite
  private glowWarm!: Sprite
  private coal!: Sprite
  private coalDots: { s: Sprite; ph: number; sp: number }[] = []
  private warm: Warm[] = []
  private ambient: Ambient | null = null
  private flameBody = new FlameBody()
  /** dev: force the visual intensity (0..100) regardless of the game state */
  private debugFire: number | null = null

  // environment lit by the fire + heat haze over the flame
  private lit: Sprite | null = null
  private haze: Sprite | null = null
  private hazeFilter: DisplacementFilter | null = null
  private noiseSprite!: Sprite

  private sceneId: SceneId = DEFAULT_SCENE
  private style: ArtStyle = 'default'
  private skin: FlameSkinId = 'classic'
  private curMix: [number[], number[], number[]] = [[1, 0, 0], [0, 1, 0], [0, 0, 1]]
  private look: Equipped = { ...DEFAULT_EQUIPPED }
  private fireflies: { s: Sprite; ax: number; ay: number; fx: number; fy: number; ph: number; fp: number }[] = []
  private aura!: Sprite
  private auraGlow!: Sprite
  private target: FireState | null = null
  private shown = 0
  private time = 0
  private acc = { flame: 0, core: 0, base: 0, smoke: 0, spark: 0, ember: 0, hand: 0 }
  private burst = 0
  /** temporary extra intensity (0..1) when feeding the fire; decays on its own */
  private flare = 0
  private reduced = false
  private resizeTimer = 0
  private zoom = ZOOM_MAX
  private zoomTimer = 0
  /** called when the user zooms with wheel/pinch */
  onZoomGesture: ((z: number) => void) | null = null

  // wind
  private gust = { t: -1, dur: 1, amp: 0, next: 4 }
  private wind = 0

  // hand / finger over the fire (screen px, px/s)
  /** true while a vertical action swipe is in progress: the hand over the fire is ignored */
  handSuppressed = false
  private hand = { x: 0, y: 0, vx: 0, vy: 0, active: false, lastMove: 0, lastX: 0, lastY: 0 }
  private cleanup: (() => void)[] = []
  private host: HTMLElement | null = null
  private fadeEl: HTMLCanvasElement | null = null
  private fadeTimer = 0

  static async create(host: HTMLElement, scene: SceneId = DEFAULT_SCENE, zoom = ZOOM_MAX): Promise<FireScene> {
    const s = new FireScene()
    s.sceneId = scene
    s.zoom = clamp(zoom, ZOOM_MIN, ZOOM_MAX)
    await s.app.init({ preference: 'webgl', resizeTo: host, background: 0x04080f, antialias: true, resolution: Math.min(window.devicePixelRatio, 2), autoDensity: true })
    host.appendChild(s.app.canvas)
    s.host = host
    s.setup()
    return s
  }

  private setup() {
    this.reduced = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches
    const noiseTex = Texture.from(noiseCanvas())
    noiseTex.source.addressMode = 'repeat'
    this.tex = {
      soft: Texture.from(softCanvas()),
      flame: Texture.from(flameCanvas()),
      smoke: Texture.from(smokeCanvas()),
      streak: Texture.from(streakCanvas()),
    }
    this.world.addChild(
      this.lightLayer, this.backProps, this.coalLayer, this.flameLayer,
      this.frontProps, this.smokeLayer, this.sparkLayer, this.fxLayer, this.ambFront,
    )
    this.flameLayer.addChild(this.flameBody.mesh)
    this.noiseSprite = new Sprite(noiseTex)
    this.noiseSprite.renderable = false
    this.app.stage.addChild(this.bg, this.ambBack, this.world, this.noiseSprite)

    const mk = (tint: number, parent: Container) => {
      const s = new Sprite(this.tex.soft)
      s.anchor.set(0.5)
      s.blendMode = 'add'
      s.tint = tint
      parent.addChild(s)
      return s
    }
    this.glowBig = mk(0xff7a1a, this.lightLayer)
    this.glowWarm = mk(0xffa040, this.lightLayer)
    this.glowFloor = mk(0xff6a14, this.lightLayer)
    this.coal = mk(0xff4a0a, this.coalLayer)
    this.auraGlow = mk(0x7a98ff, this.lightLayer)
    this.auraGlow.visible = false
    this.aura = new Sprite(Texture.from(ringCanvas()))
    this.aura.anchor.set(0.5)
    this.aura.blendMode = 'add'
    this.aura.visible = false
    this.lightLayer.addChild(this.aura)
    for (let i = 0; i < 16; i++) {
      const s = mk(0xd6ff7a, this.fxLayer)
      s.visible = false
      this.fireflies.push({ s, ax: rand(0.5, 1), ay: rand(0.3, 1), fx: rand(0.15, 0.45), fy: rand(0.2, 0.55), ph: rand(0, 6.28), fp: rand(0.6, 1.6) })
    }
    for (let i = 0; i < 16; i++) {
      this.coalDots.push({ s: mk(0xff8a2a, this.coalLayer), ph: rand(0, 6.28), sp: rand(1.5, 4) })
    }

    this.layout()
    this.app.renderer.on('resize', () => {
      window.clearTimeout(this.resizeTimer)
      this.resizeTimer = window.setTimeout(() => this.layout(), 90)
    })
    this.app.ticker.add((t) => this.update(t.deltaMS / 1000))
    this.bindPointer()
    this.bindZoom()
  }

  private bindPointer() {
    const el = this.app.canvas
    el.style.touchAction = 'none'
    const h = this.hand
    const at = (e: PointerEvent) => {
      const r = el.getBoundingClientRect()
      return [e.clientX - r.left, e.clientY - r.top] as const
    }
    const move = (e: PointerEvent) => {
      const [x, y] = at(e)
      const now = performance.now()
      if (h.active) {
        const dt = Math.max(8, now - h.lastMove) / 1000
        h.vx = lerp(h.vx, (x - h.lastX) / dt, 0.45)
        h.vy = lerp(h.vy, (y - h.lastY) / dt, 0.45)
      }
      h.x = h.lastX = x
      h.y = h.lastY = y
      h.lastMove = now
      // mouse hovers; touch/pen only count while pressed
      if (e.pointerType === 'mouse') h.active = true
    }
    const down = (e: PointerEvent) => {
      const [x, y] = at(e)
      h.x = h.lastX = x
      h.y = h.lastY = y
      h.vx = h.vy = 0
      h.lastMove = performance.now()
      h.active = true
    }
    const up = () => { h.active = false; h.vx = h.vy = 0 }
    el.addEventListener('pointermove', move)
    el.addEventListener('pointerdown', down)
    el.addEventListener('pointerup', up)
    el.addEventListener('pointercancel', up)
    el.addEventListener('pointerleave', up)
    this.cleanup.push(() => {
      el.removeEventListener('pointermove', move)
      el.removeEventListener('pointerdown', down)
      el.removeEventListener('pointerup', up)
      el.removeEventListener('pointercancel', up)
      el.removeEventListener('pointerleave', up)
    })
  }

  private get cx() { return this.app.screen.width / 2 }
  private get baseY() { return this.app.screen.height * (this.app.screen.height > this.app.screen.width ? 0.64 : 0.66) }
  /** Base size unit: bigger fire on narrow (mobile) screens. */
  private get unit() { return Math.min(this.app.screen.width / 5.2, this.app.screen.height / 8.5) * this.zoom }

  private ctx(): SceneCtx {
    const { width: w, height: h } = this.app.screen
    return { w, h, dpr: this.app.renderer.resolution, u: this.unit, baseY: this.baseY, cx: this.cx }
  }

  /** Alternative art style for scenes that have one (visual only). */
  setStyle(style: ArtStyle) {
    if (style === this.style) return
    this.style = style
    if (this.app.renderer) this.layout()
  }

  /** Flame color skin: shader mix, particle tints and the light cast on the scenery. */
  setFlameSkin(id: FlameSkinId) {
    if (id === this.skin) return
    this.skin = id
    this.curMix = FLAME_SKINS[id].mix
    this.flameBody.setMix(FLAME_SKINS[id].mix, FLAME_SKINS[id].tip)
    const t = (c: number) => this.skinTint(c)
    this.glowBig.tint = t(0xff7a1a)
    this.glowWarm.tint = t(0xffa040)
    this.glowFloor.tint = t(0xff6a14)
    this.coal.tint = t(0xff4a0a)
    if (this.app.renderer) this.layout()
  }

  /** Rainbow skin: hue-rotates the flame colors over time. */
  private spinHue(T: number) {
    const a = Math.cos(T * 0.35), s = Math.sin(T * 0.35)
    this.curMix = [
      [0.213 + a * 0.787 - s * 0.213, 0.715 - a * 0.715 - s * 0.715, 0.072 - a * 0.072 + s * 0.928],
      [0.213 - a * 0.213 + s * 0.143, 0.715 + a * 0.285 + s * 0.14, 0.072 - a * 0.072 - s * 0.283],
      [0.213 - a * 0.213 - s * 0.787, 0.715 - a * 0.715 + s * 0.715, 0.072 + a * 0.928 + s * 0.072],
    ]
    this.flameBody.setMix(this.curMix)
    this.glowBig.tint = this.skinTint(0xff7a1a)
    this.glowWarm.tint = this.skinTint(0xffa040)
    this.glowFloor.tint = this.skinTint(0xff6a14)
    this.coal.tint = this.skinTint(0xff4a0a)
  }

  /** Applies the active flame skin to a 0xRRGGBB tint. */
  private skinTint(c: number, t = 0): number {
    if (this.skin === 'classic') return c
    const sk = FLAME_SKINS[this.skin]
    const r = (c >> 16) & 255, g = (c >> 8) & 255, b = c & 255
    const map = ([mr, mg, mb]: number[][]) => {
      const d = (m: number[]) => Math.min(255, Math.round(m[0] * r + m[1] * g + m[2] * b))
      return (d(mr) << 16) | (d(mg) << 8) | d(mb)
    }
    const base = map(this.curMix)
    return sk.tip ? lerpColor(base, map(sk.tip), smoothstep(0.35, 0.85, t)) : base
  }

  /** Cosmetics from the shop: rocks / logs / ash rebuild the props; the rest are live toggles. */
  setLook(eq: Equipped) {
    const rebuild = eq.rocks !== this.look.rocks || eq.logs !== this.look.logs || eq.ash !== this.look.ash
    this.look = { ...eq }
    for (const f of this.fireflies) f.s.visible = eq.fireflies === 'on'
    this.aura.visible = this.auraGlow.visible = eq.aura === 'on'
    if (rebuild && this.app.renderer) this.layout()
  }

  /** Switch backdrop/ambience without recreating the Pixi app. */
  setScene(id: SceneId) {
    if (id === this.sceneId) return
    this.sceneId = id
    if (!this.app.renderer) return
    const snap = this.snapshot()
    this.layout()
    if (snap) this.fadeOut(snap)
  }

  /** Copies the current frame into a 2D canvas (null if it can't be read). */
  private snapshot(): HTMLCanvasElement | null {
    if (!this.host || this.reduced) return null
    try {
      this.app.renderer.render(this.app.stage) // same task: the GL buffer is still readable
      const src = this.app.canvas
      const c = document.createElement('canvas')
      c.width = src.width
      c.height = src.height
      c.getContext('2d')!.drawImage(src, 0, 0)
      return c
    } catch {
      return null
    }
  }

  /** Overlays the old frame over the freshly built scene and fades it out. */
  private fadeOut(snap: HTMLCanvasElement) {
    this.clearFade()
    const host = this.host!
    const cs = this.app.canvas.style
    snap.style.cssText = `position:absolute;inset:0;width:${cs.width || '100%'};height:${cs.height || '100%'};pointer-events:none;opacity:1;transition:opacity ${SCENE_FADE_MS}ms ease-out`
    host.appendChild(snap)
    this.fadeEl = snap
    requestAnimationFrame(() => requestAnimationFrame(() => { snap.style.opacity = '0' }))
    this.fadeTimer = window.setTimeout(() => this.clearFade(), SCENE_FADE_MS + 80)
  }

  private clearFade() {
    window.clearTimeout(this.fadeTimer)
    this.fadeEl?.remove()
    this.fadeEl = null
  }

  /** Zoom out from the default (closest) view. Relayout is throttled while dragging. */
  setZoom(z: number) {
    z = clamp(z, ZOOM_MIN, ZOOM_MAX)
    if (Math.abs(z - this.zoom) < 0.002) return
    this.zoom = z
    if (this.zoomTimer) return
    this.zoomTimer = window.setTimeout(() => {
      this.zoomTimer = 0
      if (this.app.renderer) this.layout()
    }, 70)
  }

  private bindZoom() {
    const el = this.app.canvas
    const wheel = (e: WheelEvent) => {
      e.preventDefault()
      const z = clamp(this.zoom * Math.exp(-e.deltaY * 0.0015), ZOOM_MIN, ZOOM_MAX)
      this.setZoom(z)
      this.onZoomGesture?.(z)
    }
    const ptrs = new Map<number, [number, number]>()
    let startDist = 0
    let startZoom = 1
    const dist = () => {
      const [a, b] = [...ptrs.values()]
      return Math.hypot(a[0] - b[0], a[1] - b[1])
    }
    const pd = (e: PointerEvent) => {
      ptrs.set(e.pointerId, [e.clientX, e.clientY])
      if (ptrs.size === 2) { startDist = dist(); startZoom = this.zoom }
    }
    const pm = (e: PointerEvent) => {
      if (!ptrs.has(e.pointerId)) return
      ptrs.set(e.pointerId, [e.clientX, e.clientY])
      if (ptrs.size === 2 && startDist > 0) {
        const z = clamp(startZoom * (dist() / startDist), ZOOM_MIN, ZOOM_MAX)
        this.setZoom(z)
        this.onZoomGesture?.(z)
      }
    }
    const pu = (e: PointerEvent) => { ptrs.delete(e.pointerId); startDist = 0 }
    el.addEventListener('wheel', wheel, { passive: false })
    el.addEventListener('pointerdown', pd)
    el.addEventListener('pointermove', pm)
    el.addEventListener('pointerup', pu)
    el.addEventListener('pointercancel', pu)
    this.cleanup.push(() => {
      el.removeEventListener('wheel', wheel)
      el.removeEventListener('pointerdown', pd)
      el.removeEventListener('pointermove', pm)
      el.removeEventListener('pointerup', pu)
      el.removeEventListener('pointercancel', pu)
      window.clearTimeout(this.zoomTimer)
    })
  }

  private destroyChildren(c: Container) {
    for (const ch of c.removeChildren()) ch.destroy({ children: true })
  }

  private layout() {
    const ctx = this.ctx()
    const { w, h, dpr, u, baseY: by, cx } = ctx
    const scene = SCENES[this.sceneId]

    // backdrop + the same picture lit warm (additive) around the fire
    for (const c of this.bg.removeChildren()) c.destroy({ texture: true, textureSource: true })
    this.haze = null
    this.hazeFilter = null
    this.lit = null
    const canvas = (this.style === 'ghibli' && GHIBLI_BACKDROPS[this.sceneId]?.(ctx)) || scene.drawBackdrop(ctx)
    const backTex = Texture.from(canvas)
    const back = new Sprite(backTex)
    back.width = w
    back.height = h
    this.bg.addChild(back)

    const lc = makeCanvas(w * 0.5, h * 0.5)
    const lg = lc.getContext('2d')!
    lg.drawImage(canvas, 0, 0, lc.width, lc.height)
    lg.globalCompositeOperation = 'lighter'
    lg.drawImage(lc, 0, 0)
    lg.drawImage(lc, 0, 0)
    lg.globalCompositeOperation = 'multiply'
    lg.fillStyle = `rgb(${FLAME_SKINS[this.skin].light.join(',')})`
    lg.fillRect(0, 0, lc.width, lc.height)
    lg.globalCompositeOperation = 'destination-in'
    const mr = u * 5.2 * 0.5
    const mcx = cx * 0.5
    const mcy = (by - u * 0.6) * 0.5
    const mask = lg.createRadialGradient(mcx, mcy, 0, mcx, mcy, mr)
    mask.addColorStop(0, 'rgba(255,255,255,1)')
    mask.addColorStop(0.35, 'rgba(255,255,255,0.55)')
    mask.addColorStop(1, 'rgba(255,255,255,0)')
    lg.fillStyle = mask
    lg.fillRect(0, 0, lc.width, lc.height)
    this.lit = new Sprite(Texture.from(lc))
    this.lit.width = w
    this.lit.height = h
    this.lit.blendMode = 'add'
    this.lit.alpha = 0
    this.bg.addChild(this.lit) // (haze is inserted below it)

    // heat haze: a displaced copy of the backdrop right above the flame
    const hx = Math.max(0, cx - u * 1.7)
    const hw = Math.min(w - hx, u * 3.4)
    const hy = Math.max(0, by - u * 4.6)
    const hh = Math.max(1, by - u * 0.4 - hy)
    const frame = new Rectangle(hx * dpr, hy * dpr, hw * dpr, hh * dpr)
    const hz = new Sprite(new Texture({ source: backTex.source, frame }))
    hz.position.set(hx, hy)
    hz.width = hw
    hz.height = hh
    this.noiseSprite.scale.set((u * 1.1) / 128)
    this.hazeFilter = new DisplacementFilter({ sprite: this.noiseSprite, scale: 0 })
    hz.filters = [this.hazeFilter]
    hz.visible = false
    this.haze = hz
    this.bg.addChildAt(hz, 1)

    if (this.vignette) {
      this.vignette.destroy({ texture: true, textureSource: true })
      this.vignette = null
    }
    this.vignette = new Sprite(Texture.from(vignetteCanvas(w, h)))
    this.vignette.width = w
    this.vignette.height = h
    this.vignette.eventMode = 'none'
    this.app.stage.addChild(this.vignette)

    // props
    this.destroyChildren(this.backProps)
    this.destroyChildren(this.frontProps)
    this.warm = []
    this.layoutPyre(ctx)

    // lights
    this.flameBody.place(cx, by + u * 0.12, u)
    this.coal.position.set(cx, by + u * 0.2)
    this.glowFloor.position.set(cx, by + u * 0.35)
    this.glowBig.position.set(cx, by - u * 0.7)
    this.glowWarm.position.set(cx, by - u * 0.4)
    for (const d of this.coalDots) d.s.position.set(cx + gauss() * u * 0.7, by + u * rand(0.08, 0.32))

    // scene ambience
    this.destroyChildren(this.ambBack)
    this.destroyChildren(this.ambFront)
    this.ambient = scene.createAmbient(ctx, { back: this.ambBack, front: this.ambFront }, this.tex)
  }

  /** Tight stone ring + teepee of logs over an ash bed. */
  private layoutPyre(ctx: SceneCtx) {
    const { u, cx, baseY: by } = ctx
    const kit: PropKit = { soft: this.tex.soft, warm: this.warm }
    const back = this.backProps
    const front = this.frontProps
    const pal = rockPalette(RC.stones[this.sceneId], this.look.rocks)
    const moss = this.look.rocks === 'moss'
    const wood = (this.look.logs === 'birch' || this.look.logs === 'carved' ? this.look.logs : undefined) as Wood | undefined
    const gy = by + u * 0.2 // ground level at the fire's centre

    drawHearth(back, cx, gy, u * 1.1, u * 0.32, kit, this.look.ash === 'glow')

    // stones: big, packed tight in a flattened ring; near ones overlap the wood
    const ringX = u * 1.46
    const ringY = u * 0.44
    const N = 12
    const stones: { x: number; y: number; rx: number; ry: number; front: boolean }[] = []
    for (let i = 0; i < N; i++) {
      const a = (i / N) * Math.PI * 2 + rand(-0.06, 0.06)
      const depth = (Math.sin(a) + 1) / 2 // 0 = far, 1 = near
      const sz = rand(0.9, 1.15) * (0.82 + 0.3 * depth)
      stones.push({ x: cx + Math.cos(a) * ringX, y: gy + Math.sin(a) * ringY, rx: u * 0.34 * sz, ry: u * 0.22 * sz, front: Math.sin(a) > 0.05 })
    }
    stones.sort((p, q) => p.y - q.y)
    for (const st of stones) if (!st.front) drawStone(back, st.x, st.y, st.rx, st.ry, Math.random(), kit, pal, (cx - st.x) / ringX, moss)

    // criss-cross "A" stack (fireplace style): long logs lean in at a low angle from both sides and
    // cross past each other above the embers instead of meeting at a point. Coordinates in u from (cx, gy);
    // each log goes from its sawn outer end to its charred inner end.
    const log = (layer: Container, x0: number, y0: number, x1: number, y1: number, th: number, char = 0.5) =>
      drawLog(layer, cx + u * (x0 + rand(-0.03, 0.03)), gy + u * y0, cx + u * (x1 + rand(-0.03, 0.03)), gy + u * (y1 + rand(-0.02, 0.02)), u * th, kit, { char, wood })
    // back pair: the tall X behind the flames
    log(back, -1.35, -0.02, 0.32, -0.8, 0.21)
    log(back, 1.35, -0.05, -0.3, -0.82, 0.21)
    // a half-burnt log lying across the embers, at the back
    log(back, 0.95, -0.02, -0.85, 0.04, 0.18, 0.75)
    // front: one log from each side crossing low, then a shorter one over the middle
    log(front, -1.25, 0.24, 0.18, -0.48, 0.24)
    log(front, 1.22, 0.2, -0.12, -0.5, 0.23)
    log(front, -0.38, 0.44, 0.5, -0.28, 0.2, 0.6)

    for (const st of stones) if (st.front) drawStone(front, st.x, st.y, st.rx, st.ry, Math.random(), kit, pal, (cx - st.x) / ringX, moss)

    // spare sticks on the ground
    drawStick(front, cx - u * 1.9, gy + u * 0.62, u * 0.7, u * 0.06, 0.12, kit)
    drawStick(front, cx + u * 2.0, gy + u * 0.5, u * 0.55, u * 0.05, -0.2, kit)
  }

  /** Dev helper: pin the visual intensity (0..100); `null` goes back to the game state. */
  setDebugFire(v: number | null) {
    this.debugFire = v
  }

  setFire(fire: FireState) {
    this.target = fire
  }

  /** Visible flare-up when fuel is added (`power` 0..1). */
  feed(power: number) {
    this.flare = Math.min(1, Math.max(this.flare, power))
  }

  /** Spark burst when striking stones. */
  strike() {
    this.burst = 1
  }

  private acquire(kind: Kind): Sprite {
    const free = this.pool[kind].pop()
    if (free) {
      free.visible = true
      return free
    }
    const s = new Sprite(tall(kind) ? this.tex.flame : kind === 'smoke' ? this.tex.smoke : this.tex.soft)
    s.anchor.set(0.5, tall(kind) ? 0.92 : 0.5)
    if (kind !== 'smoke') s.blendMode = 'add'
    const layer = kind === 'smoke' ? this.smokeLayer : kind === 'spark' || kind === 'ember' ? this.sparkLayer : this.flameLayer
    layer.addChild(s)
    return s
  }

  private spawn(kind: Kind, k: number, px?: number, py?: number) {
    const u = this.unit
    const cx = this.cx
    const by = this.baseY
    const sprite = this.acquire(kind)
    let p: Particle
    const phase = rand(0, 6.28)
    // occasional tall "rebel" tongue
    const rebel = Math.random() < 0.06 + 0.06 * k ? 1.35 : 1
    if (kind === 'flame') {
      const spread = u * (0.42 + 0.3 * k)
      sprite.position.set(cx + gauss() * spread, by + u * rand(0.02, 0.1))
      p = { sprite, kind, vx: 0, vy: -u * rand(1.2, 2.0) * (0.6 + 0.95 * k) * rebel, age: 0, life: rand(0.5, 0.95) * (0.8 + 0.5 * k) * rebel, size: (u * rand(1.1, 1.6) * (0.55 + 0.7 * k)) / 96, phase }
    } else if (kind === 'core') {
      sprite.position.set(cx + gauss() * u * 0.2, by + u * rand(0.03, 0.1))
      p = { sprite, kind, vx: 0, vy: -u * rand(0.9, 1.5) * (0.6 + 0.8 * k), age: 0, life: rand(0.35, 0.65) * (0.8 + 0.4 * k), size: (u * rand(0.45, 0.7) * (0.55 + 0.6 * k)) / 96, phase }
    } else if (kind === 'base') {
      sprite.position.set(cx + gauss() * u * 0.45, by + u * rand(0.05, 0.14))
      p = { sprite, kind, vx: 0, vy: -u * rand(0.25, 0.5), age: 0, life: rand(0.3, 0.55), size: (u * rand(0.5, 0.8) * (0.6 + 0.5 * k)) / 96, phase }
    } else if (kind === 'smoke') {
      sprite.position.set(cx + gauss() * u * 0.3, by - u * (1.5 + 1.8 * k))
      p = { sprite, kind, vx: rand(-6, 12), vy: -u * rand(0.35, 0.6), age: 0, life: rand(3, 5), size: (u * rand(0.6, 1.0)) / 128, phase }
    } else if (kind === 'ember') {
      sprite.position.set(cx + gauss() * u * 0.45, by - u * rand(0.0, 0.5))
      p = { sprite, kind, vx: rand(-u * 0.35, u * 0.35), vy: -u * rand(0.1, 0.7), age: 0, life: rand(2, 4), size: rand(3, 5.5) / 128, phase }
    } else {
      sprite.position.set(px ?? cx + gauss() * u * 0.35, py ?? by - u * rand(0.05, 0.5))
      p = { sprite, kind, vx: rand(-u * 0.5, u * 0.5), vy: -u * rand(1.0, 2.6) * (0.8 + 0.5 * k), age: 0, life: rand(1.4, 3.2), size: rand(3, 7) / 128, phase }
    }
    sprite.scale.set(p.size)
    sprite.alpha = 0
    this.particles.push(p)
  }

  private release(p: Particle) {
    p.sprite.visible = false
    this.pool[p.kind].push(p.sprite)
  }

  private updateWind(dt: number) {
    const g = this.gust
    const W = RC.wind
    if (g.t < 0) {
      g.next -= dt
      if (g.next <= 0) {
        g.t = 0
        g.dur = W.gustDuration * rand(0.7, 1.4)
        g.amp = (Math.random() < 0.7 ? 1 : -1) * rand(0.5, 1) * W.gustStrength
        g.next = rand(W.gustEveryMin, W.gustEveryMax)
      }
    } else {
      g.t += dt / g.dur
      if (g.t >= 1) g.t = -1
    }
    const gustNow = g.t >= 0 ? Math.sin(Math.PI * g.t) ** 2 * g.amp : 0
    const base = W.baseStrength * (noise1(this.time * 0.15) - 0.45) * 2
    this.wind = clamp((base + gustNow) * (this.reduced ? 0.35 : 1), -1, 1)
  }

  private update(dt: number) {
    dt = Math.min(dt, 0.05)
    this.time += dt
    const T = this.time
    const u = this.unit
    const cx = this.cx
    const by = this.baseY
    const dbg = this.debugFire
    const burning = dbg !== null ? dbg > 0 : !!this.target?.isBurning
    const targetI = dbg !== null ? dbg : burning ? effectiveIntensity(this.target!, Date.now()) : 0
    this.shown = lerp(this.shown, targetI, 1 - Math.exp(-dt * 2.5))
    this.flare = Math.max(0, this.flare - dt * 0.35)
    const k = Math.min(1.25, this.shown / 100 + this.flare * 0.3)
    const lit = this.shown > 0.5
    // 0 = out, 1 = fully lit (smooth); dead fires keep a faint ember bed
    const Lg = smoothstep(0.2, 4, this.shown)
    const resid = (1 - Lg) * 0.2 * (0.75 + 0.25 * Math.sin(T * 1.3))
    const Lc = Lg + resid
    const gate = smoothstep(RC.embersK * 0.55, RC.embersK * 1.5, k) // 0 = brasas
    const intense = smoothstep(RC.intenseK, 1.05, k)
    const em = RC.emit

    this.updateWind(dt)
    const wind = this.wind

    // ---- hand over the fire ----
    const hd = this.hand
    if (performance.now() - hd.lastMove > 90) {
      hd.vx *= Math.exp(-dt * 10)
      hd.vy *= Math.exp(-dt * 10)
    }
    const hSpeed = Math.hypot(hd.vx, hd.vy)
    let near = 0
    if (hd.active && !this.handSuppressed) {
      const dx = (hd.x - cx) / (u * 1.4)
      const dy = (hd.y - (by - u * 1.1)) / (u * 1.9)
      near = Math.exp(-(dx * dx + dy * dy))
    }
    if (lit && near > 0.2 && hSpeed > RC.hand.swipeSpeed) {
      this.flare = Math.max(this.flare, Math.min(0.75, (hSpeed / 2600) * near * 1.6))
      this.acc.hand += dt * hSpeed * 0.035 * near
    }

    // ---- lighting ----
    const flick = 1 + (noise1(T * 7) - 0.5) * 0.4 + (noise1(T * 19 + 50) - 0.5) * 0.18 + Math.sin(T * 31) * 0.015
    this.glowBig.scale.set((u * (3 + 6 * k) * flick) / 128)
    this.glowBig.alpha = Lg * (0.08 + 0.2 * k)
    this.glowWarm.scale.set((u * (1.6 + 2.6 * k) * flick) / 128)
    this.glowWarm.alpha = Lg * (0.14 + 0.28 * k)
    this.glowFloor.scale.set((u * (4 + 5 * k) * flick) / 128, (u * (1.2 + 1.5 * k)) / 128)
    this.glowFloor.alpha = Lc * (0.3 + 0.4 * k)
    const coalPulse = 1 + (1 - gate) * 0.28 * Math.sin(T * 1.7)
    this.coal.scale.set((u * 2.3 * (1 + 0.06 * Math.sin(T * 3))) / 128, (u * 0.7) / 128)
    this.coal.alpha = Lc * (0.45 + 0.35 * k) * (0.9 + 0.1 * Math.sin(T * 5)) * coalPulse
    for (const d of this.coalDots) {
      const v = Math.max(0, Math.sin(T * d.sp + d.ph))
      d.s.alpha = Lc * (0.25 + 0.75 * v) * (0.5 + 0.5 * k)
      d.s.scale.set((u * 0.16 * (0.6 + 0.6 * v)) / 128)
    }
    // props glow with the fire
    const heat = clamp(0.25 + k * 0.9, 0, 1.2)
    for (const w of this.warm) {
      const live = (1 - w.pulse) + w.pulse * (0.5 + 0.5 * noise1(T * 2.4 + w.ph * 3))
      w.s.alpha = Lc * heat * w.base * live * flick * 0.9
    }
    // the surroundings catch the light
    if (this.lit) this.lit.alpha = Lg * (0.05 + 0.22 * k) * clamp(flick, 0.7, 1.3)
    if (this.haze && this.hazeFilter) {
      const strength = this.reduced ? 0 : RC.heat.maxScale * Lg * clamp(k * (0.5 + 0.7 * gate), 0, 1.1)
      this.haze.visible = strength > 0.3
      this.hazeFilter.scale.set(strength)
      this.noiseSprite.position.set(T * u * 0.12, -T * u * 0.9)
    }

    if (FLAME_SKINS[this.skin].animated) this.spinHue(T)
    this.flameBody.update({ time: T, k, wind, alpha: Lg, squash: 1 })

    // shop atmosphere: fireflies drifting around the fire, moon halo above it
    if (this.look.fireflies === 'on') {
      for (const f of this.fireflies) {
        const blink = Math.max(0, Math.sin(T * f.fp + f.ph * 3))
        f.s.position.set(cx + Math.sin(T * f.fx + f.ph) * u * 4.2 * f.ax, by - u * 1.6 + Math.cos(T * f.fy + f.ph * 2) * u * 1.9 * f.ay)
        f.s.scale.set((u * 0.5 * (0.7 + 0.5 * blink)) / 128)
        f.s.alpha = 0.25 + 0.75 * blink
      }
    }
    if (this.look.aura === 'on') {
      const breathe = 1 + Math.sin(T * 0.6) * 0.04
      this.aura.position.set(cx, by - u * 1.7)
      this.aura.scale.set((u * 6.4 * breathe) / 256)
      this.aura.alpha = 0.35 + 0.4 * Lg
      this.auraGlow.position.set(cx, by - u * 1.7)
      this.auraGlow.scale.set((u * 6 * breathe) / 128)
      this.auraGlow.alpha = 0.14 + 0.2 * Lg
    }

    // ---- scene ambience ----
    this.ambient?.update({ T, dt, k, flick, wind, lit })

    // ---- emission ----
    if (lit) {
      const f = 0.1 + 0.9 * gate
      this.acc.flame += dt * (em.flame[0] + em.flame[1] * k) * f
      this.acc.core += dt * (em.core[0] + em.core[1] * k) * f
      this.acc.base += dt * (em.base[0] + em.base[1] * k) * (0.5 + 0.5 * gate)
      this.acc.smoke += dt * (em.smoke[0] + em.smoke[1] * k) * (this.look.smoke === 'on' ? 2.2 : 1)
      this.acc.spark += dt * (em.spark[0] + em.spark[1] * k + 14 * intense) * (0.4 + 0.6 * gate) * (this.look.sparks === 'on' ? 3.2 : 1)
      this.acc.ember += dt * (em.ember[0] + em.ember[1] * k)
      // crackle: now and then a short burst of sparks
      if (Math.random() < dt * (0.25 + 0.7 * k) * gate) this.acc.spark += 3 + Math.random() * 6 * (0.5 + k)
    }
    if (this.burst > 0) {
      this.acc.spark += dt * 90
      this.burst = Math.max(0, this.burst - dt * 3)
    }
    if (this.flare > 0.05) this.acc.spark += dt * 40 * this.flare
    for (const kind of ['flame', 'core', 'base', 'smoke', 'spark', 'ember'] as const) {
      while (this.acc[kind] >= 1) {
        this.acc[kind]--
        this.spawn(kind, k)
      }
    }
    while (this.acc.hand >= 1) {
      this.acc.hand--
      this.spawn('spark', k, hd.x + gauss() * u * 0.25, hd.y + gauss() * u * 0.2)
    }

    // ---- simulation ----
    const R = u * RC.hand.radius
    const R2 = R * R
    const handOn = hd.active
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i]
      p.age += dt
      const t = p.age / p.life
      if (t >= 1) {
        this.release(p)
        this.particles.splice(i, 1)
        continue
      }
      const s = p.sprite
      s.x += p.vx * dt
      s.y += p.vy * dt

      // finger / hand: gesture drags nearby particles; resting near the fire pulls the flame toward it
      if (handOn && p.kind !== 'ember') {
        const ddx = s.x - hd.x
        const ddy = s.y - hd.y
        const fall = Math.exp(-(ddx * ddx + ddy * ddy) / R2)
        if (fall > 0.02) {
          p.vx += hd.vx * RC.hand.push * fall * dt
          if (!tall(p.kind)) p.vy += hd.vy * RC.hand.push * 0.6 * fall * dt
          if (hSpeed < 220 && p.kind !== 'spark') p.vx += (hd.x - s.x) * RC.hand.pull * fall * dt
        }
      }

      if (tall(p.kind)) {
        const core = p.kind === 'core'
        // pull to the centre line as the tongue rises -> cone shape, with sway and wind lean
        p.vx += (-(s.x - cx) * 7 + Math.sin(T * 8 + p.phase + s.y * 0.04) * u * 1.2 + wind * u * 5 * (0.2 + t)) * dt
        p.vx *= 1 - 2.2 * dt
        s.rotation = Math.atan2(p.vx, -p.vy) * 0.9
        const grow = Math.min(1, t * 8)
        const shrink = 1 - Math.pow(t, 1.4) * 0.8
        const wob = 1 + Math.sin(T * 11 + p.phase) * 0.07
        s.scale.set(p.size * shrink * wob, p.size * shrink * (1.15 + 0.5 * k))
        if (p.kind === 'base') {
          s.tint = this.skinTint(ramp(RC.baseRamp, t))
          s.alpha = Math.pow(1 - t, 1.2) * 0.09 * grow
        } else {
          s.tint = this.skinTint(core ? ramp(RC.coreRamp, t) : ramp(RC.flameRamp, t), t)
          s.alpha = Math.pow(1 - t, 0.9) * (core ? 0.24 : 0.19) * grow
        }
      } else if (p.kind === 'smoke') {
        p.vx += (Math.sin(T * 0.7 + p.phase) * 10 + wind * u * 3.2) * dt
        s.rotation += dt * 0.15
        const colored = this.look.smoke === 'on'
        s.tint = colored ? ramp(SMOKE_HUES, (T * 0.05 + p.phase / 6.28) % 1) : ramp(RC.smokeRamp, t)
        s.scale.set(p.size * (1 + t * 3.2) * (colored ? 1.35 : 1))
        s.blendMode = colored ? 'add' : 'normal'
        s.alpha = Math.sin(Math.PI * Math.pow(t, 0.7)) * (0.09 + 0.05 * k) * (colored ? 3.4 : 1)
      } else if (p.kind === 'ember') {
        p.vy += u * 0.8 * dt
        p.vx += (Math.sin(T * 2 + p.phase) * u * 0.25 + wind * u * 1.6) * dt
        const floor = by + u * 0.75
        if (s.y > floor) { s.y = floor; p.vy = 0; p.vx *= 0.9 }
        s.tint = this.skinTint(ramp([0xffb040, 0xff5a14, 0x601805], t))
        s.alpha = Math.sin(Math.PI * Math.min(1, t * 1.2)) * (0.55 + 0.45 * Math.sin(T * 9 + p.phase * 4))
        s.scale.set(p.size)
      } else {
        // spark: curved flight, wind-blown, drawn as a short streak along its velocity
        p.vx += (Math.sin(T * 3 + p.phase) * u * 0.9 + u * 0.1 + wind * u * 2.4) * dt
        p.vy += u * 0.1 * dt
        s.tint = this.look.sparks === 'on' ? ramp(GOLD_SPARK, t) : this.skinTint(ramp(RC.sparkRamp, t), t)
        const sp = Math.hypot(p.vx, p.vy)
        s.rotation = Math.atan2(p.vx, -p.vy)
        const gold = this.look.sparks === 'on'
        const sz = p.size * (1 - t * 0.6) * (gold ? 1.9 : 1)
        s.scale.set(sz * 0.7, sz * (1 + Math.min(2.2, sp / (u * 1.4))))
        s.alpha = Math.min(1, (1 - t) * (0.6 + 0.4 * Math.sin(T * 22 + p.phase * 5)) * (gold ? 1.6 : 1))
      }
    }
  }

  destroy() {
    window.clearTimeout(this.resizeTimer)
    this.clearFade()
    for (const c of this.cleanup) c()
    this.cleanup = []
    this.app.destroy(true, { children: true, texture: true })
  }
}
