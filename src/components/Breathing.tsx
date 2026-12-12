import { useEffect, useRef, useState } from 'react'
import { BREATH_PATTERNS, breathPhaseAt } from '../game/config/contemplation.config'

export function Breathing({ patternId }: { patternId: string }) {
  const pattern = BREATH_PATTERNS.find((p) => p.id === patternId) ?? BREATH_PATTERNS[0]
  const startRef = useRef(0)
  const [index, setIndex] = useState(0)

  useEffect(() => {
    startRef.current = Date.now()
    let last = -1
    const step = () => {
      const { index: i } = breathPhaseAt(pattern, Date.now() - startRef.current)
      if (i !== last) {
        last = i
        setIndex(i)
        navigator.vibrate?.(i === 0 ? [40] : 20)
      }
    }
    step()
    const id = setInterval(step, 200)
    return () => clearInterval(id)
  }, [pattern])

  const phase = pattern.phases[index]
  return (
    <div className="breath" aria-live="polite">
      <div
        className="breath-ring"
        style={{ transform: `scale(${phase.scale})`, transitionDuration: phase.label === 'Sostén' ? '0s' : `${phase.seconds}s` }}
      />
      <span className="breath-label">{phase.label}</span>
    </div>
  )
}
