import { create } from 'zustand'
import type { GameState, GatherResult, ContemplationResult } from '../types/Game'
import { loadGame, saveGame, loadHistory, saveHistory } from '../services/persistence/storage'
import type { HistoryEntry, HistoryKind } from '../types/History'
import { describeItems, pushHistory } from '../game/engine/History'
import { gameAudio } from '../services/audio/GameAudio'
import { XP_CONFIG } from '../game/config/xp.config'
import { maxEnergy } from '../game/engine/Experience'
import { rollLossEvents } from '../game/engine/LossEvents'
import { sceneLabel, unlockedAt } from '../game/engine/Scenes'
import { buyItem, earnedEmbers, equipItem, findItem, unequipKind } from '../game/engine/Shop'
import { CURRENCY, type ShopItem } from '../game/config/shop.config'
import {
  addBranchToFire, addLogToFire, applyCardboard, didBurn, igniteGame, resolveGather, startGather, startContemplate, endContemplate, tickGame, tickItems,
} from '../game/engine/GameEngine'

export interface FloatText { id: number; text: string; kind: 'gain' | 'loss' | 'neutral' | 'exp' }

interface Store extends GameState {
  /** floating combat-text style notices (ephemeral) */
  floats: FloatText[]
  dismissFloat: (id: number) => void
  /** increments on each successful ignition (renderer plays spark burst) */
  strikes: number
  /** last finished gathering (ephemeral, for the UI notice); `at` = when it finished */
  lastGather: (GatherResult & { at: number }) | null
  /** action/reward log, newest first (persisted) */
  history: HistoryEntry[]
  /** last finished contemplation (ephemeral, for the UI notice) */
  lastContemplation: (ContemplationResult & { at: number }) | null
  contemplate: () => void
  endContemplation: () => void
  gather: () => void
  /** short floating notice (e.g. why a swipe action can't run) */
  notice: (text: string) => void
  ignite: () => void
  addBranch: () => void
  addLog: () => void
  addCardboard: () => void
  buy: (id: string) => boolean
  equip: (id: string) => void
  unequip: (kind: ShopItem['kind']) => void
  tick: () => void
  /** replaces the whole game with another save (cloud sync), without floats */
  hydrate: (game: GameState, history: HistoryEntry[]) => void
}

const log = (h: HistoryEntry[], kind: HistoryKind, text: string, at = Date.now()) => pushHistory(h, at, kind, text)

const xpFields = (n: GameState) => ({ level: n.level, experience: n.experience, energy: n.energy })
const LV = XP_CONFIG.levelUp
const levelText = (level: number) =>
  `Subiste al nivel ${level}: +${LV.branches} ramas, +${LV.logs} troncos, +${LV.cardboard} cartones, +${LV.energyMaxPerLevel} energía máx`
const unlockText = (level: number) => unlockedAt(level).map((id) => `Desbloqueaste: ${sceneLabel(id)}`)
/** Appends one history entry per level gained between `from` and `to`, plus one per scene unlocked. */
const logLevels = (h: HistoryEntry[], from: GameState, to: GameState, at: number) => {
  for (let l = from.level + 1; l <= to.level; l++) {
    h = log(h, 'action', levelText(l), at)
    for (const t of unlockText(l)) h = log(h, 'action', t, at)
  }
  return h
}

export const fmtDuration = (s: number) => (s >= 60 ? `${Math.floor(s / 60)} min ${s % 60} s` : `${s} s`)
export const fmtEnergy = (e: number) => (Math.round(e * 10) / 10).toString()
/** Contemplation gain shown in 0.5 steps (one step every 15 s at 2/min), so it visibly ticks up. */
export const fmtContemplated = (e: number) => fmtEnergy(Math.floor(Math.max(0, e) * 2) / 2)

let lastLogBucket = -1
const initial = loadGame(Date.now())

let hydrating = false
/** True while `hydrate` runs: subscribers must not treat the change as live progress. */
export const isHydrating = () => hydrating

let floatId = 0
const mk = (text: string, kind: FloatText['kind']): FloatText => ({ id: ++floatId, text, kind })
const fmtMin = (sec: number) => `${Math.max(1, Math.round(sec / 60))}`

const contemplationFloats = (r: ContemplationResult): FloatText[] => {
  const out: FloatText[] = []
  const gained = Number(fmtContemplated(r.gained))
  if (gained > 0) out.push(mk(`+${String(gained).replace('.', ',')} energía`, 'gain'))
  if (r.xp > 0) out.push(mk(`+${r.xp} exp`, 'exp'))
  if (gained <= 0 && r.xp <= 0) out.push(mk('Sin recompensas', 'neutral'))
  return out
}

const BURN_TEXT = 'Te quemaste: había demasiado fuego para controlar. Pierdes el ítem y energía'

export const useGameStore = create<Store>((set, get) => {
  /** Runs a fuel action; logs a burn instead of the normal text when the fire was over the level limit. */
  const feed = (action: (g: GameState, now: number) => GameState, text: string, itemName: string, sound?: () => void) => {
    const g = get()
    const now = Date.now()
    const next = action(g, now)
    if (next === g) return
    if (didBurn(next)) gameAudio.playBurn()
    else sound?.()
    // baseline = same tick the action ran on, so decay isn't counted as a gain
    const base = tickGame(g, now, true)
    const floats: FloatText[] = []
    if (didBurn(next)) {
      floats.push(mk(`-1 ${itemName}`, 'loss'))
      floats.push(mk('Aún no controlas tanto fuego', 'loss'))
    } else {
      const dI = Math.round(next.fire.intensity - base.fire.intensity)
      const dF = next.fire.fuelSeconds - base.fire.fuelSeconds
      if (dI > 0) floats.push(mk(`+${dI} intensidad`, 'gain'))
      if (dF > 0) floats.push(mk(`+${fmtMin(dF)} min de combustible`, 'gain'))
      floats.push(mk(`-1 ${itemName}`, 'loss'))
    }
    const entry = didBurn(next) ? log(g.history, 'loss', BURN_TEXT, now) : log(g.history, 'action', text, now)
    set({ inventory: next.inventory, fire: next.fire, rewards: next.rewards, ...xpFields(next), history: logLevels(entry, g, next, now), floats: [...get().floats, ...floats] })
  }
  return {
  ...initial,
  floats: [],
  notice: (text) => set({ floats: [...get().floats, mk(text, 'neutral')] }),
  dismissFloat: (id) => set({ floats: get().floats.filter((f) => f.id !== id) }),
  strikes: 0,
  lastGather: null,
  lastContemplation: null,
  contemplate: () => {
    const g = get()
    const next = startContemplate(g, Date.now())
    if (next !== g) set({ energy: next.energy, contemplatingSince: next.contemplatingSince, contemplationStartEnergy: next.contemplationStartEnergy, contemplationXp: 0, contemplationXpAcc: 0, history: log(g.history, 'action', 'Empezaste a contemplar el fuego') })
  },
  endContemplation: () => {
    const g = get()
    const now = Date.now()
    const { game, result } = endContemplate(g, now)
    if (!result) return
    if (fmtContemplated(result.gained) !== '0' || result.xp > 0) gameAudio.playReward()
    set({
      fire: game.fire, inventory: game.inventory, rewards: game.rewards, energy: game.energy,
      level: game.level, experience: game.experience, contemplatingSince: 0, contemplationStartEnergy: 0, contemplationXp: 0, contemplationXpAcc: 0,
      lastContemplation: { ...result, at: now },
      floats: [...get().floats, ...contemplationFloats(result)],
      history: logLevels(
        log(g.history, 'action', `Contemplaste ${fmtDuration(result.seconds)} y ganaste ${fmtContemplated(result.gained)} ⚡${result.xp > 0 ? ` y ${result.xp} exp` : ''}`, now),
        g, game, now,
      ),
    })
  },
  history: loadHistory(),
  hydrate: (game, history) => {
    hydrating = true
    try {
      set({ ...game, history, lastGather: null, lastContemplation: null })
    } finally {
      hydrating = false
    }
  },
  gather: () => {
    const g = get()
    const next = startGather(g, Date.now())
    if (next !== g) set({ gatherEndsAt: next.gatherEndsAt, energy: next.energy, history: log(g.history, 'gather', 'Saliste a recolectar') })
  },
  ignite: () => {
    const g = get()
    const next = igniteGame(g, Date.now())
    if (next === g) return
    const at = Date.now()
    set({ inventory: next.inventory, fire: next.fire, ...xpFields(next), strikes: g.strikes + 1, history: logLevels(log(g.history, 'action', 'Encendiste la fogata', at), g, next, at) })
  },
  addBranch: () => feed(addBranchToFire, 'Echaste una rama al fuego', 'rama', () => gameAudio.playAddBranch()),
  addLog: () => feed(addLogToFire, 'Echaste un tronco al fuego', 'tronco', () => gameAudio.playAddLog()),
  addCardboard: () => feed(applyCardboard, 'Usaste cartón para avivar el fuego', 'cartón'),
  buy: (id) => {
    const g = get()
    const next = buyItem(g, id)
    if (next === g) return false
    set({ shop: next.shop, history: log(g.history, 'action', `Compraste: ${findItem(id)!.name}`) })
    return true
  },
  equip: (id) => {
    const g = get()
    const next = equipItem(g, id)
    if (next !== g) set({ shop: next.shop })
  },
  unequip: (kind) => {
    const g = get()
    const next = unequipKind(g, kind)
    if (next !== g) set({ shop: next.shop })
  },
  tick: () => {
    const g = get()
    const now = Date.now()
    const watching = typeof document === 'undefined' || document.visibilityState === 'visible'
    const ticked = tickGame(g, now, watching)
    const gathered = resolveGather(ticked, now)
    const { result } = gathered
    const loss = rollLossEvents(gathered.game, now, Math.random, watching)
    const game = loss.game
    const { fire } = game
    let history = g.history
    // passive-only run tells which items came from just keeping the fire lit; the rest came from watching
    const passive = tickItems(g, now, false).inventory
    const pB = passive.branches - g.inventory.branches
    const pL = passive.logs - g.inventory.logs
    const items = tickItems(g, now, watching).inventory
    const wB = items.branches - passive.branches
    const wL = items.logs - passive.logs
    const pText = describeItems(pB, pL)
    const wText = describeItems(wB, wL)
    if (pText) history = log(history, 'passive', `Recompensa por mantener la fogata encendida: ${pText}`, now)
    if (wText) history = log(history, 'watch', `Recompensa por contemplar la fogata: ${wText}`, now)
    if (result) {
      const found = describeItems(result.branches, result.logs)
      history = log(history, 'gather', found ? `Recolectaste: ${found}` : 'Recolectaste: no encontraste nada', now)
      if (result.embers > 0) history = log(history, 'gather', `¡Encontraste 1 ${CURRENCY.name} entre las brasas viejas!`, now)
    }
    history = logLevels(history, g, game, now)
    for (const e of loss.entries) history = log(history, 'loss', e.text, e.at)
    const gatherFloats: FloatText[] = []
    if (result) {
      if (result.branches > 0) gatherFloats.push(mk(`+${result.branches} rama`, 'gain'))
      if (result.logs > 0) gatherFloats.push(mk(`+${result.logs} tronco`, 'gain'))
      if (result.branches <= 0 && result.logs <= 0 && result.embers <= 0) gatherFloats.push(mk('Sin recompensas', 'neutral'))
    }
    // live gains while contemplating: energy in 0.5 steps and bonus xp
    if (g.contemplatingSince > 0) {
      const step = (s: GameState) => Number(fmtContemplated(s.energy - s.contemplationStartEnergy))
      const dE = Math.round((step(game) - step(g)) * 10) / 10
      const dXp = (game.contemplationXp ?? 0) - (g.contemplationXp ?? 0)
      if (dE > 0) gatherFloats.push(mk(`+${String(dE).replace('.', ',')} energía`, 'gain'))
      if (dXp > 0) gatherFloats.push(mk(`+${dXp} exp`, 'exp'))
    }
    set({
      ...(gatherFloats.length ? { floats: [...get().floats, ...gatherFloats] } : {}),
      ...(history !== g.history ? { history } : {}),
      fire,
      inventory: game.inventory,
      rewards: game.rewards,
      shop: game.shop,
      gatherEndsAt: game.gatherEndsAt,
      lastEventAt: game.lastEventAt,
      energy: game.energy,
      level: game.level,
      experience: game.experience,
      contemplationXp: game.contemplationXp,
      contemplationXpAcc: game.contemplationXpAcc,
      ...(result ? { lastGather: { ...result, at: now } } : {}),
    })
    if (fire.isBurning) {
      const bucket = Math.floor(fire.fuelSeconds / 5)
      if (bucket !== lastLogBucket) {
        lastLogBucket = bucket
        console.log(`[fogata] combustible restante: ${Math.round(fire.fuelSeconds)}s (${(fire.fuelSeconds / 60).toFixed(1)} min) · intensidad ${fire.intensity.toFixed(1)}`)
      }
    }
  },
  }
})

/** Live level-ups that unlock a scene show a float (nothing on load). */
useGameStore.subscribe((s, prev) => {
  if (hydrating || s.level <= prev.level) return
  const texts: string[] = []
  for (let l = prev.level + 1; l <= s.level; l++) texts.push(...unlockText(l))
  if (texts.length) useGameStore.setState({ floats: [...s.floats, ...texts.map((t) => mk(t, 'neutral'))] })
})

/** Floats when embers are earned (level up, lit time, offline). */
useGameStore.subscribe((s, prev) => {
  if (hydrating) return
  const d = earnedEmbers(s) - earnedEmbers(prev)
  if (d > 0) useGameStore.setState({ floats: [...s.floats, mk(`+${d} ${CURRENCY.name}`, 'exp')] })
})

let savedHistory = useGameStore.getState().history
useGameStore.subscribe((s) => {
  saveGame(s)
  if (s.history !== savedHistory) {
    savedHistory = s.history
    saveHistory(s.history)
  }
})
window.addEventListener('pagehide', () => saveGame(useGameStore.getState()))

if (import.meta.env.DEV) {
  // dev helper: run `__fillEnergy()` in the browser console
  ;(window as unknown as Record<string, unknown>).__fillEnergy = () =>
    useGameStore.setState((s) => ({ energy: maxEnergy(s.level) }))
  // dev helper: run `__extinguish()` in the browser console
  ;(window as unknown as Record<string, unknown>).__extinguish = () =>
    useGameStore.setState((s) => ({ fire: { ...s.fire, isBurning: false, intensity: 0, fuelSeconds: 0, boostUntil: 0, burnSeconds: 0, lastUpdated: Date.now() } }))
}
