import { describe, expect, it } from 'vitest'
import { cleanPastedText, insertPastedText, readPastedText } from './pastedText.ts'
import type { PastedNode } from './types.ts'

const base = {
  fontFamily: 'Inter, sans-serif',
  fontSize: 16,
  fontWeight: 400,
  fontStyle: 'normal' as const,
  fill: '#000000'
}
const text = (value: string): PastedNode => ({ kind: 'text', text: value })
const element = (
  tag: string,
  children: PastedNode[],
  style: Record<string, string> = {}
): PastedNode => ({ kind: 'element', tag, style, children })

describe('readPastedText', () => {
  it('keeps bold, italic, colour and size as spans over their words', () => {
    const result = readPastedText(
      [
        element('p', [
          text('one '),
          element('b', [text('bold')]),
          text(' '),
          element('span', [text('red')], { color: 'rgb(214, 40, 40)', 'font-size': '24px' })
        ])
      ],
      base
    )
    expect(result.text).toBe('one bold red')
    expect(result.spans).toEqual([
      { start: 4, end: 8, fontWeight: 700 },
      { start: 9, end: 12, fontSize: 24, fill: '#d62828' }
    ])
  })

  it('lets an inline style undo a tag, as pasted from a document editor', () => {
    const result = readPastedText(
      [element('b', [text('plain')], { 'font-weight': 'normal' })],
      base
    )
    expect(result.spans).toEqual([])
  })

  it('leaves out what matches the node and splits blocks with a line break', () => {
    const result = readPastedText(
      [element('p', [text('a')], { color: '#000000' }), element('p', [text('b')])],
      base
    )
    expect(result).toEqual({ text: 'a\nb', spans: [] })
  })
})

describe('insertPastedText', () => {
  it('replaces the selection, shifts later spans and does not inherit the span at the caret', () => {
    const result = insertPastedText(
      'Hello bold end',
      [{ start: 6, end: 10, fontWeight: 700 }],
      { start: 10, end: 10 },
      { text: 'XY', spans: [{ start: 0, end: 1, fill: '#d62828' }] }
    )
    expect(result.text).toBe('Hello boldXY end')
    expect(result.caret).toBe(12)
    expect(result.spans).toEqual([
      { start: 6, end: 10, fontWeight: 700 },
      { start: 10, end: 11, fill: '#d62828' }
    ])
  })
})

describe('cleanPastedText', () => {
  it('strips invisible characters, non breaking spaces and doubled entities', () => {
    expect(cleanPastedText('a\u00A0b\u200Bc\u00ADd\uFEFF &amp; &lt;e&gt;&nbsp;f')).toBe(
      'a bcd & <e> f'
    )
  })

  it('keeps the line breaks', () => {
    expect(cleanPastedText('one\ntwo\u0000')).toBe('one\ntwo')
  })
})
