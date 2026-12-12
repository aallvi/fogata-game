import { create } from 'zustand'
import { DEFAULT_SCENE, SCENE_IDS, ZOOM_MAX, ZOOM_MIN, type SceneId } from '../game/config/renderer.config'

const KEY = 'ember:scene'
const ZKEY = 'ember:zoom'

/** `?scene=beach&zoom=0.7` overrides the saved choice (handy to try looks). */
const query = (k: string) => {
  try {
    return new URLSearchParams(location.search).get(k)
  } catch {
    return null
  }
}

const pick = <T extends string>(ids: readonly T[], v: string | null, fallback: T): T => (ids as readonly string[]).includes(v ?? '') ? (v as T) : fallback

function load(): SceneId {
  try {
    return pick(SCENE_IDS, query('scene') ?? localStorage.getItem(KEY), DEFAULT_SCENE)
  } catch {
    return DEFAULT_SCENE
  }
}

const clampZoom = (z: number) => Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, z))

function loadZoom(): number {
  try {
    const v = parseFloat(query('zoom') ?? localStorage.getItem(ZKEY) ?? '')
    return Number.isFinite(v) ? clampZoom(v) : ZOOM_MAX
  } catch {
    return ZOOM_MAX
  }
}

interface ViewStore {
  scene: SceneId
  /** ZOOM_MIN..ZOOM_MAX; ZOOM_MAX = closest (default view) */
  zoom: number
  setScene: (s: SceneId) => void
  setZoom: (z: number) => void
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
  zoom: loadZoom(),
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
