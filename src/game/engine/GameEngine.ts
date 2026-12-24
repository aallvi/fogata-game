import type { FireState } from '../../types/Fire'
import type { GameState, GatherResult, ContemplationResult, Rewards } from '../../types/Game'
import { INITIAL_INVENTORY, FIRE_CONFIG as C, REWARD_CONFIG as R } from '../config/fire.config'
import { ENERGY_CONFIG as ENERGY } from '../config/energy.config'
import { XP_CONFIG as XP } from '../config/xp.config'
import { addExperience, maxEnergy } from './Experience'
import { createShop } from './Shop'
import { EMBER_CONFIG as EMBER } from '../config/shop.config'
import { addFuel, blowFire, createFire, igniteFire, updateFire, boostFireWithCardboard, wouldOverheat } from './FireSimulation'

const rollFuel = ([min, max]: readonly [number, number], rng: () => number) => Math.round(min + rng() * (max - min))

export const createRewards = (): Rewards => ({ passive: { branch: 0, log: 0 }, watch: { branch: 0, log: 0 } })

export function createGame(now: number): GameState {
  return {
    level: 1,
    experience: 0,
    inventory: { ...INITIAL_INVENTORY },
    fire: createFire(now),
    rewards: createRewards(),
    gatherEndsAt: 0,
    energy: maxEnergy(1),
    lastEventAt: now,
    contemplatingSince: 0,
    contemplationStartEnergy: 0,
    contemplationXp: 0,
    contemplationXpAcc: 0,
    shop: createShop(),
  }
}

/** Adds `seconds` to a counter; returns the new remainder and how many items it yielded. */
function accrue(acc: number, seconds: number, every: number): [number, number] {
  const total = acc + seconds
  const items = Math.floor(total / every)
  return [total - items * every, items]
}

/**
 * Advances the fire to `now` and grants item rewards for the time it was lit.
 * `watching`: the player had the screen visible (earns watch rewards on top of passive ones).
 */
export function tickGame(g: GameState, now: number, watching = false): GameState {
  const t = tickItems(g, now, watching)
  const lit = t.fire.totalBurnSeconds - g.fire.totalBurnSeconds
  let xp = (lit / 60) * (watching ? XP.watchPerMin : XP.passivePerMin)
  let next = t
  if (g.contemplatingSince > 0 && lit > 0) {
    // lit seconds spent with energy already full (regen that overflowed the cap)
    const overflow = Math.max(0, g.energy + energyRegen(g, lit, now, watching) - maxEnergy(g.level))
    const atMax = Math.min(lit, overflow / (ENERGY.contemplatePerMin / 60))
    const [acc, n] = accrue(g.contemplationXpAcc ?? 0, atMax, XP.contemplateXpEverySeconds)
    const gained = n * XP.contemplateXp
    xp += gained
    next = { ...t, contemplationXpAcc: acc, contemplationXp: (g.contemplationXp ?? 0) + gained }
  }
  return addExperience(next, xp)
}

/** Energy regenerated between `g.fire.lastUpdated` and `now` (before the max cap). */
function energyRegen(g: GameState, lit: number, now: number, watching: boolean): number {
  const unlit = Math.max(0, (now - g.fire.lastUpdated) / 1000 - lit)
  const perMin = watching ? ENERGY.activePerMin : ENERGY.backgroundPerMin
  return g.contemplatingSince > 0
    ? (lit * ENERGY.contemplatePerMin + unlit * ENERGY.contemplateUnlitPerMin) / 60
    : (lit * perMin + unlit * ENERGY.idlePerMin) / 60
}

/** Like `tickGame` but without xp (so item rewards can be told apart from level-up rewards). */
export function tickItems(g: GameState, now: number, watching = false): GameState {
  const fire = updateFire(g.fire, now)
  const lit = fire.totalBurnSeconds - g.fire.totalBurnSeconds
  const energy = Math.min(maxEnergy(g.level), g.energy + energyRegen(g, lit, now, watching))
  if (lit <= 0) return { ...g, fire, energy }
  const { passive, watch } = g.rewards
  const [pb, pbN] = accrue(passive.branch, lit, R.passiveBranchEvery)
  const [pl, plN] = accrue(passive.log, lit, R.passiveLogEvery)
  const [wb, wbN] = watching ? accrue(watch.branch, lit, R.watchBranchEvery) : [watch.branch, 0]
  const [wl, wlN] = watching ? accrue(watch.log, lit, R.watchLogEvery) : [watch.log, 0]
  return {
    ...g,
    fire,
    energy,
    inventory: {
      ...g.inventory,
      branches: g.inventory.branches + pbN + wbN,
      logs: g.inventory.logs + plN + wlN,
    },
    rewards: { passive: { branch: pb, log: pl }, watch: { branch: wb, log: wl } },
  }
}

/** Starts a gathering run. Returns the same object if one is already in progress. */
export function startGather(g: GameState, now: number): GameState {
  if (g.gatherEndsAt > 0 || g.energy < ENERGY.gatherCost) return g
  return { ...g, energy: g.energy - ENERGY.gatherCost, gatherEndsAt: now + R.gatherSeconds * 1000 }
}

/** Starts contemplating (costs energy). Returns the same object if not possible. */
export function startContemplate(g: GameState, now: number): GameState {
  if (g.contemplatingSince > 0 || g.gatherEndsAt > 0 || g.energy < ENERGY.contemplateCost) return g
  const energy = g.energy - ENERGY.contemplateCost
  return { ...g, energy, contemplatingSince: now, contemplationStartEnergy: energy, contemplationXp: 0, contemplationXpAcc: 0 }
}

/** Ends contemplation; `result` is null when not contemplating. */
export function endContemplate(g: GameState, now: number): { game: GameState; result: ContemplationResult | null } {
  if (g.contemplatingSince <= 0) return { game: g, result: null }
  const t = tickGame(g, now, true)
  return {
    game: { ...t, contemplatingSince: 0, contemplationStartEnergy: 0, contemplationXp: 0, contemplationXpAcc: 0 },
    result: { seconds: Math.max(0, Math.round((now - g.contemplatingSince) / 1000)), gained: Math.max(0, t.energy - g.contemplationStartEnergy), xp: t.contemplationXp },
  }
}

/** Resolves a finished gathering run; `result` is null while not finished / not gathering. */
export function resolveGather(
  g: GameState,
  now: number,
  rng: () => number = Math.random,
): { game: GameState; result: GatherResult | null } {
  if (g.gatherEndsAt <= 0 || now < g.gatherEndsAt) return { game: g, result: null }
  const result: GatherResult = {
    branches: rng() < R.gatherBranchChance ? 1 : 0,
    logs: rng() < R.gatherLogChance ? 1 : 0,
    embers: rng() < EMBER.gatherChance ? 1 : 0,
  }
  return {
    game: addExperience({
      ...g,
      gatherEndsAt: 0,
      inventory: {
        ...g.inventory,
        branches: g.inventory.branches + result.branches,
        logs: g.inventory.logs + result.logs,
      },
      shop: result.embers > 0 ? { ...g.shop, bonus: g.shop.bonus + result.embers } : g.shop,
    }, XP.gather),
    result,
  }
}

export function canIgnite(g: GameState): boolean {
  return (
    !g.fire.isBurning &&
    g.inventory.stones >= C.stonesToIgnite &&
    g.inventory.branches >= C.branchesToIgnite
  )
}

/** Returns the same object when the action is not possible. */
export function igniteGame(g: GameState, now: number): GameState {
  if (!canIgnite(g)) return g
  return addExperience({
    ...g,
    inventory: { ...g.inventory, branches: g.inventory.branches - C.branchesToIgnite },
    fire: igniteFire(g.fire, now),
  }, XP.ignite)
}

/** Item is spent, no fuel/xp gained, player loses energy. */
const burned = new WeakSet<GameState>()
const burnPlayer = (t: GameState, fire: FireState = t.fire): GameState => {
  const n = { ...t, fire, energy: Math.max(0, t.energy - C.burnEnergyCost) }
  burned.add(n)
  return n
}

/** True when the fire is too big to safely add this item (worst-case fuel roll). */
export function isOverheat(g: GameState, item: 'branches' | 'logs' | 'cardboard'): boolean {
  const seconds = item === 'branches' ? C.branchFuelRange[1] : item === 'logs' ? C.logFuelRange[1] : C.cardboardFuelSeconds
  return g.fire.isBurning && wouldOverheat(g.fire, g.level, seconds)
}

/** True when `after` is the result of an action that burned the player. */
export const didBurn = (after: GameState): boolean => burned.has(after)

export function addBranchToFire(g: GameState, now: number, rng: () => number = Math.random): GameState {
  if (!g.fire.isBurning || g.inventory.branches < 1) return g
  const t = tickGame(g, now, true)
  const seconds = rollFuel(C.branchFuelRange, rng)
  const spent = { ...t, inventory: { ...t.inventory, branches: t.inventory.branches - 1 } }
  if (wouldOverheat(t.fire, t.level, seconds)) return burnPlayer(spent, addFuel(t.fire, 0, C.branchIntensity))
  return addExperience({ ...spent, fire: addFuel(t.fire, seconds, C.branchIntensity) }, XP.branch)
}

export function addLogToFire(g: GameState, now: number, rng: () => number = Math.random): GameState {
  if (!g.fire.isBurning || g.inventory.logs < 1) return g
  const t = tickGame(g, now, true)
  const seconds = rollFuel(C.logFuelRange, rng)
  const spent = { ...t, inventory: { ...t.inventory, logs: t.inventory.logs - 1 } }
  if (wouldOverheat(t.fire, t.level, seconds)) return burnPlayer(spent, addFuel(t.fire, 0, C.logIntensity))
  return addExperience({ ...spent, fire: addFuel(t.fire, seconds, C.logIntensity) }, XP.log)
}

export function blowOnFire(g: GameState, now: number): GameState {
  const t = tickGame(g, now, true)
  return { ...t, fire: blowFire(t.fire) }
}

export function applyCardboard(g: GameState, now: number): GameState {
  if (!g.fire.isBurning || g.inventory.cardboard < 1) return g
  const t = tickGame(g, now, true)
  const spent = { ...t, inventory: { ...t.inventory, cardboard: t.inventory.cardboard - 1 } }
  if (wouldOverheat(t.fire, t.level, C.cardboardFuelSeconds)) return burnPlayer(spent, { ...t.fire, boostUntil: now + C.cardboardBoostMs })
  return addExperience({ ...spent, fire: boostFireWithCardboard(t.fire, now) }, XP.cardboard)
}
