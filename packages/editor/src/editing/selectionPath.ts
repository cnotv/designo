import type { DesignDocument } from '@designo/core'
import { getAncestorIds } from './layers.ts'

/** One step of the path from the outermost layer to the selected one. */
export interface PathStep {
  id: string
  name: string
}

/**
 * The layers around a layer, outermost first, so each can be picked by name.
 * @param document - The document.
 * @param nodeId - The selected layer.
 * @returns The parents, outermost first; none for a layer on the page itself.
 */
export const createSelectionPath = (document: DesignDocument, nodeId: string): PathStep[] =>
  getAncestorIds(document, nodeId)
    .toReversed()
    .flatMap((id) => {
      const node = document.nodes[id]
      return node ? [{ id, name: node.name || node.type }] : []
    })
