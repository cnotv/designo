import type { DesignNode } from '@designo/core'
import type { Bounds, Point, Viewport } from './types.ts'

const MIN_SCALE = 0.02
const MAX_SCALE = 64

/**
 * Measures the smallest box holding every given node, ignoring rotation.
 * @param nodes - The nodes to measure.
 * @returns The box, or undefined for an empty list.
 */
export const getContentBounds = (nodes: readonly DesignNode[]): Bounds | undefined => {
  if (nodes.length === 0) return undefined
  const left = Math.min(...nodes.map((node) => node.x))
  const top = Math.min(...nodes.map((node) => node.y))
  const right = Math.max(...nodes.map((node) => node.x + node.width))
  const bottom = Math.max(...nodes.map((node) => node.y + node.height))
  return { x: left, y: top, width: right - left, height: bottom - top }
}

/**
 * Works out a viewport that centres the content in the canvas with a margin, never zooming past
 * the given scale.
 * @param content - The box to show.
 * @param canvasWidth - Canvas width in CSS pixels.
 * @param canvasHeight - Canvas height in CSS pixels.
 * @param margin - Space to keep around the content, in CSS pixels.
 * @param maxScale - The largest zoom to use, where 1 is 100%.
 * @returns The viewport.
 */
export const fitViewportToBounds = (
  content: Bounds | undefined,
  canvasWidth: number,
  canvasHeight: number,
  margin: number,
  maxScale: number
): Viewport => {
  if (!content || content.width === 0 || content.height === 0) {
    return { offsetX: margin, offsetY: margin, scale: 1 }
  }
  const scale = Math.min(
    maxScale,
    (canvasWidth - margin * 2) / content.width,
    (canvasHeight - margin * 2) / content.height
  )
  return {
    scale,
    offsetX: (canvasWidth - content.width * scale) / 2 - content.x * scale,
    offsetY: (canvasHeight - content.height * scale) / 2 - content.y * scale
  }
}

/**
 * Works out a viewport that centres the content in the canvas with a margin, never zooming past 100%.
 * @param content - The box to show.
 * @param canvasWidth - Canvas width in CSS pixels.
 * @param canvasHeight - Canvas height in CSS pixels.
 * @param margin - Space to keep around the content, in CSS pixels.
 * @returns The viewport.
 */
export const fitViewportToContent = (
  content: Bounds | undefined,
  canvasWidth: number,
  canvasHeight: number,
  margin: number
): Viewport => fitViewportToBounds(content, canvasWidth, canvasHeight, margin, 1)

/**
 * Works out a viewport that fills the canvas's width with the content and starts at its top, for a
 * tall stack that is read by scrolling down it, never zooming past 100%.
 * @param content - The box to show.
 * @param canvasWidth - Canvas width in CSS pixels.
 * @param margin - Space to keep at the sides and the top, in CSS pixels.
 * @returns The viewport.
 */
export const fitViewportToWidth = (
  content: Bounds | undefined,
  canvasWidth: number,
  margin: number
): Viewport => {
  if (!content || content.width === 0) return { offsetX: margin, offsetY: margin, scale: 1 }
  const scale = Math.min(1, (canvasWidth - margin * 2) / content.width)
  return {
    scale,
    offsetX: (canvasWidth - content.width * scale) / 2 - content.x * scale,
    offsetY: margin - content.y * scale
  }
}

/**
 * Converts a point on screen, relative to the canvas, to world coordinates.
 * @param viewport - The current pan and zoom.
 * @param screenPoint - The point in CSS pixels.
 * @returns The point in world units.
 */
export const screenToWorld = (viewport: Viewport, screenPoint: Point): Point => ({
  x: (screenPoint.x - viewport.offsetX) / viewport.scale,
  y: (screenPoint.y - viewport.offsetY) / viewport.scale
})

/**
 * Converts a point in world coordinates to a point on screen, relative to the canvas.
 * @param viewport - The current pan and zoom.
 * @param worldPoint - The point in world units.
 * @returns The point in CSS pixels.
 */
export const worldToScreen = (viewport: Viewport, worldPoint: Point): Point => ({
  x: worldPoint.x * viewport.scale + viewport.offsetX,
  y: worldPoint.y * viewport.scale + viewport.offsetY
})

/**
 * Zooms by a factor while keeping the world point under the given screen point still.
 * @param viewport - The current pan and zoom.
 * @param screenPoint - The point to zoom around, in CSS pixels.
 * @param factor - How much to multiply the scale by.
 * @returns The new viewport, with the scale kept between 2% and 6400%.
 */
export const zoomAt = (viewport: Viewport, screenPoint: Point, factor: number): Viewport => {
  const scale = Math.min(MAX_SCALE, Math.max(MIN_SCALE, viewport.scale * factor))
  const worldPoint = screenToWorld(viewport, screenPoint)
  return {
    scale,
    offsetX: screenPoint.x - worldPoint.x * scale,
    offsetY: screenPoint.y - worldPoint.y * scale
  }
}

/**
 * Moves the view by a distance on screen.
 * @param viewport - The current pan and zoom.
 * @param deltaX - Horizontal distance in CSS pixels.
 * @param deltaY - Vertical distance in CSS pixels.
 * @returns The new viewport.
 */
export const panBy = (viewport: Viewport, deltaX: number, deltaY: number): Viewport => ({
  ...viewport,
  offsetX: viewport.offsetX + deltaX,
  offsetY: viewport.offsetY + deltaY
})

const middleOf = ([first, second]: readonly [Point, Point]): Point => ({
  x: (first.x + second.x) / 2,
  y: (first.y + second.y) / 2
})

const spreadOf = ([first, second]: readonly [Point, Point]): number =>
  Math.hypot(first.x - second.x, first.y - second.y)

/**
 * Follows two fingers: their spread zooms, and the point between them stays under them.
 * @param viewport - The view when the second finger landed.
 * @param startFingers - Where the two fingers were then, in CSS pixels.
 * @param fingers - Where they are now.
 * @returns The new viewport.
 */
export const pinchViewport = (
  viewport: Viewport,
  startFingers: readonly [Point, Point],
  fingers: readonly [Point, Point]
): Viewport => {
  const start = middleOf(startFingers)
  const now = middleOf(fingers)
  // Fingers on the very same pixel have no spread to compare against.
  const factor = spreadOf(fingers) / (spreadOf(startFingers) || 1) || 1
  return panBy(zoomAt(viewport, start, factor), now.x - start.x, now.y - start.y)
}

/**
 * Moves the view so the point at the middle of the canvas stays at the middle when the canvas
 * grows or shrinks, as when a side panel is hidden: the content stays in view instead of sliding
 * off one edge.
 * @param viewport - The current view.
 * @param previousSize - The canvas size before the change.
 * @param nextSize - The canvas size after the change.
 * @returns The adjusted view.
 */
export const keepCenterOnResize = (
  viewport: Viewport,
  previousSize: { width: number; height: number },
  nextSize: { width: number; height: number }
): Viewport => ({
  ...viewport,
  offsetX: viewport.offsetX + (nextSize.width - previousSize.width) / 2,
  offsetY: viewport.offsetY + (nextSize.height - previousSize.height) / 2
})

/**
 * Pans so a world point is in the middle of the canvas, at the same zoom.
 * @param viewport - The current pan and zoom.
 * @param canvasSize - The canvas's size in CSS pixels.
 * @param canvasSize.width - Its width.
 * @param canvasSize.height - Its height.
 * @param world - The point to bring to the middle.
 * @returns The new viewport.
 */
export const centerViewportOn = (
  viewport: Viewport,
  canvasSize: { width: number; height: number },
  world: Point
): Viewport => ({
  ...viewport,
  offsetX: canvasSize.width / 2 - world.x * viewport.scale,
  offsetY: canvasSize.height / 2 - world.y * viewport.scale
})
