import { create } from 'zustand'
import type { GameState, GatherResult, MeditationResult } from '../types/Game'
import { loadGame, saveGame, loadHistory, saveHistory } from '../services/persistence/storage'
import type { HistoryEntry, HistoryKind } from '../types/History'
import { describeItems, pushHistory } from '../game/engine/History'
import { ambientAudio } from '../services/audio/AmbientAudio'
import { XP_CONFIG } from '../game/config/xp.config'
import { maxEnergy } from '../game/engine/Experience'
import { rollLossEvents } from '../game/engine/LossEvents'
import {
  addBranchToFire, addLogToFire, applyCardboard, didBurn, igniteGame, resolveGather, startGather, startMeditate, endMeditate, tickGame, tickItems,
} from '../game/engine/GameEngine'

interface Store extends GameState {
  /** increments on each successful ignition (renderer plays spark burst) */
  strikes: number
  /** last finished gathering (ephemeral, for the UI notice); `at` = when it finished */
  lastGather: (GatherResult & { at: number }) | null
  /** action/reward log, newest first (persisted) */
  history: HistoryEntry[]
  /** last finished meditation (ephemeral, for the UI notice) */
  lastMeditation: (MeditationResult & { at: number }) | null
  meditate: () => void
  endMeditation: () => void
  gather: () => void
  ignite: () => void
  addBranch: () => void
  addLog: () => void
  addCardboard: () => void
  tick: () => void
}

const log = (h: HistoryEntry[], kind: HistoryKind, text: string, at = Date.now()) => pushHistory(h, at, kind, text)

const xpFields = (n: GameState) => ({ level: n.level, experience: n.experience, energy: n.energy })
const LV = XP_CONFIG.levelUp
const levelText = (level: number) =>
  `Subiste al nivel ${level}: +${LV.branches} ramas, +${LV.logs} troncos, +${LV.cardboard} cartones, +${LV.energyMaxPerLevel} energía máx`
/** Appends one history entry per level gained between `from` and `to`. */
const logLevels = (h: HistoryEntry[], from: GameState, to: GameState, at: number) => {
  for (let l = from.level + 1; l <= to.level; l++) h = log(h, 'action', levelText(l), at)
  return h
}

export const fmtDuration = (s: number) => (s >= 60 ? `${Math.floor(s / 60)} min ${s % 60} s` : `${s} s`)
export const fmtEnergy = (e: number) => (Math.round(e * 10) / 10).toString()

let lastLogBucket = -1
const initial = loadGame(Date.now())

const BURN_TEXT = 'Te quemaste: había demasiado fuego para controlar. Pierdes el ítem y energía'

export const useGameStore = create<Store>((set, get) => {
  /** Runs a fuel action; logs a burn instead of the normal text when the fire was over the level limit. */
  const feed = (action: (g: GameState, now: number) => GameState, text: string) => {
    const g = get()
    const now = Date.now()
    const next = action(g, now)
    if (next === g) return
    if (didBurn(next)) ambientAudio.playBurn()
    const entry = didBurn(next) ? log(g.history, 'loss', BURN_TEXT, now) : log(g.history, 'action', text, now)
    set({ inventory: next.inventory, fire: next.fire, rewards: next.rewards, ...xpFields(next), history: logLevels(entry, g, next, now) })
  }
  return {
  ...initial,
  strikes: 0,
  lastGather: null,
  lastMeditation: null,
  meditate: () => {
    const g = get()
    const next = startMeditate(g, Date.now())
    if (next !== g) set({ energy: next.energy, meditatingSince: next.meditatingSince, meditationStartEnergy: next.meditationStartEnergy, history: log(g.history, 'action', 'Empezaste a meditar') })
  },
  endMeditation: () => {
    const g = get()
    const now = Date.now()
    const { game, result } = endMeditate(g, now)
    if (!result) return
    set({
      fire: game.fire, inventory: game.inventory, rewards: game.rewards, energy: game.energy,
      level: game.level, experience: game.experience, meditatingSince: 0, meditationStartEnergy: 0,
      lastMeditation: { ...result, at: now },
      history: log(g.history, 'action', `Meditaste ${fmtDuration(result.seconds)} y ganaste ${fmtEnergy(result.gained)} ⚡`, now),
    })
  },
  history: loadHistory(),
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
  addBranch: () => feed(addBranchToFire, 'Echaste una rama al fuego'),
  addLog: () => feed(addLogToFire, 'Echaste un tronco al fuego'),
  addCardboard: () => feed(applyCardboard, 'Usaste cartón para avivar el fuego'),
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
    }
    history = logLevels(history, g, game, now)
    for (const e of loss.entries) history = log(history, 'loss', e.text, e.at)
    set({
      ...(history !== g.history ? { history } : {}),
      fire,
      inventory: game.inventory,
      rewards: game.rewards,
      gatherEndsAt: game.gatherEndsAt,
      lastEventAt: game.lastEventAt,
      energy: game.energy,
      level: game.level,
      experience: game.experience,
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
}
