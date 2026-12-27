import { describe, expect, it } from 'vitest'
import { getCornerRadii, getRoundedBoxPath, hasUniformCorners } from './cornerRadii.ts'

const box = { width: 100, height: 40, cornerRadius: 8 }

describe('getCornerRadii', () => {
  it('gives every corner the shared radius when none is set', () => {
    expect(getCornerRadii(box)).toEqual([8, 8, 8, 8])
  })

  it('reads each corner and keeps it inside half the shorter side', () => {
    expect(getCornerRadii({ ...box, cornerRadii: [0, 4, 99, -3] })).toEqual([0, 4, 20, 0])
  })

  it('ignores a null list', () => {
    expect(getCornerRadii({ ...box, cornerRadii: null })).toEqual([8, 8, 8, 8])
  })
})

describe('hasUniformCorners', () => {
  it('tells equal corners from different ones', () => {
    expect(hasUniformCorners([3, 3, 3, 3])).toBe(true)
    expect(hasUniformCorners([3, 0, 3, 3])).toBe(false)
  })
})

describe('getRoundedBoxPath', () => {
  it('rounds only the corners that have a radius', () => {
    expect(getRoundedBoxPath({ x: 0, y: 0, width: 10, height: 10 }, [0, 4, 0, 0])).toBe(
      'M0 0H6A4 4 0 0 1 10 4V10H0V0Z'
    )
  })
})
