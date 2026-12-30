import {
  canBeMask,
  getMaskedLayers,
  getMaskOf,
  type DesignDocument,
  type DesignNode,
  type DesignOperation
} from '@designo/core'
import { getTopmostIds } from './selection.ts'

const update = (id: string, patch: Partial<Pick<DesignNode, 'isMask' | 'maskedBy'>>) =>
  ({ kind: 'update', id, patch }) satisfies DesignOperation

/**
 * Builds the turning of the topmost selected layer into a mask for the other selected layers, which
 * must share its parent. Layers that are masks themselves are left alone.
 * @param document - The document.
 * @param ids - The selected layers.
 * @returns The updates, as one undo step; none unless the top layer is a rectangle or an ellipse
 * with at least one layer to cut.
 */
export const createUseAsMaskOperations = (
  document: DesignDocument,
  ids: readonly string[]
): DesignOperation[] => {
  const layers = getTopmostIds(document, ids)
    .flatMap((id) => document.nodes[id] ?? [])
    .filter((node) => node.type !== 'page')
    .toSorted((first, second) => second.order - first.order)
  const [mask, ...rest] = layers
  if (!mask || !canBeMask(mask) || rest.some((layer) => layer.parentId !== mask.parentId)) return []
  const targets = rest.filter((layer) => layer.isMask !== true)
  if (targets.length === 0) return []
  return [
    update(mask.id, { isMask: true, maskedBy: null }),
    ...targets.map((target) => update(target.id, { maskedBy: mask.id }))
  ]
}

/**
 * Builds the release of every mask among the selected layers, or that cuts one of them: the mask
 * is drawn as a shape again and the layers it cut show in full.
 * @param document - The document.
 * @param ids - The selected layers.
 * @returns The updates, as one undo step; none when nothing selected is masked or a mask.
 */
export const createReleaseMaskOperations = (
  document: DesignDocument,
  ids: readonly string[]
): DesignOperation[] => {
  const selected = ids.flatMap((id) => document.nodes[id] ?? [])
  const maskIds = new Set(
    selected.flatMap((node) =>
      node.isMask === true ? [node.id] : (getMaskOf(document, node)?.id ?? [])
    )
  )
  const releasedIds = new Set(
    [...maskIds].flatMap((maskId) => getMaskedLayers(document, maskId).map((layer) => layer.id))
  )
  return [
    ...[...maskIds].map((maskId) => update(maskId, { isMask: false })),
    ...[...releasedIds].map((id) => update(id, { maskedBy: null }))
  ]
}
