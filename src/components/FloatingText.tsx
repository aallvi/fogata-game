import { useEffect } from 'react'
import { useGameStore, type FloatText } from '../store/gameStore'

const LIFE_MS = 4000
const STAGGER_MS = 350

function Float({ f, index }: { f: FloatText; index: number }) {
  const dismiss = useGameStore((s) => s.dismissFloat)
  useEffect(() => {
    const t = setTimeout(() => dismiss(f.id), LIFE_MS + index * STAGGER_MS + 100)
    return () => clearTimeout(t)
  }, [f.id, index, dismiss])
  return <span className={`float-text ${f.kind}`} style={{ animationDelay: `${index * STAGGER_MS}ms` }}>{f.text}</span>
}

export function FloatingText() {
  const floats = useGameStore((s) => s.floats)
  return (
    <div className="float-layer" aria-live="polite">
      {floats.map((f, i) => <Float key={f.id} f={f} index={i} />)}
    </div>
  )
}
