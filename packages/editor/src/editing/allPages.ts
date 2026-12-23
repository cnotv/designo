import { getDesignPages, getPaintOrder, type DesignDocument, type DesignNode } from '@designo/core'
import { showPage } from './pages.ts'
import { getContentBounds } from './viewport.ts'

/** The id of the stand-in root that holds every page in the all pages view. */
export const ALL_PAGES_ID = 'all-pages'

type Placement = { nodes: Record<string, DesignNode>; nextX: number }

const placePage = (
  document: DesignDocument,
  placement: Placement,
  page: DesignNode,
  gap: number
): Placement => {
  const content = getPaintOrder(showPage(document, page.id))
  const bounds = getContentBounds(content)
  // A page starts at its own origin, so its margin stays; it ends at its furthest edge.
  const shift = placement.nextX
  const moved = Object.fromEntries(content.map((node) => [node.id, { ...node, x: node.x + shift }]))
  return {
    nodes: {
      ...placement.nodes,
      ...moved,
      [page.id]: { ...page, parentId: ALL_PAGES_ID }
    },
    nextX: placement.nextX + (bounds ? bounds.x + bounds.width : 0) + gap
  }
}

/**
 * Lays the design pages out in one row, for looking at them all at once. It is a copy for the
 * canvas to draw, never saved, because its coordinates are not the pages' own.
 * @param document - The whole document.
 * @param gap - Space between two pages, in world units.
 * @returns A document whose root holds every design page, each moved to its place in the row.
 */
export const layoutAllPages = (document: DesignDocument, gap: number): DesignDocument => {
  const pages = getDesignPages(document)
  const first = pages[0]
  if (!first) return document
  const root: DesignNode = { ...first, id: ALL_PAGES_ID, parentId: null }
  const placed = pages.reduce<Placement>(
    (placement, page) => placePage(document, placement, page, gap),
    { nodes: { ...document.nodes, [ALL_PAGES_ID]: root }, nextX: 0 }
  )
  return { ...document, rootId: ALL_PAGES_ID, nodes: placed.nodes }
}

/**
 * Finds the page a node of the all pages view sits on.
 * @param document - The row of pages, as `layoutAllPages` returns it.
 * @param nodeId - The node.
 * @returns The page's id.
 */
export const findPageInRow = (document: DesignDocument, nodeId: string): string => {
  const parentId = document.nodes[nodeId]?.parentId
  return !parentId || parentId === ALL_PAGES_ID ? nodeId : findPageInRow(document, parentId)
}
