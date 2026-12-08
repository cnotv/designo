import { describe, expect, it } from 'vitest'
import { shapeFromCommands } from './shapeFromCommands.ts'

const paint = { fill: '#ff0000', stroke: null, strokeWidth: 0 }

describe('shapeFromCommands', () => {
  it('reads a path of half a million segments without overflowing the stack', () => {
    const segments = 500_000
    const commands = [
      0,
      0,
      0,
      ...Array.from({ length: segments }, (_unused, index) => [1, index, 5]).flat()
    ]
    expect(shapeFromCommands({ ...paint, commands })).toMatchObject({
      type: 'path',
      width: segments - 1
    })
  })

  it('reads an axis aligned four sided path as a rectangle', () => {
    const shape = shapeFromCommands({
      ...paint,
      commands: [0, 10, 20, 1, 110, 20, 1, 110, 70, 1, 10, 70, 4]
    })
    expect(shape).toMatchObject({ type: 'rectangle', x: 10, y: 20, width: 100, height: 50 })
  })

  it('keeps a triangle as a path in the space of its own box', () => {
    const shape = shapeFromCommands({ ...paint, commands: [0, 10, 200, 1, 60, 200, 1, 35, 250, 4] })
    expect(shape).toMatchObject({
      type: 'path',
      x: 10,
      y: 200,
      width: 50,
      height: 50,
      pathData: 'M 0 0 L 50 0 L 25 50 Z'
    })
  })

  it('keeps curves as a path', () => {
    const shape = shapeFromCommands({
      ...paint,
      commands: [0, 0, 0, 2, 0, 10, 10, 10, 10, 0, 4]
    })
    expect(shape?.type).toBe('path')
    expect(shape?.pathData).toBe('M 0 0 C 0 10 10 10 10 0 Z')
  })

  it('gives a hairline a box with a side, so the node is valid', () => {
    const line = shapeFromCommands({ ...paint, commands: [0, 5, 5, 1, 105, 5] })
    expect(line?.height).toBeGreaterThan(0)
  })

  it('returns nothing for an empty path', () => {
    expect(shapeFromCommands({ ...paint, commands: [] })).toBeUndefined()
  })
})
