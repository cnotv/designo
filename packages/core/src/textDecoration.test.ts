import { describe, expect, it } from 'vitest'
import { getDisplayText, getTextDecorationRects, hasTextDecoration } from './textDecoration.ts'

describe('getDisplayText', () => {
  it('cases the letters and leaves the stored text alone', () => {
    expect(getDisplayText({ text: 'Sale ends Sunday', textCase: 'uppercase' })).toBe(
      'SALE ENDS SUNDAY'
    )
    expect(getDisplayText({ text: 'Sale ends Sunday', textCase: 'lowercase' })).toBe(
      'sale ends sunday'
    )
    expect(getDisplayText({ text: 'Sale ends Sunday', textCase: 'none' })).toBe('Sale ends Sunday')
    expect(getDisplayText({ text: 'Sale ends Sunday' })).toBe('Sale ends Sunday')
  })

  it('raises the first letter of each word for title case, and not after an apostrophe', () => {
    expect(getDisplayText({ text: "don't stop, 2nd try\nnew line", textCase: 'capitalize' })).toBe(
      "Don't Stop, 2nd Try\nNew Line"
    )
  })

  it('keeps the length, so spans and line offsets still fit', () => {
    const typed = 'Straße'
    expect(getDisplayText({ text: typed, textCase: 'uppercase' })).toHaveLength(typed.length)
    expect(getDisplayText({ text: typed, textCase: 'uppercase' })).toBe('STRAßE')
  })
})

describe('getTextDecorationRects', () => {
  const line = { x: 4, width: 100, baselineY: 30 }

  it('draws nothing for a plain text', () => {
    expect(hasTextDecoration({})).toBe(false)
    expect(getTextDecorationRects({ fontSize: 28 }, line)).toEqual([])
  })

  it('puts the underline below the baseline and the strike through the lower-case letters', () => {
    const [underline, strike] = getTextDecorationRects(
      { fontSize: 28, underline: true, strikethrough: true },
      line
    )
    expect(underline).toMatchObject({ x: 4, width: 100, height: 2 })
    expect(underline?.y).toBeGreaterThan(30)
    expect(strike?.y).toBeLessThan(30)
    expect(strike?.y).toBeGreaterThan(30 - 28 * 0.5)
  })

  it('never draws a line thinner than a pixel', () => {
    const [underline] = getTextDecorationRects({ fontSize: 8, underline: true }, line)
    expect(underline?.height).toBe(1)
  })
})
