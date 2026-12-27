import { applyOperations, createDocument } from '@designo/core'
import { describe, expect, it } from 'vitest'
import { createSelectionPath } from './selectionPath.ts'

const started = applyOperations(createDocument('file', 'Test', 'page'), [
  {
    kind: 'create',
    id: 'outer',
    type: 'frame',
    parentId: 'page',
    properties: { name: 'Background' }
  },
  { kind: 'create', id: 'inner', type: 'frame', parentId: 'outer', properties: { name: '' } },
  {
    kind: 'create',
    id: 'shape',
    type: 'rectangle',
    parentId: 'inner',
    properties: { name: 'Subtract' }
  }
])
if (!started.ok) throw new Error(started.error)

describe('createSelectionPath', () => {
  it('lists the parents outermost first, naming an unnamed layer by its type', () => {
    expect(createSelectionPath(started.document, 'shape')).toEqual([
      { id: 'outer', name: 'Background' },
      { id: 'inner', name: 'frame' }
    ])
  })

  it('is empty for a layer on the page itself', () => {
    expect(createSelectionPath(started.document, 'outer')).toEqual([])
  })
})
