import { useEffect } from 'react'
import { FireCanvas } from './components/FireCanvas'
import { Inventory } from './components/Inventory'
import { Settings } from './components/Settings'
import { History } from './components/History'
import { useGameStore } from './store/gameStore'

export default function App() {
  useEffect(() => {
    const id = setInterval(() => useGameStore.getState().tick(), 500)
    return () => clearInterval(id)
  }, [])

  return (
    <div className="app">
      <FireCanvas />
      <Inventory />
      <Settings />
      <History />
    </div>
  )
}
