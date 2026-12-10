import { describe, expect, it } from 'vitest'
import { createGame } from './GameEngine'
import { EVENT_CONFIG } from '../config/events.config'
import { rollLossEvents } from './LossEvents'

const I = EVENT_CONFIG.intervalHours * 3600 * 1000

describe('rollLossEvents', () => {
  it('does nothing before one interval', () => {
    const g = createGame(0)
    const r = rollLossEvents(g, I - 1, () => 0)
    expect(r.game).toBe(g)
    expect(r.entries).toEqual([])
  })

  it('takes items on a successful roll and advances lastEventAt', () => {
    const g = createGame(0) // 6 branches, 3 logs
    const r = rollLossEvents(g, I, () => 0) // fox, min loss
    expect(r.entries).toHaveLength(1)
    expect(r.entries[0].text).toBe('Un zorro se llevó 1 rama')
    expect(r.game.inventory.branches).toBe(g.inventory.branches - 1)
    expect(r.game.lastEventAt).toBe(I)
  })

  it('no event when the roll fails the chance', () => {
    const r = rollLossEvents(createGame(0), I, () => 0.99)
    expect(r.entries).toEqual([])
  })

  it('watching lowers the chance to a third', () => {
    // 0.2 < 0.4 hits when away, but 0.2 >= 0.4/3 misses when watching
    expect(rollLossEvents(createGame(0), I, () => 0.2, false).entries).toHaveLength(1)
    expect(rollLossEvents(createGame(0), I, () => 0.2, true).entries).toEqual([])
  })

  it('never goes below zero after long absences', () => {
    const r = rollLossEvents(createGame(0), 1000 * I, () => 0)
    expect(r.game.inventory.branches).toBeGreaterThanOrEqual(0)
    expect(r.game.inventory.logs).toBeGreaterThanOrEqual(0)
  })
})
