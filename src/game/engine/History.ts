import type { HistoryEntry, HistoryKind } from '../../types/History'

export const HISTORY_MAX = 50

/** "+1 rama, +2 troncos" (null when nothing); `plus` false drops the "+". */
export function describeItems(branches: number, logs: number, plus = true): string | null {
  const p = plus ? "+" : ""
  const parts = [
    branches > 0 && `${p}${branches} ${branches === 1 ? 'rama' : 'ramas'}`,
    logs > 0 && `${p}${logs} ${logs === 1 ? 'tronco' : 'troncos'}`,
  ].filter(Boolean)
  return parts.length ? parts.join(', ') : null
}

/** Returns a new list with the entry on top (newest first), capped at HISTORY_MAX. */
export function pushHistory(h: HistoryEntry[], at: number, kind: HistoryKind, text: string): HistoryEntry[] {
  const id = (h[0]?.id ?? 0) + 1
  return [{ id, at, kind, text }, ...h].slice(0, HISTORY_MAX)
}
