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
  intensityDecayPerSecond: 0.05,
  stonesToIgnite: 2,
  branchesToIgnite: 1,
} as const

/** Item rewards. Seconds of lit fire needed per item. */
export const REWARD_CONFIG = {
  /** fire lit (even unattended / offline) */
  passiveBranchEvery: 30 * 60,
  passiveLogEvery: 60 * 60,
  /** fire lit while the tab is visible (stacks on top of passive) */
  watchBranchEvery: 5 * 60,
  watchLogEvery: 15 * 60,
  gatherSeconds: 12,
  gatherBranchChance: 0.3,
  gatherLogChance: 0.1,
} as const

export const INITIAL_INVENTORY = { logs: 3, branches: 6, stones: 2, cardboard: 2 } as const
