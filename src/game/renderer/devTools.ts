import { SCENE_IDS, ZOOM_MAX, ZOOM_MIN } from '../config/renderer.config'
import { useViewStore } from '../../store/viewStore'
import type { FireScene } from './FireScene'

const next = <T,>(list: readonly T[], cur: T) => list[(list.indexOf(cur) + 1) % list.length]
const FIRE_STEPS: (number | null)[] = [100, 75, 45, 15, 5, 0, null]

/**
 * Console helpers to try looks without touching the game state: `ember.help()`.
 * Also via URL: ?scene=beach&zoom=0.8&fire=100
 * Keys: B = next scene · F = cycle fire (100/75/45/15/5/off/real)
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
        `ember.scene('${SCENE_IDS.join("' | '")}')\nember.preview(true | false)  todos los escenarios abiertos\nember.fire(0..100 | null)\nember.zoom(${ZOOM_MIN}..${ZOOM_MAX})\nember.state()\nURL: ?preview=1 · ?scene=volcano&fire=100 · ?events=fast (eventos de escena seguidos)\nTeclas: B escenario · P vista previa · F intensidad`,
      )
    },
    scene: (s: (typeof SCENE_IDS)[number]) => (vs().setScene(s), s),
    preview: (on = true) => (vs().setPreview(on), on ? 'vista previa: todos los escenarios' : 'vista previa apagada'),
    fire,
    zoom: (z: number) => (vs().setZoom(z), z),
    state: () => ({ scene: vs().scene, zoom: vs().zoom }),
  }
  ;(window as unknown as { ember: typeof api }).ember = api

  const q = new URLSearchParams(location.search)
  if (q.has('fire')) fire(q.get('fire') === 'real' ? null : parseFloat(q.get('fire')!))

  const onKey = (e: KeyboardEvent) => {
    if (e.ctrlKey || e.metaKey || e.altKey || (e.target as HTMLElement)?.tagName === 'INPUT') return
    const k = e.key.toLowerCase()
    if (k === 'b') vs().setScene(next(SCENE_IDS, vs().scene))
    else if (k === 'p') vs().setPreview(!vs().preview)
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
