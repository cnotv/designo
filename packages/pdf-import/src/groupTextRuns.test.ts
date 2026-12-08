import { describe, expect, it } from 'vitest'
import { groupTextRuns } from './groupTextRuns.ts'
import type { RawTextItem } from './types.ts'

const item = (text: string, x: number, baselineY: number, overrides: Partial<RawTextItem> = {}) =>
  ({
    text,
    x,
    baselineY,
    width: text.length * 6,
    fontSize: 12,
    fontKey: 'f1',
    fontFamily: 'Inter, sans-serif',
    fontWeight: 400,
    fontStyle: 'normal',
    fill: '#000000',
    isRotated: false,
    ...overrides
  }) satisfies RawTextItem

describe('groupTextRuns', () => {
  it('joins the words of a line and puts a space where the gap is', () => {
    const runs = groupTextRuns([item('Jane', 40, 60), item('Doe', 70, 60)])
    expect(runs).toHaveLength(1)
    expect(runs[0]).toMatchObject({ text: 'Jane Doe', x: 40, width: 48 })
  })

  it('keeps two columns apart', () => {
    const runs = groupTextRuns([item('Skills', 40, 60), item('Experience', 300, 60)])
    expect(runs.map((run) => run.text)).toEqual(['Skills', 'Experience'])
  })

  it('keeps a bold label in its line and marks it as a span', () => {
    const runs = groupTextRuns([
      item('Name:', 40, 60, { fontKey: 'f2', fontWeight: 700 }),
      item('Jane Doe is here', 76, 60)
    ])
    expect(runs).toHaveLength(1)
    expect(runs[0]).toMatchObject({
      text: 'Name: Jane Doe is here',
      fontWeight: 400,
      spans: [{ start: 0, end: 5, fontWeight: 700 }]
    })
  })

  it('keeps a piece in another family and size in its line as a span', () => {
    const runs = groupTextRuns([
      item('Name:', 40, 60, { fontFamily: 'Georgia, serif', fontSize: 20, width: 40 }),
      item('Jane Doe is here', 84, 60)
    ])
    expect(runs).toHaveLength(1)
    expect(runs[0]).toMatchObject({
      text: 'Name: Jane Doe is here',
      fontFamily: 'Inter, sans-serif',
      fontSize: 12,
      spans: [{ start: 0, end: 5, fontFamily: 'Georgia, serif', fontSize: 20 }]
    })
  })

  it('orders lines from the top and drops empty pieces', () => {
    const runs = groupTextRuns([item('second', 40, 90), item('', 10, 60), item('first', 40, 60)])
    expect(runs.map((run) => run.text)).toEqual(['first', 'second'])
  })
})
