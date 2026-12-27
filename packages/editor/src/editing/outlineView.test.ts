import { describe, expect, it } from 'vitest'
import type { DesignNode } from '@designo/core'
import { OUTLINE_COLOURS, outlineNode } from './outlineView.ts'

const shape = (overrides: Partial<DesignNode> = {}): DesignNode =>
  ({
    id: 'one',
    type: 'rectangle',
    parentId: 'page',
    order: 0,
    name: 'Card',
    x: 0,
    y: 0,
    width: 10,
    height: 10,
    rotation: 0,
    opacity: 0.4,
    visible: true,
    fill: '#2d6a4f',
    gradient: null,
    blur: 4,
    blendMode: 'multiply',
    shadow: { x: 2, y: 2, blur: 4, color: '#00000080' },
    stroke: null,
    strokeWidth: 0,
    cornerRadius: 4,
    ...overrides
  }) as DesignNode

describe('outlineNode', () => {
  it('draws a shape as a one pixel line with no fill, effects or blending', () => {
    const outlined = outlineNode(shape(), 2, 0)
    expect(outlined).toMatchObject({
      fill: null,
      gradient: null,
      shadow: null,
      blur: 0,
      blendMode: 'normal',
      opacity: 1,
      stroke: OUTLINE_COLOURS[0],
      strokeWidth: 0.5
    })
  })

  it('gives neighbouring layers different colours', () => {
    expect(outlineNode(shape(), 1, 1).stroke).toBe(OUTLINE_COLOURS[1])
    expect(outlineNode(shape(), 1, OUTLINE_COLOURS.length).stroke).toBe(OUTLINE_COLOURS[0])
  })

  it('keeps the size and place of the layer', () => {
    expect(outlineNode(shape({ x: 5, width: 30 }), 1, 0)).toMatchObject({
      x: 5,
      width: 30,
      cornerRadius: 4
    })
  })

  it('leaves text and pictures as they are', () => {
    const text = shape({ type: 'text' })
    const image = shape({ type: 'image' })
    expect(outlineNode(text, 1, 0)).toBe(text)
    expect(outlineNode(image, 1, 0)).toBe(image)
  })
})
