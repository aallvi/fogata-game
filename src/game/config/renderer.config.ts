/** Visual tuning for the Pixi renderer (not game balance). */

export const SCENE_IDS = ['forest', 'beach', 'hill', 'city', 'snow', 'desert', 'lake', 'volcano'] as const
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
  /** city scene traffic: speeds in u/s, gap = seconds between spawns per lane */
  traffic: {
    speed: { car: [0.9, 1.4], bus: [0.55, 0.75], truck: [0.5, 0.7] } as Record<'car' | 'bus' | 'truck', [number, number]>,
    mix: { car: 0.68, bus: 0.14, truck: 0.18 },
    gap: [1.2, 6] as [number, number],
    /** min bumper distance (u) before a vehicle slows behind another */
    follow: 0.25,
    /** tiny light dots on the far highway */
    farLights: 14,
  },
  /** snow scene (deep in the Andes) */
  snow: {
    snowflakes: 55,
    /** puffs in each wind plume blowing off the summits */
    plume: 12,
    /** seconds a plume puff lives */
    plumeLife: [7, 12] as [number, number],
    /** moonlight sparkles on the snow near the camp */
    glints: 18,
  },
  /** desert scene (high desert, observatories) */
  desert: {
    /** seconds between laser guide star sessions */
    laserEvery: [70, 160] as [number, number],
    /** seconds a laser session lasts */
    laserFor: 26,
  },
  /** southern lake scene (aurora australis) */
  lake: {
    /** vertical rays making up the aurora curtain */
    rays: 46,
    /** peak alpha of a ray */
    alpha: 0.38,
    /** time scale of the aurora motion */
    speed: 0.35,
  },
  /** volcano scene (araucaria forest, active crater) */
  volcano: {
    /** steam puffs in the crater plume */
    plume: 14,
    plumeLife: [9, 15] as [number, number],
    /** sparks thrown in each small eruption */
    sparks: 10,
    /** seconds between small eruptions */
    burstEvery: [25, 70] as [number, number],
  },
  /** stone tones per scene: shadow, mid, light, highlight */
  stones: {
    forest: [0x1c1a17, 0x3a362f, 0x5a544a, 0x847c6c],
    beach: [0x1e2124, 0x3e4448, 0x60676b, 0x8e9496],
    hill: [0x1c1a1f, 0x3a3640, 0x5a5662, 0x86828c],
    city: [0x1d1b1c, 0x3c3836, 0x5e5853, 0x8a837a],
    snow: [0x1e2228, 0x3c434c, 0x5e6670, 0x9aa4b0],
    desert: [0x221c18, 0x44382e, 0x6a5848, 0x9a8470],
    lake: [0x191c1e, 0x363c40, 0x565e62, 0x88908e],
    volcano: [0x1a1818, 0x363232, 0x55504e, 0x847c78],
  } as Record<SceneId, [number, number, number, number]>,
}

/** Camera zoom: 1 = closest (default view), lower = farther away. */
export const ZOOM_MAX = 1
export const ZOOM_MIN = 0.4
