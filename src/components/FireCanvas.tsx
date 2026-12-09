import { useEffect, useRef } from 'react'
import { FireScene } from '../game/renderer/FireScene'
import { useGameStore } from '../store/gameStore'

export function FireCanvas() {
  const host = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const el = host.current!
    let scene: FireScene | null = null
    let unsub: (() => void) | null = null
    let cancelled = false

    FireScene.create(el).then((s) => {
      if (cancelled) return s.destroy()
      scene = s
      s.setFire(useGameStore.getState().fire)
      unsub = useGameStore.subscribe((st, prev) => {
        s.setFire(st.fire)
        if (st.strikes !== prev.strikes) s.strike()
      })
    })

    return () => {
      cancelled = true
      unsub?.()
      scene?.destroy()
    }
  }, [])

  return <div ref={host} className="fire-canvas" />
}
