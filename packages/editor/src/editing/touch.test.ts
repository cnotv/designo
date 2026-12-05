import { describe, expect, it } from 'vitest'
import { handleHitRadius, pinchViewport } from './touch.ts'
import { screenToWorld } from './viewport.ts'

const start = { offsetX: 10, offsetY: 20, scale: 1 }
const fingers = [
  { x: 100, y: 100 },
  { x: 200, y: 100 }
] as const

describe('pinchViewport', () => {
  it('pans when both fingers move together', () => {
    const moved = [
      { x: 130, y: 140 },
      { x: 230, y: 140 }
    ] as const
    expect(pinchViewport(start, fingers, moved)).toEqual({ offsetX: 40, offsetY: 60, scale: 1 })
  })

  it('zooms with the spread, keeping the point between the fingers under them', () => {
    const spread = [
      { x: 50, y: 100 },
      { x: 250, y: 100 }
    ] as const
    const zoomed = pinchViewport(start, fingers, spread)
    expect(zoomed.scale).toBe(2)
    expect(screenToWorld(zoomed, { x: 150, y: 100 })).toEqual(
      screenToWorld(start, { x: 150, y: 100 })
    )
  })

  it('only pans when the fingers started on one spot', () => {
    const spot = [
      { x: 100, y: 100 },
      { x: 100, y: 100 }
    ] as const
    expect(pinchViewport(start, spot, fingers).scale).toBe(1)
  })
})

describe('handleHitRadius', () => {
  const large = { width: 200, height: 200 }

  it('stays tight for a mouse', () => {
    expect(handleHitRadius('mouse', large, false)).toBe(6)
  })

  it('is finger sized for touch', () => {
    expect(handleHitRadius('touch', large, false)).toBe(20)
  })

  it('leaves the middle of a small node free to drag', () => {
    expect(handleHitRadius('touch', { width: 40, height: 100 }, false)).toBe(10)
  })

  it('keeps the full radius outside a small node', () => {
    expect(handleHitRadius('touch', { width: 40, height: 40 }, true)).toBe(20)
  })
})
