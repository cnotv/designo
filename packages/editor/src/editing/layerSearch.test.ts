import { applyOperations, createDocument, type OperationResult } from '@designo/core'
import { describe, expect, it } from 'vitest'
import { createFoldAllToggles, findLayerRows } from './layers.ts'

const unwrap = (result: OperationResult) => {
  if (!result.ok) throw new Error(result.error)
  return result.document
}

const document = unwrap(
  applyOperations(createDocument('file', 'File', 'page'), [
    { kind: 'create', id: 'hero', type: 'frame', parentId: 'page', properties: { name: 'Hero' } },
    {
      kind: 'create',
      id: 'title',
      type: 'text',
      parentId: 'hero',
      properties: { name: 'Hero title' }
    },
    {
      kind: 'create',
      id: 'logo',
      type: 'rectangle',
      parentId: 'page',
      properties: { name: 'Logo' }
    }
  ])
)

describe('finding layers by name', () => {
  it('matches anywhere in the name, at any depth, without regard to case', () => {
    expect(findLayerRows(document, ' HERO ').map((row) => row.node.id)).toEqual(['hero', 'title'])
  })

  it('lists matches flat and unfolded', () => {
    expect(findLayerRows(document, 'title')).toMatchObject([
      { depth: 0, hasChildren: false, collapsed: false }
    ])
  })

  it('finds nothing for an empty or unmatched query', () => {
    expect(findLayerRows(document, '  ')).toEqual([])
    expect(findLayerRows(document, 'zzz')).toEqual([])
  })
})

describe('folding every layer', () => {
  it('lists the layers that hold others, to fold them, and none to open them', () => {
    expect(createFoldAllToggles(document, true)).toEqual(['hero'])
    expect(createFoldAllToggles(document, false)).toEqual([])
  })
})
