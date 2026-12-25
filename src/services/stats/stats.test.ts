import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('../audio/GameAudio', () => ({ gameAudio: new Proxy({}, { get: () => () => {} }) }))

const disk = new Map<string, string>()
const fetchMock = vi.fn(async (_url: string, _init: RequestInit) => ({ ok: true }))
const sent = (i: number) => JSON.parse(fetchMock.mock.calls[i][1].body as string)

async function boot(hostname = 'aallvi.github.io', search = '') {
  vi.resetModules()
  vi.stubGlobal('location', { hostname, search })
  const stats = await import('./stats')
  const { useGameStore } = await import('../../store/gameStore')
  stats.startStats()
  await Promise.resolve()
  return { ...stats, game: useGameStore }
}

beforeEach(() => {
  disk.clear()
  fetchMock.mockClear()
  fetchMock.mockImplementation(async () => ({ ok: true }))
  vi.stubEnv('VITE_SUPABASE_URL', 'https://x.test')
  vi.stubEnv('VITE_SUPABASE_PUBLISHABLE_KEY', 'pk')
  vi.stubGlobal('fetch', fetchMock)
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => disk.get(k) ?? null,
    setItem: (k: string, v: string) => void disk.set(k, v),
    removeItem: (k: string) => void disk.delete(k),
  })
  const target = { addEventListener: () => {} }
  vi.stubGlobal('window', target)
  vi.stubGlobal('document', { ...target, visibilityState: 'visible' })
  vi.stubGlobal('navigator', { onLine: true })
  vi.stubGlobal('matchMedia', () => ({ matches: false }))
})

describe('stats', () => {
  it('reads the source from the link', async () => {
    const { sourceFrom } = await boot('localhost')
    expect(sourceFrom('?utm_source=TikTok&utm_content=video1')).toBe('tiktok/video1')
    expect(sourceFrom('?utm_source=<b>')).toBe('b')
    expect(sourceFrom('?scene=beach')).toBe('directo')
  })

  it('keeps id and first source between visits, without the account session', async () => {
    await boot(undefined, '?utm_source=tiktok')
    await boot(undefined, '?utm_source=other')
    expect(sent(0)).toMatchObject({ p_source: 'tiktok', p_level: 1, p_tutorial_done: false })
    expect(sent(1)).toMatchObject({ p_source: 'tiktok', p_device: sent(0).p_device })
    expect(fetchMock.mock.calls[0][1].headers).not.toHaveProperty('Authorization')
  })

  it('sends again only when something changed', async () => {
    const s = await boot()
    await s.trackVisit()
    expect(fetchMock).toHaveBeenCalledTimes(1)
    s.game.setState({ level: 2 })
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it('retries after a failure and never throws', async () => {
    fetchMock.mockRejectedValueOnce(new Error('network'))
    const s = await boot()
    await s.trackVisit()
    await s.trackVisit()
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it('off: sends nothing, forgets the id and stays off', async () => {
    const s = await boot()
    s.setStatsEnabled(false)
    s.game.setState({ level: 3 })
    await boot()
    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect([...disk].find(([k]) => k === 'ember:stats:v1')?.[1]).toBe('{"off":true}')
  })

  it('sends nothing in local development or with Global Privacy Control', async () => {
    await boot('localhost')
    vi.stubGlobal('navigator', { onLine: true, globalPrivacyControl: true })
    await boot()
    expect(fetchMock).not.toHaveBeenCalled()
  })
})
