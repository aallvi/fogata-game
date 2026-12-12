import { Container } from 'pixi.js'
import { drawBranch, drawLog } from '../props'
import { createDrifters, createFireflies, combine } from '../scenes/common'
import { drawAerialGround } from './aerialGround'
import { stoneRing } from './common'
import type { ViewDef } from './types'

const KY = 0.72 // foreshortening of things lying on the ground

/** High 3/4 camera: the fire from above with the ground around it, a tree and a log to sit on. */
export const aerialView: ViewDef = {
  id: 'aerial',
  label: 'Aérea',
  baseY: [0.56, 0.54],
  unitK: 0.98,
  squash: 0.8,
  ring: 0.78,
  drawBackdrop: (ctx, _scene, id) => drawAerialGround(ctx, id),
  layoutProps(env) {
    const { u, cx, baseY: by } = env.ctx
    const { back, front, soft, warm } = env
    stoneRing(env, { rx: 1.62, ry: 1.2, oy: 0.1, n: 16, size: 1.05 })

    // everything lying on the ground is drawn in a squashed container -> reads as seen from above at an angle
    const mk = (parent: Container) => {
      const c = new Container()
      c.scale.y = KY
      parent.addChild(c)
      return c
    }
    const gb = mk(back)
    const gf = mk(front)
    const pile = { x: cx, y: (by + u * 0.12) / KY }
    const spoke = (c: Container, ang: number, len: number, th: number, off: number) =>
      drawLog(c, pile.x + Math.cos(ang) * len * off, pile.y + Math.sin(ang) * len * off, len, th, ang, soft, warm)
    // logs radiating from the middle like spokes
    spoke(gb, -2.25, u * 1.55, u * 0.27, 0.36)
    spoke(gb, -0.85, u * 1.5, u * 0.26, 0.36)
    spoke(gb, 3.3, u * 1.35, u * 0.25, 0.38)
    spoke(gf, 0.25, u * 1.6, u * 0.28, 0.4)
    spoke(gf, 2.35, u * 1.5, u * 0.27, 0.36)
    spoke(gf, 1.35, u * 1.35, u * 0.25, 0.4)
    drawBranch(gb, pile.x + u * 0.5, pile.y - u * 0.6, u * 0.9, u * 0.06, -0.7, soft, warm)
    drawBranch(gf, pile.x - u * 0.7, pile.y + u * 0.5, u * 0.85, u * 0.055, 0.5, soft, warm)

    // the log to sit on
    const seat = mk(front)
    drawLog(seat, cx - u * 1.7, (by + u * 2.15) / KY, u * 2.7, u * 0.55, -0.12, soft, warm)
    return {
      pet: { x: cx + u * 1.15, y: by + u * 1.55, size: u * 0.8, face: -1 },
      seat: { x: cx - u * 1.7, y: by + u * 2.05, size: u * 0.5, face: 1 },
    }
  },
  createAmbient(ctx, layers, tex, id) {
    const mist = new Container()
    layers.back.addChild(mist)
    const parts = [
      createDrifters(ctx, mist, tex, 3, { tint: id === 'beach' ? 0xbfe6ff : 0x9fd0c0, alpha: 0.05, yFrom: ctx.baseY - ctx.u * 2.5, yStep: ctx.u * 1.6, wU: 7, hU: 1.6, speed: [3, 8] }),
    ]
    if (id !== 'beach') parts.push(createFireflies(ctx, layers.front, tex, 14, -3, 3, id === 'hill' ? 0xffd98a : 0xd4ff7a))
    return combine(...parts)
  },
}
