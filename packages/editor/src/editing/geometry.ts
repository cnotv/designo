import type { DesignNode } from '@designo/core'
import type { Bounds, Point, ResizeHandle, TextBoxMeasurer } from './types.ts'

const MIN_SIZE = 1
const TEXT_WIDTH_PER_CHARACTER = 0.56
/**
 * Reads a node's box, ignoring rotation.
 * @param node - The node.
 * @returns Its position and size.
 */
export const getNodeBounds = (node: DesignNode): Bounds => ({
  x: node.x,
  y: node.y,
  width: node.width,
  height: node.height
})

/**
 * Makes the box spanned by two corners, whichever way they were dragged.
 * @param first - One corner.
 * @param second - The opposite corner.
 * @returns The box with a positive width and height.
 */
export const boundsFromPoints = (first: Point, second: Point): Bounds => ({
  x: Math.min(first.x, second.x),
  y: Math.min(first.y, second.y),
  width: Math.abs(second.x - first.x),
  height: Math.abs(second.y - first.y)
})

/**
 * Tells whether a point lies inside a box, edges included.
 * @param bounds - The box.
 * @param point - The point.
 * @returns True when the point is inside.
 */
export const containsPoint = (bounds: Bounds, point: Point): boolean =>
  point.x >= bounds.x &&
  point.x <= bounds.x + bounds.width &&
  point.y >= bounds.y &&
  point.y <= bounds.y + bounds.height

/**
 * Tells whether two boxes overlap.
 * @param first - One box.
 * @param second - The other box.
 * @returns True when they share any area or edge.
 */
export const boundsIntersect = (first: Bounds, second: Bounds): boolean =>
  first.x <= second.x + second.width &&
  second.x <= first.x + first.width &&
  first.y <= second.y + second.height &&
  second.y <= first.y + first.height

/**
 * Measures the smallest box around several boxes.
 * @param boxes - The boxes.
 * @returns Their union, or undefined for none.
 */
export const unionBounds = (boxes: readonly Bounds[]): Bounds | undefined => {
  if (boxes.length === 0) return undefined
  const left = Math.min(...boxes.map((box) => box.x))
  const top = Math.min(...boxes.map((box) => box.y))
  const right = Math.max(...boxes.map((box) => box.x + box.width))
  const bottom = Math.max(...boxes.map((box) => box.y + box.height))
  return { x: left, y: top, width: right - left, height: bottom - top }
}

const movesLeftEdge = (handle: ResizeHandle): boolean => handle.includes('w')
const movesRightEdge = (handle: ResizeHandle): boolean => handle.includes('e')
const movesTopEdge = (handle: ResizeHandle): boolean => handle.startsWith('n')
const movesBottomEdge = (handle: ResizeHandle): boolean => handle.startsWith('s')

// Where one axis of a box starts once its size changed: against the edge the drag leaves in place,
// on whichever side the pointer went, or around the old middle when that axis has no dragged edge.
const placeSide = (
  start: { from: number; size: number },
  draggedFrom: number,
  size: number,
  edges: { movesStart: boolean; movesEnd: boolean }
): number => {
  if (!edges.movesStart && !edges.movesEnd) return start.from + (start.size - size) / 2
  const anchor = edges.movesStart ? start.from + start.size : start.from
  return draggedFrom < anchor ? anchor - size : anchor
}

// A corner follows whichever side grew most; an edge leads with the side it drags.
const withStartRatio = (start: Bounds, handle: ResizeHandle, box: Bounds): Bounds => {
  const horizontal = { movesStart: movesLeftEdge(handle), movesEnd: movesRightEdge(handle) }
  const vertical = { movesStart: movesTopEdge(handle), movesEnd: movesBottomEdge(handle) }
  const scales = [
    ...(horizontal.movesStart || horizontal.movesEnd ? [box.width / start.width] : []),
    ...(vertical.movesStart || vertical.movesEnd ? [box.height / start.height] : [])
  ]
  const scale = Math.max(...scales)
  const width = start.width * scale
  const height = start.height * scale
  return {
    x: placeSide({ from: start.x, size: start.width }, box.x, width, horizontal),
    y: placeSide({ from: start.y, size: start.height }, box.y, height, vertical),
    width,
    height
  }
}

/**
 * Resizes a box by dragging one of its handles. Dragging past the opposite edge flips the box
 * rather than giving it a negative size.
 * @param start - The box when the drag began.
 * @param handle - The handle being dragged.
 * @param deltaX - Horizontal drag distance in world units.
 * @param deltaY - Vertical drag distance in world units.
 * @param keepRatio - Whether the box keeps the proportions it started with.
 * @returns The new box, at least one unit in each direction.
 */
export const resizeBounds = (
  start: Bounds,
  handle: ResizeHandle,
  deltaX: number,
  deltaY: number,
  keepRatio = false
): Bounds => {
  const left = start.x + (movesLeftEdge(handle) ? deltaX : 0)
  const right = start.x + start.width + (movesRightEdge(handle) ? deltaX : 0)
  const top = start.y + (movesTopEdge(handle) ? deltaY : 0)
  const bottom = start.y + start.height + (movesBottomEdge(handle) ? deltaY : 0)
  const box = boundsFromPoints({ x: left, y: top }, { x: right, y: bottom })
  const resized = keepRatio ? withStartRatio(start, handle, box) : box
  return {
    ...resized,
    width: Math.max(MIN_SIZE, resized.width),
    height: Math.max(MIN_SIZE, resized.height)
  }
}

/**
 * Estimates the box a text node needs. Good enough for hit testing and handles until the
 * renderer measures text for real.
 * @param text - The text, lines split by newlines.
 * @param fontSize - Font size in world units.
 * @param lineHeightMultiple - The line height as a multiple of the font size.
 * @returns The width and height.
 */
export const estimateTextSize = (
  text: string,
  fontSize: number,
  lineHeightMultiple: number
): { width: number; height: number } => {
  const lines = text.split('\n')
  const longestLine = Math.max(...lines.map((line) => line.length), 1)
  return {
    width: Math.ceil(longestLine * fontSize * TEXT_WIDTH_PER_CHARACTER),
    height: Math.ceil(lines.length * fontSize * lineHeightMultiple)
  }
}

/**
 * Lists where the eight resize handles sit around a box.
 * @param bounds - The box.
 * @returns Each handle with its centre point.
 */
export const getHandlePositions = (bounds: Bounds): { handle: ResizeHandle; point: Point }[] => {
  const left = bounds.x
  const centerX = bounds.x + bounds.width / 2
  const right = bounds.x + bounds.width
  const top = bounds.y
  const centerY = bounds.y + bounds.height / 2
  const bottom = bounds.y + bounds.height
  return [
    { handle: 'nw', point: { x: left, y: top } },
    { handle: 'n', point: { x: centerX, y: top } },
    { handle: 'ne', point: { x: right, y: top } },
    { handle: 'e', point: { x: right, y: centerY } },
    { handle: 'se', point: { x: right, y: bottom } },
    { handle: 's', point: { x: centerX, y: bottom } },
    { handle: 'sw', point: { x: left, y: bottom } },
    { handle: 'w', point: { x: left, y: centerY } }
  ]
}

/**
 * Sizes a text box without any font: each character is a fixed share of the font size wide, and a
 * fixed-width box wraps where that many characters stop fitting. It is what stands in until the
 * fonts have loaded, and what the tests measure with.
 * @param request - The text, font size, line height and the width to wrap at.
 * @returns The width and height.
 */
export const estimateTextBox: TextBoxMeasurer = ({ text, fontSize, lineHeight, wrapWidth }) => {
  if (wrapWidth === undefined) return estimateTextSize(text, fontSize, lineHeight)
  const charactersPerLine = Math.max(
    1,
    Math.floor(wrapWidth / (fontSize * TEXT_WIDTH_PER_CHARACTER))
  )
  const lineCount = text
    .split('\n')
    .reduce((count, line) => count + Math.max(1, Math.ceil(line.length / charactersPerLine)), 0)
  return { width: wrapWidth, height: Math.ceil(lineCount * fontSize * lineHeight) }
}
