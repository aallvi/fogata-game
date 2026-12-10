import { useEffect } from 'react'
import { FireCanvas } from './components/FireCanvas'
import { Inventory } from './components/Inventory'
import { Settings } from './components/Settings'
import { History } from './components/History'
import { EnergyBar } from './components/EnergyBar'
import { XpBar } from './components/XpBar'
import { Meditation } from './components/Meditation'
import { useGameStore } from './store/gameStore'

export default function App() {
  useEffect(() => {
    const id = setInterval(() => useGameStore.getState().tick(), 500)
    return () => clearInterval(id)
  }, [])

  const meditating = useGameStore((s) => s.meditatingSince > 0)

  return (
    <div className="app">
      <FireCanvas />
      {!meditating && (
        <>
          <Inventory />
          <EnergyBar />
          <XpBar />
          <Settings />
          <History />
        </>
      )}
      <Meditation />
    </div>
  )
}
