export const FIRE_CONFIG = {
  logFuelSeconds: 1800,
  branchFuelSeconds: 300,
  /** random fuel per item [min, max] seconds */
  logFuelRange: [1200, 2400],
  branchFuelRange: [240, 360],
  cardboardBoostMs: 15000,
  cardboardBoostIntensity: 60,
  cardboardFuelSeconds: 45,
  logIntensity: 25,
  branchIntensity: 8,
  blowIntensity: 15,
  igniteIntensity: 20,
  /** 0.02/s = 1.2 %/min: 100 → floor in ~75 min */
  intensityDecayPerSecond: 0.02,
  /** while fuel remains, intensity never drops below this (embers); fire only dies without fuel */
  minBurningIntensity: 10,
  stonesToIgnite: 2,
  branchesToIgnite: 1,
  /** max fuel the player can control at level 1 (seconds) */
  baseMaxFuelSeconds: 2 * 3600,
  /** multiplier per level on the max fuel */
  maxFuelGrowthPerLevel: 1.25,
  /** absolute ceiling of the max fuel (seconds) */
  maxFuelCapSeconds: 12 * 3600,
  /** energy lost when adding fuel over the limit */
  burnEnergyCost: 1,
} as const

/** Item rewards. Seconds of lit fire needed per item. */
export const REWARD_CONFIG = {
  /** fire lit (even unattended / offline) */
  passiveBranchEvery: 30 * 60,
  passiveLogEvery: 60 * 60,
  /** fire lit while the tab is visible (stacks on top of passive) */
  watchBranchEvery: 10 * 60,
  watchLogEvery: 25 * 60,
  gatherSeconds: 12,
  gatherBranchChance: 0.50,
  gatherLogChance: 0.30,
} as const

export const INITIAL_INVENTORY = { logs: 3, branches: 6, stones: 2, cardboard: 2 } as const
