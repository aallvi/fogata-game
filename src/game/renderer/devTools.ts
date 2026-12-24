import { SCENE_IDS, ZOOM_MAX, ZOOM_MIN } from '../config/renderer.config'
import { useViewStore } from '../../store/viewStore'
import type { FireScene } from './FireScene'
import type { ArtStyle } from './scenes/ghibli'
import { DEFAULT_EQUIPPED, type Equipped, type FlameSkinId } from '../config/shop.config'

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
  let style: ArtStyle = 'default'
  const setStyle = (s: ArtStyle) => {
    style = s
    scene.setStyle(s)
    try {
      localStorage.setItem('ember:style', s)
    } catch {
      // ignore
    }
    return `estilo: ${s}`
  }
  const api = {
    style: (s: ArtStyle = 'ghibli') => setStyle(s),
    look: (o: Partial<Equipped>) => (scene.setLook({ ...DEFAULT_EQUIPPED, ...o } as Equipped), o),
    skin: (id: FlameSkinId = 'azure') => (scene.setFlameSkin(id), `llama: ${id}`),
    help() {
      console.info(
        `ember.scene('${SCENE_IDS.join("' | '")}')\nember.preview(true | false)  todos los escenarios abiertos\nember.fire(0..100 | null)\nember.zoom(${ZOOM_MIN}..${ZOOM_MAX})\nember.style('ghibli' | 'default')  estilo alternativo (bosque, playa)\nember.look({ rocks: 'moss', logs: 'birch', ash: 'glow', fireflies: 'on', sparks: 'on', smoke: 'on', aura: 'on' })  o ?look=rocks:moss,aura:on\nember.skin('classic' | 'azure' | 'jade' | 'violet')  color de llama\nember.state()\nURL: ?skin=azure · ?style=ghibli · ?preview=1 · ?scene=volcano&fire=100 · ?events=fast (eventos de escena seguidos)\nTeclas: G estilo · B escenario · P vista previa · F intensidad`,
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
  let saved: string | null = null
  try {
    saved = localStorage.getItem('ember:style')
  } catch {
    // ignore
  }
  const qs = q.get('style') ?? saved
  if (qs === 'ghibli') setStyle('ghibli')
  if (q.has('look')) {
    const o = Object.fromEntries(q.get('look')!.split(',').map((kv) => kv.split(':')))
    scene.setLook({ ...DEFAULT_EQUIPPED, ...o } as Equipped)
  }
  if (q.has('skin')) scene.setFlameSkin(q.get('skin') as FlameSkinId)
  if (q.has('fire')) fire(q.get('fire') === 'real' ? null : parseFloat(q.get('fire')!))

  const onKey = (e: KeyboardEvent) => {
    if (e.ctrlKey || e.metaKey || e.altKey || (e.target as HTMLElement)?.tagName === 'INPUT') return
    const k = e.key.toLowerCase()
    if (k === 'g') setStyle(style === 'ghibli' ? 'default' : 'ghibli')
    else if (k === 'b') vs().setScene(next(SCENE_IDS, vs().scene))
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
