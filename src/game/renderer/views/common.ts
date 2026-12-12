import { drawStone } from '../props'
import { rand } from '../util'
import type { PropEnv } from './types'

/** Ring of stones around the fire; `ry/rx` is the ground ellipse (flat from the side, round from above). */
export function stoneRing(env: PropEnv, o: { rx: number; ry: number; oy: number; n: number; size?: number; skip?: (ang: number) => boolean }) {
  const { u, cx, baseY: by } = env.ctx
  for (let i = 0; i < o.n; i++) {
    const ang = (i / o.n) * Math.PI * 2 + 0.2
    if (o.skip?.(ang)) continue
    const x = cx + Math.cos(ang) * u * o.rx
    const y = by + u * o.oy + Math.sin(ang) * u * o.ry
    const sz = rand(0.65, 1.3) * (o.size ?? 1)
    const asp = rand(0.6, 0.95)
    drawStone(
      Math.sin(ang) < 0 ? env.back : env.front,
      x + rand(-u * 0.08, u * 0.08), y + rand(-u * 0.04, u * 0.04),
      u * 0.24 * sz, u * 0.17 * sz * asp, Math.random(), env.soft, env.warm, env.stone,
    )
  }
}
