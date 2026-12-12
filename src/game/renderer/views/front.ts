import { drawBranch, drawLog } from '../props'
import { stoneRing } from './common'
import type { ViewDef } from './types'

/** Side-on, slightly low camera: the original look. */
export const frontView: ViewDef = {
  id: 'front',
  label: 'Frontal',
  baseY: [0.64, 0.66],
  unitK: 1,
  squash: 1,
  ring: 0.31,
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
    drawBranch(back, cx + u * 0.25, by - u * 0.3, u * 0.95, u * 0.06, -2.5, soft, warm)
    drawBranch(front, cx - u * 0.55, by + u * 0.42, u * 0.9, u * 0.06, 0.35, soft, warm)
    drawBranch(front, cx + u * 0.6, by + u * 0.4, u * 0.8, u * 0.055, -0.3, soft, warm)
    return { pet: { x: cx - u * 1.55, y: by + u * 0.55, size: u * 0.8, face: 1 } }
  },
}
