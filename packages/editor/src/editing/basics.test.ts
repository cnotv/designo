import {
  applyOperations,
  createDocument,
  type DesignDocument,
  type OperationResult
} from '@designo/core'
import { describe, expect, it } from 'vitest'
import { createLayerOrderOperations } from './stacking.ts'

const unwrap = (result: OperationResult): DesignDocument => {
  if (!result.ok) throw new Error(result.error)
  return result.document
}

const apply = (document: DesignDocument, operations: Parameters<typeof applyOperations>[1]) =>
  unwrap(applyOperations(document, operations))

// A frame holding a box, beside three loose shapes a, b, c stacked in that order.
const document = apply(createDocument('file', 'File', 'page'), [
  {
    kind: 'create',
    id: 'frame',
    type: 'frame',
    parentId: 'page',
    properties: { x: 100, y: 100, width: 200, height: 200 }
  },
  {
    kind: 'create',
    id: 'box',
    type: 'rectangle',
    parentId: 'frame',
    properties: { x: 120, y: 120, width: 50, height: 50 }
  },
  ...['a', 'b', 'c'].map((id, index) => ({
    kind: 'create' as const,
    id,
    type: 'ellipse' as const,
    parentId: 'page',
    properties: { x: 400 + index * 100, y: 50, width: 40, height: 30 }
  }))
])

describe('layer order', () => {
  it('moves only the one node it steps, using a midpoint', () => {
    expect(createLayerOrderOperations(document, ['a'], 'forward')).toEqual([
      { kind: 'move', id: 'a', parentId: 'page', order: 2.5 }
    ])
  })
})
