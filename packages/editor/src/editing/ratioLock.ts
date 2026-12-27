const MINIMUM_SIDE = 1
const DECIMALS = 100

/**
 * Works out a size edit that keeps a layer's proportions.
 * @param size - The layer's current width and height.
 * @param typed - Which side was typed.
 * @param value - The new length of that side.
 * @returns The patch for both sides; just the typed one when the layer has no ratio to keep.
 */
export const sizePatchKeepingRatio = (
  size: { width: number; height: number },
  typed: 'width' | 'height',
  value: number
): { width?: number; height?: number } => {
  if (size.width <= 0 || size.height <= 0) return { [typed]: value }
  const scale = value / size[typed]
  const other = typed === 'width' ? 'height' : 'width'
  const length = Math.max(MINIMUM_SIDE, Math.round(size[other] * scale * DECIMALS) / DECIMALS)
  return { [typed]: value, [other]: length }
}
