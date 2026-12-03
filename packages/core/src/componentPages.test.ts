import { describe, expect, it } from 'vitest'
import {
  applyOperation,
  applyOperations,
  createDocument,
  getDesignPages,
  getPage,
  isOnComponentPage
} from './document.ts'
import { invertOperations } from './history.ts'
import type { DesignDocument, DesignOperation, OperationResult } from './types.ts'

const unwrap = (result: OperationResult): DesignDocument => {
  if (!result.ok) throw new Error(result.error)
  return result.document
}

const operations: DesignOperation[] = [
  { kind: 'createPage', id: 'library', properties: { name: 'Buttons', isComponentPage: true } },
  { kind: 'create', id: 'button', type: 'frame', parentId: 'library' },
  { kind: 'create', id: 'label', type: 'text', parentId: 'button', properties: { text: 'Go' } },
  { kind: 'update', id: 'button', patch: { isComponent: true } }
]
const base = createDocument('file', 'File', 'design')
const withLibrary = unwrap(applyOperations(base, operations))

describe('component pages', () => {
  it('are not design pages', () => {
    expect(getDesignPages(withLibrary).map((page) => page.id)).toEqual(['design'])
  })

  it('know the nodes that sit on them', () => {
    expect(getPage(withLibrary, 'label')?.id).toBe('library')
    expect(isOnComponentPage(withLibrary, 'label')).toBe(true)
    expect(isOnComponentPage(withLibrary, 'design')).toBe(false)
  })

  it('place instances on a design page that follow the original', () => {
    const placed = unwrap(
      applyOperations(withLibrary, [
        { kind: 'createInstance', id: 'go', componentId: 'button', parentId: 'design' },
        { kind: 'update', id: 'label', patch: { text: 'Send' } }
      ])
    )
    expect(placed.nodes['go:label']).toMatchObject({ parentId: 'go', text: 'Send' })
  })

  it('never leave a file without a design page', () => {
    expect(applyOperation(withLibrary, { kind: 'delete', id: 'design' })).toEqual({
      ok: false,
      error: 'The only design page cannot be deleted'
    })
  })

  it('come back as component pages when a delete is undone', () => {
    const remove: DesignOperation[] = [{ kind: 'delete', id: 'library' }]
    const removed = unwrap(applyOperations(withLibrary, remove))
    const restored = unwrap(applyOperations(removed, invertOperations(withLibrary, remove)))
    expect(restored.nodes['library']?.isComponentPage).toBe(true)
    expect(restored.nodes['button']?.isComponent).toBe(true)
  })
})
