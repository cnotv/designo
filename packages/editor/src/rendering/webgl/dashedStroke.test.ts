import { DEFAULT_NODE_PROPERTIES, type DesignNode } from '@designo/core'
import { describe, expect, it } from 'vitest'
import { splitDashedStroke } from './dashedStroke.ts'

const item = (patch: Partial<DesignNode>) => ({
  clipFrames: [],
  node: {
    ...DEFAULT_NODE_PROPERTIES,
    id: 'box',
    type: 'rectangle',
    parentId: null,
    order: 0,
    x: 10,
    y: 20,
    width: 100,
    height: 60,
    fill: '#ffffff',
    stroke: '#000000',
    strokeWidth: 6,
    ...patch
  } satisfies DesignNode
})

describe('splitDashedStroke', () => {
  it('leaves a solid stroke to the shape shader', () => {
    const solid = item({ strokePosition: 'outside' })
    expect(splitDashedStroke(solid)).toEqual([solid])
  })

  it('draws a dashed stroke as a path over the shape, which keeps its fill and loses its stroke', () => {
    const [shape, line] = splitDashedStroke(item({ strokeDash: [8, 4], strokePosition: 'outside' }))
    expect(shape?.node).toMatchObject({ type: 'rectangle', stroke: null, fill: '#ffffff' })
    expect(line?.node).toMatchObject({
      type: 'path',
      fill: null,
      stroke: '#000000',
      strokeDash: [8, 4],
      x: 7,
      y: 17,
      width: 106,
      height: 66
    })
  })
})
