import type { GameState } from '../../types/Game'
import type { HistoryEntry } from '../../types/History'
import { XP_CONFIG } from '../config/xp.config'
import { HISTORY_MAX } from './History'
import { earnedEmbers, findItem } from './Shop'

/** What this device knows about the cloud save it was last in sync with. */
export interface SyncMeta {
  userId: string
  /** cloud revision this device is based on (0 = none yet) */
  revision: number
  /** the player did something here since that revision (passive time doesn't count) */
  dirty: boolean
}

export type SyncStep = 'push' | 'adopt' | 'merge'

/** `meta` null = guest progress never linked to an account; `remoteRevision` null = no cloud save. */
export function decideSync(meta: SyncMeta | null, remoteRevision: number | null): SyncStep {
  if (remoteRevision === null) return 'push'
  if (!meta) return 'merge'
  if (meta.revision === remoteRevision) return 'push'
  return meta.dirty ? 'merge' : 'adopt'
}

/** Total xp ever earned (levels + current). */
export const totalXp = (g: Pick<GameState, 'level' | 'experience'>): number =>
  (XP_CONFIG.baseXp * g.level * (g.level - 1)) / 2 + g.experience

function moreProgress(a: GameState, b: GameState): boolean {
  const d = totalXp(a) - totalXp(b)
  return d !== 0 ? d > 0 : a.fire.totalBurnSeconds >= b.fire.totalBurnSeconds
}

/**
 * Joins two diverged saves. The one with more progress wins (ties: `local`); nothing is summed, so items can't be
 * duplicated. Purchases from both sides are kept, and paying for them never leaves the player in debt.
 */
export function mergeGames(local: GameState, remote: GameState): GameState {
  const [win, lose] = moreProgress(local, remote) ? [local, remote] : [remote, local]
  const extra = lose.shop.owned.filter((id) => !win.shop.owned.includes(id))
  const merged: GameState = {
    ...win,
    fire: {
      ...win.fire,
      totalBurnSeconds: Math.max(win.fire.totalBurnSeconds, lose.fire.totalBurnSeconds),
      bestBurnSeconds: Math.max(win.fire.bestBurnSeconds, lose.fire.bestBurnSeconds),
    },
    shop: {
      ...win.shop,
      owned: [...win.shop.owned, ...extra],
      bonus: Math.max(win.shop.bonus, lose.shop.bonus),
    },
  }
  const cost = extra.reduce((sum, id) => sum + (findItem(id)?.price ?? 0), 0)
  merged.shop.spent = Math.max(win.shop.spent, Math.min(win.shop.spent + cost, earnedEmbers(merged)))
  return merged
}

/** Union of both logs, newest first, without repeated entries. */
export function mergeHistory(a: HistoryEntry[], b: HistoryEntry[]): HistoryEntry[] {
  const seen = new Set<string>()
  const all = [...a, ...b]
    .filter((e) => {
      const k = `${e.at}|${e.kind}|${e.text}`
      return !seen.has(k) && !!seen.add(k)
    })
    .sort((x, y) => y.at - x.at)
    .slice(0, HISTORY_MAX)
  return all.map((e, i) => ({ ...e, id: all.length - i }))
}
