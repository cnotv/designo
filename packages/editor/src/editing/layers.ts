import {
  getChildren,
  getSubtreeIds,
  isInstanceRoot,
  type DesignDocument,
  type DesignNode,
  type DesignOperation
} from '@designo/core'
import { getTopmostIds } from './selection.ts'
import type { LayerDropPosition, LayerRow } from './types.ts'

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
 * @param ignoreFolds - Lists every layer, folded or not.
 * @returns One row per shown layer, page excluded.
 */
export const getLayerRows = (
  document: DesignDocument,
  toggled: ReadonlySet<string> = new Set(),
  parentId: string = document.rootId,
  depth = 0,
  ignoreFolds = false
): LayerRow[] =>
  getChildren(document, parentId)
    .toReversed()
    .flatMap((node) => {
      const hasChildren = getChildren(document, node.id).length > 0
      const collapsed = !ignoreFolds && isLayerCollapsed(document, node, toggled)
      const row = { node, depth, hasChildren, collapsed }
      return collapsed
        ? [row]
        : [row, ...getLayerRows(document, toggled, node.id, depth + 1, ignoreFolds)]
    })

/**
 * Lists the layers whose name contains the text, wherever they sit, drawn-on-top first within each
 * parent. Folds are ignored, so a match inside a folded frame is still found.
 * @param document - The document.
 * @param query - What was typed; case does not matter and blanks around it are dropped.
 * @returns One flat row per match, page excluded; none for an empty query.
 */
export const findLayerRows = (document: DesignDocument, query: string): LayerRow[] => {
  const wanted = query.trim().toLowerCase()
  if (wanted === '') return []
  return getLayerRows(document, new Set(), document.rootId, 0, true)
    .filter((row) => row.node.name.toLowerCase().includes(wanted))
    .map((row) => ({ ...row, depth: 0, hasChildren: false, collapsed: false }))
}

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

// The stacking orders a drop spreads the dragged layers over: between the target and its nearest
// neighbour on that side, so no other layer's order changes.
const getDropInterval = (
  document: DesignDocument,
  target: DesignNode,
  position: 'before' | 'after',
  dragged: ReadonlySet<string>
): { low: number; high: number } => {
  const siblings = getChildren(document, target.parentId ?? '').filter(
    (sibling) => !dragged.has(sibling.id)
  )
  const above = siblings.find((sibling) => sibling.order > target.order)
  const below = siblings.findLast((sibling) => sibling.order < target.order)
  return position === 'before'
    ? { low: target.order, high: above?.order ?? target.order + 1 }
    : { low: below?.order ?? target.order - 1, high: target.order }
}

/**
 * Builds the moves of layers dragged in the layers panel. The panel lists the front layer first, so
 * dropping before a layer puts the dragged ones in front of it.
 * @param document - The document.
 * @param draggedIds - The layers being dragged.
 * @param targetId - The layer they are dropped on.
 * @param position - In front of the target, behind it, or inside it as its last, front child.
 * @returns One move per dragged layer, in stacking order; none when the drop would put a layer inside itself.
 */
export const createLayerDropOperations = (
  document: DesignDocument,
  draggedIds: readonly string[],
  targetId: string,
  position: LayerDropPosition
): DesignOperation[] => {
  const target = document.nodes[targetId]
  const moved = getTopmostIds(document, draggedIds)
    .flatMap((id) => document.nodes[id] ?? [])
    .toSorted((first, second) => first.order - second.order)
  const isOwnContent = moved.some((node) => getSubtreeIds(document, node.id).includes(targetId))
  if (!target?.parentId || moved.length === 0 || isOwnContent) return []
  if (position === 'inside')
    return moved.map((node) => ({ kind: 'move', id: node.id, parentId: target.id }))
  const { low, high } = getDropInterval(document, target, position, new Set(draggedIds))
  return moved.map((node, index) => ({
    kind: 'move',
    id: node.id,
    parentId: target.parentId ?? document.rootId,
    order: low + ((high - low) * (index + 1)) / (moved.length + 1)
  }))
}

/**
 * The folds that leave every layer holding others folded away, or every one open.
 * @param document - The document.
 * @param folded - True to fold every layer that holds others, false to open them all.
 * @returns The ids of the layers whose fold differs from the one they start with.
 */
export const createFoldAllToggles = (document: DesignDocument, folded: boolean): string[] =>
  Object.values(document.nodes)
    .filter((node) => node.type !== 'page' && getChildren(document, node.id).length > 0)
    .filter((node) => isFoldedByDefault(document, node) !== folded)
    .map((node) => node.id)
