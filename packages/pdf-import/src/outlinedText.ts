import { measureCommands } from './shapeFromCommands.ts'
import type { RawShape, RawTextItem } from './types.ts'

const SEGMENTS_PER_CHARACTER = 3
const MIN_COVERAGE = 0.25
// One outline can be spread over many lines between texts of other colours, so the characters in
// its box are no measure of its size; this many segments is already more than a plain shape has.
const GLYPH_SEGMENTS = 40
const MAX_WORD_HEIGHT_RATIO = 1.3
const ASCENT = 0.8
const DESCENT = 0.25

const lineHeightOf = (item: RawTextItem): number => item.fontSize * (ASCENT + DESCENT)

const isInside = (
  item: RawTextItem,
  box: { x: number; y: number; width: number; height: number }
): boolean => {
  const centerX = item.x + item.width / 2
  const centerY = item.baselineY - item.fontSize * ASCENT + lineHeightOf(item) / 2
  return (
    centerX >= box.x &&
    centerX <= box.x + box.width &&
    centerY >= box.y &&
    centerY <= box.y + box.height
  )
}

// A bold word can be an outline while the whole line stays one text item that is wider than the
// outline, so the item's centre is not in the outline's box; the outline's centre is in the line's.
const isWordOfLine = (
  item: RawTextItem,
  box: { x: number; y: number; width: number; height: number }
): boolean => {
  const centerX = box.x + box.width / 2
  const centerY = box.y + box.height / 2
  const top = item.baselineY - item.fontSize * ASCENT
  return (
    box.height <= lineHeightOf(item) * MAX_WORD_HEIGHT_RATIO &&
    centerX >= item.x &&
    centerX <= item.x + item.width &&
    centerY >= top &&
    centerY <= top + lineHeightOf(item)
  )
}

/**
 * Drops the filled paths that are the letters of text the page also holds as real text. Some tools
 * draw every glyph as an outline and keep an invisible text layer for search; importing both
 * lays the editable text over its own outline.
 * @param shapes - The painted paths of a page.
 * @param texts - The text items of the page.
 * @returns The shapes that are not outlines of that text.
 */
export const withoutTextOutlines = (
  shapes: readonly RawShape[],
  texts: readonly RawTextItem[]
): RawShape[] => {
  const readable = texts.filter((item) => item.text.trim().length > 0)
  return shapes.filter((shape) => {
    const measured = shape.stroke === null ? measureCommands(shape.commands) : undefined
    if (!measured || !shape.fill) return true
    const inside = readable.filter((item) => isInside(item, measured.box))
    if (
      inside.length === 0 &&
      measured.segments >= GLYPH_SEGMENTS &&
      readable.some((item) => isWordOfLine(item, measured.box))
    )
      return false
    const characters = inside.reduce((total, item) => total + item.text.trim().length, 0)
    const inkArea = inside.reduce((total, item) => total + item.width * lineHeightOf(item), 0)
    const boxArea = measured.box.width * measured.box.height
    return !(
      characters > 0 &&
      inkArea >= boxArea * MIN_COVERAGE &&
      (measured.segments >= characters * SEGMENTS_PER_CHARACTER ||
        measured.segments >= GLYPH_SEGMENTS)
    )
  })
}
