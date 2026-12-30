import { getChildren } from './document.ts'
import type {
  DesignDocument,
  DesignNode,
  HorizontalConstraint,
  VerticalConstraint
} from './types.ts'

type NodeMap = Readonly<Record<string, DesignNode>>

interface Box {
  x: number
  y: number
  width: number
  height: number
}

interface Span {
  start: number
  size: number
}

type AxisConstraint = HorizontalConstraint | VerticalConstraint

const MIN_STRETCHED_SIZE = 1

/** The constraints a layer has when none is set. */
export const DEFAULT_HORIZONTAL_CONSTRAINT: HorizontalConstraint = 'left'
export const DEFAULT_VERTICAL_CONSTRAINT: VerticalConstraint = 'top'

const isStartPinned = (constraint: AxisConstraint): boolean =>
  constraint === 'left' || constraint === 'top'

const isEndPinned = (constraint: AxisConstraint): boolean =>
  constraint === 'right' || constraint === 'bottom'

const isStretched = (constraint: AxisConstraint): boolean =>
  constraint === 'left-right' || constraint === 'top-bottom'

// One axis of a layer, kept in step with its frame: `before` and `after` are the frame's span as it
// was and as it is now, so the layer's distance to each edge, or to the middle, is carried across.
const constrainSpan = (
  constraint: AxisConstraint,
  child: Span,
  before: Span,
  after: Span
): Span => {
  const startGap = child.start - before.start
  const endGap = before.start + before.size - (child.start + child.size)
  if (isStartPinned(constraint)) return { start: after.start + startGap, size: child.size }
  if (isEndPinned(constraint))
    return { start: after.start + after.size - endGap - child.size, size: child.size }
  if (isStretched(constraint))
    return {
      start: after.start + startGap,
      size: Math.max(MIN_STRETCHED_SIZE, after.size - startGap - endGap)
    }
  if (constraint === 'center') {
    const middleGap = child.start + child.size / 2 - (before.start + before.size / 2)
    return { start: after.start + after.size / 2 + middleGap - child.size / 2, size: child.size }
  }
  const ratio = before.size === 0 ? 1 : after.size / before.size
  return { start: after.start + startGap * ratio, size: child.size * ratio }
}

const constrainChild = (child: DesignNode, before: Box, after: Box): Partial<DesignNode> => {
  const horizontal = constrainSpan(
    child.constraintHorizontal ?? DEFAULT_HORIZONTAL_CONSTRAINT,
    { start: child.x, size: child.width },
    { start: before.x, size: before.width },
    { start: after.x, size: after.width }
  )
  const vertical = constrainSpan(
    child.constraintVertical ?? DEFAULT_VERTICAL_CONSTRAINT,
    { start: child.y, size: child.height },
    { start: before.y, size: before.height },
    { start: after.y, size: after.height }
  )
  return { x: horizontal.start, y: vertical.start, width: horizontal.size, height: vertical.size }
}

const boxOf = ({ x, y, width, height }: Box): Box => ({ x, y, width, height })

// A layout frame places its own children, so a constraint on one of them would only fight it.
const keepsItsOwnChildren = (frame: DesignNode): boolean =>
  frame.layoutMode !== 'none' || frame.repeatOf !== undefined || frame.rotation !== 0

const isResized = (before: Box, after: Box): boolean =>
  before.width !== after.width || before.height !== after.height

const constrainChildren = (
  nodes: NodeMap,
  frameId: string,
  before: Box,
  after: Box,
  childrenOf: (id: string) => DesignNode[]
): NodeMap => {
  const frame = nodes[frameId]
  if (!frame || keepsItsOwnChildren(frame) || !isResized(before, after)) return nodes
  return childrenOf(frameId).reduce((current, child) => {
    const patch = constrainChild(child, before, after)
    const moved = { ...child, ...patch }
    return constrainChildren(
      { ...current, [child.id]: moved },
      child.id,
      boxOf(child),
      boxOf(moved),
      childrenOf
    )
  }, nodes)
}

/**
 * Carries a frame's resize into what it holds. Each layer holds the edge its constraint names,
 * stretches between both, stays centred or scales, and a frame inside is resized the same way in
 * turn. Nothing changes for a frame whose size is the same, one that lays out its own children, a
 * repeat, or a rotated frame, whose edges are not the box's.
 * @param document - The document as it was before the frame changed.
 * @param nodes - The nodes after the frame's own change, which hold the frame's new box.
 * @param frameId - The frame that changed.
 * @returns The nodes with the frame's descendants moved and resized; the same object when none are.
 */
export const constrainChildrenOfResizedFrame = (
  document: DesignDocument,
  nodes: NodeMap,
  frameId: string
): NodeMap => {
  const before = document.nodes[frameId]
  const after = nodes[frameId]
  if (!before || !after) return nodes
  const childrenOf = (id: string): DesignNode[] =>
    getChildren(document, id).map((child) => nodes[child.id] ?? child)
  return constrainChildren(nodes, frameId, boxOf(before), boxOf(after), childrenOf)
}
