import { describe, expect, it } from 'vitest'
import { readPageDrawing } from './pageDrawing.ts'
import type { DrawingCodes } from './pageDrawing.ts'

const CODES: DrawingCodes = {
  save: 1,
  restore: 2,
  transform: 3,
  paintFormXObjectBegin: 4,
  paintFormXObjectEnd: 5,
  beginGroup: 14,
  endGroup: 15,
  setGState: 16,
  setFillRGBColor: 6,
  setStrokeRGBColor: 7,
  setLineWidth: 8,
  constructPath: 9,
  fill: [22],
  stroke: [20],
  image: [10],
  showText: [11],
  clip: [13],
  unsupported: new Map([[12, 'gradients']])
}

const read = (steps: readonly [number, unknown][]) =>
  readPageDrawing(
    { fnArray: steps.map(([code]) => code), argsArray: steps.map(([, args]) => args) },
    CODES,
    { width: 100, height: 100 }
  )

describe('readPageDrawing', () => {
  it('leaves out what is drawn into a soft mask, which only shapes the mask', () => {
    const { shapes } = read([
      [9, [22, [[0, 0, 0]], []]],
      [14, null],
      [6, ['#000000']],
      [9, [22, [[0, 0, 0, 1, 90, 90]], []]],
      [15, null],
      [16, [[['SMask', true]]]],
      [9, [22, [[0, 5, 5]], []]]
    ])
    expect(shapes.map((shape) => shape.commands[1])).toEqual([0, 5])
  })

  it('keeps a group that no soft mask follows', () => {
    const { shapes } = read([
      [14, null],
      [9, [22, [[0, 1, 1]], []]],
      [15, null],
      [16, [[['SMask', false]]]]
    ])
    expect(shapes).toHaveLength(1)
  })

  it('reads a path of hundreds of thousands of segments without overflowing the stack', () => {
    const segments = 200_000
    const data = Array.from({ length: segments }, () => [1, 5, 5]).flat()
    const { shapes } = read([[9, [22, [data], []]]])
    expect(shapes[0]?.commands).toHaveLength(segments * 3)
  })

  it('measures a filled path from the top of the page, with the colour in force', () => {
    const { shapes } = read([
      [6, ['#ff0000']],
      [9, [22, [[0, 10, 20, 1, 30, 20]], [10, 20, 30, 20]]]
    ])
    expect(shapes).toEqual([
      { commands: [0, 10, 80, 1, 30, 80], fill: '#ff0000', stroke: null, strokeWidth: 0 }
    ])
  })

  it('follows the transform and forgets colours set inside a saved state', () => {
    const { shapes } = read([
      [1, null],
      [3, [1, 0, 0, 1, 5, 5]],
      [6, ['#00ff00']],
      [9, [22, [[0, 0, 0]], []]],
      [2, null],
      [9, [22, [[0, 0, 0]], []]]
    ])
    expect(shapes.map((shape) => [shape.commands, shape.fill])).toEqual([
      [[0, 5, 95], '#00ff00'],
      [[0, 0, 100], '#000000']
    ])
  })

  it('scales a line width by the transform and marks a stroke', () => {
    const { shapes } = read([
      [3, [2, 0, 0, 2, 0, 0]],
      [8, [3]],
      [7, ['#0000ff']],
      [9, [20, [[0, 0, 0, 1, 10, 0]], []]]
    ])
    expect(shapes[0]).toMatchObject({ fill: null, stroke: '#0000ff', strokeWidth: 6 })
  })

  it('finds where a picture lands and the colour each text was drawn in', () => {
    const drawing = read([
      [3, [80, 0, 0, 60, 10, 20]],
      [10, ['img_1', 4, 3]],
      [6, ['#112233']],
      [11, [[{ unicode: 'A' }, -20, { unicode: 'b' }]]]
    ])
    expect(drawing.pictures).toEqual([{ objectId: 'img_1', x: 10, y: 20, width: 80, height: 60 }])
    expect(drawing.textDraws).toEqual([{ fill: '#112233', text: 'Ab' }])
  })

  it('ignores a clip as large as the page and counts any other', () => {
    const wholePage = [9, [28, [[0, 0, 0, 1, 100, 0, 1, 100, 100, 1, 0, 100, 4]], []]] as [
      number,
      unknown
    ]
    const corner = [9, [28, [[0, 0, 0, 1, 20, 0, 1, 20, 20, 4]], []]] as [number, unknown]
    expect(read([[13, []], wholePage]).notImported).toEqual([])
    expect(read([[13, []], corner]).notImported).toEqual(['1 clipping paths'])
  })

  it('counts what it cannot carry over', () => {
    expect(
      read([
        [12, []],
        [12, []]
      ]).notImported
    ).toEqual(['2 gradients'])
  })
})
