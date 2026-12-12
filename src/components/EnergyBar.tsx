import { useEffect, useRef, useState } from 'react'
import { useGameStore, fmtEnergy } from '../store/gameStore'
import { maxEnergy } from '../game/engine/Experience'
import { ENERGY_CONFIG } from '../game/config/energy.config'

export function EnergyBar() {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const energy = useGameStore((s) => s.energy)
  const max = useGameStore((s) => maxEnergy(s.level))
  const pct = (energy / max) * 100

  useEffect(() => {
    if (!open) return
    const onDown = (e: PointerEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('pointerdown', onDown)
    return () => document.removeEventListener('pointerdown', onDown)
  }, [open])

  return (
    <div className="energy-wrap" ref={ref}>
      <button
        className={`energy${pct < 25 ? ' low' : ''}`}
        onClick={() => setOpen(!open)}
        aria-label="Energía"
        aria-expanded={open}
      >
        <svg viewBox="0 0 24 24" fill="currentColor"><path d="M13 2 4.5 13.5H11L10 22l8.5-11.5H12z" /></svg>
        <div className="meter"><i style={{ width: `${pct}%` }} /></div>
      </button>
      {open && (
        <div className="xp-panel" role="status">
          <h3>Energía</h3>
          <div className="xp-count"><b>{fmtEnergy(energy)}</b> / {max}</div>
          <div className="xp-left">Recolectar: -{ENERGY_CONFIG.gatherCost} ⚡</div>
          <div className="xp-left">Contemplar: -{ENERGY_CONFIG.contemplateCost} ⚡</div>
        </div>
      )}
    </div>
  )
}
