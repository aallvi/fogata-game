import { useGameStore, fmtDuration, fmtEnergy } from '../store/gameStore'
import { meditationPhrase, MEDITATION_PHRASE_SECONDS } from '../game/config/meditation.config'

export function Meditation() {
  const since = useGameStore((s) => s.meditatingSince)
  const startEnergy = useGameStore((s) => s.meditationStartEnergy)
  const energy = useGameStore((s) => s.energy)
  const last = useGameStore((s) => s.lastMeditation)
  const now = useGameStore((s) => s.fire.lastUpdated)
  const end = useGameStore((s) => s.endMeditation)
  if (since > 0) {
    const secs = Math.max(0, Math.floor((now - since) / 1000))
    const phrase = meditationPhrase(since, now)
    return (
      <>
        <div className="meditating-text" role="status">
          om mani padme hum
          <small style={{marginTop:20}} >{fmtDuration(secs)} · +{fmtEnergy(Math.max(0, energy - startEnergy))} ⚡</small>
        </div>
        <div className="meditation-phrase" aria-live="polite">
          <span key={phrase} style={{ animationDuration: `${MEDITATION_PHRASE_SECONDS}s` }}>{phrase}</span>
        </div>
        <button className="meditate-close" onClick={end} aria-label="Terminar meditación">✕</button>
      </>
    )
  }
  if (last && now - last.at < 5000) { // matches .gather-result animation length
    return (
      <div key={last.at} className="gather-notice gather-result" role="status">
        Meditación terminada: meditaste {fmtDuration(last.seconds)} y ganaste {fmtEnergy(last.gained)} ⚡
      </div>
    )
  }
  return null
}
