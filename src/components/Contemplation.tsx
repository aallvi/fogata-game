import { useGameStore, fmtDuration, fmtContemplated } from '../store/gameStore'
import { contemplationPhrase, CONTEMPLATION_PHRASE_SECONDS } from '../game/config/contemplation.config'

export function Contemplation() {
  const since = useGameStore((s) => s.contemplatingSince)
  const startEnergy = useGameStore((s) => s.contemplationStartEnergy)
  const energy = useGameStore((s) => s.energy)
  const xp = useGameStore((s) => s.contemplationXp)
  const now = useGameStore((s) => s.fire.lastUpdated)
  const end = useGameStore((s) => s.endContemplation)
  if (since > 0) {
    const secs = Math.max(0, Math.floor((now - since) / 1000))
    const phrase = contemplationPhrase(since, now)
    return (
      <>
        <div className="contemplating-text" role="status">
          contemplando el fuego
          <small style={{marginTop:20}} >{fmtDuration(secs)} · +{fmtContemplated(energy - startEnergy)} ⚡{xp > 0 ? ` · +${xp} exp` : ''}</small>
        </div>
        <div className="contemplation-phrase" aria-live="polite">
          <span key={phrase} style={{ animationDuration: `${CONTEMPLATION_PHRASE_SECONDS}s` }}>{phrase}</span>
        </div>
        <button className="contemplate-close" onClick={end} aria-label="Terminar contemplación">✕</button>
      </>
    )
  }
  return null
}
