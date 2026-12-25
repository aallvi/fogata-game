import type { User } from '@supabase/supabase-js'
import { createGame } from '../../game/engine/GameEngine'
import { decideSync, mergeGames, mergeHistory, type SyncMeta } from '../../game/engine/SaveMerge'
import { useCloudStore } from '../../store/cloudStore'
import { isHydrating, useGameStore } from '../../store/gameStore'
import { parseGame, parseHistory, serializeGame } from '../persistence/storage'
import { supabase } from './supabase'

/**
 * Local-first sync: the game always plays on localStorage; when signed in and online the save is mirrored in
 * `game_saves`. `revision` detects writes from other devices (see `decideSync` / `mergeGames`).
 */
const TABLE = 'game_saves'
const META_KEY = 'ember:sync:v1'
const stashKey = (userId: string) => `ember:stash:v1:${userId}`
const ACTION_DELAY = 5_000
const PERIOD = 60_000
const MAX_TRIES = 3

const cloud = useCloudStore

function readJson(key: string): unknown {
  try {
    return JSON.parse(localStorage.getItem(key) ?? 'null')
  } catch {
    return null
  }
}

function parseMeta(d: unknown): SyncMeta | null {
  const m = d as Partial<SyncMeta> | null
  return m && typeof m.userId === 'string' && typeof m.revision === 'number'
    ? { userId: m.userId, revision: m.revision, dirty: m.dirty !== false }
    : null
}

// kept in memory on purpose: another tab's writes must look like another device, not like ours
let meta = parseMeta(readJson(META_KEY))
/** counts player actions, to know whether something happened while a request was in flight */
let changes = 0

function setMeta(m: SyncMeta) {
  meta = m
  try {
    localStorage.setItem(META_KEY, JSON.stringify(m))
  } catch {
    // ignore
  }
}

const snapshot = () => {
  const s = useGameStore.getState()
  return { ...serializeGame(s), history: s.history }
}

/** The local save belongs to another account: set it aside and bring back this user's (or a new game). */
function switchAccount(from: SyncMeta, userId: string) {
  // if it can't be stored this throws and the sync aborts, rather than losing that progress
  localStorage.setItem(stashKey(from.userId), JSON.stringify({ save: snapshot(), meta: from }))
  const now = Date.now()
  const stash = readJson(stashKey(userId)) as { save?: { history?: unknown }; meta?: unknown } | null
  const { hydrate } = useGameStore.getState()
  if (stash?.save) hydrate(parseGame(stash.save, now), parseHistory(stash.save.history))
  else hydrate(createGame(now), [])
  setMeta((stash?.save && parseMeta(stash.meta)) || { userId, revision: 0, dirty: false })
  localStorage.removeItem(stashKey(userId))
}

/** One read-merge-write round. False when another device wrote in between (retry). */
async function syncOnce(userId: string): Promise<boolean> {
  if (!supabase) return true
  const { data: remote, error } = await supabase.from(TABLE).select('data, revision').eq('user_id', userId).maybeSingle()
  if (error) throw error
  // replacing the state would cut a contemplation short / the user may have signed out meanwhile
  if (cloud.getState().user?.id !== userId || useGameStore.getState().contemplatingSince > 0) return true

  const step = decideSync(meta, remote ? remote.revision : null)
  if (remote && step !== 'push') {
    const now = Date.now()
    const theirs = parseGame(remote.data, now)
    const theirHistory = parseHistory(remote.data.history)
    const s = useGameStore.getState()
    if (step === 'adopt') s.hydrate(theirs, theirHistory)
    else s.hydrate(mergeGames(s, theirs), mergeHistory(s.history, theirHistory))
    setMeta({ userId, revision: remote.revision, dirty: step === 'merge' })
    if (step === 'adopt') return true
  }

  const sent = changes
  const base = remote ? (remote.revision as number) : 0
  const row = { data: snapshot(), revision: base + 1 }
  if (remote) {
    const res = await supabase.from(TABLE).update(row).eq('user_id', userId).eq('revision', base).select('revision')
    if (res.error) throw res.error
    if (!res.data.length) return false
  } else {
    const res = await supabase.from(TABLE).insert({ user_id: userId, ...row })
    if (res.error?.code === '23505') return false
    if (res.error) throw res.error
  }
  setMeta({ userId, revision: base + 1, dirty: changes !== sent })
  return true
}

let running: Promise<void> | null = null
let deleting = false

async function run() {
  const user = cloud.getState().user
  if (!user || deleting || !navigator.onLine || useGameStore.getState().contemplatingSince > 0) return
  cloud.setState({ status: 'syncing' })
  try {
    if (meta && meta.userId !== user.id) switchAccount(meta, user.id)
    let done = false
    for (let i = 0; i < MAX_TRIES && !done; i++) done = await syncOnce(user.id)
    cloud.setState({ status: done ? 'synced' : 'error' })
  } catch (e) {
    console.warn('[sync]', e)
    cloud.setState({ status: 'error' })
  }
}

/** Syncs now (no-op signed out / offline). Concurrent calls share the same run. */
export function syncNow(): Promise<void> {
  running ??= run().finally(() => {
    running = null
  })
  return running
}

export async function signIn() {
  if (!supabase) return
  const { error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo: location.origin + import.meta.env.BASE_URL },
  })
  if (error) useGameStore.getState().notice('No se pudo iniciar sesión')
}

/** Progress stays on the device and keeps working as a local game. */
export async function signOut() {
  if (!supabase) return
  await running
  await syncNow()
  const { error } = await supabase.auth.signOut({ scope: 'local' })
  if (error) useGameStore.getState().notice('No se pudo cerrar sesión')
}

/** Erases the account and its cloud save. The local game stays, as a guest's. */
export async function deleteAccount() {
  const user = cloud.getState().user
  if (!supabase || !user || deleting) return
  deleting = true // no sync in between: it would tie this device again to the erased account
  try {
    await running
    const { error } = await supabase.rpc('delete_account')
    if (error) throw error
    meta = null
    localStorage.removeItem(META_KEY)
    localStorage.removeItem(stashKey(user.id))
    await supabase.auth.signOut({ scope: 'local' })
    cloud.setState({ user: null, status: 'idle' })
    useGameStore.getState().notice('Cuenta eliminada')
  } catch (e) {
    console.warn('[account]', e)
    useGameStore.getState().notice('No se pudo eliminar la cuenta')
  } finally {
    deleting = false
  }
}

function setUser(u: User | null | undefined) {
  const prev = cloud.getState().user
  if (!u) {
    if (prev) cloud.setState({ user: null, status: 'idle' })
    return
  }
  if (prev?.id === u.id) return
  cloud.setState({ user: { id: u.id, name: u.user_metadata?.full_name ?? u.email ?? 'Jugador' } })
  void syncNow()
}

/** Google / Supabase send the user back with `?error=...` when the login fails or is cancelled. */
function reportLoginError() {
  const u = new URL(location.href)
  if (!u.searchParams.has('error')) return
  for (const k of ['error', 'error_code', 'error_description']) u.searchParams.delete(k)
  u.hash = ''
  history.replaceState(null, '', u)
  useGameStore.getState().notice('No se pudo iniciar sesión')
}

let started = false

export function startCloudSync() {
  if (!supabase || started) return
  started = true
  const { auth } = supabase

  // deferred: calling supabase inside this callback can deadlock its auth lock
  auth.onAuthStateChange((_event, session) => {
    setTimeout(() => setUser(session?.user), 0)
  })
  void auth.getSession().then(reportLoginError)

  let timer: ReturnType<typeof setTimeout> | undefined
  useGameStore.subscribe((s, prev) => {
    if (isHydrating()) return
    const acted =
      s.shop !== prev.shop ||
      (s.history !== prev.history &&
        s.history.some((e) => e.id > (prev.history[0]?.id ?? 0) && (e.kind === 'action' || e.kind === 'gather')))
    if (!acted) return
    changes++
    if (meta && !meta.dirty) setMeta({ ...meta, dirty: true })
    clearTimeout(timer)
    timer = setTimeout(() => void syncNow(), ACTION_DELAY)
  })

  window.addEventListener('online', () => {
    cloud.setState({ online: true })
    // a session that expired while offline is refreshed here
    void auth.getSession().then(({ data }) => {
      if (data.session) setUser(data.session.user)
      return syncNow()
    })
  })
  window.addEventListener('offline', () => cloud.setState({ online: false }))
  // hidden: last chance to upload; visible: pick up what another device did
  document.addEventListener('visibilitychange', () => void syncNow())
  setInterval(() => {
    if (document.visibilityState === 'visible') void syncNow()
  }, PERIOD)
}
