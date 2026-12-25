import { useEffect, useRef, useState } from 'react'
import { gameAudio } from '../services/audio/GameAudio'
import { useGameStore } from '../store/gameStore'
import { formatDuration } from '../game/engine/FireSimulation'
import { setStatsEnabled, useStatsStore } from '../services/stats/stats'
import { useTutorialStore } from '../store/tutorialStore'
import { useViewStore } from '../store/viewStore'
import { Account } from './Account'
import { InstallButton } from './InstallButton'
import { ZOOM_MAX, ZOOM_MIN } from '../game/config/renderer.config'


export function Settings() {
  const sound = useViewStore((s) => s.sound)
  const ambient = useViewStore((s) => s.ambient)
  const setSound = useViewStore((s) => s.setSound)
  const setAmbient = useViewStore((s) => s.setAmbient)
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const fire = useGameStore((s) => s.fire)
  const zoom = useViewStore((s) => s.zoom)
  const setZoom = useViewStore((s) => s.setZoom)

  useEffect(() => {
    if (!open) return
    const onDown = (e: PointerEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('pointerdown', onDown)
    return () => document.removeEventListener('pointerdown', onDown)
  }, [open])

  const stats = useStatsStore((s) => s.enabled)

  const toggleSound = () => {
    gameAudio.start()
    setSound(!sound)
  }
  // ambient can't play without the fire: its switch only works while sound is on
  const ambientOn = sound && ambient
  const toggleAmbient = () => {
    if (!sound) return
    gameAudio.start()
    setAmbient(!ambient)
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
          <button className="setting-row" onClick={toggleSound} role="switch" aria-checked={sound}>
            <span>Sonido</span>
            <i className={`switch${sound ? ' on' : ''}`} />
          </button>
          <button className="setting-row sub" onClick={toggleAmbient} role="switch" aria-checked={ambientOn} disabled={!sound}>
            <span>Ambiente</span>
            <i className={`switch${ambientOn ? ' on' : ''}`} />
          </button>
          <div className="timer">
            <span>Distancia</span>
            <input className="zoom-range" type="range" min={ZOOM_MIN} max={ZOOM_MAX} step={0.01} value={zoom} onChange={(e) => setZoom(parseFloat(e.target.value))} aria-label="Distancia de la cámara" style={{ direction: 'rtl' }} />
          </div>
          <button className="setting-row" onClick={() => { useTutorialStore.getState().restart(); setOpen(false) }}>
            <span>Ver tutorial</span>
          </button>
          <InstallButton />
          <Account />
          <h3>Privacidad</h3>
          <button className="setting-row" onClick={() => setStatsEnabled(!stats)} role="switch" aria-checked={stats}>
            <span>Estadísticas anónimas</span>
            <i className={`switch${stats ? ' on' : ''}`} />
          </button>
          <a className="setting-row" href="privacidad.html">
            <span>Política de privacidad</span>
            <b>→</b>
          </a>
          <h3>Fogata</h3>
          <div className="timer main">
            <span>Encendida</span>
            <b>{formatDuration(fire.burnSeconds)}</b>
          </div>
          <div className="timer">
            <span>Récord encendida</span>
            <b>{formatDuration(Math.max(fire.bestBurnSeconds, fire.burnSeconds))}</b>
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
