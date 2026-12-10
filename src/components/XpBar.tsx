import { useEffect, useRef, useState } from 'react'
import { useGameStore } from '../store/gameStore'
import { xpToNext } from '../game/engine/Experience'

export function XpBar() {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const level = useGameStore((s) => s.level)
  const xp = useGameStore((s) => s.experience)
  const need = xpToNext(level)
  const cur = Math.floor(xp)

  useEffect(() => {
    if (!open) return
    const onDown = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('pointerdown', onDown)
    return () => document.removeEventListener('pointerdown', onDown)
  }, [open])

  return (
    <div className="xp-wrap" ref={ref}>
      <button className="xp" onClick={() => setOpen(!open)} aria-expanded={open} aria-label={`Nivel ${level}, experiencia ${cur} de ${need}`}>
        <span>Nv {level}</span>
        <div className="meter"><i style={{ width: `${Math.min(100, (xp / need) * 100)}%` }} /></div>
      </button>
      {open && (
        <div className="xp-panel" role="status">
          <h3>Experiencia</h3>
          <div className="xp-count"><b>{cur}</b> / {need}</div>
          <div className="xp-left">Faltan {need - cur} para el nivel {level + 1}</div>
        </div>
      )}
    </div>
  )
}
