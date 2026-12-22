import {
  applyOperations,
  createDocument,
  type DesignDocument,
  type OperationResult
} from '@designo/core'
import { describe, expect, it } from 'vitest'
import {
  createAddComponentPageOperations,
  initialPageView,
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
