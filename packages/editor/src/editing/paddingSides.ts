import { getLayoutPadding, type DesignNode, type DesignNodePatch } from '@designo/core'

export const PADDING_SIDES = [
  { label: 'Top', short: 'T' },
  { label: 'Right', short: 'R' },
  { label: 'Bottom', short: 'B' },
  { label: 'Left', short: 'L' }
] as const

/**
 * Lists a frame's padding in the order the fields show it.
 * @param node - The frame.
 * @returns Top, right, bottom and left.
 */
export const readPaddingSides = (
  node: Pick<DesignNode, 'layoutPadding' | 'layoutPaddings'>
): [number, number, number, number] => {
  const { top, right, bottom, left } = getLayoutPadding(node)
  return [top, right, bottom, left]
}

/**
 * Builds the update that sets the padding of one side. When the four sides end up equal they go
 * back to the single padding, so the value a variable may drive and the four never disagree.
 * @param node - The frame.
 * @param index - Which side: 0 top, 1 right, 2 bottom, 3 left.
 * @param value - The new padding, 0 or more.
 * @returns The patch.
 */
export const withPaddingSide = (
  node: Pick<DesignNode, 'layoutPadding' | 'layoutPaddings'>,
  index: number,
  value: number
): DesignNodePatch => {
  const [top, right, bottom, left] = readPaddingSides(node).map((side, at) =>
    at === index ? Math.max(0, value) : side
  )
  if (top === right && right === bottom && bottom === left)
    return { layoutPadding: top ?? 0, layoutPaddings: null }
  return { layoutPaddings: [top ?? 0, right ?? 0, bottom ?? 0, left ?? 0] }
}
