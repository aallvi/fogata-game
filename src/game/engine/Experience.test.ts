import { describe, expect, it } from 'vitest'
import { addExperience, maxEnergy, xpToNext } from './Experience'
import { addLogToFire, createGame, igniteGame, tickGame } from './GameEngine'
import { XP_CONFIG as X } from '../config/xp.config'
import { ENERGY_CONFIG } from '../config/energy.config'

const T0 = 1_000_000

describe('experience', () => {
  it('curve is baseXp * level', () => {
    expect(xpToNext(1)).toBe(200)
    expect(xpToNext(2)).toBe(400)
    expect(xpToNext(10)).toBe(2000)
  })

  it('level up grants items and energy, keeps remainder', () => {
    const g = createGame(T0)
    const n = addExperience({ ...g, energy: 5 }, 250)
    expect(n.level).toBe(2)
    expect(n.experience).toBe(50)
    expect(n.inventory.branches).toBe(g.inventory.branches + X.levelUp.branches)
    expect(n.inventory.logs).toBe(g.inventory.logs + X.levelUp.logs)
    expect(n.inventory.cardboard).toBe(g.inventory.cardboard + X.levelUp.cardboard)
    expect(n.energy).toBe(5 + X.levelUp.energyMaxPerLevel)
    expect(maxEnergy(2)).toBe(ENERGY_CONFIG.max + X.levelUp.energyMaxPerLevel)
  })

  it('multiple levels at once grant rewards for each', () => {
    const g = createGame(T0)
    const n = addExperience(g, 200 + 400 + 10) // levels 1 and 2 done
    expect(n.level).toBe(3)
    expect(n.experience).toBe(10)
    expect(n.inventory.logs).toBe(g.inventory.logs + 2 * X.levelUp.logs)
  })

  it('max energy is capped but levels keep going', () => {
    expect(maxEnergy(68)).toBe(149)
    expect(maxEnergy(69)).toBe(150)
    expect(maxEnergy(500)).toBe(150)
    const g = { ...createGame(T0), level: 500, energy: 150 }
    const n = addExperience(g, xpToNext(500))
    expect(n.level).toBe(501)
    expect(n.energy).toBe(150)
  })

  it('watching lit fire gives much more xp than passive', () => {
    const lit = igniteGame(createGame(T0), T0)
    const base = { ...lit, experience: 0 }
    const dt = 5 * 60 * 1000
    const watched = tickGame(base, T0 + dt, true).experience
    const passive = tickGame(base, T0 + dt, false).experience
    expect(watched).toBeCloseTo(5 * X.watchPerMin)
    expect(passive).toBeCloseTo(5 * X.passivePerMin)
  })

  it('actions give xp', () => {
    const g = createGame(T0)
    const lit = igniteGame(g, T0)
    expect(lit.experience).toBe(X.ignite)
    expect(addLogToFire(lit, T0).experience).toBeGreaterThanOrEqual(X.ignite + X.log)
  })
})
