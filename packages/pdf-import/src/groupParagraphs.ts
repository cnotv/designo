import type { TextRun } from './types.ts'

const SAME_COLUMN = 1
const SAME_SIZE = 0.5
const MIN_STEP = 0.9
const MAX_STEP = 1.7
// A line only continues into the next when it runs nearly to the column's edge; a short line ends
// its paragraph, which keeps rows of a table or a list of contact details apart.
const REACHES_EDGE = 0.88
const WRAP_SLACK = 1.04

const isSameColumn = (first: TextRun, second: TextRun): boolean =>
  Math.abs(first.x - second.x) <= SAME_COLUMN &&
  Math.abs(first.fontSize - second.fontSize) <= SAME_SIZE

const rightEdge = (run: TextRun): number => run.x + run.width

const continues = (paragraph: readonly TextRun[], next: TextRun, columnRight: number): boolean => {
  const last = paragraph.at(-1)
  if (!last || !isSameColumn(last, next)) return false
  const step = (next.baselineY - last.baselineY) / next.fontSize
  return (
    step >= MIN_STEP &&
    step <= MAX_STEP &&
    rightEdge(last) - last.x >= REACHES_EDGE * (columnRight - last.x)
  )
}

const joinLines = (lines: readonly TextRun[]): TextRun => {
  const [first, ...rest] = lines
  if (!first) throw new Error('A paragraph needs at least one line')
  if (rest.length === 0) return first
  const joined = lines.reduce<{ text: string; spans: TextRun['spans'] }>(
    (done, line, index) => {
      const offset = index === 0 ? 0 : done.text.length + 1
      return {
        text: index === 0 ? line.text : `${done.text} ${line.text}`,
        spans: [
          ...done.spans,
          ...line.spans.map((span) => ({
            ...span,
            start: span.start + offset,
            end: span.end + offset
          }))
        ]
      }
    },
    { text: '', spans: [] }
  )
  const last = lines.at(-1) ?? first
  return {
    ...first,
    ...joined,
    width: (Math.max(...lines.map(rightEdge)) - first.x) * WRAP_SLACK,
    lineCount: lines.length,
    lineStep: (last.baselineY - first.baselineY) / (lines.length - 1)
  }
}

/**
 * Joins the lines of a wrapped paragraph into one run, so it is edited and moved as one text. A
 * line continues into the next when the next starts at the same left edge in the same size, one
 * ordinary line spacing lower, and the line runs nearly to the right edge of its column.
 * @param runs - The runs of a page, top line first.
 * @returns The paragraphs and single lines, in the order their first lines came.
 */
export const groupParagraphs = (runs: readonly TextRun[]): TextRun[] =>
  runs
    .reduce<TextRun[][]>((paragraphs, run) => {
      const columnRight = Math.max(
        ...runs.filter((other) => isSameColumn(other, run)).map(rightEdge)
      )
      const open = paragraphs.findLastIndex((paragraph) => continues(paragraph, run, columnRight))
      return open === -1
        ? [...paragraphs, [run]]
        : paragraphs.map((paragraph, index) => (index === open ? [...paragraph, run] : paragraph))
    }, [])
    .map(joinLines)
