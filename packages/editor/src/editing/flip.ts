import {
  getPathContours,
  getSubtreeIds,
  writePathContours,
  type DesignDocument,
  type DesignNode,
  type DesignNodePatch,
  type DesignOperation,
  type Gradient,
  type PathContour,
  type Shadow
} from '@designo/core'
import { getTopmostIds } from './selection.ts'
import type { FlipAxis } from './types.ts'

const HALF_TURN = 180
const FULL_TURN = 360

const wrapAngle = (angle: number): number => ((angle % FULL_TURN) + FULL_TURN) % FULL_TURN

// A gradient angle runs clockwise from pointing right, so a left-right mirror reflects it about
// the vertical (180 - angle) and a top-bottom one about the horizontal (-angle).
const flipGradient = (gradient: Gradient, axis: FlipAxis): Gradient =>
  gradient.kind === 'radial'
    ? gradient
    : {
        ...gradient,
        angle: wrapAngle(axis === 'horizontal' ? HALF_TURN - gradient.angle : -gradient.angle)
      }

const flipShadow = (shadow: Shadow, axis: FlipAxis): Shadow =>
  axis === 'horizontal' ? { ...shadow, x: -shadow.x } : { ...shadow, y: -shadow.y }

// Corners run top left, top right, bottom right, bottom left: a horizontal flip swaps left and right.
const flipCornerRadii = (
  radii: NonNullable<DesignNode['cornerRadii']>,
  axis: FlipAxis
): [number, number, number, number] => {
  const [topLeft, topRight, bottomRight, bottomLeft] = radii
  return axis === 'horizontal'
    ? [topRight, topLeft, bottomLeft, bottomRight]
    : [bottomLeft, bottomRight, topRight, topLeft]
}

const mirrorPoint = (point: { x: number; y: number }, axis: FlipAxis, size: number) =>
  axis === 'horizontal' ? { x: size - point.x, y: point.y } : { x: point.x, y: size - point.y }

const mirrorHandle = (handle: { x: number; y: number } | null, axis: FlipAxis) =>
  handle && (axis === 'horizontal' ? { x: -handle.x, y: handle.y } : { x: handle.x, y: -handle.y })

const flipContour = (contour: PathContour, axis: FlipAxis, size: number): PathContour => ({
  ...contour,
  anchors: contour.anchors.map((anchor) => ({
    ...mirrorPoint(anchor, axis, size),
    handleIn: mirrorHandle(anchor.handleIn, axis),
    handleOut: mirrorHandle(anchor.handleOut, axis)
  }))
})

// What turns over inside a layer's own box: its rotation, gradient, shadow and a path's outline.
const contentPatch = (node: DesignNode, axis: FlipAxis): DesignNodePatch => ({
  ...(node.rotation !== 0 && { rotation: -node.rotation }),
  ...(node.gradient && { gradient: flipGradient(node.gradient, axis) }),
  ...(node.shadow && { shadow: flipShadow(node.shadow, axis) }),
  ...(node.cornerRadii && { cornerRadii: flipCornerRadii(node.cornerRadii, axis) }),
  ...(node.type === 'path' && {
    pathData: writePathContours(
      getPathContours(node.pathData).map((contour) =>
        flipContour(contour, axis, axis === 'horizontal' ? node.width : node.height)
      )
    )
  })
})

// Every layer in the flipped subtree is reflected about the same line through the top layer's
// middle, so a child on the left of a group lands on its right.
const reflectedPosition = (
  node: DesignNode,
  axis: FlipAxis,
  centre: number
): Pick<DesignNodePatch, 'x' | 'y'> =>
  axis === 'horizontal'
    ? { x: 2 * centre - node.x - node.width }
    : { y: 2 * centre - node.y - node.height }

const flipSubtree = (
  document: DesignDocument,
  topId: string,
  axis: FlipAxis
): DesignOperation[] => {
  const top = document.nodes[topId]
  if (!top) return []
  const centre = axis === 'horizontal' ? top.x + top.width / 2 : top.y + top.height / 2
  return getSubtreeIds(document, topId).flatMap((id) => {
    const node = document.nodes[id]
    if (!node) return []
    const patch = { ...contentPatch(node, axis), ...reflectedPosition(node, axis, centre) }
    return [{ kind: 'update' as const, id, patch }]
  })
}

/**
 * Mirrors each selected layer in place. A group's or frame's children trade sides about its
 * middle; a path's outline, a gradient and a shadow turn over with their layer, and a turned layer
 * turns the other way. Text and pictures keep reading the right way round.
 * @param document - The document.
 * @param ids - The selected layers.
 * @param axis - Whether to mirror left to right or top to bottom.
 * @returns The updates, to be committed as a single undo step.
 */
export const createFlipOperations = (
  document: DesignDocument,
  ids: readonly string[],
  axis: FlipAxis
): DesignOperation[] =>
  getTopmostIds(
    document,
    ids.filter((id) => document.nodes[id] !== undefined)
  ).flatMap((id) => flipSubtree(document, id, axis))
