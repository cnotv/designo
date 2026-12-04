import { getChildren, type DesignDocument } from '@designo/core'
import type { LayerRow } from './types.ts'

/**
 * Lists the layers as the layers panel shows them: nested under their parents, with the layer
 * drawn on top first in each level.
 * @param document - The document.
 * @param collapsed - Ids of the layers whose contents are folded away.
 * @param parentId - Where to start; the root page by default.
 * @param depth - How deep the start is.
 * @returns One row per shown layer, page excluded.
 */
export const getLayerRows = (
  document: DesignDocument,
  collapsed: ReadonlySet<string> = new Set(),
  parentId: string = document.rootId,
  depth = 0
): LayerRow[] =>
  getChildren(document, parentId)
    .toReversed()
    .flatMap((node) => {
      const row = { node, depth, hasChildren: getChildren(document, node.id).length > 0 }
      return collapsed.has(node.id)
        ? [row]
        : [row, ...getLayerRows(document, collapsed, node.id, depth + 1)]
    })

/**
 * Names the layers a layer sits inside.
 * @param document - The document.
 * @param nodeId - The layer.
 * @returns Their ids, nearest first, page excluded.
 */
export const getAncestorIds = (document: DesignDocument, nodeId: string): string[] => {
  const parentId = document.nodes[nodeId]?.parentId
  return parentId && parentId !== document.rootId
    ? [parentId, ...getAncestorIds(document, parentId)]
    : []
}
