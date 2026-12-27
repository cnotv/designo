import type { DesignDocument, DesignNode, DesignOperation } from '@designo/core'
import { getNodeBounds, unionBounds } from './geometry.ts'
import { createMoveOperations } from './operations.ts'
import { getTopmostIds } from './selection.ts'
import type { AlignKind, AlignTo, Bounds, DistributeAxis, Point } from './types.ts'

const MINIMUM_FOR_ALIGNING = 2
const MINIMUM_FOR_DISTRIBUTING = 3

interface BoxedNode {
  id: string
  bounds: Bounds
}

/**
 * Works out how far a box must move to sit against an edge or centre of a target box.
 * @param bounds - The box to move.
 * @param target - The box to align to.
 * @param kind - Which edge or centre.
 * @returns The distance to move.
 */
export const getAlignDelta = (bounds: Bounds, target: Bounds, kind: AlignKind): Point => {
  const deltaByKind: Record<AlignKind, Point> = {
    left: { x: target.x - bounds.x, y: 0 },
    centerX: { x: target.x + target.width / 2 - (bounds.x + bounds.width / 2), y: 0 },
    right: { x: target.x + target.width - (bounds.x + bounds.width), y: 0 },
    top: { x: 0, y: target.y - bounds.y },
    centerY: { x: 0, y: target.y + target.height / 2 - (bounds.y + bounds.height / 2) },
    bottom: { x: 0, y: target.y + target.height - (bounds.y + bounds.height) }
  }
  return deltaByKind[kind]
}

/**
 * Finds the box one layer aligns to.
 * @param document - The document.
 * @param node - The layer.
 * @param topmostIds - The outermost selected layers.
 * @param relativeTo - The frame holding the layer, or the selection as a whole.
 * @returns The box, or undefined when the layer has no frame, or the selection is a single layer.
 */
const getAlignTarget = (
  document: DesignDocument,
  node: DesignNode,
  topmostIds: readonly string[],
  relativeTo: AlignTo
): Bounds | undefined => {
  if (relativeTo === 'selection') {
    const nodes = topmostIds.flatMap((nodeId) => document.nodes[nodeId] ?? [])
    return nodes.length >= MINIMUM_FOR_ALIGNING ? unionBounds(nodes.map(getNodeBounds)) : undefined
  }
  const parent = node.parentId ? document.nodes[node.parentId] : undefined
  return parent?.type === 'frame' ? getNodeBounds(parent) : undefined
}

/**
 * Tells whether the selection can be aligned to a reference: a frame around a layer, or two or
 * more layers to each other.
 * @param document - The document.
 * @param nodeIds - The selected nodes.
 * @param relativeTo - What the layers align to.
 * @returns True when align has something to align to.
 */
export const canAlign = (
  document: DesignDocument,
  nodeIds: readonly string[],
  relativeTo: AlignTo
): boolean => {
  const topmostIds = getTopmostIds(document, nodeIds)
  return topmostIds.some((nodeId) => {
    const node = document.nodes[nodeId]
    return (
      node !== undefined && getAlignTarget(document, node, topmostIds, relativeTo) !== undefined
    )
  })
}

/**
 * Tells whether the selection can be distributed.
 * @param document - The document.
 * @param nodeIds - The selected nodes.
 * @returns True for three or more outermost nodes.
 */
export const canDistribute = (document: DesignDocument, nodeIds: readonly string[]): boolean =>
  getTopmostIds(document, nodeIds).length >= MINIMUM_FOR_DISTRIBUTING

/**
 * Builds the moves that align the selection. Frames carry what they hold.
 * @param document - The document.
 * @param nodeIds - The selected nodes.
 * @param kind - Which edge or centre to align.
 * @param relativeTo - Whether each layer aligns to its frame, or the layers to each other.
 * @returns The moves; none when there is nothing to align to or nothing to move.
 */
export const createAlignOperations = (
  document: DesignDocument,
  nodeIds: readonly string[],
  kind: AlignKind,
  relativeTo: AlignTo
): DesignOperation[] => {
  const topmostIds = getTopmostIds(document, nodeIds)
  return topmostIds.flatMap((nodeId) => {
    const node = document.nodes[nodeId]
    const target = node && getAlignTarget(document, node, topmostIds, relativeTo)
    if (!node || !target) return []
    const delta = getAlignDelta(getNodeBounds(node), target, kind)
    return createMoveOperations(document, [nodeId], delta.x, delta.y)
  })
}

const startOf = (bounds: Bounds, axis: DistributeAxis): number =>
  axis === 'horizontal' ? bounds.x : bounds.y

const sizeOf = (bounds: Bounds, axis: DistributeAxis): number =>
  axis === 'horizontal' ? bounds.width : bounds.height

/**
 * Builds the moves that space the selection evenly: the outermost two stay put and the rest are
 * placed so every gap between neighbours is equal.
 * @param document - The document.
 * @param nodeIds - The selected nodes.
 * @param axis - Along which direction to spread them.
 * @param chosenGap - A gap to set between neighbours instead, with only the first staying put.
 * @returns The moves; none for fewer than three nodes.
 */
export const createDistributeOperations = (
  document: DesignDocument,
  nodeIds: readonly string[],
  axis: DistributeAxis,
  chosenGap?: number
): DesignOperation[] => {
  const nodes: BoxedNode[] = getTopmostIds(document, nodeIds)
    .flatMap((nodeId) => document.nodes[nodeId] ?? [])
    .map((node) => ({ id: node.id, bounds: getNodeBounds(node) }))
    .toSorted((first, second) => startOf(first.bounds, axis) - startOf(second.bounds, axis))
  const [first] = nodes
  const last = nodes.at(-1)
  if (!first || !last || nodes.length < MINIMUM_FOR_DISTRIBUTING) return []
  const span = startOf(last.bounds, axis) + sizeOf(last.bounds, axis) - startOf(first.bounds, axis)
  const occupied = nodes.reduce((sum, node) => sum + sizeOf(node.bounds, axis), 0)
  const gap = chosenGap ?? (span - occupied) / (nodes.length - 1)
  const precedingSize = (index: number): number =>
    nodes.slice(0, index).reduce((sum, node) => sum + sizeOf(node.bounds, axis), 0)
  return nodes.flatMap((node, index) => {
    const target = startOf(first.bounds, axis) + precedingSize(index) + gap * index
    const distance = target - startOf(node.bounds, axis)
    return createMoveOperations(
      document,
      [node.id],
      axis === 'horizontal' ? distance : 0,
      axis === 'vertical' ? distance : 0
    )
  })
}
