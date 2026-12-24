import { describe, expect, it } from 'vitest'
import { SCENES } from '../config/scenes.config'
import { isUnlocked, neighbor, resolveScene, sceneMenu, sceneSwipe, unlockedAt, unlockedCount } from './Scenes'

describe('isUnlocked', () => {
  it('by level', () => {
    expect(isUnlocked('forest', 1)).toBe(true)
    expect(isUnlocked('beach', 1)).toBe(false)
    expect(isUnlocked('beach', 2)).toBe(true)
    expect(isUnlocked('hill', 2)).toBe(false)
    expect(isUnlocked('hill', 3)).toBe(true)
    expect(isUnlocked('city', 3)).toBe(false)
    expect(isUnlocked('city', 4)).toBe(true)
    expect(isUnlocked('summit', 19)).toBe(false)
    expect(isUnlocked('summit', 20)).toBe(true)
    expect(isUnlocked('city', 99)).toBe(true)
  })
  it('unknown ids', () => {
    expect(isUnlocked('atlantis', 99)).toBe(false)
    expect(isUnlocked(null, 5)).toBe(false)
  })
})

describe('catalog', () => {
  it('20 scenes, unique ids, swipe order sorted by unlock level', () => {
    expect(SCENES.length).toBe(20)
    expect(new Set(SCENES.map((s) => s.id)).size).toBe(20)
    const lv = SCENES.map((s) => s.unlockLevel)
    expect([...lv].sort((a, b) => a - b)).toEqual(lv)
    expect(Math.max(...lv)).toBe(20)
  })
})

describe('neighbor', () => {
  it('follows swipe order', () => {
    expect(neighbor('forest', 1)).toBe('beach')
    expect(neighbor('beach', 1)).toBe('hill')
    expect(neighbor('hill', 1)).toBe('city')
    expect(neighbor('city', 1)).toBe('lake')
    expect(neighbor('city', -1)).toBe('hill')
  })
  it('no cycling at the edges', () => {
    expect(neighbor('forest', -1)).toBeNull()
    expect(neighbor('summit', 1)).toBeNull()
  })
})

describe('unlockedAt', () => {
  it('lists scenes unlocked at that exact level', () => {
    expect(unlockedAt(1)).toEqual(['forest'])
    expect(unlockedAt(2)).toEqual(['beach'])
    expect(unlockedAt(3)).toEqual(['hill'])
    expect(unlockedAt(4)).toEqual(['city'])
    expect(unlockedAt(20)).toEqual(['summit'])
    expect(unlockedAt(19)).toEqual(['fungi'])
  })
})

describe('resolveScene', () => {
  it('keeps unlocked, falls back to forest otherwise', () => {
    expect(resolveScene('beach', 2)).toBe('beach')
    expect(resolveScene('beach', 1)).toBe('forest')
    expect(resolveScene('city', 1)).toBe('forest')
    expect(resolveScene('volcano', 17)).toBe('volcano')
    expect(resolveScene('volcano', 10)).toBe('forest')
    expect(resolveScene(null, 10)).toBe('forest')
  })
})

describe('sceneSwipe', () => {
  it('left = next, right = previous', () => {
    expect(sceneSwipe('forest', 'left', 2)).toEqual({ kind: 'go', scene: 'beach' })
    expect(sceneSwipe('beach', 'right', 2)).toEqual({ kind: 'go', scene: 'forest' })
  })
  it('locked neighbor gives its level', () => {
    expect(sceneSwipe('forest', 'left', 1)).toEqual({ kind: 'locked', label: 'Playa', level: 2 })
    expect(sceneSwipe('beach', 'left', 2)).toEqual({ kind: 'locked', label: 'Cerro', level: 3 })
  })
  it('edges do nothing', () => {
    expect(sceneSwipe('forest', 'right', 99)).toBeNull()
    expect(sceneSwipe('summit', 'left', 99)).toBeNull()
  })
})

describe('sceneMenu', () => {
  it('unlocked first, then locked by level; only the next locked is detailed', () => {
    const m = sceneMenu(1)
    expect(m.slice(0, 2).map((i) => i.id)).toEqual(['forest', 'beach'])
    const locked = m.filter((i) => i.locked)
    expect(locked.length).toBe(19)
    expect(locked[0]).toMatchObject({ id: 'beach', hidden: false })
    expect(locked.slice(1).every((i) => i.hidden)).toBe(true)
  })
  it('everything open at a high level', () => {
    expect(sceneMenu(Infinity).every((i) => !i.locked)).toBe(true)
    expect(unlockedCount(3)).toBe(3)
    expect(unlockedCount(Infinity)).toBe(20)
  })
})
