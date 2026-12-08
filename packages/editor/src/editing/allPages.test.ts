import {
  applyOperations,
  createDocument,
  getChildren,
  type DesignDocument,
  type OperationResult
} from '@designo/core'
import { describe, expect, it } from 'vitest'
import { ALL_PAGES_ID, layoutAllPages } from './allPages.ts'

const unwrap = (result: OperationResult): DesignDocument => {
  if (!result.ok) throw new Error(result.error)
  return result.document
}

const rectangle = (id: string, parentId: string, x: number, width: number) => ({
  kind: 'create' as const,
  id,
  type: 'rectangle' as const,
  parentId,
  properties: { x, y: 0, width, height: 50 }
})

const document = unwrap(
  applyOperations(createDocument('file', 'File', 'a'), [
    { kind: 'createPage', id: 'b' },
    { kind: 'createPage', id: 'library', properties: { isComponentPage: true } },
    rectangle('one', 'a', 10, 100),
    rectangle('two', 'b', 0, 200),
    rectangle('three', 'library', 0, 50)
  ])
)

describe('all pages view', () => {
  const view = layoutAllPages(document, 40)

  it('puts the design pages in a row, a gap apart, and leaves the stored document alone', () => {
    expect(view.rootId).toBe(ALL_PAGES_ID)
    expect(getChildren(view, ALL_PAGES_ID).map((page) => page.id)).toEqual(['a', 'b'])
    expect(view.nodes['one']?.x).toBe(10)
    expect(view.nodes['two']?.x).toBe(150)
    expect(document.nodes['two']?.x).toBe(0)
  })

  it('leaves component pages out', () => {
    expect(view.nodes['three']?.x).toBe(0)
    expect(getChildren(view, ALL_PAGES_ID).some((page) => page.id === 'library')).toBe(false)
  })
})
