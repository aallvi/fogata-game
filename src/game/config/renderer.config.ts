/** Visual tuning for the Pixi renderer (not game balance). */

export { SCENE_IDS, DEFAULT_SCENE, type SceneId } from './scenes.config'
import type { SceneId } from './scenes.config'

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
  /** stone tones per scene: shadow, mid, light, highlight */
  stones: {
    forest: [0x1c1a17, 0x3a362f, 0x5a544a, 0x847c6c],
    beach: [0x1e2124, 0x3e4448, 0x60676b, 0x8e9496],
    hill: [0x1c1a1f, 0x3a3640, 0x5a5662, 0x86828c],
    city: [0x1d1b1c, 0x3c3836, 0x5e5853, 0x8a837a],
    lake: [0x1a1d1c, 0x363c3a, 0x565e5a, 0x808884],
    wheat: [0x1e1a14, 0x3e3528, 0x625640, 0x8c7e62],
    pier: [0x181c20, 0x343c44, 0x525c66, 0x7c8892],
    dunes: [0x24170e, 0x4a3220, 0x6e4e34, 0x9a7454],
    snowwood: [0x1a1e26, 0x3a404c, 0x646c7a, 0xc8d2e0],
    rooftop: [0x1c1c1e, 0x3a3a3c, 0x5c5c5e, 0x88888a],
    cave: [0x161210, 0x2e2620, 0x4a3e34, 0x6e6052],
    mistwood: [0x141a14, 0x2c3a2a, 0x4a5c44, 0x6e8064],
    island: [0x161618, 0x2e2e32, 0x4c4a4e, 0x7a7672],
    tundra: [0x1a1e26, 0x383e4a, 0x5a6272, 0xb8c4d4],
    station: [0x1a1816, 0x363230, 0x56504a, 0x7e7670],
    saltflat: [0x26262c, 0x4a4a52, 0x76767e, 0xb0b0b8],
    volcano: [0x120c0c, 0x2a1e1c, 0x44302c, 0x6a4a40],
    ruins: [0x22201e, 0x46423e, 0x6e6a64, 0xa09a90],
    fungi: [0x1a1420, 0x342a3e, 0x544660, 0x7c6a8a],
    summit: [0x1a1a20, 0x383a42, 0x5c5e68, 0x8a8c96],
  } satisfies Record<SceneId, [number, number, number, number]> as Record<SceneId, [number, number, number, number]>,
}

/** Cross-fade duration (ms) when the scene changes. */
export const SCENE_FADE_MS = 300

/** Camera zoom: 1 = closest (default view), lower = farther away. */
export const ZOOM_MAX = 1
export const ZOOM_MIN = 0.4
/** Starting zoom for new players (no saved choice). */
export const ZOOM_DEFAULT = 0.8
