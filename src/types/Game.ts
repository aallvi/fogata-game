import type { FireState } from './Fire'
import type { Inventory } from './Inventory'

export interface Rewards {
  /** lit seconds accumulated towards passive rewards */
  passive: { branch: number; log: number }
  /** lit-while-visible seconds accumulated towards watch rewards */
  watch: { branch: number; log: number }
}

export interface GameState {
  level: number
  experience: number
  inventory: Inventory
  fire: FireState
  rewards: Rewards
  /** timestamp (ms) when the current gathering ends; 0 = not gathering */
  gatherEndsAt: number
  /** 0..ENERGY_CONFIG.max, spent by actions */
  energy: number
  /** timestamp (ms) when the current meditation started; 0 = not meditating (not persisted) */
  meditatingSince: number
  /** energy right after paying the meditation cost */
  meditationStartEnergy: number
  /** timestamp (ms) up to which loss-event rolls have been applied */
  lastEventAt: number
}

export interface MeditationResult {
  seconds: number
  gained: number
}

export interface GatherResult {
  branches: number
  logs: number
}
