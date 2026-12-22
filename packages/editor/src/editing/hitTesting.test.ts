import {
  applyOperations,
  createDocument,
  getPaintOrder,
  type DesignDocument,
  type DesignOperation
} from '@designo/core'
import { describe, expect, it } from 'vitest'
import { boundsIntersect, getNodeBounds } from './geometry.ts'
import { rotatedBoundsContainPoint } from './rotation.ts'
import { findNodeAtPoint, findNodesInBounds } from './selection.ts'
import { getDrawnBounds, indexDocument, searchSpatialEntries } from './spatialIndex.ts'

const build = (operations: DesignOperation[]): DesignDocument => {
  const result = applyOperations(createDocument('file', 'File', 'page'), operations)
  if (!result.ok) throw new Error(result.error)
  return result.document
}

const rectangle = (
  id: string,
  parentId: string,
  properties: Record<string, number | boolean>
): DesignOperation => ({ kind: 'create', id, type: 'rectangle', parentId, properties })

describe('hit testing through the spatial index', () => {
  it('answers every point and marquee the same as walking every node', () => {
    const document = build(
      Array.from({ length: 400 }, (_, position) =>
        rectangle(`node-${position}`, 'page', {
          x: (position * 137) % 2000,
          y: (position * 251) % 2000,
          width: 20 + ((position * 31) % 150),
          height: 20 + ((position * 17) % 150),
          rotation: (position * 29) % 90
        })
      )
    )
    const index = indexDocument(document)
    const everyNode = getPaintOrder(document)
    Array.from({ length: 300 }, (_, step) => ({
      x: (step * 97) % 2100,
      y: (step * 61) % 2100
    })).forEach((point) => {
      const expected = everyNode.findLast((node) =>
        rotatedBoundsContainPoint(getNodeBounds(node), node.rotation, point)
      )
      expect(findNodeAtPoint(document, index, point)?.id).toBe(expected?.id)
    })
    const marquee = { x: 300, y: 300, width: 400, height: 250 }
    expect(findNodesInBounds(document, index, marquee)).toEqual(
      everyNode
        .filter((node) => boundsIntersect(getDrawnBounds(node), marquee))
        .map((node) => node.id)
    )
  })

  it('reads only the entries near a point, however many nodes there are', () => {
    // Each create copies the nodes before it, so many more would pass the time limit on a busy machine.
    const document = build(
      Array.from({ length: 600 }, (_, position) =>
        rectangle(`node-${position}`, 'page', {
          x: (position % 50) * 100,
          y: Math.floor(position / 50) * 100,
          width: 80,
          height: 80
        })
      )
    )
    const visited = searchSpatialEntries(indexDocument(document), {
      x: 1010,
      y: 1010,
      width: 0,
      height: 0
    })
    expect(visited.length).toBeGreaterThan(0)
    expect(visited.length).toBeLessThan(5)
  })
})
