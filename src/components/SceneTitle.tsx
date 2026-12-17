import { useEffect, useRef } from 'react'
import { sceneLabel } from '../game/engine/Scenes'
import { useGameStore } from '../store/gameStore'
import { useViewStore } from '../store/viewStore'

/** Announces the scene name (floating notice, same as the locked-scene one) whenever the scene changes. */
export function SceneTitle() {
  const scene = useViewStore((s) => s.scene)
  const prev = useRef(scene)

  useEffect(() => {
    if (prev.current === scene) return
    prev.current = scene
    useGameStore.getState().notice(sceneLabel(scene))
  }, [scene])

  return null
}
