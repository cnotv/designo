import type { RawTextItem, RunSpan, TextRun } from './types.ts'

const SAME_LINE = 0.3
const JOIN_GAP = 0.6
const SPACE_GAP = 0.15
const SAME_SIZE = 0.5

const gapBetween = (left: RawTextItem, right: RawTextItem): number =>
  right.x - (left.x + left.width)

const canJoin = (left: RawTextItem, right: RawTextItem): boolean =>
  gapBetween(left, right) <= JOIN_GAP * left.fontSize &&
  gapBetween(left, right) >= -SAME_SIZE * left.fontSize

const needsSpace = (left: RawTextItem, right: RawTextItem): boolean =>
  // The smaller size decides, so a space between a large and a small piece is still a space.
  gapBetween(left, right) > SPACE_GAP * Math.min(left.fontSize, right.fontSize) &&
  !/\s$/.test(left.text) &&
  !/^\s/.test(right.text)

const differences = (item: RawTextItem, base: RawTextItem): Omit<RunSpan, 'start' | 'end'> => ({
  ...(item.fontFamily === base.fontFamily ? {} : { fontFamily: item.fontFamily }),
  ...(Math.abs(item.fontSize - base.fontSize) <= SAME_SIZE ? {} : { fontSize: item.fontSize }),
  ...(item.fontWeight === base.fontWeight ? {} : { fontWeight: item.fontWeight }),
  ...(item.fontStyle === base.fontStyle ? {} : { fontStyle: item.fontStyle }),
  ...(item.fill === base.fill ? {} : { fill: item.fill })
})

// The pieces of one line become one text. The style most of it has is the run's own, and a piece in
// another family, size, weight, style or colour becomes a span, so a bold label stays part of its sentence.
const buildRun = (pieces: readonly RawTextItem[]): TextRun => {
  const [first, ...rest] = pieces
  if (!first) throw new Error('A run needs at least one piece')
  const ranges = rest.reduce<{ item: RawTextItem; start: number; end: number }[]>(
    (done, item, index) => {
      const previous = done[index]
      const gap = previous && needsSpace(previous.item, item) ? 1 : 0
      return [
        ...done,
        {
          item,
          start: (previous?.end ?? 0) + gap,
          end: (previous?.end ?? 0) + gap + item.text.length
        }
      ]
    },
    [{ item: first, start: 0, end: first.text.length }]
  )
  const base = ranges.reduce((best, range) =>
    range.item.text.trim().length > best.item.text.trim().length ? range : best
  ).item
  const last = pieces.at(-1) ?? first
  return {
    ...base,
    text: ranges.reduce((text, range) => `${text.padEnd(range.start, ' ')}${range.item.text}`, ''),
    x: first.x,
    baselineY: first.baselineY,
    width: last.x + last.width - first.x,
    spans: ranges.flatMap(({ item, start, end }) => {
      const changed = differences(item, base)
      return Object.keys(changed).length > 0 && item.text.trim() !== ''
        ? [{ start, end, ...changed }]
        : []
    }),
    lineCount: 1,
    lineStep: 0
  }
}

const mergeLine = (line: readonly RawTextItem[]): TextRun[] =>
  line
    .toSorted((first, second) => first.x - second.x)
    .reduce<RawTextItem[][]>((groups, item) => {
      const group = groups.at(-1)
      const last = group?.at(-1)
      return group && last && canJoin(last, item)
        ? [...groups.slice(0, -1), [...group, item]]
        : [...groups, [item]]
    }, [])
    .map(buildRun)

const splitLines = (items: readonly RawTextItem[]): RawTextItem[][] =>
  items
    .toSorted((first, second) => first.baselineY - second.baselineY)
    .reduce<RawTextItem[][]>((lines, item) => {
      const line = lines.at(-1)
      const reference = line?.[0]
      return line &&
        reference &&
        Math.abs(item.baselineY - reference.baselineY) <= SAME_LINE * item.fontSize
        ? [...lines.slice(0, -1), [...line, item]]
        : [...lines, [item]]
    }, [])

/**
 * Joins the pieces pdf.js reports into runs a person would edit as one text: neighbours on a
 * line; a piece in another family, size, weight, style or colour becomes a span. A gap wider than a word starts a new run, so the
 * columns of a page stay apart. Empty pieces are dropped.
 * @param items - The text pieces of one page.
 * @returns The runs, top line first and left to right within a line.
 */
export const groupTextRuns = (items: readonly RawTextItem[]): TextRun[] =>
  splitLines(items.filter((item) => item.text.trim() !== '')).flatMap(mergeLine)
