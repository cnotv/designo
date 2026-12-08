import { describe, expect, it } from 'vitest'
import { groupParagraphs } from './groupParagraphs.ts'
import type { TextRun } from './types.ts'

const run = (text: string, baselineY: number, width: number, overrides: Partial<TextRun> = {}) =>
  ({
    text,
    x: 40,
    baselineY,
    width,
    fontSize: 10,
    fontKey: 'f',
    fontFamily: 'Inter',
    fontWeight: 400,
    fontStyle: 'normal',
    fill: '#000000',
    isRotated: false,
    spans: [],
    lineCount: 1,
    lineStep: 0,
    ...overrides
  }) satisfies TextRun

describe('groupParagraphs', () => {
  it('joins the lines of a wrapped paragraph and moves each span with its text', () => {
    const [paragraph] = groupParagraphs([
      run('One two three', 60, 500, { spans: [{ start: 0, end: 3, fontWeight: 700 }] }),
      run('four five', 73, 300, { spans: [{ start: 0, end: 4, fill: '#ff0000' }] })
    ])
    expect(paragraph).toMatchObject({ text: 'One two three four five', lineCount: 2, lineStep: 13 })
    expect(paragraph?.spans).toEqual([
      { start: 0, end: 3, fontWeight: 700 },
      { start: 14, end: 18, fill: '#ff0000' }
    ])
  })

  it('keeps short lines apart, as rows of a table or contact details are', () => {
    const runs = groupParagraphs([
      run('Potsdam', 60, 80),
      run('Linkedin', 73, 90),
      run('Languages: a long line that reaches the edge', 86, 500)
    ])
    expect(runs).toHaveLength(3)
  })

  it('keeps lines of different sizes apart', () => {
    expect(
      groupParagraphs([run('Title', 60, 500, { fontSize: 20 }), run('Body', 73, 500)])
    ).toHaveLength(2)
  })
})
