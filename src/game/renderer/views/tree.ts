import { Container } from 'pixi.js'
import type { SceneId } from '../../config/renderer.config'
import { drawBranch, drawLog } from '../props'
import { stoneRing } from './common'
import { paintCanopy, paintFronds, paintTrunk } from './paint'
import type { ViewDef } from './types'

/** Trunk that frames the shot on the left, drawn into the backdrop so the fire lights it. */
function drawTreeBackdrop(ctx: Parameters<NonNullable<ViewDef['drawBackdrop']>>[0], scene: Parameters<NonNullable<ViewDef['drawBackdrop']>>[1], id: SceneId) {
  const c = scene.drawBackdrop(ctx)
  const g = c.getContext('2d')!
  g.save()
  g.scale(ctx.dpr, ctx.dpr)
  const { u, cx, baseY: by } = ctx
  const x = cx - u * 2.5
  const base = by + u * 0.62
  if (id === 'forest') {
    paintTrunk(g, { x, y0: base, y1: -u, w: u * 1.3, kind: 'pine', light: 1, seed: 21, lean: u * 0.12 })
    paintCanopy(g, x + u * 0.5, u * 0.1, u * 2.4, 5, ['#041208', '#0c3a1c', 'rgba(120,200,120,0.5)'])
  } else if (id === 'beach') {
    const top = by - u * 5.6
    paintTrunk(g, { x, y0: base, y1: top, w: u * 0.62, kind: 'palm', light: 1, seed: 8, lean: u * 1.5 })
    paintFronds(g, x + u * 1.5, top, u * 2.1, 3, ['#06160f', '#0e3a26'])
  } else {
    paintTrunk(g, { x, y0: base, y1: by - u * 5.4, w: u * 0.95, kind: 'dead', light: 1, seed: 33, lean: u * 0.35 })
  }
  g.restore()
  return c
}

/** Side-on with a big trunk to one side and a fallen log to sit on: room for a companion between them. */
export const treeView: ViewDef = {
  id: 'tree',
  label: 'Árbol',
  baseY: [0.62, 0.66],
  unitK: 1.06,
  squash: 1,
  ring: 0.31,
  drawBackdrop: drawTreeBackdrop,
  layoutProps(env) {
    const { u, cx, baseY: by } = env.ctx
    const { back, front, soft, warm } = env
    stoneRing(env, { rx: 1.4, ry: 0.44, oy: 0.22, n: 13 })
    drawLog(back, cx - u * 0.4, by - u * 0.4, u * 1.4, u * 0.26, -1.0, soft, warm)
    drawLog(back, cx + u * 0.4, by - u * 0.42, u * 1.35, u * 0.25, -2.14, soft, warm)
    drawLog(back, cx, by - u * 0.5, u * 1.3, u * 0.23, -1.57 + 0.05, soft, warm)
    drawLog(front, cx - u * 0.15, by + u * 0.3, u * 1.8, u * 0.32, 0.1, soft, warm)
    drawLog(front, cx + u * 0.2, by + u * 0.22, u * 1.7, u * 0.3, -0.13, soft, warm)
    drawBranch(back, cx - u * 0.1, by - u * 0.35, u * 1.1, u * 0.07, -0.55, soft, warm)
    drawBranch(front, cx + u * 0.6, by + u * 0.4, u * 0.8, u * 0.055, -0.3, soft, warm)
    // fallen log to sit on, near the camera
    const seat = new Container()
    front.addChild(seat)
    drawLog(seat, cx + u * 1.0, by + u * 1.12, u * 2.4, u * 0.5, -0.05, soft, warm)
    drawBranch(seat, cx + u * 1.9, by + u * 1.5, u * 0.9, u * 0.06, 0.25, soft, warm)
    return {
      pet: { x: cx - u * 1.5, y: by + u * 0.85, size: u * 0.85, face: 1 },
      seat: { x: cx + u * 1.0, y: by + u * 0.95, size: u * 0.5, face: -1 },
    }
  },
}

