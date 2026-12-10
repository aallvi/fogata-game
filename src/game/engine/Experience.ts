import type { GameState } from '../../types/Game'
import { XP_CONFIG as X } from '../config/xp.config'
import { ENERGY_CONFIG } from '../config/energy.config'

/** xp needed to go from `level` to `level + 1` */
export const xpToNext = (level: number): number => X.baseXp * Math.max(1, level)

/** Max energy at `level`: base + per-level bonus, capped. */
export const maxEnergy = (level: number): number =>
  Math.min(X.levelUp.energyMaxCap, ENERGY_CONFIG.max + X.levelUp.energyMaxPerLevel * (Math.max(1, level) - 1))

/** Adds xp, resolving any number of level-ups (each grants items + energy). */
export function addExperience(g: GameState, amount: number): GameState {
  if (amount <= 0) return g
  let { level, experience, energy } = g
  let { branches, logs, cardboard } = g.inventory
  experience += amount
  while (experience >= xpToNext(level)) {
    experience -= xpToNext(level)
    level += 1
    branches += X.levelUp.branches
    logs += X.levelUp.logs
    cardboard += X.levelUp.cardboard
    energy = Math.min(maxEnergy(level), energy + X.levelUp.energyMaxPerLevel)
  }
  if (level === g.level) return { ...g, experience }
  return { ...g, level, experience, energy, inventory: { ...g.inventory, branches, logs, cardboard } }
}
