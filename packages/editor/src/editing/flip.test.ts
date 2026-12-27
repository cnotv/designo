import {
  applyOperations,
  createDocument,
  getPathContours,
  type DesignOperation
} from '@designo/core'
import { describe, expect, it } from 'vitest'
import { createFlipOperations } from './flip.ts'

const base = createDocument('file', 'Test', 'page')

const build = (operations: DesignOperation[]) => {
  const result = applyOperations(base, operations)
  if (!result.ok) throw new Error(result.error)
  return result.document
}

const flipped = (
  document: ReturnType<typeof build>,
  ids: string[],
  axis: 'horizontal' | 'vertical'
) => {
  const result = applyOperations(document, createFlipOperations(document, ids, axis))
  if (!result.ok) throw new Error(result.error)
  return result.document
}

const rectangle = build([
  {
    kind: 'create',
    id: 'card',
    type: 'rectangle',
    parentId: 'page',
    properties: {
      x: 10,
      y: 10,
      width: 100,
      height: 50,
      rotation: 30,
      gradient: {
        kind: 'linear',
        angle: 30,
        stops: [
          { offset: 0, color: '#000000' },
          { offset: 1, color: '#ffffff' }
        ]
      },
      shadow: { x: 6, y: 4, blur: 8, color: '#00000055' }
    }
  }
])

describe('createFlipOperations on a shape', () => {
  it('mirrors a horizontal flip: rotation, gradient angle and shadow offset turn over', () => {
    const { card } = flipped(rectangle, ['card'], 'horizontal').nodes
    expect(card).toMatchObject({ rotation: -30, x: 10, width: 100, shadow: { x: -6, y: 4 } })
    expect(card?.gradient?.angle).toBe(150)
  })

  it('mirrors a vertical flip the same way along the other axis', () => {
    const { card } = flipped(rectangle, ['card'], 'vertical').nodes
    expect(card).toMatchObject({ rotation: -30, shadow: { x: 6, y: -4 } })
    expect(card?.gradient?.angle).toBe(330)
  })

  it('is undone by flipping again', () => {
    const twice = flipped(flipped(rectangle, ['card'], 'horizontal'), ['card'], 'horizontal')
    expect(twice.nodes.card).toMatchObject({ rotation: 30, shadow: { x: 6, y: 4 } })
    expect(twice.nodes.card?.gradient?.angle).toBe(30)
  })
})

describe('createFlipOperations on a group', () => {
  const grouped = build([
    {
      kind: 'create',
      id: 'group',
      type: 'group',
      parentId: 'page',
      properties: { x: 0, y: 0, width: 100, height: 40 }
    },
    {
      kind: 'create',
      id: 'left',
      type: 'rectangle',
      parentId: 'group',
      properties: { x: 0, y: 0, width: 30, height: 40 }
    },
    {
      kind: 'create',
      id: 'right',
      type: 'rectangle',
      parentId: 'group',
      properties: { x: 60, y: 0, width: 40, height: 40 }
    }
  ])

  it('swaps the sides of the children about the middle of the group', () => {
    const { nodes } = flipped(grouped, ['group'], 'horizontal')
    expect(nodes.left).toMatchObject({ x: 70, y: 0 })
    expect(nodes.right).toMatchObject({ x: 0, y: 0 })
    expect(nodes.group).toMatchObject({ x: 0, width: 100 })
  })

  it('swaps the top and bottom for a vertical flip', () => {
    const tall = build([
      {
        kind: 'create',
        id: 'group',
        type: 'group',
        parentId: 'page',
        properties: { x: 0, y: 0, width: 40, height: 100 }
      },
      {
        kind: 'create',
        id: 'top',
        type: 'rectangle',
        parentId: 'group',
        properties: { x: 0, y: 0, width: 40, height: 30 }
      }
    ])
    expect(flipped(tall, ['group'], 'vertical').nodes.top).toMatchObject({ x: 0, y: 70 })
  })
})

describe('createFlipOperations on a path', () => {
  const path = build([
    {
      kind: 'create',
      id: 'wedge',
      type: 'path',
      parentId: 'page',
      properties: { x: 0, y: 0, width: 100, height: 50, pathData: 'M0 0L100 0L0 50Z' }
    }
  ])

  it('mirrors the anchors inside the layer box', () => {
    const { wedge } = flipped(path, ['wedge'], 'horizontal').nodes
    const anchors = getPathContours(wedge?.pathData ?? '').flatMap((contour) => contour.anchors)
    expect(anchors.map(({ x, y }) => [x, y])).toEqual([
      [100, 0],
      [0, 0],
      [100, 50]
    ])
  })

  it('mirrors the anchors top to bottom for a vertical flip', () => {
    const { wedge } = flipped(path, ['wedge'], 'vertical').nodes
    const anchors = getPathContours(wedge?.pathData ?? '').flatMap((contour) => contour.anchors)
    expect(anchors.map(({ x, y }) => [x, y])).toEqual([
      [0, 50],
      [100, 50],
      [0, 0]
    ])
  })
})

describe('createFlipOperations on a selection', () => {
  it('flips each selected layer in place and skips what no longer exists', () => {
    expect(createFlipOperations(rectangle, ['gone'], 'horizontal')).toEqual([])
    expect(createFlipOperations(rectangle, ['card', 'gone'], 'horizontal')).toHaveLength(1)
  })
})
