import { SWIPE } from '../config/gesture.config'
import { ENERGY_CONFIG as ENERGY } from '../config/energy.config'
import type { GameState } from '../../types/Game'

export type SwipeDir = 'up' | 'down' | 'left' | 'right'
export type VerticalDir = 'up' | 'down'
export type SwipeCfg = typeof SWIPE

/**
 * Classifies a finished drag. `dy > 0` = finger moved down, `dx > 0` = moved right.
 * The dominant axis decides; null if it is too short, too slow or too diagonal.
 */
export function classifySwipe(dx: number, dy: number, dt: number, cfg: SwipeCfg = SWIPE): SwipeDir | null {
  const adx = Math.abs(dx)
  const ady = Math.abs(dy)
  const main = Math.max(adx, ady)
  if (main === 0) return null
  const cross = Math.min(adx, ady)
  const angle = (Math.atan2(cross, main) * 180) / Math.PI
  if (angle > cfg.maxAngleDeg) return null
  const speed = main / Math.max(1, dt)
  const ok = main >= cfg.minDistance || (main >= cfg.minFlickDistance && speed >= cfg.minVelocity)
  if (!ok) return null
  if (ady >= adx) return dy > 0 ? 'down' : 'up'
  return dx > 0 ? 'right' : 'left'
}

export type SwipeAction = 'gather' | 'contemplate' | 'endContemplation'

/** Maps a swipe to an action given the current state (down = contemplate, up = gather; up while contemplating = leave). */
export function swipeAction(dir: VerticalDir, g: GameState): SwipeAction {
  if (dir === 'down') return 'contemplate'
  return g.contemplatingSince > 0 ? 'endContemplation' : 'gather'
}

/** Why the action can't run now (user-facing, Spanish), or null if it can. Mirrors the engine rules. */
export function blockReason(action: SwipeAction, g: GameState): string | null {
  if (action === 'endContemplation') return null
  if (g.contemplatingSince > 0) return 'Ya estás contemplando'
  const cost = action === 'gather' ? ENERGY.gatherCost : ENERGY.contemplateCost
  if (g.energy < cost) return 'Sin energía'
  return null
}
