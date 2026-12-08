import { maxOf, minOf } from './extent.ts'
import type { RawShape } from './types.ts'

const MOVE = 0
const LINE = 1
const CURVE = 2
const QUADRATIC = 3
const CLOSE = 4
const DECIMALS = 100
const AXIS_TOLERANCE = 0.01
const MIN_SIDE = 0.1
const RECTANGLE_CORNERS = 4

interface Box {
  x: number
  y: number
  width: number
  height: number
}

/** A shape as a Designo node needs it: its box and either a rectangle or path data inside the box. */
export type ImportedShape = Box & {
  type: 'rectangle' | 'path'
  pathData: string
  fill: string | null
  stroke: string | null
  strokeWidth: number
}

const round = (value: number): number => Math.round(value * DECIMALS) / DECIMALS

interface Segment {
  code: number
  numbers: number[]
}

const ARGUMENT_COUNT: Readonly<Record<number, number>> = {
  [MOVE]: 2,
  [LINE]: 2,
  [CURVE]: 6,
  [QUADRATIC]: 4,
  [CLOSE]: 0
}

// Flat on purpose: a path can hold hundreds of thousands of segments, which recursion overflowed.
const readSegments = (commands: readonly number[]): Segment[] => {
  let argumentsLeft = 0
  return commands.flatMap((code, index) => {
    if (argumentsLeft > 0) {
      argumentsLeft -= 1
      return []
    }
    const count = ARGUMENT_COUNT[code] ?? 0
    argumentsLeft = count
    return [{ code, numbers: commands.slice(index + 1, index + 1 + count) }]
  })
}

const pointsOf = (segments: readonly Segment[]): { x: number; y: number }[] =>
  segments.flatMap(({ numbers }) =>
    Array.from({ length: numbers.length / 2 }, (_unused, index) => ({
      x: numbers[index * 2] ?? 0,
      y: numbers[index * 2 + 1] ?? 0
    }))
  )

const boxOf = (points: readonly { x: number; y: number }[]): Box => {
  const xs = points.map((point) => point.x)
  const ys = points.map((point) => point.y)
  return {
    x: minOf(xs),
    y: minOf(ys),
    width: Math.max(maxOf(xs) - minOf(xs), MIN_SIDE),
    height: Math.max(maxOf(ys) - minOf(ys), MIN_SIDE)
  }
}

const isAxisAligned = (ring: readonly { x: number; y: number }[]): boolean =>
  ring.slice(1).every((point, index) => {
    const previous = ring[index]
    return (
      previous !== undefined &&
      (Math.abs(point.x - previous.x) < AXIS_TOLERANCE ||
        Math.abs(point.y - previous.y) < AXIS_TOLERANCE)
    )
  })

// The corners of a path that is a move and lines only, without a repeated closing point.
const cornersOfPolygon = (segments: readonly Segment[]): { x: number; y: number }[] => {
  const drawn = segments.filter((segment) => segment.code !== CLOSE)
  const [first, ...rest] = pointsOf(drawn)
  const isPolygon = drawn[0]?.code === MOVE && drawn.slice(1).every((s) => s.code === LINE)
  if (!first || !isPolygon) return []
  const last = rest.at(-1)
  return [first, ...(last?.x === first.x && last.y === first.y ? rest.slice(0, -1) : rest)]
}

// A rectangle is four corners, back to the start, with every side on an axis.
const isRectangle = (segments: readonly Segment[]): boolean => {
  const corners = cornersOfPolygon(segments)
  const [first] = corners
  return (
    corners.length === RECTANGLE_CORNERS &&
    first !== undefined &&
    isAxisAligned([...corners, first])
  )
}

const toPathData = (segments: readonly Segment[], origin: Box): string =>
  segments
    .map(({ code, numbers }) => {
      const letter = ['M', 'L', 'C', 'Q', 'Z'][code] ?? ''
      const shifted = numbers.map((value, index) =>
        round(value - (index % 2 === 0 ? origin.x : origin.y))
      )
      return [letter, ...shifted].join(' ')
    })
    .join(' ')

/**
 * Turns a painted path into a rectangle when it is one and a path otherwise.
 * @param shape - The path in page space.
 * @returns The node to create, or undefined for a path with no points.
 */
export const shapeFromCommands = (shape: RawShape): ImportedShape | undefined => {
  const segments = readSegments(shape.commands)
  const points = pointsOf(segments)
  if (points.length === 0) return undefined
  const box = boxOf(points)
  return {
    ...box,
    type: isRectangle(segments) ? 'rectangle' : 'path',
    pathData: toPathData(segments, box),
    fill: shape.fill,
    stroke: shape.stroke,
    strokeWidth: shape.strokeWidth
  }
}

/**
 * The box of a path in page space and how many segments draw it.
 * @param commands - The path's command stream.
 * @returns The box and segment count, or undefined for a path with no points.
 */
export const measureCommands = (
  commands: readonly number[]
): { box: Box; segments: number } | undefined => {
  const segments = readSegments(commands)
  const points = pointsOf(segments)
  return points.length === 0 ? undefined : { box: boxOf(points), segments: segments.length }
}
