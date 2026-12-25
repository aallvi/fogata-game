import { describe, expect, it } from 'vitest'
import { HINTS } from '../config/tutorial.config'
import { addBranchToFire, createGame, igniteGame, resolveGather, startGather } from './GameEngine'
import { advanceTutorial, createTutorial, nextHint, nextStep, parseTutorial } from './Tutorial'

const T = 1_000_000
const fresh = createGame(T)
const lit = igniteGame(fresh, T)
const ALL = HINTS.map((h) => h.id)

describe('tutorial start', () => {
  it('only for saves without progress', () => {
    expect(createTutorial(fresh)).toEqual({ step: 'ignite', seen: [] })
    expect(createTutorial(lit)).toEqual({ step: null, seen: ALL })
  })
  it('parses stored progress and ignores junk', () => {
    expect(parseTutorial(null, fresh).step).toBe('ignite')
    expect(parseTutorial({ step: 'feed', seen: ['burn', 'x'] }, lit)).toEqual({ step: 'feed', seen: ['burn'] })
    expect(parseTutorial({ step: 'x', seen: 3 }, fresh)).toEqual({ step: null, seen: [] })
  })
})

describe('tutorial steps', () => {
  it('advance with the real actions', () => {
    expect(advanceTutorial('ignite', fresh, fresh)).toBe('ignite')
    expect(advanceTutorial('ignite', fresh, lit)).toBe('feed')
    expect(advanceTutorial('feed', lit, lit)).toBe('feed')
    const fed = addBranchToFire(lit, T + 1000)
    expect(advanceTutorial('feed', lit, fed)).toBe('gather')
    const out = startGather(fed, T)
    expect(advanceTutorial('gather', fed, out)).toBe('gather')
    const back = resolveGather(out, out.gatherEndsAt, () => 0.99).game
    expect(advanceTutorial('gather', out, back)).toBe('end')
    expect(nextStep('end')).toBeNull()
  })
  it('goes back to ignite if the fire dies before being fed', () => {
    expect(advanceTutorial('feed', lit, fresh)).toBe('ignite')
  })
})

describe('tips', () => {
  it('none in a new game', () => expect(nextHint(lit, [])).toBeNull())
  it('appear when relevant, once', () => {
    const hot = { ...lit, fire: { ...lit.fire, fuelSeconds: 7100 } }
    expect(nextHint(hot, [])).toBe('burn')
    expect(nextHint(hot, ['burn'])).toBeNull()
    expect(nextHint({ ...lit, energy: 2 }, [])).toBe('contemplate')
    expect(nextHint({ ...lit, level: 2 }, [])).toBe('scenes')
    expect(nextHint({ ...lit, level: 2 }, ['scenes'])).toBe('shop')
  })
})
