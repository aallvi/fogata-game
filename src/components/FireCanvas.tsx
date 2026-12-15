import { useEffect, useRef } from 'react'
import { FireScene } from '../game/renderer/FireScene'
import { useGameStore } from '../store/gameStore'
import { installDevTools } from '../game/renderer/devTools'
import { useViewStore } from '../store/viewStore'

export function FireCanvas() {
  const host = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const el = host.current!
    let scene: FireScene | null = null
    let unsub: (() => void) | null = null
    let unsubView: (() => void) | null = null
    let unDev: (() => void) | null = null
    let cancelled = false

    FireScene.create(el, useViewStore.getState().scene, useViewStore.getState().zoom).then((s) => {
      if (cancelled) return s.destroy()
      scene = s
      s.setFire(useGameStore.getState().fire)
      if (import.meta.env.DEV) unDev = installDevTools(s)
      s.onZoomGesture = (z) => useViewStore.getState().setZoom(z)
      s.handSuppressed = useViewStore.getState().swipeDragging
      unsubView = useViewStore.subscribe((st) => {
        s.handSuppressed = st.swipeDragging
        s.setScene(st.scene)
        s.setZoom(st.zoom)
      })
      unsub = useGameStore.subscribe((st, prev) => {
        s.setFire(st.fire)
        if (st.strikes !== prev.strikes) s.strike()
        // fuel added by the player: intensity jumps (ticks only lower it) or a cardboard boost starts
        const jump = st.fire.intensity - prev.fire.intensity
        if (st.fire.isBurning && (jump > 1 || st.fire.boostUntil > prev.fire.boostUntil)) s.feed(Math.min(1, Math.max(0.5, jump / 25)))
      })
    })

    return () => {
      cancelled = true
      unsub?.()
      unsubView?.()
      unDev?.()
      scene?.destroy()
    }
  }, [])

  return <div ref={host} className="fire-canvas" />
}
