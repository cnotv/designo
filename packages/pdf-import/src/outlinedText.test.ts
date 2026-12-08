import { describe, expect, it } from 'vitest'
import { withoutTextOutlines } from './outlinedText.ts'
import type { RawShape, RawTextItem } from './types.ts'

const text = (overrides: Partial<RawTextItem>): RawTextItem => ({
  text: 'Hello',
  x: 10,
  baselineY: 30,
  width: 50,
  fontSize: 10,
  fontKey: 'f',
  fontFamily: 'Inter',
  fontWeight: 400,
  fontStyle: 'normal',
  fill: '#000000',
  isRotated: false,
  ...overrides
})

// Twenty curves spread over the word's box, as a glyph outline is.
const outline = (): RawShape => ({
  commands: Array.from({ length: 20 }, (_unused, index) => [
    1,
    10 + index * 2.5,
    22 + (index % 8)
  ]).flat(),
  fill: '#111827',
  stroke: null,
  strokeWidth: 0
})

describe('withoutTextOutlines', () => {
  it('drops the outline of text that is also held as real text', () => {
    expect(withoutTextOutlines([outline()], [text({})])).toEqual([])
  })

  it('keeps a plain background rectangle behind the text', () => {
    const background: RawShape = {
      commands: [0, 0, 0, 1, 100, 0, 1, 100, 50, 1, 0, 50, 4],
      fill: '#eeeeee',
      stroke: null,
      strokeWidth: 0
    }
    expect(withoutTextOutlines([background], [text({})])).toEqual([background])
  })

  it('drops an outline that is spread over lines holding other text between', () => {
    const lines = [30, 50, 70].map((baselineY) =>
      text({ baselineY, text: 'A line of ordinary body text' })
    )
    const spread: RawShape = {
      commands: Array.from({ length: 60 }, (_unused, index) => [
        1,
        10 + (index % 20) * 2.5,
        22 + (index % 3) * 20
      ]).flat(),
      fill: '#111827',
      stroke: null,
      strokeWidth: 0
    }
    expect(withoutTextOutlines([spread], lines)).toEqual([])
  })

  it('keeps an outline with no text inside it', () => {
    expect(withoutTextOutlines([outline()], [text({ x: 400 })])).toHaveLength(1)
  })
})
