import { describe, expect, it } from 'vitest'
import type { GameState } from '../../types/Game'
import type { HistoryEntry } from '../../types/History'
import { SHOP_ITEMS } from '../config/shop.config'
import { HISTORY_MAX } from './History'
import { xpToNext } from './Experience'
import { createGame } from './GameEngine'
import { decideSync, mergeGames, mergeHistory, totalXp } from './SaveMerge'
import { earnedEmbers, emberBalance } from './Shop'

const game = (p: Partial<GameState> = {}): GameState => ({ ...createGame(0), ...p })
const meta = (revision: number, dirty: boolean) => ({ userId: 'u', revision, dirty })

describe('decideSync', () => {
  it('pushes when there is no cloud save or this device is up to date', () => {
    expect(decideSync(null, null)).toBe('push')
    expect(decideSync(meta(3, true), 3)).toBe('push')
  })
  it('merges guest progress on first login', () => {
    expect(decideSync(null, 4)).toBe('merge')
  })
  it('adopts a newer cloud save unless the player also played here', () => {
    expect(decideSync(meta(3, false), 4)).toBe('adopt')
    expect(decideSync(meta(3, true), 4)).toBe('merge')
  })
})

describe('mergeGames', () => {
  it('total xp grows across levels', () => {
    expect(totalXp({ level: 3, experience: 0 })).toBeGreaterThan(totalXp({ level: 2, experience: xpToNext(2) - 1 }))
  })
  it('keeps the save with more progress whole, without adding items', () => {
    const a = game({ level: 2, inventory: { logs: 9, branches: 9, stones: 2, cardboard: 0 } })
    const b = game({ level: 5, inventory: { logs: 1, branches: 1, stones: 2, cardboard: 0 } })
    for (const m of [mergeGames(a, b), mergeGames(b, a)]) {
      expect(m.level).toBe(5)
      expect(m.inventory).toEqual(b.inventory)
    }
  })
  it('prefers local on a tie', () => {
    const a = game({ energy: 1 })
    expect(mergeGames(a, game({ energy: 5 })).energy).toBe(1)
  })
  it('keeps purchases of both sides, charging them without debt', () => {
    const [x, y] = SHOP_ITEMS
    const shop = game().shop
    const a = game({ level: 2, shop: { ...shop, owned: [x.id], spent: x.price } })
    const rich = game({ level: 500, shop: { ...shop, owned: [y.id], spent: y.price } })
    expect(mergeGames(a, rich).shop.owned.sort()).toEqual([x.id, y.id].sort())
    expect(mergeGames(a, rich).shop.spent).toBe(x.price + y.price)
    const poor = mergeGames(a, game({ level: 3 }))
    expect(poor.shop.spent).toBeLessThanOrEqual(earnedEmbers(poor))
    expect(emberBalance(poor)).toBeGreaterThanOrEqual(0)
  })
  it('is stable when merging a save with itself', () => {
    const a = game({ level: 4, experience: 10 })
    expect(mergeGames(a, a)).toEqual(a)
  })
})

describe('mergeHistory', () => {
  const e = (id: number, at: number, text = `t${at}`): HistoryEntry => ({ id, at, kind: 'action', text })
  it('joins without duplicates, newest first, with unique descending ids', () => {
    const m = mergeHistory([e(2, 30), e(1, 10)], [e(2, 20), e(1, 10)])
    expect(m.map((x) => x.at)).toEqual([30, 20, 10])
    expect(m.map((x) => x.id)).toEqual([3, 2, 1])
  })
  it('caps the size', () => {
    const many = (o: number) => Array.from({ length: HISTORY_MAX }, (_, i) => e(i, i * 2 + o))
    expect(mergeHistory(many(0), many(1))).toHaveLength(HISTORY_MAX)
  })
})
