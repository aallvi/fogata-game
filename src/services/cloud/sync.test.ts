import { beforeEach, describe, expect, it, vi } from 'vitest'

/** In-memory `game_saves` shared by every simulated device. */
interface Row { data: Record<string, unknown>; revision: number }
const db = new Map<string, Row>()
let failing = false
/** runs once right after the next read (another device writing in between) */
let afterRead: (() => void) | null = null

const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v))
const fail = { data: null, error: { message: 'network' } }
const from = () => ({
  select: () => ({
    eq: (_c: string, id: string) => ({
      maybeSingle: async () => {
        if (failing) return fail
        const data = db.has(id) ? clone(db.get(id)!) : null
        afterRead?.()
        afterRead = null
        return { data, error: null }
      },
    }),
  }),
  insert: async ({ user_id, ...row }: Row & { user_id: string }) => {
    if (failing) return fail
    if (db.has(user_id)) return { error: { code: '23505' } }
    db.set(user_id, clone(row))
    return { error: null }
  },
  update: (row: Row) => ({
    eq: (_c: string, id: string) => ({
      eq: (_r: string, rev: number) => ({
        select: async () => {
          if (failing) return fail
          if (db.get(id)?.revision !== rev) return { data: [], error: null }
          db.set(id, clone(row))
          return { data: [{ revision: row.revision }], error: null }
        },
      }),
    }),
  }),
})

vi.mock('./supabase', () => ({
  supabase: {
    from,
    rpc: async () => {
      if (failing) return fail
      db.clear()
      return { error: null }
    },
    auth: { onAuthStateChange: () => {}, getSession: async () => ({ data: { session: null } }), signOut: async () => ({ error: null }) },
  },
}))
vi.mock('../audio/GameAudio', () => ({ gameAudio: new Proxy({}, { get: () => () => {} }) }))

type Disk = Map<string, string>

/** Boots the app modules from scratch on a given localStorage. */
async function device(disk: Disk = new Map()) {
  vi.resetModules()
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => disk.get(k) ?? null,
    setItem: (k: string, v: string) => void disk.set(k, v),
    removeItem: (k: string) => void disk.delete(k),
  })
  const { useGameStore } = await import('../../store/gameStore')
  const { useCloudStore } = await import('../../store/cloudStore')
  const { startCloudSync, syncNow, deleteAccount } = await import('./sync')
  startCloudSync()
  return {
    disk,
    game: useGameStore,
    cloud: useCloudStore,
    sync: syncNow,
    deleteAccount,
    login: (id: string) => {
      useCloudStore.setState({ user: { id, name: id } })
      return syncNow()
    },
  }
}

beforeEach(() => {
  vi.useFakeTimers({ now: 1_800_000_000_000 })
  db.clear()
  failing = false
  afterRead = null
  vi.spyOn(console, 'warn').mockImplementation(() => {})
  const target = { addEventListener: () => {} }
  vi.stubGlobal('window', target)
  vi.stubGlobal('document', { ...target, visibilityState: 'visible' })
  vi.stubGlobal('navigator', { onLine: true })
  vi.stubGlobal('location', { href: 'http://localhost/' })
})

describe('cloud sync', () => {
  it('uploads guest progress on first login and restores it on a new device', async () => {
    const a = await device()
    a.game.setState({ level: 5 })
    await a.login('u')
    expect(db.get('u')).toMatchObject({ revision: 1, data: { level: 5 } })
    const b = await device()
    await b.login('u')
    expect(b.game.getState().level).toBe(5)
    expect(b.game.getState().floats).toEqual([])
  })

  it('does nothing offline and uploads when the connection is back', async () => {
    const a = await device()
    vi.stubGlobal('navigator', { onLine: false })
    await a.login('u')
    a.game.getState().ignite()
    expect(db.size).toBe(0)
    vi.stubGlobal('navigator', { onLine: true })
    await a.sync()
    expect(db.get('u')!.data.fire).toMatchObject({ isBurning: true })
  })

  it('an idle device adopts what another one did, even after a restart', async () => {
    const a = await device()
    await a.login('u')
    db.set('u', { data: { ...db.get('u')!.data, inventory: { logs: 0, branches: 1, stones: 2, cardboard: 0 } }, revision: 2 })
    const again = await device(a.disk)
    await again.login('u')
    expect(again.game.getState().inventory.branches).toBe(1)
  })

  it('merges when both devices played', async () => {
    const a = await device()
    await a.login('u')
    db.set('u', { data: { ...db.get('u')!.data, level: 7 }, revision: 2 })
    a.game.getState().ignite()
    await a.sync()
    expect(a.game.getState().level).toBe(7)
    expect(db.get('u')).toMatchObject({ revision: 3, data: { level: 7 } })
    expect(a.game.getState().history.some((e) => e.text === 'Encendiste la fogata')).toBe(true)
  })

  it('retries when another device writes between read and write', async () => {
    const a = await device()
    await a.login('u')
    afterRead = () => db.set('u', { data: { ...db.get('u')!.data, level: 9 }, revision: 2 })
    await a.sync()
    expect(a.game.getState().level).toBe(9)
    expect(a.cloud.getState().status).toBe('synced')
  })

  it('keeps local progress and reports the error when the server fails', async () => {
    const a = await device()
    a.game.setState({ level: 4 })
    failing = true
    await a.login('u')
    expect(a.cloud.getState().status).toBe('error')
    expect(a.game.getState().level).toBe(4)
    failing = false
    await a.sync()
    expect(db.get('u')!.data.level).toBe(4)
  })

  it('never mixes two accounts on one device, and brings back unsynced progress', async () => {
    const a = await device()
    await a.login('u')
    a.game.setState({ level: 6 })
    a.game.getState().ignite()
    await a.login('other')
    expect(a.game.getState().level).toBe(1)
    expect(db.get('other')!.data.level).toBe(1)
    await a.login('u')
    expect(a.game.getState().level).toBe(6)
    expect(db.get('u')!.data.level).toBe(6)
  })

  it('deleting the account erases the cloud save and keeps the local game, also for a later account', async () => {
    const a = await device()
    a.game.setState({ level: 6 })
    await a.login('u')
    await a.deleteAccount()
    expect(db.size).toBe(0)
    expect(a.cloud.getState().user).toBeNull()
    await a.sync()
    expect(db.size).toBe(0)
    await a.login('u2')
    expect(a.game.getState().level).toBe(6)
    expect(db.get('u2')!.data.level).toBe(6)
  })

  it('keeps the session when the account could not be deleted', async () => {
    const a = await device()
    await a.login('u')
    failing = true
    await a.deleteAccount()
    expect(a.cloud.getState().user?.id).toBe('u')
    expect(db.size).toBe(1)
  })

  it('waits for a contemplation to finish', async () => {
    const a = await device()
    a.game.getState().contemplate()
    await a.login('u')
    expect(db.size).toBe(0)
    a.game.getState().endContemplation()
    await a.sync()
    expect(db.size).toBe(1)
  })
})
