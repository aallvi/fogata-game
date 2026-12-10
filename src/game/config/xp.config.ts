export const XP_CONFIG = {
  /** xp needed to go from level L to L+1 = baseXp * L */
  baseXp: 200,
  /** xp per minute while the fire is lit and the screen is visible */
  watchPerMin: 2,
  /** xp per minute while the fire is lit but nobody is watching (also offline) */
  passivePerMin: 0.2,
  ignite: 5,
  log: 5,
  branch: 2,
  cardboard: 1,
  gather: 3,
  /** while contemplating with full energy and the fire lit: `contemplateXp` per `contemplateXpEverySeconds` of lit fire */
  contemplateXp: 1,
  contemplateXpEverySeconds: 30,
  /** granted for every level gained */
  levelUp: {
    energyMaxPerLevel: 2,
    /** absolute cap of max energy; levels keep going past it */
    energyMaxCap: 150,
    branches: 10,
    logs: 5,
    cardboard: 5,
  },
} as const
