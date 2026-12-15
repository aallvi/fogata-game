import { useEffect, useRef, type RefObject } from 'react'
import { SWIPE } from '../game/config/gesture.config'
import { blockReason, classifySwipe, swipeAction } from '../game/engine/Gesture'
import { useGameStore } from '../store/gameStore'
import { useViewStore } from '../store/viewStore'

/**
 * Vertical swipes on the scene: down = contemplate, up = gather (or leave contemplation). The scene stays still. Only gestures that start on the canvas count,
 * so buttons and panels keep working; two-finger gestures (pinch zoom) are ignored.
 */
export function useSwipeActions(root: RefObject<HTMLElement | null>) {
  const st = useRef({ id: -1, x0: 0, y0: 0, t0: 0, dragging: false, pointers: new Set<number>() })

  useEffect(() => {
    const el = root.current
    if (!el) return
    const s = st.current

    const reset = () => {
      if (s.dragging) useViewStore.getState().setSwipeDragging(false)
      s.id = -1
      s.dragging = false
    }

    const down = (e: PointerEvent) => {
      s.pointers.add(e.pointerId)
      if (s.pointers.size > 1) { // pinch: abort any swipe
        reset()
        return
      }
      if (!(e.target instanceof HTMLCanvasElement)) return
      s.id = e.pointerId
      s.x0 = e.clientX
      s.y0 = e.clientY
      s.t0 = performance.now()
      s.dragging = false
    }
    const move = (e: PointerEvent) => {
      if (e.pointerId !== s.id) return
      const dx = e.clientX - s.x0
      const dy = e.clientY - s.y0
      if (!s.dragging) {
        if (Math.abs(dy) < SWIPE.dragStart || Math.abs(dy) < Math.abs(dx)) return
        s.dragging = true
        useViewStore.getState().setSwipeDragging(true)
      }
    }
    const up = (e: PointerEvent) => {
      s.pointers.delete(e.pointerId)
      if (e.pointerId !== s.id) return
      const dir = classifySwipe(e.clientX - s.x0, e.clientY - s.y0, performance.now() - s.t0)
      reset()
      if (!dir) return
      const store = useGameStore.getState()
      const action = swipeAction(dir, store)
      const reason = blockReason(action, store)
      if (reason) store.notice(reason)
      else store[action]()
    }
    const cancel = (e: PointerEvent) => {
      s.pointers.delete(e.pointerId)
      if (e.pointerId !== s.id) return
      reset()
    }

    el.addEventListener('pointerdown', down)
    el.addEventListener('pointermove', move)
    el.addEventListener('pointerup', up)
    el.addEventListener('pointercancel', cancel)
    return () => {
      el.removeEventListener('pointerdown', down)
      el.removeEventListener('pointermove', move)
      el.removeEventListener('pointerup', up)
      el.removeEventListener('pointercancel', cancel)
      useViewStore.getState().setSwipeDragging(false)
    }
  }, [root])
}
