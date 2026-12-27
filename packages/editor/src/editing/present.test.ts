import { describe, expect, it } from 'vitest'
import { stepFrame, swipeDirection } from './present.ts'

describe('stepFrame', () => {
  it('moves by one and stops at both ends', () => {
    expect(stepFrame(0, 4, 1)).toBe(1)
    expect(stepFrame(3, 4, 1)).toBe(3)
    expect(stepFrame(0, 4, -1)).toBe(0)
    expect(stepFrame(2, 4, -1)).toBe(1)
  })

  it('stays at the first frame when there are none', () => {
    expect(stepFrame(0, 0, 1)).toBe(0)
  })
})

describe('swipeDirection', () => {
  it('reads a long sideways drag as a swipe, left for the next frame', () => {
    expect(swipeDirection(-80, 5)).toBe(1)
    expect(swipeDirection(80, 5)).toBe(-1)
  })

  it('ignores a short or mostly vertical drag', () => {
    expect(swipeDirection(20, 0)).toBe(0)
    expect(swipeDirection(60, 90)).toBe(0)
  })
})
