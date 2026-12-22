import {
  applyOperations,
  createDocument,
  type DesignDocument,
  type OperationResult
} from '@designo/core'
import { describe, expect, it } from 'vitest'
import { getSnapTargets } from './snapping.ts'

const unwrap = (result: OperationResult): DesignDocument => {
  if (!result.ok) throw new Error(result.error)
  return result.document
}

// A frame at (0, 0) of 400 x 300 holding a mover and two siblings, and a box on the page.
const document = unwrap(
  applyOperations(createDocument('file', 'File', 'page'), [
    {
      kind: 'create',
      id: 'frame',
      type: 'frame',
      parentId: 'page',
      properties: { x: 0, y: 0, width: 400, height: 300 }
    },
    {
      kind: 'create',
      id: 'mover',
      type: 'rectangle',
      parentId: 'frame',
      properties: { x: 50, y: 50, width: 40, height: 40 }
    },
    {
      kind: 'create',
      id: 'sibling',
      type: 'rectangle',
      parentId: 'frame',
      properties: { x: 200, y: 100, width: 60, height: 60 }
    },
    {
      kind: 'create',
      id: 'hidden',
      type: 'rectangle',
      parentId: 'frame',
      properties: { x: 90, y: 200, width: 10, height: 10, visible: false }
    },
    {
      kind: 'create',
      id: 'outside',
      type: 'rectangle',
      parentId: 'page',
      properties: { x: 600, y: 600, width: 10, height: 10 }
    }
  ])
)

describe('snap targets', () => {
  it('are the visible siblings and the frame, never the dragged node or other parents', () => {
    expect(getSnapTargets(document, ['mover'])).toEqual([
      { x: 200, y: 100, width: 60, height: 60 },
      { x: 0, y: 0, width: 400, height: 300 }
    ])
  })
})
