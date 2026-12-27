import {
  getChildren,
  type DesignDocument,
  type DesignNode,
  type DesignOperation,
  type LayoutMode
} from '@designo/core'
import { getNodeBounds, unionBounds } from './geometry.ts'
import { getTopmostIds } from './selection.ts'
import type { Bounds, SelectionChange } from './types.ts'

const NO_CHANGE: SelectionChange = { operations: [], selection: [] }
const AUTO_LAYOUT_GAP = 10

// A row when the layers lie further apart sideways than up and down, otherwise a column.
const directionOf = (bounds: Bounds): LayoutMode =>
  bounds.width >= bounds.height ? 'horizontal' : 'vertical'

const orderedAlong = (members: DesignNode[], direction: LayoutMode): DesignNode[] =>
  members.toSorted((first, second) =>
    direction === 'horizontal' ? first.x - second.x : first.y - second.y
  )

// A frame with no layout starts one, taking the direction its children already lie in.
const startLayoutOn = (document: DesignDocument, frame: DesignNode): SelectionChange => {
  if (frame.layoutMode !== 'none') return NO_CHANGE
  const bounds = unionBounds(getChildren(document, frame.id).map(getNodeBounds))
  if (!bounds) return NO_CHANGE
  return {
    operations: [
      {
        kind: 'update',
        id: frame.id,
        patch: { layoutMode: directionOf(bounds), layoutGap: AUTO_LAYOUT_GAP }
      }
    ],
    selection: [frame.id]
  }
}

/**
 * Builds Add auto layout. A lone frame without a layout gets one; otherwise the selected siblings
 * are wrapped in a new frame that hugs them and lays them out in the direction they already lie.
 * @param document - The document.
 * @param nodeIds - The selected nodes.
 * @param frameId - The id for the new frame.
 * @returns The operations and the frame as the new selection; nothing when there is nothing to lay out.
 */
export const createAutoLayoutOperations = (
  document: DesignDocument,
  nodeIds: readonly string[],
  frameId: string
): SelectionChange => {
  const members = getTopmostIds(document, nodeIds)
    .map((nodeId) => document.nodes[nodeId])
    .filter((node): node is DesignNode => node !== undefined && node.type !== 'page')
  const [first] = members
  if (!first) return NO_CHANGE
  if (members.length === 1 && first.type === 'frame') return startLayoutOn(document, first)
  const parentId = first.parentId
  if (!parentId || members.some((member) => member.parentId !== parentId)) return NO_CHANGE
  const bounds = unionBounds(members.map(getNodeBounds))
  if (!bounds) return NO_CHANGE
  const direction = directionOf(bounds)
  const create: DesignOperation = {
    kind: 'create',
    id: frameId,
    type: 'frame',
    parentId,
    order: Math.min(...members.map((member) => member.order)),
    properties: {
      name: 'Auto layout',
      ...bounds,
      fill: null,
      layoutMode: direction,
      layoutGap: AUTO_LAYOUT_GAP,
      widthSizing: 'hug',
      heightSizing: 'hug'
    }
  }
  const moves = orderedAlong(members, direction).map<DesignOperation>((member, position) => ({
    kind: 'move',
    id: member.id,
    parentId: frameId,
    order: position
  }))
  return { operations: [create, ...moves], selection: [frameId] }
}
