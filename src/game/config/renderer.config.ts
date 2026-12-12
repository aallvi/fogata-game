/** Visual tuning for the Pixi renderer (not game balance). */

export const SCENE_IDS = ['forest', 'beach', 'hill'] as const
export type SceneId = (typeof SCENE_IDS)[number]
export const DEFAULT_SCENE: SceneId = 'forest'

export const RENDER_CONFIG = {
  flameRamp: [0xff9a2a, 0xff8a1f, 0xf0500c, 0xb02a06, 0x4a0e03],
  coreRamp: [0xffe9a0, 0xffc247, 0xff9a2a, 0xff6a14],
  /** extra hot blue-white base of the flame */
  baseRamp: [0xbfe0ff, 0xffe9b0, 0xff9a2a],
  sparkRamp: [0xffe08a, 0xff9a2e, 0xff4a12],
  smokeRamp: [0x8a6a58, 0x55616b, 0x3a4650],
  emit: {
    // flame body is a shader now (flameShader.ts); these soft tongues only add a little volume
    flame: [0, 0],
    core: [0, 0],
    base: [3, 8],
    smoke: [1.2, 3.5],
    spark: [1.5, 18],
    ember: [0.3, 3],
  },
  /** below this visual k the fire is "brasas": tiny flames, mostly glow */
  embersK: 0.2,
  /** above this visual k the fire is "intenso" */
  intenseK: 0.7,
  hand: {
    radius: 1.5, // x unit
    push: 1.6, // flame push per px/s of pointer speed
    swipeSpeed: 650, // px/s to count as a swipe over the fire
    pull: 2.2,
  },
  wind: {
    gustEveryMin: 6,
    gustEveryMax: 16,
    gustDuration: 3.5,
    gustStrength: 1,
    baseStrength: 0.18,
  },
  shootingStarEvery: [14, 34] as [number, number],
  heat: { maxScale: 7 },
  /** stone tones per scene: shadow, mid, light, highlight */
  stones: {
    forest: [0x1c1a17, 0x3a362f, 0x5a544a, 0x847c6c],
    beach: [0x1e2124, 0x3e4448, 0x60676b, 0x8e9496],
    hill: [0x1c1a1f, 0x3a3640, 0x5a5662, 0x86828c],
  } as Record<SceneId, [number, number, number, number]>,
}

/** Camera zoom: 1 = closest (default view), lower = farther away. */
export const ZOOM_MAX = 1
export const ZOOM_MIN = 0.4
