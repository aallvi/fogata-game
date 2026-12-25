import type { GameState } from '../../types/Game'
import { ENERGY_CONFIG } from '../config/energy.config'
import { HINTS, LOW_ENERGY, TUTORIAL_ORDER, type HintId, type TutorialStep } from '../config/tutorial.config'
import { maxEnergy } from './Experience'
import { isOverheat } from './GameEngine'
import { emberBalance } from './Shop'

export interface TutorialState {
  /** current guided step; null = finished or skipped */
  step: TutorialStep | null
  /** one-time tips already dismissed */
  seen: HintId[]
}

/** Nothing has been done in this save yet. */
export const isNewGame = (g: GameState): boolean =>
  g.level === 1 && g.experience === 0 && g.fire.totalBurnSeconds === 0 && !g.fire.isBurning

/** New players get the tutorial; saves with progress get neither the tutorial nor the tips. */
export const createTutorial = (g: GameState): TutorialState =>
  isNewGame(g) ? { step: 'ignite', seen: [] } : { step: null, seen: HINTS.map((h) => h.id) }

/** Tolerant parse of the stored progress. */
export function parseTutorial(d: unknown, g: GameState): TutorialState {
  if (!d || typeof d !== 'object') return createTutorial(g)
  const { step, seen } = d as { step?: unknown; seen?: unknown }
  return {
    step: TUTORIAL_ORDER.find((s) => s === step) ?? null,
    seen: Array.isArray(seen) ? HINTS.map((h) => h.id).filter((id) => seen.includes(id)) : [],
  }
}

export const nextStep = (step: TutorialStep): TutorialStep | null => TUTORIAL_ORDER[TUTORIAL_ORDER.indexOf(step) + 1] ?? null

/** Step after the game went from `prev` to `g`: advances when the player did what the step asks. */
export function advanceTutorial(step: TutorialStep, prev: GameState, g: GameState): TutorialStep {
  switch (step) {
    case 'ignite':
      return g.fire.isBurning ? 'feed' : step
    case 'feed':
      if (!g.fire.isBurning) return 'ignite' // it went out before being fed
      return prev.fire.isBurning && g.fire.fuelSeconds > prev.fire.fuelSeconds ? 'gather' : step
    case 'gather':
      return prev.gatherEndsAt > 0 && g.gatherEndsAt === 0 ? 'end' : step
    case 'end':
      return step
  }
}

const relevant: Record<HintId, (g: GameState) => boolean> = {
  burn: (g) => (g.inventory.branches > 0 && isOverheat(g, 'branches')) || (g.inventory.logs > 0 && isOverheat(g, 'logs')),
  contemplate: (g) => g.fire.isBurning && g.energy >= ENERGY_CONFIG.contemplateCost && g.energy < maxEnergy(g.level) * LOW_ENERGY,
  scenes: (g) => g.level >= 2,
  shop: (g) => emberBalance(g) > 0,
}

/** First unseen tip that matters right now. */
export const nextHint = (g: GameState, seen: readonly HintId[]): HintId | null =>
  HINTS.find((h) => !seen.includes(h.id) && relevant[h.id](g))?.id ?? null
