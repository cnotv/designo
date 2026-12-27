import { describe, expect, it } from 'vitest'
import { getGridLines, MIN_GRID_SPACING } from './gridLines.ts'

const size = { width: 200, height: 100 }

describe('getGridLines', () => {
  it('puts a line at every multiple of the size, as the viewport shows them', () => {
    const lines = getGridLines({ offsetX: 0, offsetY: 0, scale: 1 }, size, 50)
    expect(lines.vertical).toEqual([0, 50, 100, 150, 200])
    expect(lines.horizontal).toEqual([0, 50, 100])
  })

  it('follows pan and zoom, keeping the grid on the page origin', () => {
    const lines = getGridLines({ offsetX: 25, offsetY: 0, scale: 2 }, size, 50)
    expect(lines.vertical).toEqual([25, 125])
    expect(lines.horizontal).toEqual([0, 100])
  })

  it('draws nothing when the lines would be too close to tell apart', () => {
    const lines = getGridLines({ offsetX: 0, offsetY: 0, scale: 0.05 }, size, 8)
    expect(8 * 0.05).toBeLessThan(MIN_GRID_SPACING)
    expect(lines).toEqual({ vertical: [], horizontal: [] })
  })

  it('draws nothing for a size that is not positive', () => {
    expect(getGridLines({ offsetX: 0, offsetY: 0, scale: 1 }, size, 0)).toEqual({
      vertical: [],
      horizontal: []
    })
  })
})
