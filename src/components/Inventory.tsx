import { useEffect, useRef, useState } from 'react'
import { useGameStore } from '../store/gameStore'
import { canIgnite } from '../game/engine/GameEngine'
import { fuelHint } from '../game/engine/FireSimulation'
import { REWARD_CONFIG } from '../game/config/fire.config'
import { ambientAudio } from '../services/audio/AmbientAudio'
import { gatherPhrase } from '../game/config/gather.config'

export function Inventory() {
  const [panel, setPanel] = useState<'bag' | 'actions' | null>(null)
  const bagRef = useRef<HTMLDivElement>(null)
  const actionsRef = useRef<HTMLDivElement>(null)
  const open = panel === "bag"
  useEffect(() => {
    if (!panel) return
    const onDown = (e: PointerEvent) => {
      const t = e.target as Node
      if (!bagRef.current?.contains(t) && !actionsRef.current?.contains(t)) setPanel(null)
    }
    document.addEventListener('pointerdown', onDown)
    return () => document.removeEventListener('pointerdown', onDown)
  }, [panel])
  const lastGatherAt = useGameStore((s) => s.lastGather?.at)
  useEffect(() => {
    const r = useGameStore.getState().lastGather
    if (r && (r.branches > 0 || r.logs > 0)) ambientAudio.playReward()
  }, [lastGatherAt])
  const state = useGameStore()
  const { inventory, fire, ignite, addBranch, addLog, addCardboard, gather, gatherEndsAt, lastGather } = state
  // `fire.lastUpdated` advances on every store tick, so it doubles as a pure "now"
  const now = fire.lastUpdated
  const gatherMs = REWARD_CONFIG.gatherSeconds * 1000
  const gatherPct = gatherEndsAt > 0 ? Math.min(100, Math.max(4, (1 - (gatherEndsAt - now) / gatherMs) * 100)) : 0
  let notice: string | null = null
  if (lastGather && now - lastGather.at < 5000) { // matches .gather-result animation length
    const found = [lastGather.branches > 0 && '1 rama', lastGather.logs > 0 && '1 tronco'].filter(Boolean)
    notice = found.length ? `Encontraste ${found.join(' y ')}` : 'No se encontraron recursos'
  }

  return (
    <>
      {gatherEndsAt > 0 ? (
        <div className="gather-notice gather-progress" role="status">
          <span>{gatherPhrase(gatherEndsAt - gatherMs, now)}</span>
          <div className="meter"><i style={{ width: `${gatherPct}%` }} /></div>
        </div>
      ) : (
        notice && <div key={lastGather?.at} className="gather-notice gather-result" role="status">{notice}</div>
      )}
      <div className="hud">
        {fire.isBurning ? (
          <div className="status-card">
            <div className="status-head">
              <span className="status-flame">🔥</span>
              <span className="status-title">Fogata encendida</span>
              <span className="status-pct">{Math.round(fire.intensity)}%</span>
            </div>
            <div className="meter"><i style={{ width: `${Math.max(3, fire.intensity)}%` }} /></div>
            <div className="status-meta">Combustible · {fuelHint(fire.fuelSeconds)}</div>
          </div>
        ) : (
          <button className="btn-ignite" onClick={ignite} disabled={!canIgnite(state)}>
            Encender fogata
          </button>
        )}
      </div>
      <div className="bag" ref={bagRef}>
        {open && (
          <div className="bag-panel">
            <h3>Inventario</h3>
            {([
              ['🌿 Ramas', inventory.branches, addBranch],
              ['🪵 Troncos', inventory.logs, addLog],
              ['📦 Cartón', inventory.cardboard, addCardboard],
            ] as const).map(([label, qty, use]) => (
              <button
                key={label}
                className={`bag-row${qty > 0 ? ' has' : ''}`}
                disabled={!fire.isBurning || qty < 1}
                onClick={use}
              >
                <span>{label}</span><b>{qty}</b>
              </button>
            ))}
          </div>
        )}
        <button className="bag-btn" onClick={() => setPanel(open ? null : "bag")} aria-label="Inventario" aria-expanded={open}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M9 5.5V4.5a3 3 0 0 1 6 0v1" />
            <path d="M6 9a3 3 0 0 1 3-3.5h6A3 3 0 0 1 18 9v10a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2z" />
            <path d="M9 14h6v3.5H9z" />
            <path d="M6 12H4.5M18 12h1.5" />
          </svg>
        </button>
      </div>
      <div className="bag actions" ref={actionsRef}>
        {panel === "actions" && (
          <div className="bag-panel">
            <h3>Acciones</h3>
            <button
              className="gather-btn"
              disabled={gatherEndsAt > 0}
              onClick={() => { gather(); setPanel(null) }}
            >
              Recolectar
            </button>
          </div>
        )}
        <button className="bag-btn" onClick={() => setPanel(panel === "actions" ? null : "actions")} aria-label="Acciones" aria-expanded={panel === "actions"}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="12" r="8.5" />
            <path d="M15.5 8.5l-2 5-5 2 2-5z" />
          </svg>
        </button>
      </div>
    </>
  )
}
