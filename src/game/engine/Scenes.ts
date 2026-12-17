import { DEFAULT_SCENE, SCENES, type SceneId } from '../config/scenes.config'

type Def = (typeof SCENES)[number]

const find = (id: string | null | undefined): Def | undefined => SCENES.find((s) => s.id === id)

export const isSceneId = (id: unknown): id is SceneId => typeof id === 'string' && find(id) !== undefined

export const sceneLabel = (id: SceneId): string => find(id)!.label
export const unlockLevel = (id: SceneId): number => find(id)!.unlockLevel

/** True if the scene exists and the level reaches its unlock level. */
export function isUnlocked(id: string | null | undefined, level: number): boolean {
  const s = find(id)
  return !!s && level >= s.unlockLevel
}

/** Next (`1`) or previous (`-1`) scene in swipe order; null at the edges (no cycling) or for unknown ids. */
export function neighbor(id: SceneId, dir: 1 | -1): SceneId | null {
  const i = SCENES.findIndex((s) => s.id === id)
  if (i < 0) return null
  return SCENES[i + dir]?.id ?? null
}

/** Scenes unlocked exactly when reaching `level`. */
export const unlockedAt = (level: number): SceneId[] => SCENES.filter((s) => s.unlockLevel === level).map((s) => s.id)

/** Requested scene if it exists and is unlocked, otherwise the default (forest). */
export function resolveScene(id: string | null | undefined, level: number): SceneId {
  return isUnlocked(id, level) ? (id as SceneId) : DEFAULT_SCENE
}

export type SceneSwipe = { kind: 'go'; scene: SceneId } | { kind: 'locked'; label: string; level: number }

/**
 * Result of a horizontal swipe: left = next, right = previous (no cycling).
 * null when there is no neighbor (edge). 'locked' when the neighbor needs a higher level.
 */
export function sceneSwipe(current: SceneId, dir: 'left' | 'right', level: number): SceneSwipe | null {
  const next = neighbor(current, dir === 'left' ? 1 : -1)
  if (!next) return null
  if (!isUnlocked(next, level)) return { kind: 'locked', label: sceneLabel(next), level: unlockLevel(next) }
  return { kind: 'go', scene: next }
}

export type SceneMenuItem = { id: SceneId; label: string; thumb: string; unlockLevel: number; locked: boolean; hidden: boolean }

/**
 * Menu list: unlocked first (swipe order), then locked by unlock level.
 * Only the next locked scene is shown in detail; the rest are `hidden` ("???").
 */
export function sceneMenu(level: number): SceneMenuItem[] {
  const open = SCENES.filter((s) => level >= s.unlockLevel).map((s) => ({ ...s, locked: false, hidden: false }))
  const locked = SCENES
    .filter((s) => level < s.unlockLevel)
    .sort((a, b) => a.unlockLevel - b.unlockLevel)
    .map((s, i) => ({ ...s, locked: true, hidden: i > 0 }))
  return [...open, ...locked]
}

export const unlockedCount = (level: number): number => SCENES.filter((s) => level >= s.unlockLevel).length
