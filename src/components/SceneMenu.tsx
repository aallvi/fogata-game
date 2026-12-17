import { useState } from 'react'
import { SCENES } from '../game/config/scenes.config'
import { sceneMenu, unlockedCount } from '../game/engine/Scenes'
import { useGameStore } from '../store/gameStore'
import { sceneLevel, useViewStore } from '../store/viewStore'

export function SceneMenu() {
  const [open, setOpen] = useState(false)
  const preview = useViewStore((s) => s.preview)
  const level = sceneLevel(useGameStore((s) => s.level), preview)
  const scene = useViewStore((s) => s.scene)
  const setScene = useViewStore((s) => s.setScene)
  const setPreview = useViewStore((s) => s.setPreview)
  const items = sceneMenu(level)

  return (
    <div className="scene-menu-wrap">
      <button className="history-btn" onClick={() => setOpen(true)} aria-label="Escenarios" aria-expanded={open}>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
          <path d="M3 18l5-8 4 6 3-4 6 6z" />
          <circle cx="17" cy="7" r="2" />
        </svg>
      </button>
      {open && (
        <div className="sheet-backdrop" onClick={() => setOpen(false)}>
          <section className="sheet" role="dialog" aria-label="Escenarios" onClick={(e) => e.stopPropagation()}>
            <header>
              <h2>Escenarios</h2>
              <span className="sheet-count">{unlockedCount(level)}/{SCENES.length}</span>
              <button className="sheet-close" onClick={() => setOpen(false)} aria-label="Cerrar">✕</button>
            </header>
            {preview && (
              <p className="scene-preview">
                Vista previa: todos los escenarios abiertos{' '}
                <button onClick={() => setPreview(false)}>Salir</button>
              </p>
            )}
            <div className="scene-grid">
              {items.map((s) => (
                <button
                  key={s.id}
                  className={`scene-card${scene === s.id ? ' on' : ''}${s.locked ? ' locked' : ''}`}
                  disabled={s.locked}
                  onClick={() => { setScene(s.id); setOpen(false) }}
                >
                  <div className="scene-thumb" style={{ background: s.hidden ? undefined : s.thumb }}>
                    {s.locked && <span>🔒</span>}
                  </div>
                  <b>{s.hidden ? '???' : s.label}</b>
                  <small>{s.locked ? `Nivel ${s.unlockLevel}` : scene === s.id ? '✔ Actual' : ''}</small>
                </button>
              ))}
            </div>
          </section>
        </div>
      )}
    </div>
  )
}
