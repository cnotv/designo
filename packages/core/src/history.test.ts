import { describe, expect, it } from 'vitest'
import { applyOperations, createDocument } from './document.ts'
import { invertOperations } from './history.ts'
import type { DesignDocument, DesignOperation, OperationResult } from './types.ts'

const unwrap = (result: OperationResult): DesignDocument => {
  if (!result.ok) throw new Error(result.error)
  return result.document
}

const startingDocument = unwrap(
  applyOperations(createDocument('file', 'File', 'page'), [
    { kind: 'create', id: 'frame', type: 'frame', parentId: 'page', properties: { width: 400 } },
    {
      kind: 'create',
      id: 'box',
      type: 'rectangle',
      parentId: 'frame',
      properties: { x: 10, fill: '#ff0000' }
    },
    { kind: 'create', id: 'label', type: 'text', parentId: 'frame', properties: { text: 'Hi' } },
    { kind: 'create', id: 'group', type: 'group', parentId: 'page' }
  ])
)

const expectUndoRestores = (operations: DesignOperation[]): void => {
  const changed = unwrap(applyOperations(startingDocument, operations))
  const restored = unwrap(applyOperations(changed, invertOperations(startingDocument, operations)))
  expect(restored).toEqual(startingDocument)
}

describe('invertOperations', () => {
  it('undoes a create', () => {
    expectUndoRestores([{ kind: 'create', id: 'new', type: 'ellipse', parentId: 'page' }])
  })

  it('undoes adding a page, and deleting one with what is on it', () => {
    expectUndoRestores([{ kind: 'createPage', id: 'cover' }])
    const withPage = unwrap(
      applyOperations(startingDocument, [
        { kind: 'createPage', id: 'cover', properties: { name: 'Cover' } },
        { kind: 'create', id: 'title', type: 'text', parentId: 'cover' }
      ])
    )
    const deleted = unwrap(applyOperations(withPage, [{ kind: 'delete', id: 'cover' }]))
    const restored = unwrap(
      applyOperations(deleted, invertOperations(withPage, [{ kind: 'delete', id: 'cover' }]))
    )
    expect(restored).toEqual(withPage)
  })

  it('undoes an update, restoring only what changed', () => {
    expectUndoRestores([{ kind: 'update', id: 'box', patch: { x: 99, fill: null } }])
  })

  it('undoes deleting a frame, children and their order included', () => {
    expectUndoRestores([{ kind: 'delete', id: 'frame' }])
  })

  it('undoes a move', () => {
    expectUndoRestores([{ kind: 'move', id: 'box', parentId: 'group' }])
  })

  it('undoes a batch that builds on itself', () => {
    expectUndoRestores([
      { kind: 'create', id: 'card', type: 'frame', parentId: 'page' },
      { kind: 'create', id: 'title', type: 'text', parentId: 'card' },
      { kind: 'move', id: 'box', parentId: 'card' },
      { kind: 'update', id: 'title', patch: { text: 'Title' } },
      { kind: 'delete', id: 'label' }
    ])
  })
})

describe('document metadata', () => {
  it('sets and clears fields, and undo restores them', () => {
    const titled = unwrap(
      applyOperations(startingDocument, [
        { kind: 'updateMetadata', patch: { title: 'CV', author: 'Jane' } }
      ])
    )
    expect(titled.metadata).toEqual({ title: 'CV', author: 'Jane' })
    const cleared = unwrap(
      applyOperations(titled, [{ kind: 'updateMetadata', patch: { author: '' } }])
    )
    expect(cleared.metadata).toEqual({ title: 'CV' })
    expectUndoRestores([{ kind: 'updateMetadata', patch: { title: 'CV', subject: 'Job' } }])
  })

  it('undoes putting the file in a folder', () => {
    expectUndoRestores([{ kind: 'setDocumentFolder', folder: 'Games' }])
  })

  it('undoes a rename of the file', () => {
    expectUndoRestores([{ kind: 'renameDocument', name: 'Poster' }])
  })
})

describe('undoing what automatic layout moved', () => {
  const built = applyOperations(createDocument('file', 'Layout', 'page'), [
    {
      kind: 'create',
      id: 'frame',
      type: 'frame',
      parentId: 'page',
      properties: { x: 0, y: 0, width: 200, height: 100 }
    },
    {
      kind: 'create',
      id: 'box',
      type: 'rectangle',
      parentId: 'frame',
      properties: { x: 50, y: 40, width: 20, height: 20 }
    }
  ])
  if (!built.ok) throw new Error(built.error)

  it.each<[string, DesignOperation[]]>([
    [
      'the children it placed',
      [{ kind: 'update', id: 'frame', patch: { layoutMode: 'horizontal' } }]
    ],
    [
      'the frame it shrank',
      [{ kind: 'update', id: 'frame', patch: { layoutMode: 'horizontal', widthSizing: 'hug' } }]
    ]
  ])('puts back %s', (_, operations) => {
    const after = applyOperations(built.document, operations)
    if (!after.ok) throw new Error(after.error)
    const undone = applyOperations(after.document, invertOperations(built.document, operations))
    expect(undone).toEqual({ ok: true, document: built.document })
  })
})
