import type { Gradient, GradientStop } from '@designo/core'

/** The schema allows no more stops than this, so the editor stops offering to add one. */
export const MAX_GRADIENT_STOPS = 16
/** A gradient needs a start and an end. */
export const MIN_GRADIENT_STOPS = 2

const HEX_RADIX = 16
const CHANNEL_MAX = 255
const HEX_DIGITS_PER_CHANNEL = 2
const RGB_CHANNEL_COUNT = 3
const OPAQUE_HEX_LENGTH = 7

const channelsOf = (hex: string): number[] =>
  Array.from({ length: hex.length > OPAQUE_HEX_LENGTH ? 4 : RGB_CHANNEL_COUNT }, (_, index) =>
    Number.parseInt(
      hex.slice(1 + index * HEX_DIGITS_PER_CHANNEL, 3 + index * HEX_DIGITS_PER_CHANNEL),
      HEX_RADIX
    )
  )

const hexOf = (channels: readonly number[]): string =>
  `#${channels
    .map((channel) => Math.round(channel).toString(HEX_RADIX).padStart(HEX_DIGITS_PER_CHANNEL, '0'))
    .join('')}`

/**
 * Mixes two stored colours, so a stop added between two others starts on the colour the gradient
 * already shows there and adding it changes nothing until it is edited.
 * @param from - `#rrggbb` or `#rrggbbaa`.
 * @param to - `#rrggbb` or `#rrggbbaa`.
 * @param share - 0 gives `from`, 1 gives `to`.
 * @returns The mixed colour, with an alpha only when either end has one.
 */
export const mixColors = (from: string, to: string, share: number): string => {
  const first = channelsOf(from)
  const second = channelsOf(to)
  const length = Math.max(first.length, second.length)
  return hexOf(
    Array.from({ length }, (_, index) => {
      const start = first[index] ?? CHANNEL_MAX
      const end = second[index] ?? CHANNEL_MAX
      return start + (end - start) * share
    })
  )
}

/**
 * The colour a gradient shows at a position.
 * @param stops - The stops, in increasing offset order.
 * @param offset - From 0 to 1.
 * @returns The colour; before the first stop or after the last it is theirs.
 */
export const colorAtOffset = (stops: readonly GradientStop[], offset: number): string => {
  const first = stops[0]
  const last = stops.at(-1)
  if (!first || !last) return '#000000'
  if (offset <= first.offset) return first.color
  if (offset >= last.offset) return last.color
  const afterIndex = stops.findIndex((stop) => stop.offset >= offset)
  const before = stops[afterIndex - 1]
  const after = stops[afterIndex]
  if (!before || !after) return last.color
  const span = after.offset - before.offset
  return mixColors(before.color, after.color, span === 0 ? 1 : (offset - before.offset) / span)
}

/** A gradient with its changed stop list, and which stop an action should select next. */
export interface StopChange {
  gradient: Gradient
  selectedIndex: number
}

const clampOffset = (offset: number): number => Math.min(1, Math.max(0, offset))

/**
 * Adds a stop at a position on the bar, in the colour the gradient has there.
 * @param gradient - The gradient to change.
 * @param offset - Where to add it, from 0 to 1.
 * @returns The new gradient and the new stop's index, or undefined at the stop limit.
 */
export const addStopAt = (gradient: Gradient, offset: number): StopChange | undefined => {
  if (gradient.stops.length >= MAX_GRADIENT_STOPS) return undefined
  const position = clampOffset(offset)
  const stop = { offset: position, color: colorAtOffset(gradient.stops, position) }
  const laterIndex = gradient.stops.findIndex((existing) => existing.offset > position)
  const selectedIndex = laterIndex === -1 ? gradient.stops.length : laterIndex
  return {
    gradient: {
      ...gradient,
      stops: [
        ...gradient.stops.slice(0, selectedIndex),
        stop,
        ...gradient.stops.slice(selectedIndex)
      ]
    },
    selectedIndex
  }
}

/**
 * Moves a stop, never past its neighbours, because stops stay in increasing offset order.
 * @param gradient - The gradient to change.
 * @param index - Which stop.
 * @param offset - Where to put it, from 0 to 1.
 * @returns A new gradient.
 */
export const moveStop = (gradient: Gradient, index: number, offset: number): Gradient => {
  const lower = gradient.stops[index - 1]?.offset ?? 0
  const upper = gradient.stops[index + 1]?.offset ?? 1
  const position = Math.min(upper, Math.max(lower, clampOffset(offset)))
  return {
    ...gradient,
    stops: gradient.stops.map((stop, stopIndex) =>
      stopIndex === index ? { ...stop, offset: position } : stop
    )
  }
}

/**
 * Removes a stop.
 * @param gradient - The gradient to change.
 * @param index - Which stop.
 * @returns The new gradient, or undefined when only two stops are left.
 */
export const removeStop = (gradient: Gradient, index: number): Gradient | undefined =>
  gradient.stops.length <= MIN_GRADIENT_STOPS
    ? undefined
    : { ...gradient, stops: gradient.stops.filter((_, stopIndex) => stopIndex !== index) }

/**
 * Turns a typed percentage into an offset.
 * @param raw - What the field holds.
 * @returns From 0 to 1, or undefined when it is not a number.
 */
export const readStopPercent = (raw: string): number | undefined => {
  const percent = Number(raw)
  return raw.trim() === '' || !Number.isFinite(percent) ? undefined : clampOffset(percent / 100)
}
