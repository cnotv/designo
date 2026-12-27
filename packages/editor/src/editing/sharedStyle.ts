import type { DesignDocument, DesignOperation } from '@designo/core'
import { readFillAlpha, withFillAlpha } from './fillAlpha.ts'
import type { SharedStyleKey, SharedValue } from './types.ts'

/**
 * Reads one style field across the selected layers, so a panel can show a value they all hold or
 * say that they differ.
 * @param document - The document.
 * @param ids - The selected layers.
 * @param key - The field to read.
 * @returns The value every layer holds, or "mixed" when they differ.
 */
export const readSharedStyle = (
  document: DesignDocument,
  ids: readonly string[],
  key: SharedStyleKey
): SharedValue => {
  const values = ids
    .map((id) => document.nodes[id])
    .filter((node) => node !== undefined)
    .map((node) => node[key] ?? null)
  const [first] = values
  return values.length > 0 && values.every((value) => value === first)
    ? { kind: 'same', value: first ?? null }
    : { kind: 'mixed' }
}

/**
 * Sets one colour on every selected layer that still exists. A see-through fill stays see-through,
 * because choosing a colour is not choosing an opacity.
 * @param document - The document.
 * @param ids - The selected layers.
 * @param key - Fill or stroke.
 * @param colour - The colour as a six digit hex string.
 * @returns One update for each layer, to be committed as a single undo step.
 */
export const createSharedColourOperations = (
  document: DesignDocument,
  ids: readonly string[],
  key: 'fill' | 'stroke',
  colour: string
): DesignOperation[] =>
  ids.flatMap((id) => {
    const node = document.nodes[id]
    if (!node) return []
    const kept = key === 'fill' && node.fill ? readFillAlpha(node.fill) : undefined
    const value = kept === undefined ? colour : withFillAlpha(colour, kept)
    return [{ kind: 'update', id, patch: { [key]: value } }]
  })
