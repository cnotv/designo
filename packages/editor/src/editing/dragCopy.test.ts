import { applyOperations, createDocument, type DesignDocument } from '@designo/core'
import { describe, expect, it } from 'vitest'
import { createDragCopyOperations } from './dragCopy.ts'

const PAGE = 'page'
const start = applyOperations(createDocument('file', 'File', PAGE), [
  { kind: 'create', id: 'box', type: 'rectangle', parentId: PAGE, properties: { x: 10, y: 20 } }
])
const document: DesignDocument = start.ok ? start.document : createDocument('file', 'File', PAGE)
const createId = (type: string): string => `copy-${type}`

describe('an Alt-drag copy', () => {
  it('leaves the original where it was and puts the copy where the drag ended', () => {
    const { operations, rootIds } = createDragCopyOperations(
      document,
      ['box'],
      { x: 100, y: 5 },
      createId
    )
    const result = applyOperations(document, operations)
    if (!result.ok) throw new Error(result.error)
    expect(rootIds).toEqual(['copy-rectangle'])
    expect(result.document.nodes.box).toMatchObject({ x: 10, y: 20 })
    expect(result.document.nodes['copy-rectangle']).toMatchObject({ x: 110, y: 25 })
  })

  it('makes no copy when the drag went nowhere', () => {
    expect(
      createDragCopyOperations(document, ['box'], { x: 0, y: 0 }, createId).operations
    ).toEqual([])
  })
})
