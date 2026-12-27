import type { DesignDocument } from '@designo/core'
import { getLayerRows } from './layers.ts'

export type LayerStep = 'next' | 'previous'

/**
 * Finds the layer a Tab or Shift+Tab lands on, in the order of the layers panel and wrapping
 * round at either end. Folded layers are stepped into too, so no layer is skipped.
 * @param document - The shown document.
 * @param currentId - The selected layer, if any.
 * @param step - Which way to go.
 * @returns The layer to select; undefined when the page has no layers.
 */
export const steppedLayerId = (
  document: DesignDocument,
  currentId: string | undefined,
  step: LayerStep
): string | undefined => {
  const ids = getLayerRows(document, new Set(), document.rootId, 0, true).map((row) => row.node.id)
  if (ids.length === 0) return undefined
  const index = currentId === undefined ? -1 : ids.indexOf(currentId)
  const forward = step === 'next'
  if (index === -1) return forward ? ids[0] : ids[ids.length - 1]
  return ids[(index + (forward ? 1 : -1) + ids.length) % ids.length]
}

/**
 * Finds the layer a layer sits in, when it sits in another layer rather than on the page.
 * @param document - The shown document.
 * @param nodeId - The layer.
 * @returns The parent's id, or undefined for a layer on the page.
 */
export const parentLayerId = (document: DesignDocument, nodeId: string): string | undefined => {
  const parentId = document.nodes[nodeId]?.parentId
  return parentId && parentId !== document.rootId ? parentId : undefined
}
