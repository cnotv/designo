import { describe, expect, it } from 'vitest'
import {
  getStrokeDashPattern,
  getStrokeOffset,
  getStrokeOutline,
  getStrokeOutlinePath,
  getStrokeReach,
  hasSeparateStrokeOutline
} from './strokeStyle.ts'
import type { DesignNode } from './types.ts'

type Box = Parameters<typeof getStrokeOffset>[0]

const box = (patch: Partial<DesignNode> = {}): Box => ({
  type: 'rectangle',
  cornerRadius: 0,
  x: 10,
  y: 20,
  width: 100,
  height: 60,
  stroke: '#000000',
  strokeWidth: 6,
  ...patch
})

describe('stroke position', () => {
  it('moves the centre line half a width in or out, and not at all when centred', () => {
    expect(getStrokeOffset(box({ strokePosition: 'inside' }))).toBe(-3)
    expect(getStrokeOffset(box({ strokePosition: 'outside' }))).toBe(3)
    expect(getStrokeOffset(box())).toBe(0)
  })

  it('leaves a path centred whatever its position says', () => {
    expect(getStrokeOffset(box({ type: 'path', strokePosition: 'outside' }))).toBe(0)
  })

  it('reaches past the edge by the outer side of the stroke', () => {
    expect(getStrokeReach(box({ strokePosition: 'inside' }))).toBe(0)
    expect(getStrokeReach(box())).toBe(3)
    expect(getStrokeReach(box({ strokePosition: 'outside' }))).toBe(6)
    expect(getStrokeReach(box({ stroke: null }))).toBe(0)
  })

  it('grows the outline and its corners for an outside stroke', () => {
    const outline = getStrokeOutline(box({ strokePosition: 'outside', cornerRadius: 10 }))
    expect(outline).toEqual({ x: 7, y: 17, width: 106, height: 66, radii: [13, 13, 13, 13] })
  })

  it('keeps a square corner square and never lets a radius go below zero', () => {
    const outline = getStrokeOutline(box({ strokePosition: 'inside', cornerRadii: [0, 2, 10, 30] }))
    expect(outline.radii).toEqual([0, 0, 7, 27])
  })
})

describe('stroke dash', () => {
  it('is a dash and a gap, and solid unless both are positive', () => {
    expect(getStrokeDashPattern(box({ strokeDash: [8, 4] }))).toEqual([8, 4])
    expect(getStrokeDashPattern(box({ strokeDash: [8, 0] }))).toEqual([])
    expect(getStrokeDashPattern(box({ strokeDash: null }))).toEqual([])
  })

  it('needs an outline of its own only when dashed or not centred', () => {
    expect(hasSeparateStrokeOutline(box())).toBe(false)
    expect(hasSeparateStrokeOutline(box({ strokeDash: [8, 4] }))).toBe(true)
    expect(hasSeparateStrokeOutline(box({ strokePosition: 'inside' }))).toBe(true)
    expect(hasSeparateStrokeOutline(box({ type: 'path', strokeDash: [8, 4] }))).toBe(false)
  })

  it('writes an ellipse as two arcs from its right edge', () => {
    expect(getStrokeOutlinePath(box({ type: 'ellipse', width: 20, height: 10 }))).toBe(
      'M30 25A10 5 0 1 1 10 25A10 5 0 1 1 30 25Z'
    )
  })
})
