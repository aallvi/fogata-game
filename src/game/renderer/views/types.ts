import type { Container, Texture } from 'pixi.js'
import type { SceneId, ViewId } from '../../config/renderer.config'
import type { Warm } from '../props'
import type { Ambient, AmbientLayers, SceneCtx, SceneDef, Tex } from '../scenes/types'

/** A spot in screen px where something can live later (a dog sitting by the fire...). */
export interface Anchor {
  x: number
  y: number
  /** rough size of a small animal sitting there, px */
  size: number
  /** 1 = looks right, -1 = looks left (towards the fire) */
  face: 1 | -1
}
export interface Anchors {
  pet?: Anchor
  seat?: Anchor
}

export interface PropEnv {
  ctx: SceneCtx
  sceneId: SceneId
  /** behind the flames (far half of the ring) */
  back: Container
  /** in front of the flames */
  front: Container
  soft: Texture
  warm: Warm[]
  stone: [number, number]
}

/**
 * A "plano": how the same scene is framed. Owns the camera tilt, the fire placement, what lies
 * on the ground around the fire and (optionally) its own backdrop.
 */
export interface ViewDef {
  id: ViewId
  label: string
  /** fire base y as a fraction of screen height: [portrait, landscape] */
  baseY: [number, number]
  /** multiplier on the base size unit */
  unitK: number
  /** vertical foreshortening of flames/smoke (1 = side-on) */
  squash: number
  /** ry/rx of ground-level things (stone ring, light pools) */
  ring: number
  drawBackdrop?(ctx: SceneCtx, scene: SceneDef, id: SceneId): HTMLCanvasElement
  /** logs, stones, seats... returns spots for future companions */
  layoutProps(env: PropEnv): Anchors
  /** replaces the scene's own ambience (needed when there is no sky) */
  createAmbient?(ctx: SceneCtx, layers: AmbientLayers, tex: Tex, id: SceneId): Ambient
}
