import type { FireState } from '../../types/Fire'
import { FIRE_CONFIG as C } from '../config/fire.config'

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v))

export function createFire(now: number): FireState {
  return { intensity: 0, fuelSeconds: 0, isBurning: false, lastUpdated: now, boostUntil: 0, burnSeconds: 0, totalBurnSeconds: 0, bestBurnSeconds: 0 }
}

/** Advance simulation to `now` using timestamps (also valid for offline gaps). */
export function updateFire(fire: FireState, now: number): FireState {
  if (!fire.isBurning) return { ...fire, lastUpdated: now, boostUntil: 0, burnSeconds: 0 }
  // whole seconds only (fuel stays an integer); the remainder carries over via lastUpdated
  const elapsed = Math.max(0, Math.floor((now - fire.lastUpdated) / 1000))
  if (elapsed === 0) return fire
  const fuelSeconds = Math.max(0, fire.fuelSeconds - elapsed)
  const burning = fuelSeconds > 0
  // decays down to an ember floor; only running out of fuel puts the fire out
  const floor = Math.min(C.minBurningIntensity, fire.intensity)
  const intensity = burning
    ? Math.max(floor, fire.intensity - elapsed * C.intensityDecayPerSecond)
    : 0
  const isBurning = burning
  // time actually lit: until fuel ran out
  const lit = Math.min(elapsed, fire.fuelSeconds)
  return {
    intensity,
    fuelSeconds,
    isBurning,
    lastUpdated: isBurning ? fire.lastUpdated + elapsed * 1000 : now,
    boostUntil: isBurning ? fire.boostUntil : 0,
    burnSeconds: isBurning ? fire.burnSeconds + lit : 0,
    totalBurnSeconds: fire.totalBurnSeconds + lit,
    bestBurnSeconds: Math.max(fire.bestBurnSeconds, fire.burnSeconds + lit),
  }
}

/** Max seconds of fuel the player can control at `level`. */
export function maxFuelSeconds(level: number): number {
  const v = C.baseMaxFuelSeconds * C.maxFuelGrowthPerLevel ** (Math.max(1, level) - 1)
  return Math.min(C.maxFuelCapSeconds, v)
}

/** True when adding `seconds` would exceed the fuel the player can control. */
export function wouldOverheat(fire: FireState, level: number, seconds: number): boolean {
  return fire.fuelSeconds + seconds > maxFuelSeconds(level)
}

export function addFuel(fire: FireState, seconds: number, intensityBoost: number): FireState {
  if (!fire.isBurning) return fire
  return {
    ...fire,
    fuelSeconds: fire.fuelSeconds + seconds,
    intensity: clamp(fire.intensity + intensityBoost, 0, 100),
  }
}

export function blowFire(fire: FireState): FireState {
  if (!fire.isBurning) return fire
  return { ...fire, intensity: clamp(fire.intensity + C.blowIntensity, 0, 100) }
}

export function igniteFire(fire: FireState, now: number): FireState {
  if (fire.isBurning) return fire
  return {
    intensity: C.igniteIntensity,
    fuelSeconds: C.branchFuelSeconds,
    isBurning: true,
    lastUpdated: now,
    boostUntil: 0,
    burnSeconds: 0,
    totalBurnSeconds: fire.totalBurnSeconds,
    bestBurnSeconds: fire.bestBurnSeconds,
  }
}

/** Intensity including temporary cardboard boost. */
export function effectiveIntensity(fire: FireState, now: number): number {
  if (!fire.isBurning) return 0
  return clamp(fire.intensity + (now < fire.boostUntil ? C.cardboardBoostIntensity : 0), 0, 100)
}

export function boostFireWithCardboard(fire: FireState, now: number): FireState {
  if (!fire.isBurning) return fire
  return {
    ...fire,
    fuelSeconds: fire.fuelSeconds + C.cardboardFuelSeconds,
    boostUntil: now + C.cardboardBoostMs,
  }
}

/** Deliberately vague remaining-time label: ~70%..150% of the real value. */
export function fuelHint(fuelSeconds: number, capSeconds = Infinity): string {
  const m = Math.ceil(fuelSeconds / 60)
  if (m <= 1) return 'menos de 2 min'
  const capM = Math.floor(capSeconds / 60)
  const hi = Math.min(capM, Math.round(m * 1.5))
  const lo = Math.min(hi, Math.max(1, Math.round(m * 0.7)))
  return `entre ${lo} y ${hi} min`
}

export function formatDuration(totalSeconds: number): string {
  const s = Math.floor(totalSeconds)
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const p = (n: number) => String(n).padStart(2, '0')
  return h > 0 ? `${h}:${p(m)}:${p(s % 60)}` : `${p(m)}:${p(s % 60)}`
}
