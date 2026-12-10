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
  /** timestamp (ms) when the current contemplation started; 0 = not contemplating (not persisted) */
  contemplatingSince: number
  /** energy right after paying the contemplation cost */
  contemplationStartEnergy: number
  /** xp gained during the current contemplation (energy at max, fire lit) */
  contemplationXp: number
  /** lit seconds at max energy accumulated towards the next contemplation xp */
  contemplationXpAcc: number
  /** timestamp (ms) up to which loss-event rolls have been applied */
  lastEventAt: number
}

export interface ContemplationResult {
  seconds: number
  gained: number
  xp: number
}

export interface GatherResult {
  branches: number
  logs: number
}
