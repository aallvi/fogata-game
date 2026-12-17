import { describe, expect, it } from 'vitest'
import { blockReason, classifySwipe, swipeAction } from './Gesture'
import type { GameState } from '../../types/Game'

const g = (o: Partial<GameState> = {}) => ({ energy: 10, gatherEndsAt: 0, contemplatingSince: 0, ...o }) as GameState

describe('classifySwipe', () => {
  it('vertical long swipe', () => {
    expect(classifySwipe(5, 120, 400)).toBe('down')
    expect(classifySwipe(-5, -120, 400)).toBe('up')
  })
  it('too short and slow', () => {
    expect(classifySwipe(0, 50, 600)).toBeNull()
  })
  it('short fast flick', () => {
    expect(classifySwipe(0, 50, 80)).toBe('down')
  })
  it('too diagonal', () => {
    expect(classifySwipe(100, 120, 300)).toBeNull()
  })
  it('no movement', () => {
    expect(classifySwipe(0, 0, 100)).toBeNull()
  })
})

describe('classifySwipe horizontal', () => {
  it('long horizontal swipe', () => {
    expect(classifySwipe(120, 5, 400)).toBe('right')
    expect(classifySwipe(-120, -5, 400)).toBe('left')
  })
  it('exactly minDistance counts', () => {
    expect(classifySwipe(80, 0, 600)).toBe('right')
  })
  it('too short and slow', () => {
    expect(classifySwipe(50, 0, 600)).toBeNull()
  })
  it('short fast flick', () => {
    expect(classifySwipe(-50, 0, 80)).toBe('left')
  })
  it('too diagonal', () => {
    expect(classifySwipe(120, 100, 300)).toBeNull()
  })
  it('vertical is unaffected by small horizontal drift', () => {
    expect(classifySwipe(30, 120, 400)).toBe('down')
  })
})

describe('swipeAction / blockReason', () => {
  it('maps directions', () => {
    expect(swipeAction('down', g())).toBe('contemplate')
    expect(swipeAction('up', g())).toBe('gather')
    expect(swipeAction('up', g({ contemplatingSince: 1 }))).toBe('endContemplation')
  })
  it('blocks', () => {
    expect(blockReason('gather', g({ energy: 1 }))).toBe('Sin energía')
    expect(blockReason('contemplate', g({ contemplatingSince: 5 }))).toBe('Ya estás contemplando')
    expect(blockReason('endContemplation', g({ contemplatingSince: 5 }))).toBeNull()
    expect(blockReason('gather', g())).toBeNull()
  })
})
