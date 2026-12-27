import { describe, expect, it } from 'vitest'
import { addGuide, getGuideBoxes, getRulerTicks, moveGuide, removeGuide } from './rulerGuides.ts'

const none = { x: [], y: [] }

describe('guides', () => {
  it('adds a guide on an axis, rounded, once per position', () => {
    const one = addGuide(none, 'x', 100.4)
    expect(one).toEqual({ x: [100], y: [] })
    expect(addGuide(one, 'x', 100)).toEqual(one)
  })

  it('moves and removes a guide by its position', () => {
    const guides = { x: [100, 200], y: [50] }
    expect(moveGuide(guides, 'x', 100, 140)).toEqual({ x: [140, 200], y: [50] })
    expect(removeGuide(guides, 'y', 50)).toEqual({ x: [100, 200], y: [] })
  })

  it('makes a snap box for each guide: a line with no width or no height', () => {
    const boxes = getGuideBoxes({ x: [100], y: [50] })
    expect(boxes[0]).toMatchObject({ x: 100, width: 0 })
    expect(boxes[1]).toMatchObject({ y: 50, height: 0 })
    expect(boxes[0]?.height).toBeGreaterThan(1_000_000)
  })
})

describe('getRulerTicks', () => {
  it('marks round values at least 50 px apart', () => {
    const ticks = getRulerTicks(0, 1, 400)
    expect(ticks.map((tick) => tick.value)).toEqual([0, 50, 100, 150, 200, 250, 300, 350, 400])
    expect(ticks[2]?.position).toBe(100)
  })

  it('follows the pan and the zoom', () => {
    const ticks = getRulerTicks(-30, 2, 300)
    expect(ticks.map((tick) => tick.value)).toEqual([50, 100, 150])
  })
})
