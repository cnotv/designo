import { describe, expect, it } from 'vitest'
import { readPaddingSides, withPaddingSide } from './paddingSides.ts'

describe('padding sides', () => {
  it('reads one padding as the same on every side', () => {
    expect(readPaddingSides({ layoutPadding: 8 })).toEqual([8, 8, 8, 8])
  })

  it('reads the sides when they differ', () => {
    expect(readPaddingSides({ layoutPadding: 8, layoutPaddings: [1, 2, 3, 4] })).toEqual([
      1, 2, 3, 4
    ])
  })

  it('changes one side and keeps the others', () => {
    expect(withPaddingSide({ layoutPadding: 8 }, 1, 20)).toEqual({
      layoutPaddings: [8, 20, 8, 8]
    })
  })

  it('goes back to one padding once the sides match again', () => {
    expect(withPaddingSide({ layoutPadding: 0, layoutPaddings: [8, 8, 8, 4] }, 3, 8)).toEqual({
      layoutPadding: 8,
      layoutPaddings: null
    })
  })

  it('never goes below zero', () => {
    expect(withPaddingSide({ layoutPadding: 8 }, 0, -5)).toEqual({
      layoutPaddings: [0, 8, 8, 8]
    })
  })
})
