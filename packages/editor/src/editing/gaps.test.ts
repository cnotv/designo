import { describe, expect, it } from 'vitest'
import { measureGaps } from './gaps.ts'

const box = (x: number, y: number, width: number, height: number) => ({ x, y, width, height })

describe('measureGaps', () => {
  it('measures the space between two boxes side by side', () => {
    expect(measureGaps(box(0, 0, 100, 60), box(200, 20, 80, 60))).toEqual([
      { from: { x: 100, y: 40 }, to: { x: 200, y: 40 }, distance: 100 }
    ])
  })

  it('measures from either box, in the order they are on the page', () => {
    expect(measureGaps(box(200, 20, 80, 60), box(0, 0, 100, 60))[0]?.distance).toBe(100)
  })

  it('measures one gap on each axis for boxes that are diagonal', () => {
    const gaps = measureGaps(box(0, 0, 50, 50), box(80, 90, 50, 50))
    expect(gaps.map((gap) => gap.distance).sort()).toEqual([30, 40])
  })

  it('measures all four sides of a box inside another', () => {
    const gaps = measureGaps(box(0, 0, 200, 100), box(20, 10, 100, 50))
    expect(gaps.map((gap) => gap.distance).sort((a, b) => a - b)).toEqual([10, 20, 40, 80])
  })

  it('has nothing to measure for boxes that overlap partly or touch', () => {
    expect(measureGaps(box(0, 0, 100, 100), box(50, 50, 100, 100))).toEqual([])
    expect(measureGaps(box(0, 0, 100, 100), box(100, 0, 100, 100))).toEqual([])
  })
})
