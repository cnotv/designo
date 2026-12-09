import type { DesignNode, TextSpan } from '@designo/core'
import type { SpanStylePatch, SpanStyleValues } from './types.ts'

const pickDefined = <Style extends object>(style: Style): Partial<Style> =>
  Object.fromEntries(
    Object.entries(style).filter(([, value]) => value !== undefined)
  ) as Partial<Style>

const STYLE_KEYS = ['fontFamily', 'fontSize', 'fontWeight', 'fontStyle', 'fill'] as const

const cutSpanAt = (span: TextSpan, at: number): TextSpan[] =>
  span.start < at && at < span.end
    ? [
        { ...span, end: at },
        { ...span, start: at }
      ]
    : [span]

const hasStyle = (span: TextSpan): boolean => STYLE_KEYS.some((key) => span[key] !== undefined)

const isSameStyle = (first: TextSpan, second: TextSpan): boolean =>
  STYLE_KEYS.every((key) => first[key] === second[key])

const chooseValue = <Value>(current: Value | undefined, change: Value | null | undefined) =>
  change === undefined ? current : (change ?? undefined)

// A null in the patch takes the property back to the node's own.
const mergeStyle = (span: TextSpan, patch: SpanStylePatch): TextSpan => ({
  start: span.start,
  end: span.end,
  ...pickDefined({
    fontFamily: chooseValue(span.fontFamily, patch.fontFamily),
    fontSize: chooseValue(span.fontSize, patch.fontSize),
    fontWeight: chooseValue(span.fontWeight, patch.fontWeight),
    fontStyle: chooseValue(span.fontStyle, patch.fontStyle),
    fill: chooseValue(span.fill, patch.fill)
  })
})

// The stretches of [start, end] that no span covers, given the covered ones in order.
const findGaps = (covered: readonly TextSpan[], start: number, end: number): TextSpan[] => {
  const edges = [start, ...covered.flatMap((span) => [span.start, span.end]), end]
  return edges
    .filter((_, index) => index % 2 === 0)
    .map((from, index) => ({ start: from, end: edges[index * 2 + 1] ?? from }))
    .filter((gap) => gap.end > gap.start)
}

const joinNeighbours = (spans: readonly TextSpan[]): TextSpan[] =>
  spans.reduce<TextSpan[]>((joined, span) => {
    const last = joined.at(-1)
    return last && last.end === span.start && isSameStyle(last, span)
      ? [...joined.slice(0, -1), { ...last, end: span.end }]
      : [...joined, span]
  }, [])

/**
 * Sets font properties on a range of a text without touching the rest: spans are cut at the
 * range's edges, the ones inside take the patch, and spans left with no property are dropped.
 * @param spans - The text's spans, in order.
 * @param start - The first character of the range.
 * @param end - One past the last character of the range.
 * @param patch - The properties to set; null takes one back to the node's own.
 * @returns The new spans, in order, never overlapping.
 */
export const applySpanStyle = (
  spans: readonly TextSpan[],
  start: number,
  end: number,
  patch: SpanStylePatch
): TextSpan[] => {
  if (end <= start) return [...spans]
  const cut = spans
    .flatMap((span) => cutSpanAt(span, start))
    .flatMap((span) => cutSpanAt(span, end))
  const isInside = (span: TextSpan): boolean => span.start >= start && span.end <= end
  const inside = cut.filter(isInside)
  const styled = [...inside, ...findGaps(inside, start, end)]
    .map((span) => mergeStyle(span, patch))
    .toSorted((first, second) => first.start - second.start)
  return joinNeighbours(
    [...cut.filter((span) => !isInside(span)), ...styled]
      .toSorted((first, second) => first.start - second.start)
      .filter(hasStyle)
  )
}

const countCommonPrefix = (first: string, second: string): number => {
  const limit = Math.min(first.length, second.length)
  const mismatch = Array.from({ length: limit }).findIndex(
    (_, index) => first[index] !== second[index]
  )
  return mismatch === -1 ? limit : mismatch
}

const countCommonSuffix = (first: string, second: string, limit: number): number => {
  const matches = Array.from({ length: limit }).findIndex(
    (_, index) => first[first.length - 1 - index] !== second[second.length - 1 - index]
  )
  return matches === -1 ? limit : matches
}

/**
 * Moves spans with the characters they style when the words are edited. The part that changed is
 * found by comparing both texts; text typed at the end of a span joins it.
 * @param spans - The spans of the old text.
 * @param oldText - The text before the edit.
 * @param newText - The text after it.
 * @returns The spans of the new text.
 */
export const remapSpansForEdit = (
  spans: readonly TextSpan[],
  oldText: string,
  newText: string
): TextSpan[] => {
  if (oldText === newText) return [...spans]
  const prefix = countCommonPrefix(oldText, newText)
  const suffix = countCommonSuffix(
    oldText,
    newText,
    Math.min(oldText.length, newText.length) - prefix
  )
  const oldChangedEnd = oldText.length - suffix
  const delta = newText.length - oldText.length
  const move = (edge: number): number =>
    edge >= oldChangedEnd ? edge + delta : Math.min(edge, prefix)
  return spans
    .map((span) => ({ ...span, start: move(span.start), end: move(span.end) }))
    .filter((span) => span.end > span.start)
}

/**
 * The font properties in force at a selection, for the toolbar to show: those of the character the
 * selection starts on, or the one before a caret.
 * @param node - The text node, whose properties a span leaves out follow.
 * @param spans - The spans of the draft.
 * @param start - Where the selection starts.
 * @returns The family, size, weight, style and colour of that character.
 */
export const getStyleAt = (
  node: Pick<DesignNode, 'fontFamily' | 'fontSize' | 'fontWeight' | 'fontStyle' | 'fill'>,
  spans: readonly TextSpan[],
  start: number
): SpanStyleValues => {
  const span = spans.find((candidate) => candidate.start <= start && start < candidate.end)
  return {
    fontFamily: node.fontFamily,
    fontSize: node.fontSize,
    fontWeight: node.fontWeight,
    fontStyle: node.fontStyle,
    fill: node.fill ?? '#000000',
    ...pickDefined({
      fontFamily: span?.fontFamily,
      fontSize: span?.fontSize,
      fontWeight: span?.fontWeight,
      fontStyle: span?.fontStyle,
      fill: span?.fill
    })
  }
}

/** A stretch of a text drawn in one style: the span it follows, or none for the node's own. */
export interface StyledRun {
  text: string
  span: TextSpan | undefined
}

/**
 * Cuts a text into the stretches the editor's preview draws, one for each span and each gap.
 * @param text - The draft text.
 * @param spans - Its spans, in order.
 * @returns The stretches, in order, covering the whole text.
 */
export const splitIntoStyledRuns = (text: string, spans: readonly TextSpan[]): StyledRun[] => {
  const cuts = [
    0,
    ...spans.flatMap((span) => [span.start, span.end]).filter((at) => at > 0 && at < text.length),
    text.length
  ]
  return [...new Set(cuts)]
    .toSorted((first, second) => first - second)
    .slice(1)
    .map((end, index, ends) => {
      const start = index === 0 ? 0 : (ends[index - 1] ?? 0)
      return {
        text: text.slice(start, end),
        span: spans.find((span) => span.start <= start && end <= span.end)
      }
    })
}
