import { describe, expect, it } from 'vitest'
import { FIRE_CONFIG as C } from '../config/fire.config'
import { addBranchToFire, addLogToFire, applyCardboard, createGame, didBurn, igniteGame, isOverheat } from './GameEngine'
import { maxFuelSeconds } from './FireSimulation'

const T0 = 1_000_000
const withFuel = (fuel: number, level = 1) => {
  const g = igniteGame(createGame(T0), T0)
  return { ...g, level, fire: { ...g.fire, fuelSeconds: fuel, intensity: 50 } }
}

describe('max fuel by level', () => {
  it('grows 25% per level and respects the cap', () => {
    expect(maxFuelSeconds(1)).toBe(7200)
    expect(maxFuelSeconds(2)).toBe(9000)
    expect(maxFuelSeconds(3)).toBeCloseTo(11250)
    expect(maxFuelSeconds(99)).toBe(C.maxFuelCapSeconds)
  })
})

describe('overheat', () => {
  const mid = () => 0.5 // log fuel = 1800s

  it('adds fuel normally under the cap', () => {
    const g = withFuel(1000)
    const n = addLogToFire(g, T0, mid)
    expect(didBurn(n)).toBe(false)
    expect(n.fire.fuelSeconds).toBeCloseTo(2800)
    expect(n.inventory.logs).toBe(g.inventory.logs - 1)
  })

  it('burns the player when fuel + item exceeds the cap', () => {
    const g = withFuel(6000)
    const n = addLogToFire(g, T0, mid)
    expect(didBurn(n)).toBe(true)
    expect(n.inventory.logs).toBe(g.inventory.logs - 1)
    expect(n.fire.fuelSeconds).toBeCloseTo(6000)
    expect(n.energy).toBeCloseTo(g.energy - C.burnEnergyCost)
    expect(n.experience).toBe(g.experience)
    expect(n.fire.intensity).toBeGreaterThan(g.fire.intensity) // the wood still flares the fire
  })

  it('energy never drops below 0', () => {
    const g = { ...withFuel(7000), energy: 1 }
    expect(addBranchToFire(g, T0, mid).energy).toBe(0)
  })

  it('higher level allows more fuel', () => {
    const n = addLogToFire(withFuel(6000, 2), T0, mid)
    expect(didBurn(n)).toBe(false)
    expect(n.fire.fuelSeconds).toBeCloseTo(7800)
  })

  it('cardboard also burns at the cap', () => {
    const n = applyCardboard(withFuel(7190), T0)
    expect(didBurn(n)).toBe(true)
    expect(n.inventory.cardboard).toBe(1)
  })

  it('isOverheat uses worst-case roll and needs a lit fire', () => {
    expect(isOverheat(withFuel(5000), 'logs')).toBe(true)
    expect(isOverheat(withFuel(1000), 'logs')).toBe(false)
    expect(isOverheat(createGame(T0), 'logs')).toBe(false)
  })
})
