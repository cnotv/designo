import type { DesignNode } from './types.ts'

/** The radius of each corner, clockwise from the top left: top left, top right, bottom right, bottom left. */
export type CornerRadii = readonly [number, number, number, number]

const LEFT_TOP = 0
const RIGHT_TOP = 1
const RIGHT_BOTTOM = 2
const LEFT_BOTTOM = 3

/**
 * Reads the radius of each corner of a box, each cut down to what fits, as Canvas 2D does.
 * @param node - A node with a box, and a `cornerRadius` that every corner shares unless `cornerRadii` is set.
 * @returns The four radii, none below zero or past half the box's shorter side.
 */
export const getCornerRadii = (
  node: Pick<DesignNode, 'width' | 'height' | 'cornerRadius' | 'cornerRadii'>
): CornerRadii => {
  const limit = Math.min(node.width, node.height) / 2
  const [first, second, third, fourth] = node.cornerRadii ?? [
    node.cornerRadius,
    node.cornerRadius,
    node.cornerRadius,
    node.cornerRadius
  ]
  const fit = (radius: number): number => Math.min(Math.max(radius, 0), limit)
  return [fit(first), fit(second), fit(third), fit(fourth)]
}

/**
 * Tells whether a box has one radius for every corner.
 * @param radii - The four radii.
 * @returns True when they are all the same.
 */
export const hasUniformCorners = (radii: CornerRadii): boolean =>
  radii.every((radius) => radius === radii[LEFT_TOP])

/**
 * Writes a rounded box as SVG path data, for corners that differ and so cannot be a `rect`.
 * @param box - The box's position and size.
 * @param radii - The four radii, as `getCornerRadii` gives them.
 * @returns Path data, starting after the top left corner and going clockwise.
 */
export const getRoundedBoxPath = (
  box: { x: number; y: number; width: number; height: number },
  radii: CornerRadii
): string => {
  const { x, y, width, height } = box
  const [topLeft, topRight, bottomRight, bottomLeft] = [
    radii[LEFT_TOP],
    radii[RIGHT_TOP],
    radii[RIGHT_BOTTOM],
    radii[LEFT_BOTTOM]
  ]
  const arc = (radius: number, toX: number, toY: number): string =>
    radius > 0 ? `A${radius} ${radius} 0 0 1 ${toX} ${toY}` : ''
  return [
    `M${x + topLeft} ${y}`,
    `H${x + width - topRight}`,
    arc(topRight, x + width, y + topRight),
    `V${y + height - bottomRight}`,
    arc(bottomRight, x + width - bottomRight, y + height),
    `H${x + bottomLeft}`,
    arc(bottomLeft, x, y + height - bottomLeft),
    `V${y + topLeft}`,
    arc(topLeft, x + topLeft, y),
    'Z'
  ].join('')
}
