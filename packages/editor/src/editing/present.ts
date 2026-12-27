const MIN_SWIPE_DISTANCE = 50

/**
 * Moves to the next or previous frame of a presentation, stopping at the ends.
 * @param index - The frame on show.
 * @param count - How many frames there are.
 * @param direction - 1 for the next frame, -1 for the previous.
 * @returns The new index.
 */
export const stepFrame = (index: number, count: number, direction: 1 | -1): number =>
  Math.max(0, Math.min(count - 1, index + direction))

/**
 * Reads a finger drag as a swipe: a long, mostly sideways one.
 * @param deltaX - How far the finger moved sideways.
 * @param deltaY - How far it moved up or down.
 * @returns 1 for the next frame (a drag to the left), -1 for the previous, 0 for no swipe.
 */
export const swipeDirection = (deltaX: number, deltaY: number): 1 | -1 | 0 => {
  if (Math.abs(deltaX) < MIN_SWIPE_DISTANCE || Math.abs(deltaY) > Math.abs(deltaX)) return 0
  return deltaX < 0 ? 1 : -1
}
