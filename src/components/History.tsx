import { useEffect, useRef, useState } from 'react'
import { useGameStore } from '../store/gameStore'

const hhmm = (at: number) => new Date(at).toLocaleTimeString('es', { hour: '2-digit', minute: '2-digit' })

export function History() {
  const history = useGameStore((s) => s.history)
  const [open, setOpen] = useState(false)
  const [seen, setSeen] = useState(history[0]?.id ?? 0)
  const ref = useRef<HTMLDivElement>(null)
  const newest = history[0]?.id ?? 0
  const unread = !open && history.some((e) => e.id > seen && (e.kind === 'watch' || e.kind === 'passive' || e.kind === 'loss'))

  useEffect(() => {
    if (!open) return
    const onDown = (e: PointerEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) { setSeen(newest); setOpen(false) }
    }
    document.addEventListener('pointerdown', onDown)
    return () => document.removeEventListener('pointerdown', onDown)
  }, [open, newest])

  return (
    <div className="history-wrap" ref={ref}>
      <button className="history-btn" onClick={() => { setSeen(newest); setOpen(!open) }} aria-label="Historial" aria-expanded={open}>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
          <path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z" />
          <path d="M10 20.5a2 2 0 0 0 4 0" />
        </svg>
        {unread && <i className="history-dot" />}
      </button>
      {open && (
        <aside className="history" aria-label="Historial">
          <h3>Historial</h3>
          {history.length === 0 ? (
            <p className="history-empty">Sin eventos aún</p>
          ) : (
            <ul>
              {history.map((e) => (
                <li key={e.id} className={`h-${e.kind}`}>
                  <time>{hhmm(e.at)}</time>
                  <span>{e.text}</span>
                </li>
              ))}
            </ul>
          )}
        </aside>
      )}
    </div>
  )
}
