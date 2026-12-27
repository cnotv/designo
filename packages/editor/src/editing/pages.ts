import {
  getDesignPages,
  getPageNodes,
  type DesignDocument,
  type DesignOperation
} from '@designo/core'
import { createPageContentCopyOperations } from './clipboard.ts'
import type { NodeIdFactory, PageView } from './types.ts'

/**
 * Keeps the page being edited, or falls back to the first when it is gone or none was chosen.
 * @param document - The document.
 * @param chosenId - The page the editor last showed.
 * @returns The id of the page to show.
 */
export const resolveActivePageId = (
  document: DesignDocument,
  chosenId: string | undefined
): string =>
  getPageNodes(document).find((page) => page.id === chosenId)?.id ??
  getPageNodes(document)[0]?.id ??
  document.rootId

/**
 * Picks the page a view link shows: the one asked for when it is a design page, else the first.
 * @param document - The document.
 * @param chosenId - The page the address or the visitor named.
 * @returns The id of the page to show.
 */
export const resolveSharedPageId = (
  document: DesignDocument,
  chosenId: string | undefined
): string => {
  const pages = getDesignPages(document)
  return (pages.find((page) => page.id === chosenId) ?? pages[0])?.id ?? document.rootId
}

/**
 * The document as the editor sees it: the shown page is its root, so layers, selection, export
 * and the canvas read one page without each knowing about the others. Edits still apply to the
 * whole document.
 * @param document - The whole document.
 * @param pageId - The page to show.
 * @returns A view with that page as the root.
 */
export const showPage = (document: DesignDocument, pageId: string): DesignDocument => ({
  ...document,
  rootId: pageId
})

/**
 * Adds a page after the others.
 * @param pageId - The new page's id.
 * @returns The operations.
 */
export const createAddPageOperations = (pageId: string): DesignOperation[] => [
  { kind: 'createPage', id: pageId }
]

/**
 * Adds a page to design components on, after the others.
 * @param document - The document.
 * @param pageId - The new page's id.
 * @returns The operations.
 */
export const createAddComponentPageOperations = (
  document: DesignDocument,
  pageId: string
): DesignOperation[] => {
  const count = getPageNodes(document).filter((page) => page.isComponentPage).length
  return [
    {
      kind: 'createPage',
      id: pageId,
      properties: { name: `Components ${count + 1}`, isComponentPage: true }
    }
  ]
}

/**
 * Renames a page.
 * @param document - The document.
 * @param pageId - The page.
 * @param name - The typed name.
 * @returns The operations; none when the name is empty or unchanged.
 */
export const createRenamePageOperations = (
  document: DesignDocument,
  pageId: string,
  name: string
): DesignOperation[] => {
  const trimmed = name.trim()
  return trimmed === '' || trimmed === document.nodes[pageId]?.name
    ? []
    : [{ kind: 'update', id: pageId, patch: { name: trimmed } }]
}

/**
 * Moves a page one place earlier or later by swapping its order with its neighbour's.
 * @param document - The document.
 * @param pageId - The page to move.
 * @param direction - -1 for earlier, 1 for later.
 * @returns The operations; none at the end of the row.
 */
export const createMovePageOperations = (
  document: DesignDocument,
  pageId: string,
  direction: -1 | 1
): DesignOperation[] => {
  // A page moves among its own section of the panel: design pages or component pages.
  const isComponentPage = Boolean(document.nodes[pageId]?.isComponentPage)
  const pages = getPageNodes(document).filter(
    (page) => Boolean(page.isComponentPage) === isComponentPage
  )
  const index = pages.findIndex((page) => page.id === pageId)
  const page = pages[index]
  const neighbour = pages[index + direction]
  return page && neighbour
    ? [
        { kind: 'reorderPage', id: page.id, order: neighbour.order },
        { kind: 'reorderPage', id: neighbour.id, order: page.order }
      ]
    : []
}

/**
 * Moves a page to the place of another, as when its picture is dropped on that one: the pages
 * between slide over by one.
 * @param document - The document.
 * @param pageId - The page dragged.
 * @param targetId - The page it was dropped on.
 * @returns The operations; none when either is not in the same section of the panel.
 */
export const createMovePageToOperations = (
  document: DesignDocument,
  pageId: string,
  targetId: string
): DesignOperation[] => {
  const isComponentPage = Boolean(document.nodes[pageId]?.isComponentPage)
  const pages = getPageNodes(document).filter(
    (page) => Boolean(page.isComponentPage) === isComponentPage
  )
  const from = pages.findIndex((page) => page.id === pageId)
  const to = pages.findIndex((page) => page.id === targetId)
  if (from < 0 || to < 0 || from === to) return []
  const arranged = pages.toSpliced(from, 1).toSpliced(to, 0, ...pages.slice(from, from + 1))
  // The same order values are handed out again, so pages of the other section keep their places.
  return arranged.flatMap((page, index) => {
    const order = pages[index]?.order
    return order === undefined || order === page.order
      ? []
      : [{ kind: 'reorderPage' as const, id: page.id, order }]
  })
}

/**
 * Copies a page with everything on it, placed right after the original with a "copy" name.
 * @param document - The document.
 * @param pageId - The page to copy.
 * @param createId - Makes a new id for a node type.
 * @returns The operations, the first of which creates the page; none when it does not exist.
 */
export const createDuplicatePageOperations = (
  document: DesignDocument,
  pageId: string,
  createId: NodeIdFactory
): DesignOperation[] => {
  const page = document.nodes[pageId]
  if (!page || page.type !== 'page') return []
  const { id: _id, parentId: _parentId, order: _order, type: _type, ...properties } = page
  const copyId = createId('page')
  const later = getPageNodes(document).filter((other) => other.order > page.order)
  return [
    { kind: 'createPage', id: copyId, properties: { ...properties, name: `${page.name} copy` } },
    ...createPageContentCopyOperations(document, pageId, copyId, createId),
    // The copy is made last, then the pages after the original each step along to leave it room.
    ...later.map((other) => ({
      kind: 'reorderPage' as const,
      id: other.id,
      order: other.order + 1
    })),
    { kind: 'reorderPage', id: copyId, order: page.order + 1 }
  ]
}

/**
 * Deletes a page with everything on it.
 * @param document - The document.
 * @param pageId - The page.
 * @returns The operations; none for the only design page, which a file always keeps.
 */
export const createDeletePageOperations = (
  document: DesignDocument,
  pageId: string
): DesignOperation[] =>
  document.nodes[pageId]?.isComponentPage || getDesignPages(document).length > 1
    ? [{ kind: 'delete', id: pageId }]
    : []

/**
 * Picks the page to show once one is deleted: the one before it, else the one after.
 * @param document - The document before the delete.
 * @param pageId - The page being deleted.
 * @returns The id to show.
 */
export const getPageToShowAfterDelete = (document: DesignDocument, pageId: string): string => {
  const pages = getPageNodes(document)
  const index = pages.findIndex((page) => page.id === pageId)
  return (pages[index - 1] ?? pages[index + 1])?.id ?? document.rootId
}

/**
 * What a file shows when it opens: the page or the view its link names, else every page side by
 * side when it has more than one, so an opened or imported file shows all of itself.
 * @param document - The file.
 * @param linked - The view the address names, if any.
 * @returns The view to open on.
 */
export const initialPageView = (
  document: DesignDocument,
  linked: PageView | undefined
): PageView => {
  const pages = getPageNodes(document)
  if (linked?.kind === 'page' && pages.some((page) => page.id === linked.pageId)) return linked
  if (linked?.kind === 'all' || pages.length > 1) return { kind: 'all' }
  return { kind: 'page', pageId: resolveActivePageId(document, undefined) }
}

/**
 * Finds the design page that holds a layer.
 * @param document - The file.
 * @param nodeId - The layer.
 * @returns The page's id, or undefined when the layer is not in the file.
 */
export const pageOfNode = (document: DesignDocument, nodeId: string): string | undefined => {
  const node = document.nodes[nodeId]
  if (!node) return undefined
  if (node.type === 'page') return node.id
  return node.parentId === null ? undefined : pageOfNode(document, node.parentId)
}
