import { create } from 'zustand'
import { DEFAULT_SCENE, ZOOM_DEFAULT, ZOOM_MAX, ZOOM_MIN, type SceneId } from '../game/config/renderer.config'
import { isUnlocked, resolveScene } from '../game/engine/Scenes'
import type { ItemKind } from '../game/config/shop.config'
import { useGameStore } from './gameStore'

const KEY = 'ember:scene'
const ZKEY = 'ember:zoom'
const SKEY = 'ember:sound'
const AKEY = 'ember:ambient'

/** `?scene=beach&zoom=0.7` overrides the saved choice (handy to try looks). */
const query = (k: string) => {
  try {
    return new URLSearchParams(location.search).get(k)
  } catch {
    return null
  }
}

const PKEY = 'ember:preview'

/** Preview mode: every scene open regardless of level (`?preview=1` / `?preview=0`, `ember.preview()`, key P). Not part of the save. */
function loadPreview(): boolean {
  try {
    const q = query('preview')
    if (q !== null) localStorage.setItem(PKEY, q === '0' ? '0' : '1')
    return localStorage.getItem(PKEY) === '1'
  } catch {
    return false
  }
}
const initialPreview = loadPreview()

const SPKEY = 'ember:shopPreview'
/** Shop preview: every item unlocked and wearable for free, view only (`?shop=all` / `?shop=0`). Not part of the save. */
function loadShopPreview(): boolean {
  try {
    const q = query('shop')
    if (q !== null) localStorage.setItem(SPKEY, q === 'all' || q === '1' ? '1' : '0')
    return localStorage.getItem(SPKEY) === '1'
  } catch {
    return false
  }
}

/** Level used for scene unlocks: the real one, or everything while previewing. */
export const sceneLevel = (level: number, preview = useViewStore.getState().preview): number => (preview ? Infinity : level)

function load(): SceneId {
  try {
    return resolveScene(query('scene') ?? localStorage.getItem(KEY), sceneLevel(useGameStore.getState().level, initialPreview))
  } catch {
    return DEFAULT_SCENE
  }
}

const clampZoom = (z: number) => Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, z))

function loadZoom(): number {
  try {
    const v = parseFloat(query('zoom') ?? localStorage.getItem(ZKEY) ?? '')
    return Number.isFinite(v) ? clampZoom(v) : ZOOM_DEFAULT
  } catch {
    return ZOOM_DEFAULT
  }
}

const loadFlag = (k: string) => {
  try {
    return localStorage.getItem(k) !== '0'
  } catch {
    return true
  }
}

interface ViewStore {
  scene: SceneId
  /** ZOOM_MIN..ZOOM_MAX; ZOOM_MAX = closest (default view) */
  zoom: number
  /** all sound (fire + ambient + effects) */
  sound: boolean
  /** ambient layer; only audible while sound is on (fire can never be muted alone) */
  ambient: boolean
  /** all scenes open (preview, not saved in the game) */
  preview: boolean
  setPreview: (on: boolean) => void
  /** shop preview: all items unlocked, worn only visually */
  shopPreview: boolean
  setShopPreview: (on: boolean) => void
  /** looks worn during the shop preview (over the real equipped ones) */
  previewEquipped: Partial<Record<ItemKind, string>>
  setPreviewKind: (kind: ItemKind, value: string) => void
  setScene: (s: SceneId) => void
  setSound: (on: boolean) => void
  setAmbient: (on: boolean) => void
  setZoom: (z: number) => void
  /** true while a vertical action swipe is being dragged (mutes the hand over the fire) */
  swipeDragging: boolean
  setSwipeDragging: (on: boolean) => void
}

const save = (k: string, v: string) => {
  try {
    localStorage.setItem(k, v)
  } catch {
    // ignore
  }
}

/** Visual-only preferences (not part of the game save). */
export const useViewStore = create<ViewStore>((set) => ({
  scene: load(),
  preview: initialPreview,
  setPreview: (preview) => {
    save(PKEY, preview ? '1' : '0')
    set({ preview })
    if (!isUnlocked(useViewStore.getState().scene, sceneLevel(useGameStore.getState().level, preview))) set({ scene: DEFAULT_SCENE })
  },
  shopPreview: loadShopPreview(),
  previewEquipped: {},
  setShopPreview: (shopPreview) => {
    save(SPKEY, shopPreview ? '1' : '0')
    set({ shopPreview, previewEquipped: {} })
  },
  setPreviewKind: (kind, value) => set({ previewEquipped: { ...useViewStore.getState().previewEquipped, [kind]: value } }),
  zoom: loadZoom(),
  swipeDragging: false,
  setSwipeDragging: (swipeDragging) => set({ swipeDragging }),
  sound: loadFlag(SKEY),
  ambient: loadFlag(AKEY),
  setSound: (sound) => {
    save(SKEY, sound ? '1' : '0')
    set({ sound })
  },
  setAmbient: (ambient) => {
    save(AKEY, ambient ? '1' : '0')
    set({ ambient })
  },
  setScene: (scene) => {
    save(KEY, scene)
    set({ scene })
  },
  setZoom: (z) => {
    const zoom = clampZoom(z)
    save(ZKEY, String(zoom))
    set({ zoom })
  },
}))

/** Re-validates the scene if the level changes (e.g. a reset save). */
useGameStore.subscribe((g, prev) => {
  if (g.level === prev.level) return
  const cur = useViewStore.getState().scene
  if (!isUnlocked(cur, sceneLevel(g.level))) useViewStore.setState({ scene: DEFAULT_SCENE })
})
