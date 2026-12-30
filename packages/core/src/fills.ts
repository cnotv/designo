import type { DesignNode, FillLayer } from './types.ts'

/** The most fills a layer takes besides its own, which keeps a panel and a file within reason. */
export const MAX_EXTRA_FILLS = 8

/**
 * Whether a layer can take more than one fill. Frames would need the extra fills to sit under
 * their children and outside their layout, and text, paths and images have their own paint.
 * @param node - The layer.
 * @returns True for a rectangle or an ellipse.
 */
export const canHaveExtraFills = (node: Pick<DesignNode, 'type'>): boolean =>
  node.type === 'rectangle' || node.type === 'ellipse'

const withoutExtraFills = (node: DesignNode): DesignNode => {
  const { extraFills: _extraFills, ...rest } = node
  return rest
}

const asFillLayerNode = (node: DesignNode, layer: FillLayer, index: number): DesignNode => ({
  ...withoutExtraFills(node),
  id: `${node.id}~fill-${index}`,
  fill: layer.fill,
  gradient: layer.gradient,
  opacity: node.opacity * layer.opacity,
  stroke: null,
  shadow: null,
  blendMode: 'normal'
})

const asStrokeNode = (node: DesignNode): DesignNode => ({
  ...withoutExtraFills(node),
  id: `${node.id}~stroke`,
  fill: null,
  gradient: null,
  shadow: null,
  blendMode: 'normal'
})

/**
 * Splits a layer with extra fills into what a renderer draws, back to front: the layer without its
 * stroke, one copy per extra fill, and the stroke on its own so it stays above every fill. The
 * pieces share the layer's box, corners, blur and mask; the shadow and blend mode stay on the
 * first. A layer without extra fills is its own single piece.
 * @param node - The layer.
 * @returns The pieces to draw, with ids made from the layer's.
 */
export const expandFills = (node: DesignNode): DesignNode[] => {
  const layers = node.extraFills ?? []
  if (layers.length === 0 || !canHaveExtraFills(node)) return [node]
  const base = { ...withoutExtraFills(node), stroke: null }
  const hasStroke = node.stroke !== null && node.strokeWidth > 0
  return [
    base,
    ...layers.map((layer, index) => asFillLayerNode(node, layer, index)),
    ...(hasStroke ? [asStrokeNode(node)] : [])
  ]
}

/**
 * A new extra fill, a half transparent grey, so adding one shows at once.
 * @returns The fill layer.
 */
export const createDefaultFillLayer = (): FillLayer => ({
  fill: '#808080',
  gradient: null,
  opacity: 0.5
})
