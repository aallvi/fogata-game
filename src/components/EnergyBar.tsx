import { useGameStore } from '../store/gameStore'
import { maxEnergy } from '../game/engine/Experience'

export function EnergyBar() {
  const energy = useGameStore((s) => s.energy)
  const max = useGameStore((s) => maxEnergy(s.level))
  const pct = (energy / max) * 100
  return (
    <div className="energy" role="meter" aria-label="Energía" aria-valuemin={0} aria-valuemax={max} aria-valuenow={Math.floor(energy * 10) / 10}>
      <svg viewBox="0 0 24 24" fill="currentColor"><path d="M13 2 4.5 13.5H11L10 22l8.5-11.5H12z" /></svg>
      <div className="meter"><i style={{ width: `${pct}%` }} /></div>
      <b>{Math.floor(energy * 10) / 10}</b>
    </div>
  )
}
