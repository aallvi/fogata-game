import { useState } from 'react'
import { useGameStore, fmtDuration, fmtContemplated } from '../store/gameStore'
import { Breathing } from './Breathing'
import { BREATH_PATTERNS, contemplationPhrase, CONTEMPLATION_PHRASE_SECONDS } from '../game/config/contemplation.config'

export function Contemplation() {
  const since = useGameStore((s) => s.contemplatingSince)
  const startEnergy = useGameStore((s) => s.contemplationStartEnergy)
  const energy = useGameStore((s) => s.energy)
  const xp = useGameStore((s) => s.contemplationXp)
  const now = useGameStore((s) => s.fire.lastUpdated)
  const end = useGameStore((s) => s.endContemplation)
  const [breath, setBreath] = useState('')
  if (since > 0) {
    const secs = Math.max(0, Math.floor((now - since) / 1000))
    const phrase = contemplationPhrase(since, now)
    return (
      <>
        {!breath && (
          <div className="contemplating-text" role="status">
            contemplando el fuego
            <small style={{marginTop:20}} >{fmtDuration(secs)} · +{fmtContemplated(energy - startEnergy)} ⚡{xp > 0 ? ` · +${xp} exp` : ''}</small>
          </div>
        )}
        {breath && <Breathing patternId={breath} />}
        <div className="breath-picker">
          <button className={breath ? '' : 'on'} onClick={() => setBreath('')}>Libre</button>
          {BREATH_PATTERNS.map((p) => (
            <button key={p.id} className={breath === p.id ? 'on' : ''} onClick={() => setBreath(p.id)}>{p.name}</button>
          ))}
        </div>
        {!breath && (
          <div className="contemplation-phrase" aria-live="polite">
            <span key={phrase} style={{ animationDuration: `${CONTEMPLATION_PHRASE_SECONDS}s` }}>{phrase}</span>
          </div>
        )}
        <button className="contemplate-close" onClick={() => { setBreath(''); end() }} aria-label="Terminar contemplación">✕</button>
      </>
    )
  }
  return null
}
