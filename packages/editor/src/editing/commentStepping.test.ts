import { describe, expect, it } from 'vitest'
import { steppedCommentIndex } from './commentStepping.ts'

describe('stepping through comments', () => {
  it('starts at the first going on and the last going back', () => {
    expect(steppedCommentIndex(3, undefined, 'next')).toBe(0)
    expect(steppedCommentIndex(3, undefined, 'previous')).toBe(2)
  })

  it('wraps round at both ends', () => {
    expect(steppedCommentIndex(3, 2, 'next')).toBe(0)
    expect(steppedCommentIndex(3, 0, 'previous')).toBe(2)
  })

  it('has nowhere to go without comments', () => {
    expect(steppedCommentIndex(0, undefined, 'next')).toBeUndefined()
  })
})
