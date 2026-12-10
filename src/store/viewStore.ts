import { create } from 'zustand'
import { DEFAULT_SCENE, SCENE_IDS, ZOOM_MAX, ZOOM_MIN, type SceneId } from '../game/config/renderer.config'

const KEY = 'ember:scene'
const ZKEY = 'ember:zoom'

function load(): SceneId {
  try {
    const v = localStorage.getItem(KEY)
    return (SCENE_IDS as readonly string[]).includes(v ?? '') ? (v as SceneId) : DEFAULT_SCENE
  } catch {
    return DEFAULT_SCENE
  }
}

const clampZoom = (z: number) => Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, z))

function loadZoom(): number {
  try {
    const v = parseFloat(localStorage.getItem(ZKEY) ?? '')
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

/** Visual-only preferences (not part of the game save). */
export const useViewStore = create<ViewStore>((set) => ({
  scene: load(),
  zoom: loadZoom(),
  setScene: (scene) => {
    try {
      localStorage.setItem(KEY, scene)
    } catch {
      // ignore
    }
    set({ scene })
  },
  setZoom: (z) => {
    const zoom = clampZoom(z)
    try {
      localStorage.setItem(ZKEY, String(zoom))
    } catch {
      // ignore
    }
    set({ zoom })
  },
}))
