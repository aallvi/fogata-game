export const ENERGY_CONFIG = {
  max: 15,
  gatherCost: 2,
  meditateCost: 1,
  /** energy per minute while meditating (replaces normal regen) */
  meditatePerMin: 1,
  /** energy per minute while meditating with the fire out */
  meditateUnlitPerMin: 0.5,
  /** energy per minute while the fire is lit and the screen is visible (2 every 10 min) */
  activePerMin: 0.2,
  /** energy per minute while the fire is lit but nobody is watching (1 every 30 min) */
  backgroundPerMin: 1 / 30,
  /** energy per minute with the fire out, so the player is never fully stuck (1 every 60 min) */
  idlePerMin: 1 / 60,
} as const
