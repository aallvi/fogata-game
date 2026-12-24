import { describe, expect, it } from 'vitest'
import { createGame } from './GameEngine'
import { buyItem, earnedEmbers, emberBalance, equipItem, inSeason, parseShop, unequipKind } from './Shop'
import { EMBER_CONFIG, SHOP_ITEMS } from '../config/shop.config'

const rich = () => {
  const g = createGame(0)
  return { ...g, level: 10, fire: { ...g.fire, totalBurnSeconds: 10 * EMBER_CONFIG.burnEverySeconds } }
}

describe('embers', () => {
  it('earned from levels and lit time', () => {
    const g = createGame(0)
    expect(earnedEmbers(g)).toBe(0)
    expect(earnedEmbers({ ...g, level: 3 })).toBe(2 * EMBER_CONFIG.perLevel)
    expect(earnedEmbers({ ...g, fire: { ...g.fire, totalBurnSeconds: EMBER_CONFIG.burnEverySeconds * 2.5 } })).toBe(2)
  })
})

describe('buy / equip', () => {
  it('cannot buy without balance', () => {
    const g = createGame(0)
    expect(buyItem(g, 'flame-azure')).toBe(g)
  })
  it('buys, spends and equips', () => {
    const g = rich()
    const before = emberBalance(g)
    const n = buyItem(g, 'flame-azure')
    expect(n.shop.owned).toEqual(['flame-azure'])
    expect(n.shop.equipped.flame).toBe('azure')
    expect(emberBalance(n)).toBe(before - 8)
  })
  it('needs the item level', () => {
    const g = { ...rich(), level: 6 }
    expect(buyItem(g, 'flame-violet')).toBe(g)
    expect(buyItem(g, 'flame-azure')).not.toBe(g)
  })
  it('hidden items cannot be bought', () => {
    const g = { ...rich(), level: 30 }
    expect(buyItem(g, 'style-ghibli')).toBe(g)
  })
  it('does not buy twice or unknown ids', () => {
    const n = buyItem(rich(), 'flame-azure')
    expect(buyItem(n, 'flame-azure')).toBe(n)
    expect(buyItem(n, 'nope')).toBe(n)
  })
  it('equip only owned; unequip returns to default', () => {
    const g = rich()
    expect(equipItem(g, 'flame-jade')).toBe(g)
    let n = buyItem(buyItem(g, 'flame-azure'), 'flame-jade')
    expect(n.shop.equipped.flame).toBe('jade')
    n = equipItem(n, 'flame-azure')
    expect(n.shop.equipped.flame).toBe('azure')
    expect(unequipKind(n, 'flame').shop.equipped.flame).toBe('classic')
  })
})

describe('seasons', () => {
  const xmas = SHOP_ITEMS.find((i) => i.id === 'flame-christmas')!
  it('window wraps the new year', () => {
    expect(inSeason(xmas, new Date(2026, 11, 24))).toBe(true)
    expect(inSeason(xmas, new Date(2027, 0, 5))).toBe(true)
    expect(inSeason(xmas, new Date(2027, 0, 7))).toBe(false)
    expect(inSeason(xmas, new Date(2026, 5, 1))).toBe(false)
  })
  it('only buyable in season, stays owned', () => {
    const g = { ...rich(), level: 20 }
    expect(buyItem(g, 'flame-christmas', new Date(2026, 5, 1))).toBe(g)
    const n = buyItem(g, 'flame-christmas', new Date(2026, 11, 20))
    expect(n.shop.owned).toContain('flame-christmas')
    expect(equipItem(n, 'flame-christmas')).toBe(n)
  })
})

describe('atmosphere toggles', () => {
  it('buy equips, unequip returns to off', () => {
    const n = buyItem({ ...rich(), level: 20 }, 'atm-fireflies')
    expect(n.shop.equipped.fireflies).toBe('on')
    expect(unequipKind(n, 'fireflies').shop.equipped.fireflies).toBe('off')
  })
})

describe('parseShop', () => {
  it('tolerates garbage and drops equipped items that are not owned', () => {
    expect(parseShop(undefined).owned).toEqual([])
    const s = parseShop({ owned: ['flame-azure', 'x', 5], spent: 10, equipped: { flame: 'jade', style: 'ghibli' } })
    expect(s.owned).toEqual(['flame-azure'])
    expect(s.equipped).toMatchObject({ flame: 'classic', style: 'default', rocks: 'default', fireflies: 'off' })
    expect(parseShop({ owned: ['flame-azure'], equipped: { flame: 'azure' } }).equipped.flame).toBe('azure')
  })
})
