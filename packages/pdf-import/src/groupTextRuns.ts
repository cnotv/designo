import type { RawTextItem } from './types.ts'

const SAME_LINE = 0.3
const JOIN_GAP = 0.6
const SPACE_GAP = 0.15
const SAME_SIZE = 0.5

const sameStyle = (first: RawTextItem, second: RawTextItem): boolean =>
  first.fontKey === second.fontKey &&
  first.fill === second.fill &&
  Math.abs(first.fontSize - second.fontSize) <= SAME_SIZE

const gapBetween = (left: RawTextItem, right: RawTextItem): number =>
  right.x - (left.x + left.width)

const join = (left: RawTextItem, right: RawTextItem): RawTextItem => {
  const needsSpace =
    gapBetween(left, right) > SPACE_GAP * left.fontSize &&
    !/\s$/.test(left.text) &&
    !/^\s/.test(right.text)
  return {
    ...left,
    text: `${left.text}${needsSpace ? ' ' : ''}${right.text}`,
    width: right.x + right.width - left.x
  }
}

const canJoin = (left: RawTextItem, right: RawTextItem): boolean =>
  sameStyle(left, right) &&
  gapBetween(left, right) <= JOIN_GAP * left.fontSize &&
  gapBetween(left, right) >= -SAME_SIZE * left.fontSize

const mergeLine = (line: readonly RawTextItem[]): RawTextItem[] =>
  line
    .toSorted((first, second) => first.x - second.x)
    .reduce<RawTextItem[]>((runs, item) => {
      const last = runs.at(-1)
      return last && canJoin(last, item)
        ? [...runs.slice(0, -1), join(last, item)]
        : [...runs, item]
    }, [])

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
 * line that share a font, size and colour. A gap wider than a word starts a new run, so the
 * columns of a page stay apart. Empty pieces are dropped.
 * @param items - The text pieces of one page.
 * @returns The runs, top line first and left to right within a line.
 */
export const groupTextRuns = (items: readonly RawTextItem[]): RawTextItem[] =>
  splitLines(items.filter((item) => item.text.trim() !== '')).flatMap(mergeLine)
