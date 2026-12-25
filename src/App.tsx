import { useEffect, useRef } from 'react'
import { FireCanvas } from './components/FireCanvas'
import { Inventory } from './components/Inventory'
import { Settings } from './components/Settings'
import { SceneMenu } from './components/SceneMenu'
import { SceneTitle } from './components/SceneTitle'
import { History } from './components/History'
import { Shop } from './components/Shop'
import { EnergyBar } from './components/EnergyBar'
import { XpBar } from './components/XpBar'
import { Contemplation } from './components/Contemplation'
import { FloatingText } from './components/FloatingText'
import { Tutorial } from './components/Tutorial'
import { InAppNotice } from './components/InAppNotice'
import { useTutorialStore } from './store/tutorialStore'
import { useGameStore } from './store/gameStore'
import { useSwipeActions } from './components/useSwipeActions'
import { useAudioSync } from './services/audio/useAudioSync'
import { useWakeLock } from './services/useWakeLock'

export default function App() {
  useAudioSync()
  useWakeLock()
  const appRef = useRef<HTMLDivElement>(null)
  useSwipeActions(appRef)
  useEffect(() => {
    const id = setInterval(() => useGameStore.getState().tick(), 500)
    return () => clearInterval(id)
  }, [])

  const contemplating = useGameStore((s) => s.contemplatingSince > 0)
  const gathering = useGameStore((s) => s.gatherEndsAt > 0)
  const tutorialStep = useTutorialStore((s) => s.step)

  return (
    <div className={`app${gathering ? ' gathering' : ''}${tutorialStep ? ` tut-${tutorialStep}` : ''}`} ref={appRef}>
      <FireCanvas />
      {!contemplating && (
        <>
          <Inventory />
          <EnergyBar />
          <XpBar />
          <Settings />
          <SceneMenu />
          <Shop />
          <History />
          <Tutorial />
        </>
      )}
      {gathering && <div className="contemplating-text" role="status">recolectando recursos</div>}
      <SceneTitle />
      <InAppNotice />
      <FloatingText />
      <Contemplation key={contemplating ? 'on' : 'off'} />
    </div>
  )
}
