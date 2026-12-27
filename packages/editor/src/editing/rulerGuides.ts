import type { Bounds, RulerGuides, RulerTick } from './types.ts'

type Axis = 'x' | 'y'

const MIN_TICK_GAP_PX = 50
const TICK_STEPS = [1, 2, 5]
const FAR = 10_000_000

/**
 * Adds a guide, rounded to a whole unit; the same position twice is one guide.
 * @param guides - The guides.
 * @param axis - x for a vertical line, y for a horizontal one.
 * @param position - Where, in world units.
 * @returns The new guides.
 */
export const addGuide = (guides: RulerGuides, axis: Axis, position: number): RulerGuides => {
  const rounded = Math.round(position)
  return guides[axis].includes(rounded)
    ? guides
    : { ...guides, [axis]: [...guides[axis], rounded].toSorted((a, b) => a - b) }
}

/**
 * Removes a guide.
 * @param guides - The guides.
 * @param axis - Its axis.
 * @param position - Its position.
 * @returns The new guides.
 */
export const removeGuide = (guides: RulerGuides, axis: Axis, position: number): RulerGuides => ({
  ...guides,
  [axis]: guides[axis].filter((existing) => existing !== position)
})

/**
 * Moves a guide.
 * @param guides - The guides.
 * @param axis - Its axis.
 * @param from - Where it was.
 * @param to - Where it goes.
 * @returns The new guides.
 */
export const moveGuide = (guides: RulerGuides, axis: Axis, from: number, to: number): RulerGuides =>
  addGuide(removeGuide(guides, axis, from), axis, to)

/**
 * Turns guides into boxes with no width or no height and a huge length, which the snapping treats
 * like any layer's edge.
 * @param guides - The guides.
 * @returns One box for each.
 */
export const getGuideBoxes = (guides: RulerGuides): Bounds[] => [
  ...guides.x.map((x) => ({ x, y: -FAR, width: 0, height: 2 * FAR })),
  ...guides.y.map((y) => ({ x: -FAR, y, width: 2 * FAR, height: 0 }))
]

const pickStep = (scale: number): number => {
  const magnitudes = Array.from({ length: 12 }, (_, power) => 10 ** power)
  return (
    magnitudes
      .flatMap((magnitude) => TICK_STEPS.map((step) => step * magnitude))
      .find((step) => step * scale >= MIN_TICK_GAP_PX) ?? 1
  )
}

/**
 * Lists the marks of a ruler along one axis: round world values at least 50 px apart.
 * @param offset - Where world 0 falls on screen, in CSS pixels.
 * @param scale - The zoom.
 * @param length - The ruler's length in CSS pixels.
 * @returns The marks in the view.
 */
export const getRulerTicks = (offset: number, scale: number, length: number): RulerTick[] => {
  const step = pickStep(scale)
  const first = Math.ceil(-offset / scale / step)
  const last = Math.floor((length - offset) / scale / step)
  return Array.from({ length: Math.max(0, last - first + 1) }, (_, index) => {
    const value = (first + index) * step
    return { position: value * scale + offset, value }
  })
}
