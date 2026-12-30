import type { DesignDocument, DesignNode } from './types.ts'

/** The kinds of layer a mask can be: a shape with an outline Canvas 2D, WebGL, SVG and PDF all trace. */
const MASK_TYPES: readonly DesignNode['type'][] = ['rectangle', 'ellipse']

/**
 * Tells whether a layer can be turned into a mask.
 * @param node - The layer.
 * @returns True for a rectangle or an ellipse.
 */
export const canBeMask = (node: Pick<DesignNode, 'type'>): boolean => MASK_TYPES.includes(node.type)

/**
 * Finds the mask that clips a layer.
 * @param document - The document.
 * @param node - The layer.
 * @returns The mask, or undefined when the layer names none or the one it names is gone or no longer a mask.
 */
export const getMaskOf = (
  document: DesignDocument,
  node: Pick<DesignNode, 'maskedBy'>
): DesignNode | undefined => {
  const mask = node.maskedBy ? document.nodes[node.maskedBy] : undefined
  return mask?.isMask === true ? mask : undefined
}

/**
 * Lists the masks that cut a layer: its own, and those of every layer it sits in, outermost first.
 * @param document - The document.
 * @param nodeId - The layer.
 * @returns The masks; none for a layer that is not masked.
 */
export const getMaskClips = (document: DesignDocument, nodeId: string): DesignNode[] => {
  const node = document.nodes[nodeId]
  if (!node) return []
  const own = getMaskOf(document, node)
  const inherited = node.parentId ? getMaskClips(document, node.parentId) : []
  return own ? [...inherited, own] : inherited
}

/**
 * Lists the layers a mask clips.
 * @param document - The document.
 * @param maskId - The mask.
 * @returns The layers that name it, in no set order.
 */
export const getMaskedLayers = (document: DesignDocument, maskId: string): DesignNode[] =>
  Object.values(document.nodes).filter((node) => node.maskedBy === maskId)
