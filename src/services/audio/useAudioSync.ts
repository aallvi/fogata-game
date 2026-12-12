import { useEffect } from 'react'
import { useGameStore } from '../../store/gameStore'
import { useViewStore } from '../../store/viewStore'
import { gameAudio } from './GameAudio'

/** Keeps the audio engine in sync with fire and sound prefs. Mount once (App). */
export function useAudioSync() {
  useEffect(() => {
    const syncFire = () => {
      const f = useGameStore.getState().fire
      gameAudio.setIntensity(f.intensity, f.isBurning)
    }
    const syncView = () => {
      const v = useViewStore.getState()
      gameAudio.setEnabled(v.sound, v.ambient)
    }
    syncFire()
    syncView()
    // browsers need a gesture to start audio
    const start = () => gameAudio.start()
    window.addEventListener('pointerdown', start, { once: true })
    const u1 = useGameStore.subscribe(syncFire)
    const u2 = useViewStore.subscribe(syncView)
    return () => {
      window.removeEventListener('pointerdown', start)
      u1()
      u2()
    }
  }, [])
}
