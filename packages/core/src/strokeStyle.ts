import { getCornerRadii, getRoundedBoxPath, type CornerRadii } from './cornerRadii.ts'
import type { DesignNode } from './types.ts'

type StrokeNode = Pick<
  DesignNode,
  | 'type'
  | 'x'
  | 'y'
  | 'width'
  | 'height'
  | 'stroke'
  | 'strokeWidth'
  | 'strokePosition'
  | 'strokeDash'
  | 'cornerRadius'
  | 'cornerRadii'
>

/** The box the centre line of a stroke follows, and the radius of each of its corners. */
export interface StrokeOutline {
  x: number
  y: number
  width: number
  height: number
  radii: CornerRadii
}

const POSITION_SHARE = { inside: -0.5, centre: 0, outside: 0.5 } as const

// Paths and text have no box edge to sit on: their stroke stays centred on the outline.
const hasPlaceableEdge = (node: Pick<DesignNode, 'type'>): boolean =>
  node.type === 'rectangle' ||
  node.type === 'frame' ||
  node.type === 'ellipse' ||
  node.type === 'image'

/**
 * How far the centre line of a stroke lies from the edge of the box, outwards when positive.
 * @param node - The node.
 * @returns Half the stroke width outward, inward, or zero when it is centred.
 */
export const getStrokeOffset = (node: StrokeNode): number =>
  hasPlaceableEdge(node) ? POSITION_SHARE[node.strokePosition ?? 'centre'] * node.strokeWidth : 0

/**
 * How far a stroke paints past the edge of the box, which is what hit testing and bounds need.
 * @param node - The node.
 * @returns Zero for no stroke or an inside one, otherwise how far the outer side reaches.
 */
export const getStrokeReach = (node: StrokeNode): number =>
  node.stroke === null || node.strokeWidth <= 0
    ? 0
    : Math.max(0, getStrokeOffset(node) + node.strokeWidth / 2)

/**
 * The dash pattern of a stroke, ready for Canvas 2D, SVG or a PDF.
 * @param node - The node.
 * @returns The dash and the gap, or an empty list for a solid line.
 */
export const getStrokeDashPattern = (node: Pick<DesignNode, 'strokeDash'>): number[] => {
  const [dash = 0, gap = 0] = node.strokeDash ?? []
  return dash > 0 && gap > 0 ? [dash, gap] : []
}

/**
 * Tells whether a stroke needs an outline of its own, because it is dashed or is not centred.
 * A centred solid stroke is drawn on the shape's own outline, as it always was.
 * @param node - The node.
 * @returns True when the stroke cannot be drawn on the shape's outline.
 */
export const hasSeparateStrokeOutline = (node: StrokeNode): boolean =>
  node.stroke !== null &&
  node.strokeWidth > 0 &&
  node.type !== 'path' &&
  node.type !== 'text' &&
  (getStrokeOffset(node) !== 0 || getStrokeDashPattern(node).length > 0)

/**
 * The outline an inside or outside stroke is centred on: the box moved out or in by the offset,
 * each corner's radius moved with it so the curves stay concentric.
 * @param node - A rectangle, frame, image or ellipse.
 * @returns The box and radii, in the same space as the node's position.
 */
export const getStrokeOutline = (node: StrokeNode): StrokeOutline => {
  const offset = getStrokeOffset(node)
  const width = Math.max(0, node.width + offset * 2)
  const height = Math.max(0, node.height + offset * 2)
  const [first, second, third, fourth] = getCornerRadii(node)
  const move = (radius: number): number =>
    radius === 0 ? 0 : Math.min(Math.max(radius + offset, 0), Math.min(width, height) / 2)
  return {
    x: node.x - offset,
    y: node.y - offset,
    width,
    height,
    radii: [move(first), move(second), move(third), move(fourth)]
  }
}

/**
 * Writes a stroke's outline as SVG path data, starting where Canvas 2D starts an ellipse (the
 * right) or after the top left corner of a box, so every renderer puts a dash in the same place.
 * @param node - A rectangle, frame, image or ellipse.
 * @returns Path data in the same space as the node's position.
 */
export const getStrokeOutlinePath = (node: StrokeNode): string => {
  const { x, y, width, height, radii } = getStrokeOutline(node)
  if (node.type !== 'ellipse') return getRoundedBoxPath({ x, y, width, height }, radii)
  const [radiusX, radiusY] = [width / 2, height / 2]
  return [
    `M${x + width} ${y + radiusY}`,
    `A${radiusX} ${radiusY} 0 1 1 ${x} ${y + radiusY}`,
    `A${radiusX} ${radiusY} 0 1 1 ${x + width} ${y + radiusY}`,
    'Z'
  ].join('')
}
