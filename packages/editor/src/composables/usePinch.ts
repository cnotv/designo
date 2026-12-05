import { pinchViewport } from '../editing/touch.ts'
import type { Point, Viewport } from '../editing/types.ts'
import type { Pinch, PinchGesture } from './types.ts'

/**
 * Finds where a pointer event landed on the element listening for it.
 * @param event - The event.
 * @returns The point in the element's CSS pixels.
 */
export const pointerOnCanvas = (event: MouseEvent): Point => {
  const box = (event.currentTarget as HTMLElement).getBoundingClientRect()
  return { x: event.clientX - box.left, y: event.clientY - box.top }
}

/**
 * Pans and zooms a view with two fingers. Each handler returns true when the event belongs to a
 * two finger gesture, which lasts until every finger is lifted, so the caller ignores it.
 * @param readViewport - The current view.
 * @param writeViewport - Applies a new view.
 * @returns The handlers for pointer down, move, and up or cancel.
 */
export const usePinch = (
  readViewport: () => Viewport,
  writeViewport: (viewport: Viewport) => void
): Pinch => {
  let fingers: ReadonlyMap<number, Point> = new Map()
  let gesture: PinchGesture | undefined

  const place = (event: PointerEvent): void => {
    fingers = new Map([...fingers, [event.pointerId, pointerOnCanvas(event)]])
  }

  return {
    down: (event) => {
      if (event.pointerType !== 'touch') return false
      place(event)
      const [first, second] = [...fingers]
      if (!gesture && first && second) {
        gesture = {
          viewport: readViewport(),
          ids: [first[0], second[0]],
          points: [first[1], second[1]]
        }
      }
      return gesture !== undefined
    },
    move: (event) => {
      if (!fingers.has(event.pointerId)) return false
      place(event)
      if (!gesture) return false
      const first = fingers.get(gesture.ids[0])
      const second = fingers.get(gesture.ids[1])
      if (first && second) {
        writeViewport(pinchViewport(gesture.viewport, gesture.points, [first, second]))
      }
      return true
    },
    up: (event) => {
      if (!fingers.has(event.pointerId)) return false
      const wasGesture = gesture !== undefined
      fingers = new Map([...fingers].filter(([id]) => id !== event.pointerId))
      if (fingers.size === 0) gesture = undefined
      return wasGesture
    }
  }
}
