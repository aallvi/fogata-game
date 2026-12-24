import { useState } from 'react'
import { CATEGORY_ORDER, CURRENCY, EMBER_CONFIG, SEASONS, type ShopItem } from '../game/config/shop.config'
import { emberBalance, inSeason, isEquipped, isOwned, visibleItems } from '../game/engine/Shop'
import { useGameStore } from '../store/gameStore'
import { useViewStore } from '../store/viewStore'
import { DEFAULT_EQUIPPED } from '../game/config/shop.config'

const SWATCH: Record<string, string> = {
  'flame-azure': 'radial-gradient(circle at 50% 80%, #d8f4ff, #3a8cff 45%, #0a1a5a)',
  'flame-jade': 'radial-gradient(circle at 50% 80%, #e8ffd0, #46eb78 45%, #063a1c)',
  'flame-violet': 'radial-gradient(circle at 50% 80%, #f6dcff, #be50ff 45%, #2a0a4a)',
  'flame-rose': 'radial-gradient(circle at 50% 80%, #ffe0f0, #ff6aaa 45%, #5a0a2a)',
  'flame-ice': 'radial-gradient(circle at 50% 80%, #ffffff, #bcd8ff 45%, #2a3a5a)',
  'flame-crimson': 'radial-gradient(circle at 50% 80%, #ffb0a0, #d01818 45%, #2a0404)',
  'flame-rainbow': 'linear-gradient(120deg, #ff5a5a, #ffd24a, #5aff8a, #5ab4ff, #b45aff)',
  'flame-christmas': 'radial-gradient(circle at 50% 85%, #d8ffc8, #3cc85a 38%, #c8201e 80%)',
  'rocks-dark': 'radial-gradient(circle at 35% 30%, #5a5a64, #1c1c22 70%)',
  'rocks-light': 'radial-gradient(circle at 35% 30%, #f2eee4, #9a968c 70%)',
  'rocks-moss': 'radial-gradient(circle at 40% 25%, #7fae4a, #3a5a2a 35%, #4a4640 36%, #2a2824)',
  'logs-birch': 'repeating-linear-gradient(90deg, #efe9dc 0 9px, #3a342c 9px 10px)',
  'logs-carved': 'linear-gradient(#b8844a, #5a3a1c), radial-gradient(circle, #ffb050, transparent)',
  'ash-glow': 'radial-gradient(circle at 50% 55%, #ffc060, #e8501a 30%, #3a2a22 65%)',
  'atm-fireflies': 'radial-gradient(circle at 30% 40%, #e8ff90 0 3px, transparent 4px), radial-gradient(circle at 70% 60%, #e8ff90 0 3px, transparent 4px), radial-gradient(circle at 55% 25%, #e8ff90 0 2px, transparent 3px), #0a1a12',
  'atm-sparks': 'radial-gradient(circle at 30% 60%, #ffe080 0 2px, transparent 3px), radial-gradient(circle at 60% 30%, #ffd040 0 3px, transparent 4px), radial-gradient(circle at 75% 70%, #fff0a0 0 2px, transparent 3px), #1a0c04',
  'atm-smoke': 'linear-gradient(120deg, #ff8fb8, #b8ff9f 50%, #8fd8ff)',
  'atm-aura': 'radial-gradient(circle, #0a0e24 40%, #e8eeff 50%, #0a0e24 62%)',
  'style-ghibli': 'linear-gradient(#f6c98a, #8fbf9a 55%, #4a7a5a)',
}

export function Shop() {
  const [open, setOpen] = useState(false)
  const [tab, setTab] = useState<'store' | 'owned'>('store')
  const shop = useGameStore((s) => s.shop)
  const balance = useGameStore((s) => emberBalance(s))
  const level = useGameStore((s) => s.level)
  const buy = useGameStore((s) => s.buy)
  const equip = useGameStore((s) => s.equip)
  const unequip = useGameStore((s) => s.unequip)

  const preview = useViewStore((s) => s.shopPreview)
  const tryOn = useViewStore((s) => s.previewEquipped)
  const setShopPreview = useViewStore((s) => s.setShopPreview)
  const setPreviewKind = useViewStore((s) => s.setPreviewKind)
  /** is this item worn: the free try-on while previewing, else the saved one */
  const worn = (item: ShopItem) => (preview ? tryOn[item.kind] ?? shop.equipped[item.kind] : shop.equipped[item.kind]) === item.value

  const act = (item: ShopItem) => {
    if (preview) return setPreviewKind(item.kind, worn(item) ? DEFAULT_EQUIPPED[item.kind] : item.value)
    if (!isOwned(shop, item.id)) buy(item.id)
    else if (isEquipped(shop, item)) unequip(item.kind)
    else equip(item.id)
  }
  const catalog = visibleItems()
  const ownedItems = catalog.filter((i) => isOwned(shop, i.id))
  const items = preview ? catalog : tab === 'store' ? catalog.filter((i) => !isOwned(shop, i.id) && inSeason(i)) : ownedItems
  const groups = CATEGORY_ORDER.map((cat) => ({ cat, list: items.filter((i) => i.category === cat) })).filter((g) => g.list.length > 0)

  return (
    <div className="shop-wrap">
      <button className="history-btn" onClick={() => setOpen(true)} aria-label="Tienda" aria-expanded={open}>
        <span className="shop-icon">{CURRENCY.icon}</span>
      </button>
      {open && (
        <div className="sheet-backdrop" onClick={() => setOpen(false)}>
          <section className="sheet" role="dialog" aria-label="Tienda" onClick={(e) => e.stopPropagation()}>
            <header>
              <h2>Tienda</h2>
              <span className="ember-balance">{CURRENCY.icon} {balance} {CURRENCY.name}</span>
              <button className="sheet-close" onClick={() => setOpen(false)} aria-label="Cerrar">✕</button>
            </header>
            {preview && (
              <p className="scene-preview">
                Vista previa: todo desbloqueado, sin gastar {CURRENCY.name}{' '}
                <button onClick={() => setShopPreview(false)}>Salir</button>
              </p>
            )}
            {!preview && <div className="shop-tabs" role="tablist">
              <button role="tab" aria-selected={tab === 'store'} className={tab === 'store' ? 'on' : ''} onClick={() => setTab('store')}>Disponible</button>
              <button role="tab" aria-selected={tab === 'owned'} className={tab === 'owned' ? 'on' : ''} onClick={() => setTab('owned')}>Comprado ({ownedItems.length})</button>
            </div>}
            {!preview && tab === 'store' && <p className="shop-hint">
              Ganas {CURRENCY.name} al subir de nivel (+{EMBER_CONFIG.perLevel}) y por cada {EMBER_CONFIG.burnEverySeconds / 3600} h acumuladas con la fogata encendida.
            </p>}
            {items.length === 0 && <p className="shop-hint">{tab === 'store' ? 'Ya compraste todo' : 'Aún no compraste nada'}</p>}
            {groups.map((g) => (
              <div key={g.cat}>
                <h4 className="shop-cat">{g.cat}</h4>
                <div className="shop-grid">
                  {g.list.map((item) => {
                    const owned = preview || isOwned(shop, item.id)
                    const on = preview ? worn(item) : isEquipped(shop, item)
                    const lowLevel = !owned && level < item.minLevel
                    const cant = lowLevel || (!owned && balance < item.price)
                    return (
                      <button key={item.id} className={`scene-card shop-card${on ? ' on' : ''}${cant ? ' locked' : ''}`} disabled={cant} title={item.season ? `${item.desc} · Temporada: ${SEASONS[item.season].label}` : item.desc} onClick={() => act(item)}>
                        <div className="shop-thumb" style={{ background: SWATCH[item.id] }} />
                        <b>{item.name}</b>
                        <small className="shop-state">
                          {on ? '✔ Puesto' : owned ? 'Usar' : lowLevel ? `Nivel ${item.minLevel}` : `${CURRENCY.icon} ${item.price}`}
                        </small>
                      </button>
                    )
                  })}
                </div>
              </div>
            ))}
          </section>
        </div>
      )}
    </div>
  )
}
