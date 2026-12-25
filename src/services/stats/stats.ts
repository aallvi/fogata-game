import { create } from 'zustand'
import { useGameStore } from '../../store/gameStore'
import { useTutorialStore } from '../../store/tutorialStore'

/**
 * Anonymous usage stats (table `daily_visits`): how many devices come, from where and whether they return.
 * The id is random per device and requests never carry the account session, so both can't be linked.
 */
const KEY = 'ember:stats:v1'
const URL_BASE = import.meta.env.VITE_SUPABASE_URL as string | undefined
const API_KEY = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined

interface Stats { id: string; source: string; tutorialDone: boolean }

/** `?utm_source=tiktok&utm_content=video1` → `tiktok/video1` */
export function sourceFrom(search: string): string {
  const q = new URLSearchParams(search)
  const parts = ['utm_source', 'utm_content'].map((k) => (q.get(k) ?? '').toLowerCase().replace(/[^a-z0-9_.-]/g, '').slice(0, 30))
  return parts.filter(Boolean).join('/') || 'directo'
}

function read(): Partial<Stats> & { off?: boolean } {
  try {
    const d = JSON.parse(localStorage.getItem(KEY) ?? 'null')
    return d && typeof d === 'object' ? d : {}
  } catch {
    return {}
  }
}

function write(d: Stats | { off: true }): boolean {
  try {
    localStorage.setItem(KEY, JSON.stringify(d))
    return true
  } catch {
    return false
  }
}

const optedOut = () => read().off === true || (navigator as { globalPrivacyControl?: boolean }).globalPrivacyControl === true

export const useStatsStore = create<{ enabled: boolean }>(() => ({ enabled: !optedOut() }))

function current(): Stats | null {
  const d = read()
  const s: Stats = {
    id: typeof d.id === 'string' ? d.id : crypto.randomUUID(),
    source: typeof d.source === 'string' ? d.source : sourceFrom(location.search),
    tutorialDone: d.tutorialDone === true || useTutorialStore.getState().step === 'end',
  }
  // without storage every visit would look like a new device
  return write(s) ? s : null
}

let lastSent = ''

/** Sends today's visit; no-op when nothing changed since the last one. Failures are ignored (next trigger retries). */
export async function trackVisit(): Promise<void> {
  if (!useStatsStore.getState().enabled || document.visibilityState !== 'visible') return
  const s = current()
  if (!s || !navigator.onLine) return
  const body = JSON.stringify({
    p_device: s.id,
    p_source: s.source,
    p_installed: matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true,
    p_tutorial_done: s.tutorialDone,
    p_level: useGameStore.getState().level,
  })
  const sent = new Date().toDateString() + body
  if (sent === lastSent) return
  lastSent = sent
  try {
    const res = await fetch(`${URL_BASE}/rest/v1/rpc/track_visit`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', apikey: API_KEY! },
      body,
    })
    if (!res.ok) throw new Error(String(res.status))
  } catch {
    if (lastSent === sent) lastSent = ''
  }
}

/** Turning it off also forgets the device id. */
export function setStatsEnabled(enabled: boolean) {
  if (enabled) localStorage.removeItem(KEY)
  else write({ off: true })
  lastSent = ''
  useStatsStore.setState({ enabled })
  if (enabled) void trackVisit()
}

let started = false

export function startStats() {
  // local development must not pollute the numbers
  if (started || !URL_BASE || !API_KEY || ['localhost', '127.0.0.1'].includes(location.hostname)) return
  started = true
  void trackVisit()
  document.addEventListener('visibilitychange', () => void trackVisit())
  window.addEventListener('online', () => void trackVisit())
  useTutorialStore.subscribe((s, prev) => {
    if (s.step === 'end' && prev.step !== 'end') void trackVisit()
  })
  useGameStore.subscribe((s, prev) => {
    if (s.level !== prev.level) void trackVisit()
  })
}
