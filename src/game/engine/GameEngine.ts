import type { GameState, GatherResult, Rewards } from '../../types/Game'
import { INITIAL_INVENTORY, FIRE_CONFIG as C, REWARD_CONFIG as R } from '../config/fire.config'
import { addFuel, blowFire, createFire, igniteFire, updateFire, boostFireWithCardboard } from './FireSimulation'

const rollFuel = ([min, max]: readonly [number, number], rng: () => number) => min + rng() * (max - min)

export const createRewards = (): Rewards => ({ passive: { branch: 0, log: 0 }, watch: { branch: 0, log: 0 } })

export function createGame(now: number): GameState {
  return {
    level: 1,
    experience: 0,
    inventory: { ...INITIAL_INVENTORY },
    fire: createFire(now),
    rewards: createRewards(),
    gatherEndsAt: 0,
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
  const fire = updateFire(g.fire, now)
  const lit = fire.totalBurnSeconds - g.fire.totalBurnSeconds
  if (lit <= 0) return { ...g, fire }
  const { passive, watch } = g.rewards
  const [pb, pbN] = accrue(passive.branch, lit, R.passiveBranchEvery)
  const [pl, plN] = accrue(passive.log, lit, R.passiveLogEvery)
  const [wb, wbN] = watching ? accrue(watch.branch, lit, R.watchBranchEvery) : [watch.branch, 0]
  const [wl, wlN] = watching ? accrue(watch.log, lit, R.watchLogEvery) : [watch.log, 0]
  return {
    ...g,
    fire,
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
  if (g.gatherEndsAt > 0) return g
  return { ...g, gatherEndsAt: now + R.gatherSeconds * 1000 }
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
  }
  return {
    game: {
      ...g,
      gatherEndsAt: 0,
      inventory: {
        ...g.inventory,
        branches: g.inventory.branches + result.branches,
        logs: g.inventory.logs + result.logs,
      },
    },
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
  return {
    ...g,
    inventory: { ...g.inventory, branches: g.inventory.branches - C.branchesToIgnite },
    fire: igniteFire(g.fire, now),
  }
}

export function addBranchToFire(g: GameState, now: number, rng: () => number = Math.random): GameState {
  if (!g.fire.isBurning || g.inventory.branches < 1) return g
  const t = tickGame(g, now, true)
  return {
    ...t,
    inventory: { ...t.inventory, branches: t.inventory.branches - 1 },
    fire: addFuel(t.fire, rollFuel(C.branchFuelRange, rng), C.branchIntensity),
  }
}

export function addLogToFire(g: GameState, now: number, rng: () => number = Math.random): GameState {
  if (!g.fire.isBurning || g.inventory.logs < 1) return g
  const t = tickGame(g, now, true)
  return {
    ...t,
    inventory: { ...t.inventory, logs: t.inventory.logs - 1 },
    fire: addFuel(t.fire, rollFuel(C.logFuelRange, rng), C.logIntensity),
  }
}

export function blowOnFire(g: GameState, now: number): GameState {
  const t = tickGame(g, now, true)
  return { ...t, fire: blowFire(t.fire) }
}

export function applyCardboard(g: GameState, now: number): GameState {
  if (!g.fire.isBurning || g.inventory.cardboard < 1) return g
  const t = tickGame(g, now, true)
  return {
    ...t,
    inventory: { ...t.inventory, cardboard: t.inventory.cardboard - 1 },
    fire: boostFireWithCardboard(t.fire, now),
  }
}
