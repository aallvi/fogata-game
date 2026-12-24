/** Soft currency earned by playing (no real money). Display name lives here so it can be renamed. */
export const CURRENCY = { name: 'Ember', icon: '✦' } as const

export const EMBER_CONFIG = {
  /** granted for every level gained */
  perLevel: 2,
  /** 1 ember per this many seconds of lit fire, accumulated (offline included) */
  burnEverySeconds: 24 * 3600,
  /** chance of finding 1 ember each time a gathering run finishes */
  gatherChance: 0.05,
} as const

export type FlameSkinId = 'classic' | 'azure' | 'jade' | 'violet' | 'rose' | 'ice' | 'crimson' | 'rainbow' | 'christmas'
export type StyleId = 'default' | 'ghibli'
export type RockId = 'default' | 'dark' | 'light' | 'moss'
export type LogId = 'default' | 'birch' | 'carved'

type Mix = [number[], number[], number[]]
const ID: Mix = [[1, 0, 0], [0, 1, 0], [0, 0, 1]]

/**
 * Flame skin = channel mix of the base flame colors (rows give the output r,g,b as a dot product with the input rgb)
 * + the tint of the light that the fire throws on the scenery. `tip` = a second mix blended in toward the flame tips.
 */
export const FLAME_SKINS: Record<FlameSkinId, { mix: Mix; tip?: Mix; light: [number, number, number]; /** hue keeps rotating (mix is computed per frame) */ animated?: boolean }> = {
  classic: { mix: ID, light: [255, 112, 40] },
  azure: { mix: [[0, 0, 1], [0, 1, 0], [1, 0, 0]], light: [60, 140, 255] },
  jade: { mix: [[0, 1, 0], [1, 0, 0], [0, 0, 1]], light: [70, 235, 120] },
  violet: { mix: [[0.75, 0, 0], [0, 0.35, 0], [0.9, 0.1, 0]], light: [190, 80, 255] },
  rose: { mix: [[1, 0, 0], [0, 0.9, 0], [0.1, 1.3, 0.1]], light: [255, 110, 170] },
  ice: { mix: [[0.55, 0.45, 0.2], [0.5, 0.5, 0.35], [0.6, 0.6, 0.6]], light: [190, 215, 255] },
  crimson: { mix: [[1, 0, 0], [0.12, 0.12, 0], [0, 0, 0]], light: [255, 50, 50] },
  rainbow: { mix: ID, light: [220, 160, 255], animated: true },
  // green body, deep red tips
  christmas: { mix: [[0, 1, 0], [1, 0, 0], [0, 0, 0.2]], tip: [[1, 0, 0], [0.18, 0.2, 0], [0, 0, 0]], light: [120, 220, 90] },
}

/** Free defaults (always owned). Kinds with an 'off' default are atmosphere toggles. */
export const DEFAULT_EQUIPPED = {
  flame: 'classic',
  style: 'default',
  rocks: 'default',
  logs: 'default',
  ash: 'default',
  fireflies: 'off',
  sparks: 'off',
  smoke: 'off',
  aura: 'off',
} as const

export type ItemKind = keyof typeof DEFAULT_EQUIPPED
export type Equipped = Record<ItemKind, string>

/** Seasons: items are only sold inside the window (month/day, may wrap the new year) but stay owned forever. */
export type SeasonId = 'christmas'
export const SEASONS: Record<SeasonId, { label: string; from: [number, number]; to: [number, number] }> = {
  christmas: { label: 'Navidad', from: [12, 1], to: [1, 6] },
}

export type Category = 'Llamas' | 'Fogata' | 'Atmósfera' | 'Estilo' | 'Temporada'
export const CATEGORY_ORDER: Category[] = ['Temporada', 'Llamas', 'Fogata', 'Atmósfera', 'Estilo']

export interface ShopItem {
  id: string
  kind: ItemKind
  value: string
  name: string
  desc: string
  price: number
  /** player level needed to buy */
  minLevel: number
  category: Category
  season?: SeasonId
  /** kept in the code but not sold (nor shown) for now */
  hidden?: boolean
}

export const SHOP_ITEMS: readonly ShopItem[] = [
  { id: 'flame-azure', kind: 'flame', value: 'azure', name: 'Llama azul', desc: 'Fuego frío, de otro mundo', price: 8, minLevel: 5, category: 'Llamas' },
  { id: 'flame-jade', kind: 'flame', value: 'jade', name: 'Llama jade', desc: 'Cobre quemado', price: 12, minLevel: 7, category: 'Llamas' },
  { id: 'flame-violet', kind: 'flame', value: 'violet', name: 'Llama violeta', desc: 'Brasa de crepúsculo', price: 18, minLevel: 10, category: 'Llamas' },
  { id: 'flame-rose', kind: 'flame', value: 'rose', name: 'Llama rosa', desc: 'Dulce y cálida', price: 14, minLevel: 8, category: 'Llamas' },
  { id: 'flame-ice', kind: 'flame', value: 'ice', name: 'Llama de hielo', desc: 'Blanca, con un toque azul', price: 20, minLevel: 12, category: 'Llamas' },
  { id: 'flame-crimson', kind: 'flame', value: 'crimson', name: 'Llama carmesí', desc: 'Rojo profundo', price: 22, minLevel: 13, category: 'Llamas' },
  { id: 'flame-rainbow', kind: 'flame', value: 'rainbow', name: 'Llama arcoíris', desc: 'Cambia de color lentamente', price: 40, minLevel: 20, category: 'Llamas' },
  { id: 'rocks-dark', kind: 'rocks', value: 'dark', name: 'Rocas oscuras', desc: 'Piedra de obsidiana', price: 10, minLevel: 6, category: 'Fogata' },
  { id: 'rocks-light', kind: 'rocks', value: 'light', name: 'Rocas claras', desc: 'Piedra de río, pálida', price: 10, minLevel: 6, category: 'Fogata' },
  { id: 'rocks-moss', kind: 'rocks', value: 'moss', name: 'Rocas con musgo', desc: 'Cubiertas de musgo suave', price: 15, minLevel: 9, category: 'Fogata' },
  { id: 'logs-birch', kind: 'logs', value: 'birch', name: 'Troncos de abedul', desc: 'Corteza blanca con marcas', price: 18, minLevel: 11, category: 'Fogata' },
  { id: 'logs-carved', kind: 'logs', value: 'carved', name: 'Troncos tallados', desc: 'Runas que brillan con el fuego', price: 12, minLevel: 8, category: 'Fogata' },
  { id: 'ash-glow', kind: 'ash', value: 'glow', name: 'Cenizas brillantes', desc: 'Un lecho de brasas y destellos', price: 14, minLevel: 9, category: 'Fogata' },
  { id: 'atm-fireflies', kind: 'fireflies', value: 'on', name: 'Luciérnagas', desc: 'Pequeñas luces que flotan alrededor', price: 16, minLevel: 10, category: 'Atmósfera' },
  { id: 'atm-sparks', kind: 'sparks', value: 'on', name: 'Chispas doradas', desc: 'Más chispas, color oro', price: 20, minLevel: 12, category: 'Atmósfera' },
  { id: 'atm-smoke', kind: 'smoke', value: 'on', name: 'Humo de color', desc: 'Un humo pastel que cambia lento', price: 18, minLevel: 11, category: 'Atmósfera' },
  { id: 'atm-aura', kind: 'aura', value: 'on', name: 'Aura de luna', desc: 'Un halo plateado sobre el fuego', price: 24, minLevel: 14, category: 'Atmósfera' },
  { id: 'style-ghibli', kind: 'style', value: 'ghibli', name: 'Estilo pintado', desc: 'Look anime/acuarela (bosque y playa)', price: 30, minLevel: 15, category: 'Estilo', hidden: true },
  { id: 'flame-christmas', kind: 'flame', value: 'christmas', name: 'Llama de Navidad', desc: 'Verde con puntas rojas', price: 25, minLevel: 8, category: 'Temporada', season: 'christmas' },
]
