export interface FireState {
  /** 0-100 */
  intensity: number
  fuelSeconds: number
  isBurning: boolean
  /** epoch ms */
  lastUpdated: number
  /** epoch ms until which cardboard boost is active (0 = none) */
  boostUntil: number
  /** continuous seconds lit; resets to 0 when the fire dies */
  burnSeconds: number
  /** accumulated seconds lit across all sessions */
  totalBurnSeconds: number
  /** record of continuous seconds lit */
  bestBurnSeconds: number
}
