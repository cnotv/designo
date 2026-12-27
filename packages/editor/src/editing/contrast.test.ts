import { applyOperations, createDocument, type DesignOperation } from '@designo/core'
import { describe, expect, it } from 'vitest'
import {
  backgroundColourBehind,
  contrastRatio,
  isLargeText,
  suggestPassingColour,
  AA_NORMAL_RATIO
} from './contrast.ts'

describe('contrastRatio', () => {
  it('is 21 for black on white and 1 for a colour on itself', () => {
    expect(contrastRatio('#000000', '#ffffff')).toBeCloseTo(21, 5)
    expect(contrastRatio('#777777', '#777777')).toBeCloseTo(1, 5)
  })

  it('does not depend on which colour is the text', () => {
    expect(contrastRatio('#cccccc', '#f5f5f5')).toBeCloseTo(contrastRatio('#f5f5f5', '#cccccc'), 8)
  })

  it('reads #rrggbbaa and three digit colours by their colour only', () => {
    expect(contrastRatio('#000000ff', '#fff')).toBeCloseTo(21, 5)
  })
})

describe('isLargeText', () => {
  it('counts 24px, or 18.66px and bold, as large', () => {
    expect(isLargeText(24, 400)).toBe(true)
    expect(isLargeText(19, 700)).toBe(true)
    expect(isLargeText(19, 400)).toBe(false)
    expect(isLargeText(14, 700)).toBe(false)
  })
})

describe('suggestPassingColour', () => {
  it('darkens a pale grey on a pale background until it passes', () => {
    const suggestion = suggestPassingColour('#cccccc', '#f5f5f5', AA_NORMAL_RATIO)
    expect(suggestion).toBeDefined()
    expect(contrastRatio(suggestion ?? '', '#f5f5f5')).toBeGreaterThanOrEqual(AA_NORMAL_RATIO)
  })

  it('lightens a dark colour on a dark background', () => {
    const suggestion = suggestPassingColour('#333333', '#111111', AA_NORMAL_RATIO)
    expect(contrastRatio(suggestion ?? '', '#111111')).toBeGreaterThanOrEqual(AA_NORMAL_RATIO)
    expect(suggestion?.localeCompare('#333333')).toBe(1)
  })

  it('keeps a colour that already passes', () => {
    expect(suggestPassingColour('#222222', '#ffffff', AA_NORMAL_RATIO)).toBe('#222222')
  })
})

describe('backgroundColourBehind', () => {
  const create = (
    id: string,
    parentId: string,
    type: 'frame' | 'text',
    fill: string | null
  ): DesignOperation => ({
    kind: 'create',
    id,
    type,
    parentId,
    properties: { x: 0, y: 0, width: 10, height: 10, fill }
  })

  const built = applyOperations(createDocument('file', 'Test', 'page'), [
    create('card', 'page', 'frame', '#eeeeee'),
    create('clear', 'card', 'frame', null),
    create('words', 'clear', 'text', '#cccccc'),
    create('loose', 'page', 'text', '#cccccc')
  ])
  if (!built.ok) throw new Error(built.error)

  it('takes the nearest ancestor with a fill', () => {
    expect(backgroundColourBehind(built.document, 'words')).toBe('#eeeeee')
  })

  it('falls back to white when nothing behind has a fill', () => {
    expect(backgroundColourBehind(built.document, 'loose')).toBe('#ffffff')
  })
})
