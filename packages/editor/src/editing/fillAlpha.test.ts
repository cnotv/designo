import { describe, expect, it } from 'vitest'
import { readFillAlpha, withFillAlpha } from './fillAlpha.ts'

describe('readFillAlpha', () => {
  it('is 100 for a colour without an alpha', () => {
    expect(readFillAlpha('#171717')).toBe(100)
  })

  it('reads the alpha as a percent', () => {
    expect(readFillAlpha('#17171766')).toBe(40)
    expect(readFillAlpha('#17171700')).toBe(0)
    expect(readFillAlpha('#171717ff')).toBe(100)
  })
})

describe('withFillAlpha', () => {
  it('writes an alpha for a see-through fill', () => {
    expect(withFillAlpha('#171717', 40)).toBe('#17171766')
    expect(withFillAlpha('#171717', 0)).toBe('#17171700')
  })

  it('drops the alpha when the fill is opaque again', () => {
    expect(withFillAlpha('#17171766', 100)).toBe('#171717')
  })

  it('replaces an alpha that is already there, and holds the percent to 0 to 100', () => {
    expect(withFillAlpha('#17171766', 50)).toBe('#17171780')
    expect(withFillAlpha('#171717', 250)).toBe('#171717')
    expect(withFillAlpha('#171717', -5)).toBe('#17171700')
  })

  it('round trips every percent', () => {
    const percents = Array.from({ length: 101 }, (_, percent) => percent)
    expect(percents.filter((p) => readFillAlpha(withFillAlpha('#abcdef', p)) !== p)).toEqual([])
  })
})
