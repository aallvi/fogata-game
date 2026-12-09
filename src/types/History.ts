export type HistoryKind = 'watch' | 'passive' | 'gather' | 'action'

export interface HistoryEntry {
  id: number
  /** timestamp (ms) */
  at: number
  kind: HistoryKind
  text: string
}
