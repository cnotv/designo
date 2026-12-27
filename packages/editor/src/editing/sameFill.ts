import type { DesignDocument } from '@designo/core'
import { ALL_PAGES_ID } from './allPages.ts'

const MAX_NESTING = 1000

// The page a layer sits on: its topmost ancestor, or the page just under the all pages column.
// The depth bounds a damaged file's cycle.
const pageOf = (document: DesignDocument, nodeId: string, depth = 0): string | undefined => {
  const node = document.nodes[nodeId]
  if (!node || depth > MAX_NESTING) return undefined
  const { parentId } = node
  if (parentId === null || parentId === ALL_PAGES_ID) return node.id
  return pageOf(document, parentId, depth + 1)
}

/**
 * Finds every shown layer on the same page with the same plain fill as a layer. A layer painted
 * with a gradient, or with no fill, has nothing to match.
 * @param document - The document.
 * @param nodeId - The layer whose fill is matched.
 * @returns The layer first, then the others in document order; none when it has no plain fill.
 */
export const findSameFillIds = (document: DesignDocument, nodeId: string): string[] => {
  const source = document.nodes[nodeId]
  if (!source?.fill || source.gradient) return []
  const wanted = source.fill.toLowerCase()
  const page = pageOf(document, nodeId)
  const others = Object.values(document.nodes).filter(
    (node) =>
      node.id !== nodeId &&
      node.type !== 'page' &&
      node.visible &&
      !node.gradient &&
      node.fill?.toLowerCase() === wanted &&
      pageOf(document, node.id) === page
  )
  return [nodeId, ...others.map((node) => node.id)]
}
