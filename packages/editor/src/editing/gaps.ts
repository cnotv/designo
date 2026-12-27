import type { Bounds, GapMeasure, Point } from './types.ts'

type Range = { start: number; end: number }

const rangeOf = (box: Bounds, axis: 'x' | 'y'): Range =>
  axis === 'x'
    ? { start: box.x, end: box.x + box.width }
    : { start: box.y, end: box.y + box.height }

const middle = (range: Range): number => (range.start + range.end) / 2

const isInside = (inner: Range, outer: Range): boolean =>
  inner.start >= outer.start && inner.end <= outer.end

// Where the measuring line crosses the other axis: the middle of what both boxes share, or of the
// first box when they share nothing.
const crossPosition = (first: Range, second: Range): number => {
  const start = Math.max(first.start, second.start)
  const end = Math.min(first.end, second.end)
  return start < end ? (start + end) / 2 : middle(first)
}

const toPoints = (axis: 'x' | 'y', along: [number, number], across: number): [Point, Point] =>
  axis === 'x'
    ? [
        { x: along[0], y: across },
        { x: along[1], y: across }
      ]
    : [
        { x: across, y: along[0] },
        { x: across, y: along[1] }
      ]

const getSpans = (a: Range, b: Range): [number, number][] => {
  if (a.end < b.start) return [[a.end, b.start]]
  if (b.end < a.start) return [[b.end, a.start]]
  if (isInside(b, a))
    return [
      [a.start, b.start],
      [b.end, a.end]
    ]
  if (isInside(a, b))
    return [
      [b.start, a.start],
      [a.end, b.end]
    ]
  return []
}

const gapsOnAxis = (first: Bounds, second: Bounds, axis: 'x' | 'y'): GapMeasure[] => {
  const other = axis === 'x' ? 'y' : 'x'
  const a = rangeOf(first, axis)
  const b = rangeOf(second, axis)
  const across = crossPosition(rangeOf(first, other), rangeOf(second, other))
  const spans = getSpans(a, b)
  return spans
    .filter(([start, end]) => end > start)
    .map((span) => {
      const [from, to] = toPoints(axis, span, across)
      return { from, to, distance: span[1] - span[0] }
    })
}

/**
 * Measures the space between two layers: the gap on each axis where one box is clear of the other,
 * and the margin on all four sides where one sits inside the other.
 * @param first - One box.
 * @param second - The other box.
 * @returns The lines to draw, each with its distance in world units; none when they overlap.
 */
export const measureGaps = (first: Bounds, second: Bounds): GapMeasure[] => [
  ...gapsOnAxis(first, second, 'x'),
  ...gapsOnAxis(first, second, 'y')
]
