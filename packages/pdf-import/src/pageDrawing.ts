import { maxOf, minOf } from './extent.ts'
import type { RawShape } from './types.ts'

type Matrix = readonly [number, number, number, number, number, number]

const IDENTITY: Matrix = [1, 0, 0, 1, 0, 0]
const MATRIX_LENGTH = 6
const BLACK = '#000000'
const COVERS_PAGE = 0.98
const ARGUMENT_COUNT: Readonly<Record<number, number>> = { 0: 2, 1: 2, 2: 6, 3: 4, 4: 0 }

/** The numbers of the operators the reader follows, taken from pdf.js's OPS. */
export interface DrawingCodes {
  save: number
  restore: number
  transform: number
  paintFormXObjectBegin: number
  paintFormXObjectEnd: number
  /** A group is drawn into its own layer; before an SMask it is the mask, which paints nothing itself. */
  beginGroup: number
  endGroup: number
  setGState: number
  setFillRGBColor: number
  setStrokeRGBColor: number
  setLineWidth: number
  constructPath: number
  fill: readonly number[]
  stroke: readonly number[]
  image: readonly number[]
  showText: readonly number[]
  /** Operators that clip to the path just built; a clip as large as the page changes nothing. */
  clip: readonly number[]
  /** Operators the import cannot carry over, each with the plural name it is reported under. */
  unsupported: ReadonlyMap<number, string>
}

/** One text-showing operator: the colour it draws in and the characters it shows. */
export interface TextDraw {
  fill: string
  text: string
}

export interface DrawnPicture {
  objectId: string
  x: number
  y: number
  width: number
  height: number
}

interface Paint {
  matrix: Matrix
  fill: string
  stroke: string
  lineWidth: number
}

interface GroupStart {
  shapes: number
  pictures: number
  textDraws: number
}

interface DrawingState extends Paint {
  saved: readonly Paint[]
  shapes: readonly RawShape[]
  pictures: readonly DrawnPicture[]
  textDraws: readonly TextDraw[]
  /** True between a clip operator and the path it clips to, which pdf.js lists after it. */
  isClipPending: boolean
  /** What each open group started with, so a group that turns out to be a soft mask can be taken back. */
  groupStarts: readonly GroupStart[]
  /** The group that just closed; if an SMask follows it at once, the group was the mask. */
  closedGroup: GroupStart | undefined
  unsupportedCounts: ReadonlyMap<string, number>
}

const isMatrix = (value: unknown): value is Matrix =>
  Array.isArray(value) &&
  value.length === MATRIX_LENGTH &&
  value.every((entry) => typeof entry === 'number')

// PDF's cm: the new matrix is applied first, then the one already in force.
const concatenate = (next: Matrix, current: Matrix): Matrix => [
  next[0] * current[0] + next[1] * current[2],
  next[0] * current[1] + next[1] * current[3],
  next[2] * current[0] + next[3] * current[2],
  next[2] * current[1] + next[3] * current[3],
  next[4] * current[0] + next[5] * current[2] + current[4],
  next[4] * current[1] + next[5] * current[3] + current[5]
]

const toPage = (matrix: Matrix, pageHeight: number, x: number, y: number): [number, number] => [
  matrix[0] * x + matrix[2] * y + matrix[4],
  pageHeight - (matrix[1] * x + matrix[3] * y + matrix[5])
]

// The command stream holds a code and then its numbers; every pair of numbers is a point.
const transformCommands = (
  data: readonly number[],
  matrix: Matrix,
  pageHeight: number
): number[] => {
  // A big drawing holds hundreds of thousands of commands, so this runs flat: recursion overflowed
  // the stack and spreading into a growing array was quadratic.
  let argumentsLeft = 0
  return data.flatMap((code, index) => {
    if (argumentsLeft > 0) {
      argumentsLeft -= 1
      return []
    }
    const count = ARGUMENT_COUNT[code] ?? 0
    argumentsLeft = count
    const points = Array.from({ length: count / 2 }, (_unused, pair) =>
      toPage(matrix, pageHeight, data[index + 1 + pair * 2] ?? 0, data[index + 2 + pair * 2] ?? 0)
    ).flat()
    return [code, ...points]
  })
}

const pictureBox = (matrix: Matrix, pageHeight: number, objectId: string): DrawnPicture => {
  const corners = [
    [0, 0],
    [1, 0],
    [0, 1],
    [1, 1]
  ].map(([x = 0, y = 0]) => toPage(matrix, pageHeight, x, y))
  const xs = corners.map(([x]) => x)
  const ys = corners.map(([, y]) => y)
  return {
    objectId,
    x: Math.min(...xs),
    y: Math.min(...ys),
    width: Math.max(...xs) - Math.min(...xs),
    height: Math.max(...ys) - Math.min(...ys)
  }
}

const paintOf = (state: DrawingState): Paint => ({
  matrix: state.matrix,
  fill: state.fill,
  stroke: state.stroke,
  lineWidth: state.lineWidth
})

const enter = (state: DrawingState, matrixArgument: unknown): DrawingState => ({
  ...state,
  saved: [...state.saved, paintOf(state)],
  matrix: isMatrix(matrixArgument) ? concatenate(matrixArgument, state.matrix) : state.matrix
})

const leave = (state: DrawingState): DrawingState => ({
  ...state,
  ...(state.saved.at(-1) ?? { matrix: IDENTITY, fill: BLACK, stroke: BLACK, lineWidth: 1 }),
  saved: state.saved.slice(0, -1)
})

const addShape = (
  state: DrawingState,
  args: readonly unknown[],
  codes: DrawingCodes,
  page: { width: number; height: number }
): DrawingState => {
  const pageHeight = page.height
  const [paintCode, pathArguments] = args
  const data = Array.isArray(pathArguments)
    ? (pathArguments[0] as Iterable<number> | undefined)
    : undefined
  const isFilled = typeof paintCode === 'number' && codes.fill.includes(paintCode)
  const isStroked = typeof paintCode === 'number' && codes.stroke.includes(paintCode)
  if (!data) return state
  if (!isFilled && !isStroked)
    return endPendingClip(state, transformCommands([...data], state.matrix, pageHeight), page)
  const scale = Math.sqrt(
    Math.abs(state.matrix[0] * state.matrix[3] - state.matrix[1] * state.matrix[2])
  )
  return {
    ...state,
    shapes: [
      ...state.shapes,
      {
        commands: transformCommands([...data], state.matrix, pageHeight),
        fill: isFilled ? state.fill : null,
        stroke: isStroked ? state.stroke : null,
        strokeWidth: isStroked ? state.lineWidth * scale : 0
      }
    ]
  }
}

const countUnsupported = (state: DrawingState, name: string): DrawingState => ({
  ...state,
  unsupportedCounts: new Map([
    ...state.unsupportedCounts,
    [name, (state.unsupportedCounts.get(name) ?? 0) + 1]
  ])
})

const coversPage = (
  commands: readonly number[],
  page: { width: number; height: number }
): boolean => {
  const xs = commands.filter((_value, index) => index % 3 === 1)
  const ys = commands.filter((_value, index) => index % 3 === 2)
  return (
    xs.length > 0 &&
    maxOf(xs) - minOf(xs) >= page.width * COVERS_PAGE &&
    maxOf(ys) - minOf(ys) >= page.height * COVERS_PAGE
  )
}

// A clip as large as the page changes nothing; any other is reported, since the import ignores it.
const endPendingClip = (
  state: DrawingState,
  commands: readonly number[],
  page: { width: number; height: number }
): DrawingState =>
  !state.isClipPending
    ? state
    : {
        ...(coversPage(commands, page) ? state : countUnsupported(state, 'clipping paths')),
        isClipPending: false
      }

// The glyphs of a show-text operator carry their Unicode value; numbers between them are kerning.
const glyphText = (args: unknown): string => {
  const glyphs: unknown = Array.isArray(args) ? args[0] : undefined
  return Array.isArray(glyphs)
    ? glyphs
        .map((glyph: unknown) =>
          typeof glyph === 'object' && glyph !== null && 'unicode' in glyph
            ? String(glyph.unicode)
            : ''
        )
        .join('')
    : ''
}

const firstArgument = (args: unknown): unknown => (Array.isArray(args) ? args[0] : undefined)

const colour = (args: unknown, fallback: string): string => {
  const value = firstArgument(args)
  return typeof value === 'string' ? value : fallback
}

const stepPaint = (
  state: DrawingState,
  code: number,
  args: unknown,
  codes: DrawingCodes
): DrawingState => {
  if (code === codes.setFillRGBColor) return { ...state, fill: colour(args, state.fill) }
  if (code === codes.setStrokeRGBColor) return { ...state, stroke: colour(args, state.stroke) }
  const width = firstArgument(args)
  return code === codes.setLineWidth && typeof width === 'number'
    ? { ...state, lineWidth: width }
    : state
}

const stepContent = (
  state: DrawingState,
  code: number,
  args: unknown,
  codes: DrawingCodes,
  page: { width: number; height: number }
): DrawingState => {
  const objectId = firstArgument(args)
  if (code === codes.constructPath && Array.isArray(args)) return addShape(state, args, codes, page)
  if (codes.image.includes(code) && typeof objectId === 'string')
    return {
      ...state,
      pictures: [...state.pictures, pictureBox(state.matrix, page.height, objectId)]
    }
  if (codes.showText.includes(code))
    return {
      ...state,
      textDraws: [...state.textDraws, { fill: state.fill, text: glyphText(args) }]
    }
  if (codes.clip.includes(code)) return { ...state, isClipPending: true }
  const unsupported = codes.unsupported.get(code)
  return unsupported ? countUnsupported(state, unsupported) : state
}

const startOf = (state: DrawingState): GroupStart => ({
  shapes: state.shapes.length,
  pictures: state.pictures.length,
  textDraws: state.textDraws.length
})

const hasSoftMask = (args: unknown): boolean => {
  const settings = firstArgument(args)
  return (
    Array.isArray(settings) &&
    settings.some((entry) => Array.isArray(entry) && entry[0] === 'SMask' && entry[1] === true)
  )
}

// pdf.js draws a soft mask's own content as a group right before the SMask is switched on. That
// content only shapes the mask, so it is not part of the page.
const stepGroups = (
  state: DrawingState,
  code: number,
  args: unknown,
  codes: DrawingCodes
): DrawingState | undefined => {
  if (code === codes.beginGroup)
    return { ...state, closedGroup: undefined, groupStarts: [...state.groupStarts, startOf(state)] }
  if (code === codes.endGroup)
    return {
      ...state,
      closedGroup: state.groupStarts.at(-1),
      groupStarts: state.groupStarts.slice(0, -1)
    }
  if (code === codes.setGState && state.closedGroup && hasSoftMask(args)) {
    const { closedGroup } = state
    return {
      ...state,
      closedGroup: undefined,
      shapes: state.shapes.slice(0, closedGroup.shapes),
      pictures: state.pictures.slice(0, closedGroup.pictures),
      textDraws: state.textDraws.slice(0, closedGroup.textDraws)
    }
  }
  return undefined
}

const step = (
  state: DrawingState,
  code: number,
  args: unknown,
  codes: DrawingCodes,
  page: { width: number; height: number }
): DrawingState => {
  const grouped = stepGroups(state, code, args, codes)
  if (grouped) return grouped
  if (state.closedGroup) return step({ ...state, closedGroup: undefined }, code, args, codes, page)
  if (code === codes.save) return enter(state, undefined)
  if (code === codes.paintFormXObjectBegin) return enter(state, firstArgument(args))
  if (code === codes.restore || code === codes.paintFormXObjectEnd) return leave(state)
  if (code === codes.transform && isMatrix(args))
    return { ...state, matrix: concatenate(args, state.matrix) }
  return stepContent(stepPaint(state, code, args, codes), code, args, codes, page)
}

/**
 * Follows a page's drawing operators, keeping the transform, colours and line width in force, and
 * collects the paths painted, the pictures placed, the colour and characters of each text drawn and what the
 * import cannot carry over.
 * @param operators - The operator numbers and their arguments, in drawing order.
 * @param operators.fnArray - One operator number for each step.
 * @param operators.argsArray - The arguments of each step.
 * @param codes - The numbers of the operators that matter.
 * @param page - The page size, so everything is measured from the top.
 * @returns The shapes, pictures, text colours and unsupported features of the page.
 */
export const readPageDrawing = (
  operators: { fnArray: readonly number[]; argsArray: readonly unknown[] },
  codes: DrawingCodes,
  page: { width: number; height: number }
): {
  shapes: RawShape[]
  pictures: DrawnPicture[]
  textDraws: TextDraw[]
  notImported: string[]
} => {
  const start: DrawingState = {
    matrix: IDENTITY,
    fill: BLACK,
    stroke: BLACK,
    lineWidth: 1,
    saved: [],
    shapes: [],
    pictures: [],
    textDraws: [],
    isClipPending: false,
    groupStarts: [],
    closedGroup: undefined,
    unsupportedCounts: new Map()
  }
  const end = operators.fnArray.reduce<DrawingState>(
    (state, code, index) => step(state, code, operators.argsArray[index], codes, page),
    start
  )
  return {
    shapes: [...end.shapes],
    pictures: [...end.pictures],
    textDraws: [...end.textDraws],
    notImported: [...end.unsupportedCounts].map(([name, count]) => `${count} ${name}`)
  }
}
