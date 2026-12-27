import { describe, expect, it } from 'vitest'
import { sizePatchKeepingRatio } from './ratioLock.ts'

describe('sizePatchKeepingRatio', () => {
  it('sets the height in proportion when the width is typed', () => {
    expect(sizePatchKeepingRatio({ width: 200, height: 100 }, 'width', 300)).toEqual({
      width: 300,
      height: 150
    })
  })

  it('sets the width in proportion when the height is typed', () => {
    expect(sizePatchKeepingRatio({ width: 200, height: 100 }, 'height', 50)).toEqual({
      width: 100,
      height: 50
    })
  })

  it('rounds the other side to two decimals and keeps it at least 1', () => {
    expect(sizePatchKeepingRatio({ width: 300, height: 100 }, 'width', 100)).toEqual({
      width: 100,
      height: 33.33
    })
    expect(sizePatchKeepingRatio({ width: 1000, height: 10 }, 'width', 10)).toEqual({
      width: 10,
      height: 1
    })
  })

  it('changes only the typed side for a layer with no size to take a ratio from', () => {
    expect(sizePatchKeepingRatio({ width: 0, height: 0 }, 'width', 40)).toEqual({ width: 40 })
  })
})
