import { useEffect } from 'react'

/**
 * Keeps the screen on while the page is visible (Screen Wake Lock API).
 * The browser drops the lock when the tab is hidden, so it is re-requested
 * on visibilitychange and on the first touch (some browsers need a gesture).
 */
export function useWakeLock() {
  useEffect(() => {
    if (!('wakeLock' in navigator)) return
    let sentinel: WakeLockSentinel | null = null
    let disposed = false

    const request = async () => {
      if (disposed || sentinel || document.visibilityState !== 'visible') return
      try {
        const s = await navigator.wakeLock.request('screen')
        if (disposed) {
          void s.release()
          return
        }
        sentinel = s
        s.addEventListener('release', () => {
          if (sentinel === s) sentinel = null
        })
      } catch {
        // denied (battery saver, no gesture yet…): retried on next event
      }
    }

    const onVisibility = () => void request()
    document.addEventListener('visibilitychange', onVisibility)
    window.addEventListener('pointerdown', onVisibility)
    void request()

    return () => {
      disposed = true
      document.removeEventListener('visibilitychange', onVisibility)
      window.removeEventListener('pointerdown', onVisibility)
      void sentinel?.release()
      sentinel = null
    }
  }, [])
}
