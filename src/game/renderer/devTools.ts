import { SCENE_IDS, VIEW_IDS, ZOOM_MAX, ZOOM_MIN } from '../config/renderer.config'
import { useViewStore } from '../../store/viewStore'
import type { FireScene } from './FireScene'

const next = <T,>(list: readonly T[], cur: T) => list[(list.indexOf(cur) + 1) % list.length]
const FIRE_STEPS: (number | null)[] = [100, 75, 45, 15, 5, 0, null]

/**
 * Console helpers to try looks without touching the game state: `ember.help()`.
 * Also via URL: ?view=aerial&scene=beach&zoom=0.8&fire=100&debug
 * Keys: V = next view · B = next scene · F = cycle fire (100/75/45/15/5/off/real)
 */
export function installDevTools(scene: FireScene) {
  const vs = () => useViewStore.getState()
  let fireIdx = FIRE_STEPS.length - 1
  const fire = (v: number | null) => {
    scene.setDebugFire(v)
    fireIdx = Math.max(0, FIRE_STEPS.indexOf(v))
    return v === null ? 'fuego real' : `fuego forzado ${v}`
  }
  const api = {
    help() {
      console.info(
        `ember.view('${VIEW_IDS.join("' | '")}')\nember.scene('${SCENE_IDS.join("' | '")}')\nember.fire(0..100 | null)\nember.zoom(${ZOOM_MIN}..${ZOOM_MAX})\nember.debug(true|false)   // marca sitios de mascota\nember.state()\nTeclas: V plano · B escenario · F intensidad`,
      )
    },
    view: (v: (typeof VIEW_IDS)[number]) => (vs().setView(v), v),
    scene: (s: (typeof SCENE_IDS)[number]) => (vs().setScene(s), s),
    fire,
    zoom: (z: number) => (vs().setZoom(z), z),
    debug: (on = true) => scene.setDebugMarks(on),
    state: () => ({ view: vs().view, scene: vs().scene, zoom: vs().zoom }),
  }
  ;(window as unknown as { ember: typeof api }).ember = api

  const q = new URLSearchParams(location.search)
  if (q.has('fire')) fire(q.get('fire') === 'real' ? null : parseFloat(q.get('fire')!))
  if (q.has('debug')) scene.setDebugMarks(true)

  const onKey = (e: KeyboardEvent) => {
    if (e.ctrlKey || e.metaKey || e.altKey || (e.target as HTMLElement)?.tagName === 'INPUT') return
    const k = e.key.toLowerCase()
    if (k === 'v') vs().setView(next(VIEW_IDS, vs().view))
    else if (k === 'b') vs().setScene(next(SCENE_IDS, vs().scene))
    else if (k === 'f') {
      fireIdx = (fireIdx + 1) % FIRE_STEPS.length
      scene.setDebugFire(FIRE_STEPS[fireIdx])
    }
  }
  window.addEventListener('keydown', onKey)
  return () => {
    window.removeEventListener('keydown', onKey)
    delete (window as unknown as { ember?: unknown }).ember
  }
}
