import { create } from 'zustand'
import type { GameState, GatherResult } from '../types/Game'
import { loadGame, saveGame, loadHistory, saveHistory } from '../services/persistence/storage'
import type { HistoryEntry, HistoryKind } from '../types/History'
import { describeItems, pushHistory } from '../game/engine/History'
import {
  addBranchToFire, addLogToFire, applyCardboard, igniteGame, resolveGather, startGather, tickGame,
} from '../game/engine/GameEngine'

interface Store extends GameState {
  /** increments on each successful ignition (renderer plays spark burst) */
  strikes: number
  /** last finished gathering (ephemeral, for the UI notice); `at` = when it finished */
  lastGather: (GatherResult & { at: number }) | null
  /** action/reward log, newest first (persisted) */
  history: HistoryEntry[]
  gather: () => void
  ignite: () => void
  addBranch: () => void
  addLog: () => void
  addCardboard: () => void
  tick: () => void
}

const log = (h: HistoryEntry[], kind: HistoryKind, text: string, at = Date.now()) => pushHistory(h, at, kind, text)

let lastLogBucket = -1
const initial = loadGame(Date.now())

export const useGameStore = create<Store>((set, get) => ({
  ...initial,
  strikes: 0,
  lastGather: null,
  history: loadHistory(),
  gather: () => {
    const g = get()
    const next = startGather(g, Date.now())
    if (next !== g) set({ gatherEndsAt: next.gatherEndsAt, history: log(g.history, 'gather', 'Saliste a recolectar') })
  },
  ignite: () => {
    const g = get()
    const next = igniteGame(g, Date.now())
    if (next === g) return
    set({ inventory: next.inventory, fire: next.fire, strikes: g.strikes + 1, history: log(g.history, 'action', 'Encendiste la fogata') })
  },
  addBranch: () => {
    const g = get()
    const next = addBranchToFire(g, Date.now())
    if (next !== g) set({ inventory: next.inventory, fire: next.fire, rewards: next.rewards, history: log(g.history, 'action', 'Echaste una rama al fuego') })
  },
  addLog: () => {
    const g = get()
    const next = addLogToFire(g, Date.now())
    if (next !== g) set({ inventory: next.inventory, fire: next.fire, rewards: next.rewards, history: log(g.history, 'action', 'Echaste un tronco al fuego') })
  },
  addCardboard: () => {
    const g = get()
    const next = applyCardboard(g, Date.now())
    if (next !== g) set({ inventory: next.inventory, fire: next.fire, rewards: next.rewards, history: log(g.history, 'action', 'Usaste cartón para avivar el fuego') })
  },
  tick: () => {
    const g = get()
    const now = Date.now()
    const watching = typeof document === 'undefined' || document.visibilityState === 'visible'
    const ticked = tickGame(g, now, watching)
    const { game, result } = resolveGather(ticked, now)
    const { fire } = game
    let history = g.history
    // passive-only run tells which items came from just keeping the fire lit; the rest came from watching
    const passive = tickGame(g, now, false).inventory
    const pB = passive.branches - g.inventory.branches
    const pL = passive.logs - g.inventory.logs
    const wB = ticked.inventory.branches - passive.branches
    const wL = ticked.inventory.logs - passive.logs
    const pText = describeItems(pB, pL)
    const wText = describeItems(wB, wL)
    if (pText) history = log(history, 'passive', `Recompensa por mantener la fogata encendida: ${pText}`, now)
    if (wText) history = log(history, 'watch', `Recompensa por contemplar la fogata: ${wText}`, now)
    if (result) {
      const found = describeItems(result.branches, result.logs)
      history = log(history, 'gather', found ? `Recolectaste: ${found}` : 'Recolectaste: no encontraste nada', now)
    }
    set({
      ...(history !== g.history ? { history } : {}),
      fire,
      inventory: game.inventory,
      rewards: game.rewards,
      gatherEndsAt: game.gatherEndsAt,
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
}))

let savedHistory = useGameStore.getState().history
useGameStore.subscribe((s) => {
  saveGame(s)
  if (s.history !== savedHistory) {
    savedHistory = s.history
    saveHistory(s.history)
  }
})
window.addEventListener('pagehide', () => saveGame(useGameStore.getState()))
