import type { Container, Texture } from 'pixi.js'
import type { SceneId } from '../../config/renderer.config'

export interface SceneCtx {
  w: number
  h: number
  dpr: number
  /** base size unit (fire scale) */
  u: number
  baseY: number
  cx: number
  /** vertical foreshortening of the fire (1 = side-on, <1 = seen from above) */
  squash: number
  /** ry/rx of things lying on the ground around the fire (light pools, stone ring) */
  ring: number
}

export interface Tex {
  soft: Texture
  smoke: Texture
  streak: Texture
}

/** Per-frame environment shared with scene ambience. */
export interface Env {
  T: number
  dt: number
  /** fire visual intensity 0..1.25 */
  k: number
  flick: number
  /** signed wind -1..1 (gusts included) */
  wind: number
  lit: boolean
}

export interface Ambient {
  update(env: Env): void
}

export interface AmbientLayers {
  /** above the backdrop, below the fire world */
  back: Container
  /** above the fire world (mist, fireflies) */
  front: Container
}

export interface SceneDef {
  id: SceneId
  label: string
  drawBackdrop(ctx: SceneCtx): HTMLCanvasElement
  createAmbient(ctx: SceneCtx, layers: AmbientLayers, tex: Tex): Ambient
}
