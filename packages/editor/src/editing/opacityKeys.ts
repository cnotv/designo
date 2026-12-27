import type { DesignDocument, DesignOperation } from '@designo/core'

const PERCENT = 100
const FULL_OPACITY_KEY = '0'

/** The presets the Properties panel offers beside the opacity field, in percent. */
export const OPACITY_PRESETS = [25, 50, 75, 100] as const

/**
 * Maps a number key to an opacity: 1 to 9 are 10 to 90 percent, and 0 is fully opaque.
 * @param key - The key as the keyboard event reports it.
 * @returns The opacity from 0 to 1, or none for any other key.
 */
export const opacityForKey = (key: string): number | undefined => {
  if (!/^\d$/.test(key)) return undefined
  return key === FULL_OPACITY_KEY ? 1 : Number(key) / 10
}

/**
 * Sets one opacity on every selected layer that still exists.
 * @param document - The document.
 * @param ids - The selected layers.
 * @param percent - The opacity in percent, from 0 to 100.
 * @returns One update for each layer, to be committed as a single undo step.
 */
export const createOpacityOperations = (
  document: DesignDocument,
  ids: readonly string[],
  percent: number
): DesignOperation[] =>
  ids
    .filter((id) => document.nodes[id] !== undefined)
    .map((id) => ({ kind: 'update', id, patch: { opacity: percent / PERCENT } }))
