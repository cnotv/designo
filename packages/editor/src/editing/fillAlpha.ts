const OPAQUE = 100
const ALPHA_STEPS = 255
const HEX_RADIX = 16
const COLOUR_DIGITS = 7
const ALPHA_DIGITS = 2

/**
 * Reads how opaque a fill is from its colour, which is `#rrggbb` or `#rrggbbaa`.
 * @param fill - The fill colour.
 * @returns The opacity of the fill alone, from 0 to 100.
 */
export const readFillAlpha = (fill: string): number => {
  const alpha = fill.slice(COLOUR_DIGITS, COLOUR_DIGITS + ALPHA_DIGITS)
  return alpha.length === ALPHA_DIGITS
    ? Math.round((Number.parseInt(alpha, HEX_RADIX) / ALPHA_STEPS) * OPAQUE)
    : OPAQUE
}

/**
 * Gives a fill colour an opacity. A fully opaque fill is written without an alpha, so a file that
 * never used fill opacity stays as it was.
 * @param fill - The fill colour, with or without an alpha.
 * @param percent - The opacity of the fill alone, from 0 to 100; anything outside is held to it.
 * @returns The colour as `#rrggbb`, or `#rrggbbaa` when it is not fully opaque.
 */
export const withFillAlpha = (fill: string, percent: number): string => {
  const colour = fill.slice(0, COLOUR_DIGITS)
  const held = Math.min(OPAQUE, Math.max(0, Math.round(percent)))
  if (held === OPAQUE) return colour
  const alpha = Math.round((held / OPAQUE) * ALPHA_STEPS)
  return `${colour}${alpha.toString(HEX_RADIX).padStart(ALPHA_DIGITS, '0')}`
}
