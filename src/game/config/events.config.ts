/** Inclusive [min, max] range of items lost. [0, 0] = none of that item. */
export type LossRange = readonly [number, number]

export interface LossEvent {
  id: string
  /** Relative chance of being picked among all events. */
  weight: number
  /** `{items}` is replaced with the lost items (e.g. "2 ramas"). */
  text: string
  loss: { branches: LossRange; logs: LossRange }
}

export const LOSS_EVENTS: readonly LossEvent[] = [
  { id: 'fox', weight: 30, text: 'Un zorro se llevó {items}', loss: { branches: [1, 2], logs: [0, 0] } },
  { id: 'strange', weight: 15, text: 'Una criatura extraña pasó y se llevó {items}', loss: { branches: [0, 0], logs: [1, 1] } },
  { id: 'wind', weight: 25, text: 'Una ráfaga de viento esparció {items} por el bosque', loss: { branches: [1, 3], logs: [0, 0] } },
  { id: 'raccoon', weight: 10, text: 'Un mapache revolvió tus provisiones y se llevó {items}', loss: { branches: [1, 1], logs: [1, 1] } },
  { id: 'rain', weight: 20, text: 'Un chaparrón mojó {items}, ya no sirven para el fuego', loss: { branches: [0, 0], logs: [1, 2] } },
]

export const EVENT_CONFIG = {
  /** A roll happens every this many hours of real time (fire lit or not). */
  intervalHours: 0.5,
  /** Chance that a loss event happens on each roll. */
  chance: 0.4,
  /** Multiplier on `chance` while the player is watching the fire. */
  watchingChanceFactor: 1 / 3,
  /** Max rolls applied at once after a long absence. */
  maxRollsPerTick: 28,
} as const
