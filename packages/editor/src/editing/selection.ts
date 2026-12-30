import { getMaskClips, type DesignDocument, type DesignNode } from '@designo/core'
import { boundsIntersect, getNodeBounds } from './geometry.ts'
import { rotatedBoundsContainPoint } from './rotation.ts'
import { getDrawnBounds, searchSpatialEntries } from './spatialIndex.ts'
import type { Bounds, Point, SpatialEntry, SpatialIndex } from './types.ts'

// The index holds only what is drawn and visible: no groups, which have no box of their own yet
// (their size is their children's, which the model does not track, so they are picked through the
// layers panel), and nothing under a hidden node.
const entriesInPaintOrder = (index: SpatialIndex, area: Bounds): SpatialEntry[] =>
  searchSpatialEntries(index, area).toSorted((first, second) => first.order - second.order)

const nodesOf = (document: DesignDocument, entries: readonly SpatialEntry[]): DesignNode[] =>
  entries.flatMap((entry) => {
    const node = document.nodes[entry.id]
    return node ? [node] : []
  })

// Outermost first.
const ancestorIds = (document: DesignDocument, nodeId: string): string[] => {
  const parentId = document.nodes[nodeId]?.parentId
  return parentId ? [...ancestorIds(document, parentId), parentId] : []
}

/**
 * Lists the shapes that clip a node's drawing: the frames it sits in, outermost first, then the
 * masks that cut it or the layers around it. A mask clips to its outline as a frame does.
 * @param document - The document.
 * @param nodeId - The node.
 * @returns The ancestor frames and the masks.
 */
export const getClippingFrames = (document: DesignDocument, nodeId: string): DesignNode[] => [
  ...ancestorIds(document, nodeId).flatMap((ancestorId) => {
    const ancestor = document.nodes[ancestorId]
    return ancestor?.type === 'frame' && ancestor.clipContent !== false ? [ancestor] : []
  }),
  ...getMaskClips(document, nodeId)
]

const nodeContainsPoint = (node: DesignNode, point: Point): boolean =>
  rotatedBoundsContainPoint(getNodeBounds(node), node.rotation, point)

// A point outside a clipping frame shows none of what the frame holds, so it cannot pick it.
const isShownAtPoint = (document: DesignDocument, node: DesignNode, point: Point): boolean =>
  nodeContainsPoint(node, point) &&
  getClippingFrames(document, node.id).every((frame) => nodeContainsPoint(frame, point))

// A locked layer or one inside a locked frame is left alone by clicks and marquees on the canvas.
const isUnlocked = (document: DesignDocument, node: DesignNode): boolean =>
  ![node.id, ...ancestorIds(document, node.id)].some((id) => document.nodes[id]?.locked === true)

const nodesShownAtPoint = (
  document: DesignDocument,
  index: SpatialIndex,
  point: Point
): DesignNode[] =>
  nodesOf(document, entriesInPaintOrder(index, { ...point, width: 0, height: 0 })).filter(
    (node) => isShownAtPoint(document, node, point) && isUnlocked(document, node)
  )

/**
 * Finds the node drawn on top at a point: the last one in paint order whose box holds it,
 * counting rotation and the frames that clip it. Only the entries near the point are visited.
 * @param document - The document.
 * @param index - The spatial index of that document.
 * @param point - The point in world units.
 * @returns The node, or undefined over empty canvas.
 */
export const findNodeAtPoint = (
  document: DesignDocument,
  index: SpatialIndex,
  point: Point
): DesignNode | undefined => nodesShownAtPoint(document, index, point).at(-1)

/**
 * Resolves a node hit on the canvas to what a click selects: a component, a repeat or an instance
 * is one thing, so a click on a detail inside it picks the whole, outermost one. A double click
 * picks the detail.
 * @param document - The document.
 * @param node - The node under the pointer.
 * @returns The outermost component, repeat or instance around the node, or the node itself.
 */
export const getSelectionUnit = (document: DesignDocument, node: DesignNode): DesignNode =>
  [...ancestorIds(document, node.id), node.id]
    .map((id) => document.nodes[id])
    .find(
      (member): member is DesignNode =>
        member !== undefined &&
        (member.isComponent === true ||
          member.repeatOf !== undefined ||
          member.sourceId !== undefined)
    ) ?? node

/**
 * Finds the frame a new shape drawn at a point should go into: the topmost frame holding it.
 * @param document - The document.
 * @param index - The spatial index of that document.
 * @param point - Where drawing starts, in world units.
 * @returns The frame's id, or the page's id over empty canvas.
 */
export const findContainerAtPoint = (
  document: DesignDocument,
  index: SpatialIndex,
  point: Point
): string =>
  // Nothing is drawn into an instance or a repeat: it keeps only what its component and count say.
  nodesShownAtPoint(document, index, point).findLast(
    (node) => node.type === 'frame' && node.sourceId === undefined && node.repeatOf === undefined
  )?.id ?? document.rootId

/**
 * Drops every id whose ancestor is also in the list, so an action on a frame is not applied
 * twice to what it holds.
 * @param document - The document.
 * @param nodeIds - The ids to reduce.
 * @returns The ids with no selected ancestor, in their original order.
 */
export const getTopmostIds = (document: DesignDocument, nodeIds: readonly string[]): string[] => {
  const selected = new Set(nodeIds)
  return nodeIds.filter(
    (nodeId) => !ancestorIds(document, nodeId).some((ancestorId) => selected.has(ancestorId))
  )
}

/**
 * Finds the nodes a marquee touches where they are drawn, rotation and stroke included, keeping
 * only the outermost of each nested set.
 * @param document - The document.
 * @param index - The spatial index of that document.
 * @param marquee - The dragged box in world units.
 * @returns The ids, in paint order.
 */
export const findNodesInBounds = (
  document: DesignDocument,
  index: SpatialIndex,
  marquee: Bounds
): string[] =>
  getTopmostIds(
    document,
    nodesOf(document, entriesInPaintOrder(index, marquee))
      .filter(
        (node) => boundsIntersect(getDrawnBounds(node), marquee) && isUnlocked(document, node)
      )
      .map((node) => node.id)
  )

/**
 * Adds an id to the selection, or removes it when it is already there.
 * @param selection - The current selection.
 * @param nodeId - The id to toggle.
 * @returns The new selection.
 */
export const toggleInSelection = (selection: readonly string[], nodeId: string): string[] =>
  selection.includes(nodeId)
    ? selection.filter((selectedId) => selectedId !== nodeId)
    : [...selection, nodeId]
