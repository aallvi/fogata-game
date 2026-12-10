export type HistoryKind = 'watch' | 'passive' | 'gather' | 'action' | 'loss'

export interface HistoryEntry {
  id: number
  /** timestamp (ms) */
  at: number
  kind: HistoryKind
  text: string
}
