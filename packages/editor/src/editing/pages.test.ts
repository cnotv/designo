import {
  applyOperations,
  getPageNodes,
  createDocument,
  type DesignDocument,
  type OperationResult
} from '@designo/core'
import { describe, expect, it } from 'vitest'
import {
  createAddComponentPageOperations,
  createDuplicatePageOperations,
  createMovePageToOperations,
  initialPageView,
  pageOfNode,
  resolveActivePageId,
  resolveSharedPageId,
  showPage
} from './pages.ts'

const unwrap = (result: OperationResult): DesignDocument => {
  if (!result.ok) throw new Error(result.error)
  return result.document
}

const single = createDocument('file', 'File', 'a')
const three = unwrap(
  applyOperations(single, [
    { kind: 'createPage', id: 'b' },
    { kind: 'createPage', id: 'c' }
  ])
)

describe('active page', () => {
  it('keeps the chosen page while it exists, else falls back to the first', () => {
    expect(resolveActivePageId(three, 'b')).toBe('b')
    expect(resolveActivePageId(three, 'gone')).toBe('a')
    expect(resolveActivePageId(three, undefined)).toBe('a')
  })

  it('opens a view link on the design page it names, never on a component page', () => {
    const withComponents = unwrap(
      applyOperations(three, createAddComponentPageOperations(three, 'k'))
    )
    expect(resolveSharedPageId(withComponents, 'b')).toBe('b')
    expect(resolveSharedPageId(withComponents, 'k')).toBe('a')
    expect(resolveSharedPageId(withComponents, 'gone')).toBe('a')
    expect(resolveSharedPageId(withComponents, undefined)).toBe('a')
  })

  it('opens on every page of a file with several, or on the page or view its link names', () => {
    expect(initialPageView(three, undefined)).toEqual({ kind: 'all' })
    expect(initialPageView(single, undefined)).toEqual({ kind: 'page', pageId: 'a' })
    expect(initialPageView(three, { kind: 'page', pageId: 'b' })).toEqual({
      kind: 'page',
      pageId: 'b'
    })
    expect(initialPageView(three, { kind: 'page', pageId: 'gone' })).toEqual({ kind: 'all' })
    expect(initialPageView(single, { kind: 'all' })).toEqual({ kind: 'all' })
  })

  it('shows a page by making it the root, leaving the nodes alone', () => {
    const shown = showPage(three, 'c')
    expect(shown.rootId).toBe('c')
    expect(shown.nodes).toBe(three.nodes)
  })
})

describe('duplicate a page', () => {
  const withContent = unwrap(
    applyOperations(three, [
      { kind: 'create', id: 'f', type: 'frame', parentId: 'a', properties: { x: 5, y: 6 } },
      { kind: 'create', id: 't', type: 'text', parentId: 'f', properties: { x: 7, y: 8 } }
    ])
  )
  const ids = (() => {
    let count = 0
    return (prefix: string) => `${prefix}-new${(count += 1)}`
  })()

  it('copies the page and everything on it right after the original', () => {
    const result = unwrap(
      applyOperations(withContent, createDuplicatePageOperations(withContent, 'a', ids))
    )
    const pages = getPageNodes(result)
    expect(pages.map((page) => page.name)).toEqual(['Page 1', 'Page 1 copy', 'Page 2', 'Page 3'])
    const copy = pages[1]
    const frame = Object.values(result.nodes).find(
      (node) => node.parentId === copy?.id && node.type === 'frame'
    )
    expect(frame).toMatchObject({ x: 5, y: 6 })
    expect(Object.values(result.nodes).some((node) => node.parentId === frame?.id)).toBe(true)
  })

  it('does nothing for something that is not a page', () => {
    expect(createDuplicatePageOperations(withContent, 'f', ids)).toEqual([])
  })
})

describe('the page of a layer', () => {
  it('is the page itself for a page, and undefined for a layer that is not in the file', () => {
    expect(pageOfNode(three, 'b')).toBe('b')
    expect(pageOfNode(three, 'missing')).toBeUndefined()
  })

  it('walks up from a layer to its page', () => {
    const withBox = unwrap(
      applyOperations(three, [
        { kind: 'create', id: 'box', type: 'rectangle', parentId: 'c', properties: { x: 0, y: 0 } }
      ])
    )
    expect(pageOfNode(withBox, 'box')).toBe('c')
  })
})

describe('createMovePageToOperations', () => {
  const names = (document: DesignDocument): string[] =>
    getPageNodes(document).map((page) => page.id)
  const move = (pageId: string, targetId: string): string[] =>
    names(unwrap(applyOperations(three, createMovePageToOperations(three, pageId, targetId))))

  it('puts a page dragged forward in the place of the one it lands on', () => {
    expect(move('a', 'c')).toEqual(['b', 'c', 'a'])
  })

  it('puts a page dragged back in the place of the one it lands on', () => {
    expect(move('c', 'a')).toEqual(['c', 'a', 'b'])
  })

  it('does nothing when it lands on itself or on a page of the other section', () => {
    expect(createMovePageToOperations(three, 'b', 'b')).toEqual([])
    expect(createMovePageToOperations(three, 'b', 'missing')).toEqual([])
  })
})
