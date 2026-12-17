import { useEffect, useRef, type RefObject } from 'react'
import { SWIPE } from '../game/config/gesture.config'
import { blockReason, classifySwipe, swipeAction } from '../game/engine/Gesture'
import { sceneSwipe } from '../game/engine/Scenes'
import { useGameStore } from '../store/gameStore'
import { sceneLevel, useViewStore } from '../store/viewStore'

/**
 * Swipes on the scene: down = contemplate, up = gather (or leave contemplation); left/right = next/previous scene (ignored while contemplating). The scene stays still. Only gestures that start on the canvas count,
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
        if (Math.max(Math.abs(dx), Math.abs(dy)) < SWIPE.dragStart) return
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
      if (dir === 'left' || dir === 'right') {
        if (store.contemplatingSince > 0) return
        const view = useViewStore.getState()
        const res = sceneSwipe(view.scene, dir, sceneLevel(store.level, view.preview))
        if (!res) return
        if (res.kind === 'locked') store.notice(`${res.label}: nivel ${res.level}`)
        else view.setScene(res.scene)
        return
      }
      if (store.gatherEndsAt > 0) return // ya recolectando: ignorar en silencio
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
