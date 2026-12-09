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
}

export interface GatherResult {
  branches: number
  logs: number
}
