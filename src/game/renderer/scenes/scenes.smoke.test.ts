import { Container, Texture } from 'pixi.js'
import { describe, expect, it, vi } from 'vitest'
import { SCENE_IDS } from '../../config/scenes.config'
import { RENDER_CONFIG } from '../../config/renderer.config'
import type { Env, SceneCtx } from './types'

/**
 * Smoke test: builds every scene's ambience and runs it for ~10 simulated minutes
 * (every rare event fires many times), checking nothing throws or goes NaN.
 * Backdrops (2D canvas) are not drawn here: node has no canvas.
 */

// Pixi Text needs a canvas; scenes only use it for decoration, so stub it out.
vi.mock('pixi.js', async (orig) => {
  const m = await orig<typeof import('pixi.js')>()
  class FakeText extends m.Container {
    anchor = { set() {} }
    constructor() { super() }
  }
  return { ...m, Text: FakeText }
})

const { SCENES } = await import('./index')

const ctx: SceneCtx = { w: 412, h: 740, dpr: 1, u: 79, baseY: 474, cx: 206 }
const tex = { soft: Texture.WHITE, smoke: Texture.WHITE, streak: Texture.WHITE }

function finiteTree(c: Container): boolean {
  if (!Number.isFinite(c.x) || !Number.isFinite(c.y) || !Number.isFinite(c.alpha) || !Number.isFinite(c.rotation)) return false
  return c.children.every((ch) => finiteTree(ch as Container))
}

describe('scenes', () => {
  it('every scene id has a definition and stone palette', () => {
    for (const id of SCENE_IDS) {
      expect(SCENES[id]?.id).toBe(id)
      expect(RENDER_CONFIG.stones[id]).toHaveLength(4)
    }
  })

  it.each(SCENE_IDS)('%s ambience runs 10 minutes without errors', (id) => {
    const back = new Container()
    const front = new Container()
    const amb = SCENES[id].createAmbient(ctx, { back, front }, tex)
    const dt = 1 / 20
    for (let i = 0; i < 20 * 600; i++) {
      const T = i * dt
      const env: Env = { T, dt, k: 0.5 + 0.5 * Math.sin(T * 0.01), flick: 1, wind: Math.sin(T * 0.3), lit: true }
      amb.update(env)
    }
    expect(finiteTree(back)).toBe(true)
    expect(finiteTree(front)).toBe(true)
  })
})
