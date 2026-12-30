import { MAX_EXTRA_FILLS, createDefaultFillLayer, type FillLayer } from '@designo/core'

const PERCENT = 100

/**
 * Adds a fill on top of the others.
 * @param layers - The extra fills as they are.
 * @returns The new list, or undefined at the limit.
 */
export const addFillLayer = (layers: readonly FillLayer[]): FillLayer[] | undefined =>
  layers.length >= MAX_EXTRA_FILLS ? undefined : [...layers, createDefaultFillLayer()]

/**
 * Removes one extra fill.
 * @param layers - The extra fills as they are.
 * @param index - Which one.
 * @returns The new list.
 */
export const removeFillLayer = (layers: readonly FillLayer[], index: number): FillLayer[] =>
  layers.filter((_, layerIndex) => layerIndex !== index)

/**
 * Changes part of one extra fill.
 * @param layers - The extra fills as they are.
 * @param index - Which one.
 * @param change - The parts to replace.
 * @returns The new list.
 */
export const changeFillLayer = (
  layers: readonly FillLayer[],
  index: number,
  change: Partial<FillLayer>
): FillLayer[] =>
  layers.map((layer, layerIndex) => (layerIndex === index ? { ...layer, ...change } : layer))

/**
 * Turns a typed percentage into an opacity.
 * @param raw - What the field holds.
 * @returns From 0 to 1, or undefined when it is not a number.
 */
export const readLayerOpacity = (raw: string): number | undefined => {
  const percent = Number(raw)
  return raw.trim() === '' || !Number.isFinite(percent)
    ? undefined
    : Math.min(1, Math.max(0, percent / PERCENT))
}
