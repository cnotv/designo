import type { Point, Viewport } from './types.ts'
import { panBy, zoomAt } from './viewport.ts'

const MOUSE_HANDLE_RADIUS = 6
const TOUCH_HANDLE_RADIUS = 20

const middle = ([first, second]: readonly [Point, Point]): Point => ({
  x: (first.x + second.x) / 2,
  y: (first.y + second.y) / 2
})

const spread = ([first, second]: readonly [Point, Point]): number =>
  Math.hypot(first.x - second.x, first.y - second.y)

/**
 * Works out the view two fingers have dragged to: their spread zooms, their middle pans.
 * @param start - The view when the second finger landed.
 * @param from - Where the two fingers were then, in canvas pixels.
 * @param to - Where they are now.
 * @returns The view that keeps the same spot of the design between the fingers.
 */
export const pinchViewport = (
  start: Viewport,
  from: readonly [Point, Point],
  to: readonly [Point, Point]
): Viewport => {
  const factor = spread(from) === 0 ? 1 : spread(to) / spread(from)
  const anchor = middle(from)
  const target = middle(to)
  return panBy(zoomAt(start, anchor, factor), target.x - anchor.x, target.y - anchor.y)
}

/**
 * How close to a resize handle a press must land to grab it. A finger gets more room than a
 * mouse, but inside a small node the room shrinks so its middle can still be dragged.
 * @param pointerType - The pointer event's type.
 * @param screenSize - The node's size on screen, in CSS pixels.
 * @param isOutside - Whether the press landed outside the node.
 * @returns The radius in CSS pixels.
 */
export const handleHitRadius = (
  pointerType: string,
  screenSize: { width: number; height: number },
  isOutside: boolean
): number => {
  if (pointerType !== 'touch') return MOUSE_HANDLE_RADIUS
  if (isOutside) return TOUCH_HANDLE_RADIUS
  const quarter = Math.min(screenSize.width, screenSize.height) / 4
  return Math.max(MOUSE_HANDLE_RADIUS, Math.min(TOUCH_HANDLE_RADIUS, quarter))
}
