import type { GridLines, Viewport } from './types.ts'

/** Closer than this on screen, grid lines blur into a tint, so none are drawn. */
export const MIN_GRID_SPACING = 4

const linesAlong = (offset: number, extent: number, spacing: number): number[] => {
  const first = Math.ceil(-offset / spacing)
  const last = Math.floor((extent - offset) / spacing)
  return Array.from(
    { length: Math.max(0, last - first + 1) },
    (_, step) => (first + step) * spacing + offset
  )
}

/**
 * Works out where a square grid's lines fall on the canvas. The grid sits on the page origin, so
 * it stays with the design as the view pans and zooms.
 * @param viewport - Pan and zoom.
 * @param canvasSize - The canvas size in CSS pixels.
 * @param gridSize - The distance between lines on the page.
 * @returns The screen x of each vertical line and the screen y of each horizontal one.
 */
export const getGridLines = (
  viewport: Viewport,
  canvasSize: { width: number; height: number },
  gridSize: number
): GridLines => {
  const spacing = gridSize * viewport.scale
  if (gridSize <= 0 || spacing < MIN_GRID_SPACING) return { vertical: [], horizontal: [] }
  return {
    vertical: linesAlong(viewport.offsetX, canvasSize.width, spacing),
    horizontal: linesAlong(viewport.offsetY, canvasSize.height, spacing)
  }
}
