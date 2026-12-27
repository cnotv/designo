import { applyOperations, type DesignDocument } from '@designo/core'
import { copySubtrees, createCopyOperations } from './clipboard.ts'
import { createMoveOperations } from './operations.ts'
import type { CreatedNodes, NodeIdFactory, Point } from './types.ts'

const NOTHING: CreatedNodes = { operations: [], rootIds: [] }

/**
 * Builds the copy an Alt-drag leaves behind the layers: copies made where the layers are, then
 * moved along the drag, so the originals stay put and keep their ids.
 * @param document - The document.
 * @param nodeIds - The layers being dragged.
 * @param delta - How far the drag moved, in world units.
 * @param createId - Makes a new id for a node type.
 * @returns The creates and the moves, and the copies' roots; nothing when the drag went nowhere.
 */
export const createDragCopyOperations = (
  document: DesignDocument,
  nodeIds: readonly string[],
  delta: Point,
  createId: NodeIdFactory
): CreatedNodes => {
  if (delta.x === 0 && delta.y === 0) return NOTHING
  const content = copySubtrees(document, nodeIds)
  if (!content) return NOTHING
  const copies = createCopyOperations(document, content, 0, createId)
  const placed = applyOperations(document, copies.operations)
  if (!placed.ok) return NOTHING
  return {
    operations: [
      ...copies.operations,
      ...createMoveOperations(placed.document, copies.rootIds, delta.x, delta.y)
    ],
    rootIds: copies.rootIds
  }
}
