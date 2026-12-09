import { useEffect, useRef, useState } from 'react'
import { ambientAudio } from '../services/audio/AmbientAudio'
import { useGameStore } from '../store/gameStore'
import { formatDuration } from '../game/engine/FireSimulation'

export function Settings() {
  const [muted, setMuted] = useState(false)
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const fire = useGameStore((s) => s.fire)

  // Browsers need a gesture: start on first interaction.
  useEffect(() => {
    const start = () => {
      ambientAudio.start()
      const f = useGameStore.getState().fire
      ambientAudio.setIntensity(f.intensity, f.isBurning)
    }
    window.addEventListener('pointerdown', start, { once: true })
    const unsub = useGameStore.subscribe((s) => ambientAudio.setIntensity(s.fire.intensity, s.fire.isBurning))
    return () => {
      window.removeEventListener('pointerdown', start)
      unsub()
    }
  }, [])

  useEffect(() => {
    if (!open) return
    const onDown = (e: PointerEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('pointerdown', onDown)
    return () => document.removeEventListener('pointerdown', onDown)
  }, [open])

  const toggleSound = () => {
    ambientAudio.start()
    ambientAudio.setMuted(!muted)
    setMuted(!muted)
  }

  return (
    <div className="settings" ref={ref}>
      <button className="sound-toggle" onClick={() => setOpen(!open)} aria-label="Configuración" aria-expanded={open}>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="12" r="3" />
          <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" />
        </svg>
      </button>
      {open && (
        <div className="settings-panel">
          <h3>Configuración</h3>
          <button className="setting-row" onClick={toggleSound} role="switch" aria-checked={!muted}>
            <span>Sonido</span>
            <i className={`switch${muted ? '' : ' on'}`} />
          </button>
          <h3>Fogata</h3>
          <div className="timer main">
            <span>Encendida seguida</span>
            <b>{formatDuration(fire.burnSeconds)}</b>
          </div>
          <div className="timer">
            <span>Total acumulado</span>
            <b>{formatDuration(fire.totalBurnSeconds)}</b>
          </div>
        </div>
      )}
    </div>
  )
}
