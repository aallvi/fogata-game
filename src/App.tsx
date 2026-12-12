import { useEffect } from 'react'
import { FireCanvas } from './components/FireCanvas'
import { Inventory } from './components/Inventory'
import { Settings } from './components/Settings'
import { History } from './components/History'
import { EnergyBar } from './components/EnergyBar'
import { XpBar } from './components/XpBar'
import { Contemplation } from './components/Contemplation'
import { FloatingText } from './components/FloatingText'
import { useGameStore } from './store/gameStore'
import { useAudioSync } from './services/audio/useAudioSync'

export default function App() {
  useAudioSync()
  useEffect(() => {
    const id = setInterval(() => useGameStore.getState().tick(), 500)
    return () => clearInterval(id)
  }, [])

  const contemplating = useGameStore((s) => s.contemplatingSince > 0)

  return (
    <div className="app">
      <FireCanvas />
      {!contemplating && (
        <>
          <Inventory />
          <EnergyBar />
          <XpBar />
          <Settings />
          <History />
        </>
      )}
      <FloatingText />
      <Contemplation />
    </div>
  )
}
