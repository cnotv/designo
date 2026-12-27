import {
  getStrokeOutline,
  getStrokeOutlinePath,
  hasSeparateStrokeOutline,
  type DesignNode
} from '@designo/core'
import type { SceneItem } from '../types.ts'

// The shape shader strokes a solid line along the edge, but cannot dash one: a dash is measured
// along the outline, which a distance field does not have. The dashed line is drawn as a path
// instead, rasterised by Canvas 2D, on top of the shape.
const isDashed = (node: DesignNode): boolean =>
  hasSeparateStrokeOutline(node) &&
  (node.strokeDash?.[0] ?? 0) > 0 &&
  (node.strokeDash?.[1] ?? 0) > 0

const toStrokePath = (node: DesignNode): DesignNode => {
  const outline = getStrokeOutline(node)
  return {
    ...node,
    type: 'path',
    x: outline.x,
    y: outline.y,
    width: outline.width,
    height: outline.height,
    pathData: getStrokeOutlinePath({ ...node, x: 0, y: 0 }),
    fill: null,
    gradient: null,
    shadow: null,
    blur: 0,
    blendMode: 'normal',
    strokePosition: 'centre',
    cornerRadii: null
  }
}

/**
 * Splits a dashed shape into the shape without its stroke and the dashed line over it.
 * @param item - A scene item.
 * @returns The item itself, or the shape and its stroke as two items under the same clip.
 */
export const splitDashedStroke = (item: SceneItem): SceneItem[] => {
  if (!isDashed(item.node)) return [item]
  const { node } = item
  return [
    { ...item, node: { ...node, stroke: null } },
    { ...item, node: toStrokePath(node) }
  ]
}
