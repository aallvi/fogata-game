import { SWIPE } from '../config/gesture.config'
import { ENERGY_CONFIG as ENERGY } from '../config/energy.config'
import type { GameState } from '../../types/Game'

export type SwipeDir = 'up' | 'down'
export type SwipeCfg = typeof SWIPE

/** Classifies a finished drag. `dy > 0` = finger moved down. Null if not a vertical swipe. */
export function classifySwipe(dx: number, dy: number, dt: number, cfg: SwipeCfg = SWIPE): SwipeDir | null {
  const ady = Math.abs(dy)
  if (ady === 0) return null
  const angle = (Math.atan2(Math.abs(dx), ady) * 180) / Math.PI
  if (angle > cfg.maxAngleDeg) return null
  const speed = ady / Math.max(1, dt)
  const ok = ady >= cfg.minDistance || (ady >= cfg.minFlickDistance && speed >= cfg.minVelocity)
  if (!ok) return null
  return dy > 0 ? 'down' : 'up'
}

export type SwipeAction = 'gather' | 'contemplate' | 'endContemplation'

/** Maps a swipe to an action given the current state (down = contemplate, up = gather; up while contemplating = leave). */
export function swipeAction(dir: SwipeDir, g: GameState): SwipeAction {
  if (dir === 'down') return 'contemplate'
  return g.contemplatingSince > 0 ? 'endContemplation' : 'gather'
}

/** Why the action can't run now (user-facing, Spanish), or null if it can. Mirrors the engine rules. */
export function blockReason(action: SwipeAction, g: GameState): string | null {
  if (action === 'endContemplation') return null
  if (g.gatherEndsAt > 0) return 'Ya estás recolectando'
  if (g.contemplatingSince > 0) return 'Ya estás contemplando'
  const cost = action === 'gather' ? ENERGY.gatherCost : ENERGY.contemplateCost
  if (g.energy < cost) return 'Sin energía'
  return null
}
