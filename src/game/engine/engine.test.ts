import { describe, expect, it } from 'vitest'
import { ENERGY_CONFIG } from '../config/energy.config'
import { CONTEMPLATION_PHRASES, CONTEMPLATION_PHRASE_SECONDS, contemplationPhrase } from '../config/contemplation.config'
import { addLogToFire, blowOnFire, canIgnite, createGame, igniteGame, resolveGather, startGather, tickGame } from './GameEngine'
import { FIRE_CONFIG as C, REWARD_CONFIG } from '../config/fire.config'

const T0 = 1_000_000

describe('engine', () => {
  it('starts unlit with inventory', () => {
    const g = createGame(T0)
    expect(g.fire.isBurning).toBe(false)
    expect(g.inventory.stones).toBe(2)
    expect(canIgnite(g)).toBe(true)
  })

  it('ignites consuming a branch', () => {
    const g = igniteGame(createGame(T0), T0)
    expect(g.fire.isBurning).toBe(true)
    expect(g.inventory.branches).toBe(5)
    expect(g.fire.intensity).toBe(C.igniteIntensity)
  })

  it('cannot ignite without stones or branches, or when already burning', () => {
    const g = createGame(T0)
    const noStones = { ...g, inventory: { ...g.inventory, stones: 1 } }
    expect(igniteGame(noStones, T0)).toBe(noStones)
    const noBranches = { ...g, inventory: { ...g.inventory, branches: 0 } }
    expect(igniteGame(noBranches, T0)).toBe(noBranches)
    const lit = igniteGame(g, T0)
    expect(igniteGame(lit, T0)).toBe(lit)
  })

  it('consumes fuel by timestamps (offline gap)', () => {
    const g = tickGame(igniteGame(createGame(T0), T0), T0 + 100_000)
    expect(g.fire.fuelSeconds).toBeCloseTo(C.branchFuelSeconds - 100)
    expect(g.fire.isBurning).toBe(true)
  })

  it('goes out when fuel runs out', () => {
    const g = tickGame(igniteGame(createGame(T0), T0), T0 + 10_000_000)
    expect(g.fire.isBurning).toBe(false)
    expect(g.fire.intensity).toBe(0)
  })

  it('intensity decays to an ember floor but stays lit while fuel remains', () => {
    let g = igniteGame(createGame(T0), T0)
    g = { ...g, fire: { ...g.fire, fuelSeconds: 3 * 3600 } }
    g = tickGame(g, T0 + 2 * 3600 * 1000)
    expect(g.fire.isBurning).toBe(true)
    expect(g.fire.intensity).toBe(C.minBurningIntensity)
  })

  it('adds log and blow only while burning, capped at 100', () => {
    const cold = createGame(T0)
    expect(addLogToFire(cold, T0)).toBe(cold)
    let g = igniteGame(cold, T0)
    g = addLogToFire(g, T0)
    expect(g.inventory.logs).toBe(2)
    for (let i = 0; i < 20; i++) g = blowOnFire(g, T0)
    expect(g.fire.intensity).toBe(100)
  })
})

describe('cardboard & hints', () => {
  it('boosts temporarily and consumes cardboard', async () => {
    const { applyCardboard } = await import('./GameEngine')
    const { effectiveIntensity } = await import('./FireSimulation')
    const g = applyCardboard(igniteGame(createGame(T0), T0), T0)
    expect(g.inventory.cardboard).toBe(1)
    expect(effectiveIntensity(g.fire, T0 + 1000)).toBeGreaterThan(g.fire.intensity + 50)
    expect(effectiveIntensity(g.fire, T0 + C.cardboardBoostMs + 1)).toBe(g.fire.intensity)
  })
  it('fuel hint is a vague range', async () => {
    const { fuelHint } = await import('./FireSimulation')
    expect(fuelHint(600)).toBe('entre 7 y 15 min')
  })
})

describe('burn timers', () => {
  it('continuous resets on death, total accumulates', () => {
    let g = igniteGame(createGame(T0), T0)
    g = tickGame(g, T0 + 100_000)
    expect(g.fire.burnSeconds).toBeCloseTo(100)
    g = tickGame(g, T0 + 10_000_000) // long gap: dies
    expect(g.fire.isBurning).toBe(false)
    expect(g.fire.burnSeconds).toBe(0)
    expect(g.fire.totalBurnSeconds).toBeGreaterThan(100)
    expect(g.fire.totalBurnSeconds).toBeLessThanOrEqual(C.branchFuelSeconds)
    const t = g.fire.totalBurnSeconds
    g = tickGame(g, T0 + 20_000_000)
    expect(g.fire.totalBurnSeconds).toBe(t)
  })
  it('best continuous record keeps the longest streak', () => {
    let g = igniteGame(createGame(T0), T0)
    g = tickGame(g, T0 + 10_000_000) // dies: streak becomes the record
    const best = g.fire.bestBurnSeconds
    expect(best).toBeGreaterThan(100)
    expect(g.fire.burnSeconds).toBe(0)
    g = igniteGame(g, T0 + 20_000_000)
    g = tickGame(g, T0 + 20_000_000 + 50_000) // shorter streak
    expect(g.fire.bestBurnSeconds).toBe(best)
  })
})

describe('rewards', () => {
  const lit = (g: ReturnType<typeof createGame>, secs: number, watching: boolean) => {
    // step in 10 min chunks, keeping the fire fed so it never dies
    let cur = g
    for (let t = 600; t <= secs; t += 600) {
      cur = { ...cur, fire: { ...cur.fire, fuelSeconds: 1e6, intensity: 100 } }
      cur = tickGame(cur, T0 + t * 1000, watching)
    }
    return cur
  }
  const start = () => igniteGame({ ...createGame(T0), level: 50 }, T0) // high level: no level-up item rewards mixed in

  it('passive: lit fire grants branch every 30 min and log every 60 min', () => {
    const g = lit(start(), 3600, false)
    expect(g.inventory.branches).toBe(5 + 2)
    expect(g.inventory.logs).toBe(3 + 1)
  })
  it('watching grants more than passive alone', () => {
    const w = lit(start(), 3600, true)
    const p = lit(start(), 3600, false)
    expect(w.inventory.branches).toBe(5 + Math.floor(3600 / REWARD_CONFIG.passiveBranchEvery) + Math.floor(3600 / REWARD_CONFIG.watchBranchEvery))
    expect(w.inventory.logs).toBe(3 + Math.floor(3600 / REWARD_CONFIG.passiveLogEvery) + Math.floor(3600 / REWARD_CONFIG.watchLogEvery))
    expect(p.inventory.branches).toBe(5 + Math.floor(3600 / REWARD_CONFIG.passiveBranchEvery))
    expect(p.inventory.logs).toBe(3 + Math.floor(3600 / REWARD_CONFIG.passiveLogEvery))
  })
  it('unlit fire accrues nothing', () => {
    const g = tickGame(createGame(T0), T0 + 7_200_000, true)
    expect(g.inventory).toEqual(createGame(T0).inventory)
  })
})

describe('gather', () => {
  const G = REWARD_CONFIG.gatherSeconds * 1000
  const seq = (...v: number[]) => { let i = 0; return () => v[i++] }
  it('cannot start twice and does not resolve early', () => {
    const g = startGather(createGame(T0), T0)
    expect(g.gatherEndsAt).toBe(T0 + G)
    expect(startGather(g, T0 + 1000)).toBe(g)
    expect(resolveGather(g, T0 + G - 1).result).toBeNull()
  })
  it('rolls branch (30%) and log (10%) independently', () => {
    const g = startGather(createGame(T0), T0)
    const a = resolveGather(g, T0 + G, seq(0.2, 0.9, 0.5))
    expect(a.result).toEqual({ branches: 1, logs: 0, embers: 0 })
    expect(a.game.inventory.branches).toBe(7)
    expect(a.game.gatherEndsAt).toBe(0)
    expect(resolveGather(g, T0 + G, seq(0.9, 0.05, 0.5)).result).toEqual({ branches: 0, logs: 1, embers: 0 })
    expect(resolveGather(g, T0 + G, seq(0.9, 0.9, 0.5)).result).toEqual({ branches: 0, logs: 0, embers: 0 })
  })
  it('5% chance of finding an ember, counted in the balance', () => {
    const g = startGather(createGame(T0), T0)
    const a = resolveGather(g, T0 + G, seq(0.9, 0.9, 0.01))
    expect(a.result).toEqual({ branches: 0, logs: 0, embers: 1 })
    expect(a.game.shop.bonus).toBe(1)
    expect(resolveGather(g, T0 + G, seq(0.9, 0.9, 0.05)).result?.embers).toBe(0)
  })
  it('does not consume stones on ignite', () => {
    expect(igniteGame(createGame(T0), T0).inventory.stones).toBe(2)
  })
})

describe('contemplation phrases', () => {
  it('has 50 phrases, changes every step, never repeats back to back', () => {
    expect(CONTEMPLATION_PHRASES.length).toBe(50)
    const step = CONTEMPLATION_PHRASE_SECONDS * 1000
    expect(contemplationPhrase(T0, T0)).toBe(contemplationPhrase(T0, T0 + step - 1))
    for (let i = 0; i < 100; i++) {
      expect(contemplationPhrase(T0, T0 + i * step)).not.toBe(contemplationPhrase(T0, T0 + (i + 1) * step))
    }
  })
})

describe('energy', () => {
  const E = ENERGY_CONFIG
  const lit = (t: number) => igniteGame(createGame(t), t)

  it('gather costs energy and is blocked without it', () => {
    const g = startGather(createGame(T0), T0)
    expect(g.energy).toBe(E.max - E.gatherCost)
    expect(startGather({ ...createGame(T0), energy: E.gatherCost - 0.1 }, T0).gatherEndsAt).toBe(0)
  })

  it('recharges faster when watching than in background, capped at max', () => {
    const base = { ...lit(T0), energy: 0 }
    const dt = 2 * 60 * 1000
    expect(tickGame(base, T0 + dt, true).energy).toBeCloseTo(2 * E.activePerMin)
    expect(tickGame(base, T0 + dt, false).energy).toBeCloseTo(2 / 30)
    expect(tickGame({ ...base, energy: E.max - 0.1 }, T0 + dt, true).energy).toBe(E.max)
  })

  it('drips slowly while the fire is out', () => {
    const g = { ...createGame(T0), energy: 0 }
    expect(tickGame(g, T0 + 60 * 60 * 1000).energy).toBeCloseTo(1)
  })

  it('contemplation uses its own regen rates (lit vs fire out)', () => {
    const dt = 60 * 1000
    const out = { ...createGame(T0), energy: 0, contemplatingSince: T0 }
    expect(tickGame(out, T0 + dt).energy).toBeCloseTo(E.contemplateUnlitPerMin)
    const on = { ...lit(T0), energy: 0, contemplatingSince: T0 }
    expect(tickGame(on, T0 + dt).energy).toBeCloseTo(E.contemplatePerMin)
  })

  it('contemplating at max energy with fire lit gives 1 xp per 30 s; none if fire is out', () => {
    const dt = 60 * 1000
    const out = tickGame({ ...createGame(T0), contemplatingSince: T0 }, T0 + dt)
    expect(out.contemplationXp).toBe(0)
    const on = tickGame({ ...lit(T0), contemplatingSince: T0 }, T0 + dt)
    expect(on.contemplationXp).toBe(2)
  })
})
