import type { GridLines } from '../editing/types.ts'

const GRID_ALPHA = 0.18

/**
 * Draws a grid's lines across the canvas as one-pixel hairlines.
 * @param context - The overlay canvas context, in CSS pixels.
 * @param lines - Where the lines fall.
 * @param size - The canvas size in CSS pixels.
 * @param color - The line colour.
 */
export const drawGrid = (
  context: CanvasRenderingContext2D,
  lines: GridLines,
  size: { width: number; height: number },
  color: string
): void => {
  context.save()
  context.globalAlpha = GRID_ALPHA
  context.strokeStyle = color
  context.lineWidth = 1
  context.beginPath()
  // Half a pixel in, so a one pixel line lands on whole device pixels.
  lines.vertical.forEach((x) => {
    context.moveTo(Math.round(x) + 0.5, 0)
    context.lineTo(Math.round(x) + 0.5, size.height)
  })
  lines.horizontal.forEach((y) => {
    context.moveTo(0, Math.round(y) + 0.5)
    context.lineTo(size.width, Math.round(y) + 0.5)
  })
  context.stroke()
  context.restore()
}
