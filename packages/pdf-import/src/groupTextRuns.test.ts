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

  it('splits a line where the font changes', () => {
    const runs = groupTextRuns([
      item('Name:', 40, 60, { fontKey: 'f2', fontWeight: 700 }),
      item('Jane', 80, 60)
    ])
    expect(runs.map((run) => run.fontWeight)).toEqual([700, 400])
  })

  it('orders lines from the top and drops empty pieces', () => {
    const runs = groupTextRuns([item('second', 40, 90), item('', 10, 60), item('first', 40, 60)])
    expect(runs.map((run) => run.text)).toEqual(['first', 'second'])
  })
})
