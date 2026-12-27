import type { DesignDocument } from '@designo/core'

/** The WCAG AA ratio for text under 24px, or 18.66px and bold. */
export const AA_NORMAL_RATIO = 4.5
/** The WCAG AA ratio for large text. */
export const AA_LARGE_RATIO = 3

const LARGE_TEXT_SIZE = 24
const LARGE_BOLD_TEXT_SIZE = 18.66
const BOLD_WEIGHT = 700
const MAX_NESTING = 1000
const WHITE = '#ffffff'
const BLACK = '#000000'
const SUGGESTION_STEPS = 100
const HEX_RADIX = 16
const CHANNELS = 3
const CHANNEL_MAX = 255
const LINEAR_THRESHOLD = 0.04045
const LINEAR_SCALE = 12.92
const GAMMA = 2.4
const GAMMA_OFFSET = 0.055
const GAMMA_DIVISOR = 1.055
const LUMINANCE_WEIGHTS = [0.2126, 0.7152, 0.0722] as const
const GLARE = 0.05

// Reads #rgb, #rrggbb and #rrggbbaa as three channels; the alpha is left out, because the ratio
// is worked out for the colour as drawn on its own.
const channelsOf = (hex: string): number[] => {
  const digits = hex.replace('#', '')
  const full =
    digits.length <= CHANNELS + 1 ? [...digits].map((digit) => digit + digit).join('') : digits
  return [0, 2, 4].map((start) => Number.parseInt(full.slice(start, start + 2), HEX_RADIX))
}

const toLinear = (channel: number): number => {
  const unit = channel / CHANNEL_MAX
  return unit <= LINEAR_THRESHOLD
    ? unit / LINEAR_SCALE
    : ((unit + GAMMA_OFFSET) / GAMMA_DIVISOR) ** GAMMA
}

const luminanceOf = (hex: string): number =>
  channelsOf(hex).reduce(
    (sum, channel, index) => sum + toLinear(channel) * LUMINANCE_WEIGHTS[index]!,
    0
  )

/**
 * The WCAG contrast ratio between two colours.
 * @param first - A hex colour.
 * @param second - Another hex colour.
 * @returns A ratio from 1 (no contrast) to 21 (black on white).
 */
export const contrastRatio = (first: string, second: string): number => {
  const [lighter, darker] = [luminanceOf(first), luminanceOf(second)].toSorted((a, b) => b - a)
  return ((lighter ?? 0) + GLARE) / ((darker ?? 0) + GLARE)
}

/**
 * Whether WCAG counts text as large, which needs a lower ratio.
 * @param fontSize - The size in px.
 * @param fontWeight - The weight, from 100 to 900.
 * @returns True for 24px and up, or 18.66px and up in bold.
 */
export const isLargeText = (fontSize: number, fontWeight: number): boolean =>
  fontSize >= LARGE_TEXT_SIZE || (fontSize >= LARGE_BOLD_TEXT_SIZE && fontWeight >= BOLD_WEIGHT)

const hexOf = (channels: readonly number[]): string =>
  `#${channels.map((channel) => Math.round(channel).toString(HEX_RADIX).padStart(2, '0')).join('')}`

const mixed = (from: string, towards: string, share: number): string => {
  const [start, end] = [channelsOf(from), channelsOf(towards)]
  return hexOf(start.map((channel, index) => channel + ((end[index] ?? 0) - channel) * share))
}

/**
 * Finds the nearest colour that reaches a ratio, by moving a colour towards black or white,
 * whichever stands out more from the background.
 * @param colour - The text colour.
 * @param background - The colour behind it.
 * @param ratio - The ratio to reach.
 * @returns The colour itself if it already passes, otherwise the first passing step, or none.
 */
export const suggestPassingColour = (
  colour: string,
  background: string,
  ratio: number
): string | undefined => {
  if (contrastRatio(colour, background) >= ratio) return colour.slice(0, 7).toLowerCase()
  const towards =
    contrastRatio(BLACK, background) >= contrastRatio(WHITE, background) ? BLACK : WHITE
  return Array.from({ length: SUGGESTION_STEPS }, (_, step) =>
    mixed(colour, towards, (step + 1) / SUGGESTION_STEPS)
  ).find((candidate) => contrastRatio(candidate, background) >= ratio)
}

/**
 * Finds the colour a layer is read against: the fill of its nearest ancestor that has a plain one.
 * @param document - The document.
 * @param nodeId - The layer.
 * @param depth - How far up the search has gone, which bounds a damaged file's cycle.
 * @returns A hex colour; white when nothing behind it has a fill.
 */
export const backgroundColourBehind = (
  document: DesignDocument,
  nodeId: string,
  depth = 0
): string => {
  const parentId = document.nodes[nodeId]?.parentId
  const parent = parentId ? document.nodes[parentId] : undefined
  if (!parent || depth > MAX_NESTING) return WHITE
  return parent.fill && !parent.gradient
    ? parent.fill.slice(0, 7)
    : backgroundColourBehind(document, parent.id, depth + 1)
}
