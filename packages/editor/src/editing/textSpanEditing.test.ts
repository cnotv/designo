import { describe, expect, it } from 'vitest'
import {
  applySpanStyle,
  getStyleAt,
  remapSpansForEdit,
  splitIntoStyledRuns
} from './textSpanEditing.ts'

describe('applySpanStyle', () => {
  it('styles a range of an unstyled text', () => {
    expect(applySpanStyle([], 2, 5, { fontSize: 40 })).toEqual([{ start: 2, end: 5, fontSize: 40 }])
  })

  it('cuts a span where the range starts and ends, keeping its other properties', () => {
    const spans = [{ start: 0, end: 10, fontWeight: 700 }]
    expect(applySpanStyle(spans, 3, 6, { fill: '#ff0000' })).toEqual([
      { start: 0, end: 3, fontWeight: 700 },
      { start: 3, end: 6, fontWeight: 700, fill: '#ff0000' },
      { start: 6, end: 10, fontWeight: 700 }
    ])
  })

  it('styles a range that covers a span and the gaps around it', () => {
    const spans = [{ start: 3, end: 5, fontStyle: 'italic' as const }]
    expect(applySpanStyle(spans, 1, 8, { fontWeight: 700 })).toEqual([
      { start: 1, end: 3, fontWeight: 700 },
      { start: 3, end: 5, fontStyle: 'italic', fontWeight: 700 },
      { start: 5, end: 8, fontWeight: 700 }
    ])
  })

  it('takes a property back with null, dropping spans left with nothing and joining equal ones', () => {
    const spans = [{ start: 0, end: 4, fontWeight: 700 }]
    expect(applySpanStyle(spans, 0, 4, { fontWeight: null })).toEqual([])
    expect(applySpanStyle(spans, 4, 8, { fontWeight: 700 })).toEqual([
      { start: 0, end: 8, fontWeight: 700 }
    ])
  })

  it('leaves the spans alone for an empty selection', () => {
    expect(applySpanStyle([{ start: 0, end: 2, fill: '#000000' }], 1, 1, { fontSize: 9 })).toEqual([
      { start: 0, end: 2, fill: '#000000' }
    ])
  })
})

describe('remapSpansForEdit', () => {
  const spans = [{ start: 4, end: 8, fontWeight: 700 }]

  it('shifts spans after text typed before them', () => {
    expect(remapSpansForEdit(spans, 'one two three', 'one X two three')).toEqual([
      { start: 6, end: 10, fontWeight: 700 }
    ])
  })

  it('lets text typed at the end of a span join it', () => {
    expect(remapSpansForEdit(spans, 'one two three', 'one twoo three')).toEqual([
      { start: 4, end: 9, fontWeight: 700 }
    ])
  })

  it('drops a span whose characters were all deleted', () => {
    expect(
      remapSpansForEdit([{ start: 4, end: 7, fontWeight: 700 }], 'one two three', 'one  three')
    ).toEqual([])
  })

  it('keeps spans when nothing changed', () => {
    expect(remapSpansForEdit(spans, 'abc', 'abc')).toEqual(spans)
  })
})

describe('getStyleAt', () => {
  it('reads the span at the position, and the node where there is none', () => {
    const node = {
      fontFamily: 'Inter',
      fontSize: 16,
      fontWeight: 400,
      fontStyle: 'normal' as const,
      fill: null
    }
    const spans = [{ start: 2, end: 4, fontSize: 30 }]
    expect(getStyleAt(node, spans, 2)).toMatchObject({ fontSize: 30, fontWeight: 400 })
    expect(getStyleAt(node, spans, 0)).toMatchObject({ fontSize: 16, fill: '#000000' })
  })
})

describe('splitIntoStyledRuns', () => {
  it('cuts the text at every span edge', () => {
    const span = { start: 2, end: 4, fontSize: 30 }
    expect(splitIntoStyledRuns('abcdef', [span])).toEqual([
      { text: 'ab', span: undefined },
      { text: 'cd', span },
      { text: 'ef', span: undefined }
    ])
  })

  it('gives an empty text no runs', () => {
    expect(splitIntoStyledRuns('', [])).toEqual([])
  })
})
