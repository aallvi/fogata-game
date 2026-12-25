import type { GameState } from '../../types/Game'
import type { HistoryEntry } from '../../types/History'
import { createGame, tickGame } from '../../game/engine/GameEngine'
import { maxEnergy } from '../../game/engine/Experience'
import { parseShop } from '../../game/engine/Shop'

const KEY = 'ember:save:v1'

const num = (v: unknown, d: number) => (typeof v === 'number' && Number.isFinite(v) ? v : d)

/** Persisted part of the state (same shape in localStorage and in the cloud). */
export function serializeGame(g: GameState) {
  const { level, experience, inventory, fire, rewards, gatherEndsAt, lastEventAt, energy, shop } = g
  return { level, experience, inventory, fire, rewards, gatherEndsAt, lastEventAt, energy, shop }
}

export function saveGame(g: GameState): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(serializeGame(g)))
  } catch {
    // storage full/unavailable: ignore
  }
}

/** Loads save (tolerant to missing fields) and advances the fire to `now`. */
export function loadGame(now: number): GameState {
  try {
    const raw = localStorage.getItem(KEY)
    return raw ? parseGame(JSON.parse(raw), now) : createGame(now)
  } catch {
    return createGame(now)
  }
}

/** Tolerant parse of a save (local or cloud), advanced to `now`. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function parseGame(d: any, now: number): GameState {
  const fresh = createGame(now)
  try {
    const inv = d.inventory ?? {}
    const f = d.fire ?? {}
    const g: GameState = {
      level: Math.max(1, Math.floor(num(d.level, fresh.level))),
      experience: Math.max(0, num(d.experience, fresh.experience)),
      inventory: {
        logs: num(inv.logs, fresh.inventory.logs),
        branches: num(inv.branches, fresh.inventory.branches),
        stones: num(inv.stones, fresh.inventory.stones),
        cardboard: num(inv.cardboard, fresh.inventory.cardboard),
      },
      fire: {
        intensity: num(f.intensity, 0),
        fuelSeconds: num(f.fuelSeconds, 0),
        isBurning: f.isBurning === true,
        // never in the future (clock of another device ahead), or the fire would freeze
        lastUpdated: Math.min(now, num(f.lastUpdated, now)),
        boostUntil: num(f.boostUntil, 0),
        burnSeconds: num(f.burnSeconds, 0),
        totalBurnSeconds: num(f.totalBurnSeconds, 0),
        bestBurnSeconds: Math.max(num(f.bestBurnSeconds, 0), num(f.burnSeconds, 0)),
      },
      rewards: {
        passive: { branch: num(d.rewards?.passive?.branch, 0), log: num(d.rewards?.passive?.log, 0) },
        watch: { branch: num(d.rewards?.watch?.branch, 0), log: num(d.rewards?.watch?.log, 0) },
      },
      gatherEndsAt: num(d.gatherEndsAt, 0),
      lastEventAt: num(d.lastEventAt, now),
      energy: 0,
      contemplatingSince: 0,
      contemplationStartEnergy: 0,
      contemplationXp: 0,
      contemplationXpAcc: 0,
      shop: parseShop(d.shop),
    }
    g.energy = Math.min(maxEnergy(g.level), Math.max(0, num(d.energy, maxEnergy(g.level))))
    return tickGame(g, now) // applies offline time
  } catch {
    return fresh
  }
}

export function clearSave(): void {
  localStorage.removeItem(KEY)
}

const HISTORY_KEY = 'ember:history:v1'

export function saveHistory(h: HistoryEntry[]): void {
  try {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(h))
  } catch {
    // ignore
  }
}

export function loadHistory(): HistoryEntry[] {
  try {
    return parseHistory(JSON.parse(localStorage.getItem(HISTORY_KEY) ?? '[]'))
  } catch {
    return []
  }
}

export function parseHistory(d: unknown): HistoryEntry[] {
  if (!Array.isArray(d)) return []
  return d.filter(
    (e): e is HistoryEntry =>
      e && Number.isFinite(e.id) && Number.isFinite(e.at) && typeof e.text === 'string' && typeof e.kind === 'string',
  )
}
