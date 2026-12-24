import type { GameState, ShopState } from '../../types/Game'
import { DEFAULT_EQUIPPED, EMBER_CONFIG, SEASONS, SHOP_ITEMS, type Equipped, type ItemKind, type ShopItem } from '../config/shop.config'

export const createShop = (): ShopState => ({ owned: [], spent: 0, bonus: 0, equipped: { ...DEFAULT_EQUIPPED } })

/** Items that are sold / shown (hidden ones stay in the catalog but are not offered). */
export const visibleItems = (): ShopItem[] => SHOP_ITEMS.filter((i) => !i.hidden)

export const findItem = (id: string): ShopItem | undefined => SHOP_ITEMS.find((i) => i.id === id)

/** Total embers earned so far: levels gained + lit-fire time. Derived, so no engine hooks are needed. */
export const earnedEmbers = (g: Pick<GameState, 'level' | 'fire' | 'shop'>): number =>
  Math.max(0, g.shop.bonus) +
  Math.max(0, g.level - 1) * EMBER_CONFIG.perLevel +
  Math.floor(Math.max(0, g.fire.totalBurnSeconds) / EMBER_CONFIG.burnEverySeconds)

export const emberBalance = (g: Pick<GameState, 'level' | 'fire' | 'shop'>): number =>
  Math.max(0, earnedEmbers(g) - g.shop.spent)

export const isOwned = (shop: ShopState, id: string): boolean => shop.owned.includes(id)

/** Is this item currently worn? */
export const isEquipped = (shop: ShopState, item: ShopItem): boolean => shop.equipped[item.kind] === item.value

/** True if the item is not seasonal, or `now` is inside its season window (month/day, wraps the new year). */
export function inSeason(item: ShopItem, now: Date | number = Date.now()): boolean {
  if (!item.season) return true
  const d = new Date(now)
  const md = (d.getMonth() + 1) * 100 + d.getDate()
  const { from, to } = SEASONS[item.season]
  const a = from[0] * 100 + from[1]
  const b = to[0] * 100 + to[1]
  return a <= b ? md >= a && md <= b : md >= a || md <= b
}

/** Buys the item and equips it. Returns the same object when it can't be bought. */
export function buyItem(g: GameState, id: string, now: Date | number = Date.now()): GameState {
  const item = findItem(id)
  if (!item || item.hidden || isOwned(g.shop, id) || !inSeason(item, now) || g.level < item.minLevel || emberBalance(g) < item.price) return g
  return {
    ...g,
    shop: {
      ...g.shop,
      owned: [...g.shop.owned, id],
      spent: g.shop.spent + item.price,
      equipped: { ...g.shop.equipped, [item.kind]: item.value },
    },
  }
}

/** Wears an owned item. Returns the same object when not owned / already worn. */
export function equipItem(g: GameState, id: string): GameState {
  const item = findItem(id)
  if (!item || !isOwned(g.shop, id) || isEquipped(g.shop, item)) return g
  return { ...g, shop: { ...g.shop, equipped: { ...g.shop.equipped, [item.kind]: item.value } } }
}

/** Goes back to the free default of that kind (flame 'classic', style 'default', atmosphere 'off'...). */
export function unequipKind(g: GameState, kind: ItemKind): GameState {
  if (g.shop.equipped[kind] === DEFAULT_EQUIPPED[kind]) return g
  return { ...g, shop: { ...g.shop, equipped: { ...g.shop.equipped, [kind]: DEFAULT_EQUIPPED[kind] } } }
}

/** Tolerant parse of a saved shop (unknown ids / values dropped, equipped must be owned). */
export function parseShop(d: unknown): ShopState {
  const o = (d ?? {}) as { owned?: unknown; spent?: unknown; bonus?: unknown; equipped?: Record<string, unknown> }
  const owned = [...new Set(Array.isArray(o.owned) ? o.owned.filter((id): id is string => typeof id === 'string' && !!findItem(id)) : [])]
  const equipped = { ...DEFAULT_EQUIPPED } as Equipped
  for (const kind of Object.keys(DEFAULT_EQUIPPED) as ItemKind[]) {
    const it = SHOP_ITEMS.find((i) => i.kind === kind && i.value === o.equipped?.[kind])
    if (it && owned.includes(it.id)) equipped[kind] = it.value
  }
  const n = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(0, v) : 0)
  return { owned, spent: n(o.spent), bonus: Math.floor(n(o.bonus)), equipped }
}
