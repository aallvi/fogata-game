import type { GameState } from '../../types/Game'
import { EVENT_CONFIG as E, LOSS_EVENTS, type LossEvent, type LossRange } from '../config/events.config'
import { describeItems } from './History'

export interface LossLogEntry {
  /** timestamp (ms) of the roll that caused it */
  at: number
  text: string
}

const rollRange = ([min, max]: LossRange, rng: () => number) => min + Math.floor(rng() * (max - min + 1))

function pickEvent(rng: () => number): LossEvent {
  const total = LOSS_EVENTS.reduce((sum, e) => sum + e.weight, 0)
  let r = rng() * total
  for (const e of LOSS_EVENTS) {
    r -= e.weight
    if (r < 0) return e
  }
  return LOSS_EVENTS[LOSS_EVENTS.length - 1]
}

/**
 * Rolls every elapsed interval since `lastEventAt` (real time, fire lit or not).
 * Each roll has `E.chance` to take items from the inventory (never below 0).
 */
export function rollLossEvents(
  g: GameState,
  now: number,
  rng: () => number = Math.random,
  watching = false,
): { game: GameState; entries: LossLogEntry[] } {
  const interval = E.intervalHours * 3600 * 1000
  const due = Math.floor((now - g.lastEventAt) / interval)
  if (due <= 0) return { game: g, entries: [] }
  const rolls = Math.min(due, E.maxRollsPerTick)
  // a backlog (due > 1) means the player was away: only a live single roll counts as watched
  const chance = watching && due === 1 ? E.chance * E.watchingChanceFactor : E.chance
  let { branches, logs } = g.inventory
  const entries: LossLogEntry[] = []
  for (let i = 1; i <= rolls; i++) {
    if (rng() >= chance) continue
    const ev = pickEvent(rng)
    const lostB = Math.min(branches, rollRange(ev.loss.branches, rng))
    const lostL = Math.min(logs, rollRange(ev.loss.logs, rng))
    if (lostB + lostL === 0) continue
    branches -= lostB
    logs -= lostL
    const items = describeItems(lostB, lostL, false) ?? ''
    entries.push({ at: g.lastEventAt + (due - rolls + i) * interval, text: ev.text.replace('{items}', items) })
  }
  return {
    game: { ...g, inventory: { ...g.inventory, branches, logs }, lastEventAt: g.lastEventAt + due * interval },
    entries,
  }
}
