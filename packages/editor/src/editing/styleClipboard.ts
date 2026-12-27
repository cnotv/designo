import type { DesignDocument, DesignNode, DesignOperation } from '@designo/core'
import type { StyleClipboard } from './types.ts'

// What a layer looks like, apart from where it is and how big; text keeps its own type settings.
const STYLE_PROPERTIES = [
  'fill',
  'gradient',
  'stroke',
  'strokeWidth',
  'strokePosition',
  'strokeDash',
  'cornerRadius',
  'cornerRadii',
  'opacity',
  'blur',
  'blendMode',
  'shadow'
] as const satisfies readonly (keyof DesignNode)[]

/**
 * Takes the look of a layer so it can be pasted onto others.
 * @param document - The document.
 * @param nodeId - The layer to copy from.
 * @returns Its fill, stroke, corners, opacity, blur, blend mode and shadow, or undefined when it
 * does not exist.
 */
export const copyStyle = (document: DesignDocument, nodeId: string): StyleClipboard | undefined => {
  const node = document.nodes[nodeId]
  if (!node) return undefined
  return Object.fromEntries(
    STYLE_PROPERTIES.filter((name) => node[name] !== undefined).map((name) => [name, node[name]])
  )
}

/**
 * Sets a copied look on every layer that still exists.
 * @param document - The document.
 * @param nodeIds - The layers to restyle.
 * @param style - The look from `copyStyle`.
 * @returns One update for each layer, to be committed as a single undo step.
 */
export const createPasteStyleOperations = (
  document: DesignDocument,
  nodeIds: readonly string[],
  style: StyleClipboard
): DesignOperation[] =>
  nodeIds
    .filter((id) => document.nodes[id] !== undefined)
    .map((id) => ({ kind: 'update', id, patch: style }))
