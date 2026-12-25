import { useEffect, useState } from 'react'
import { IN_APP } from '../services/inApp'

interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

// beforeinstallprompt can fire before React mounts: capture it at module load
let deferred: InstallPromptEvent | null = null
const listeners = new Set<() => void>()
const notify = () => listeners.forEach((l) => l())

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault()
    deferred = e as InstallPromptEvent
    notify()
  })
  window.addEventListener('appinstalled', () => {
    deferred = null
    notify()
  })
}

export function isStandalone(): boolean {
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  )
}

export function isIOS(): boolean {
  const ua = navigator.userAgent
  return /iphone|ipad|ipod/i.test(ua) || (ua.includes('Mac') && navigator.maxTouchPoints > 1)
}

export function useInstall() {
  const [, force] = useState(0)
  useEffect(() => {
    const l = () => force((n) => n + 1)
    listeners.add(l)
    return () => {
      listeners.delete(l)
    }
  }, [])

  const standalone = isStandalone()
  const ios = isIOS()
  const canPrompt = deferred !== null
  const install = async () => {
    if (!deferred) return
    const ev = deferred
    deferred = null
    notify()
    await ev.prompt()
    await ev.userChoice
  }
  // show button if not installed and there is a way to install (native prompt or iOS guide)
  return { standalone, ios, canPrompt, install, available: !standalone && !IN_APP && (canPrompt || ios) }
}
