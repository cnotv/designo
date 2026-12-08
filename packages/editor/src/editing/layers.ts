import { getChildren, isInstanceRoot, type DesignDocument, type DesignNode } from '@designo/core'
import type { LayerRow } from './types.ts'

/**
 * Whether a layer starts folded: components, repeats and instances hold copies and mirrors of
 * other layers, which would bury the layers a person draws.
 * @param document - The document.
 * @param node - The layer.
 * @returns True when the layer is folded until it is opened.
 */
export const isFoldedByDefault = (document: DesignDocument, node: DesignNode): boolean =>
  node.isComponent === true || node.repeatOf !== undefined || isInstanceRoot(document, node)

/**
 * Whether a layer's contents are folded away.
 * @param document - The document.
 * @param node - The layer.
 * @param toggled - Ids of the layers whose fold differs from the one they start with.
 * @returns True when the contents are hidden.
 */
export const isLayerCollapsed = (
  document: DesignDocument,
  node: DesignNode,
  toggled: ReadonlySet<string>
): boolean => isFoldedByDefault(document, node) !== toggled.has(node.id)

/**
 * Lists the layers as the layers panel shows them: nested under their parents, with the layer
 * drawn on top first in each level.
 * @param document - The document.
 * @param toggled - Ids of the layers whose fold differs from the one they start with.
 * @param parentId - Where to start; the root page by default.
 * @param depth - How deep the start is.
 * @returns One row per shown layer, page excluded.
 */
export const getLayerRows = (
  document: DesignDocument,
  toggled: ReadonlySet<string> = new Set(),
  parentId: string = document.rootId,
  depth = 0
): LayerRow[] =>
  getChildren(document, parentId)
    .toReversed()
    .flatMap((node) => {
      const hasChildren = getChildren(document, node.id).length > 0
      const collapsed = isLayerCollapsed(document, node, toggled)
      const row = { node, depth, hasChildren, collapsed }
      return collapsed ? [row] : [row, ...getLayerRows(document, toggled, node.id, depth + 1)]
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
