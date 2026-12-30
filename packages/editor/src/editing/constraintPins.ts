import {
  DEFAULT_HORIZONTAL_CONSTRAINT,
  DEFAULT_VERTICAL_CONSTRAINT,
  type DesignNode,
  type DesignNodePatch,
  type HorizontalConstraint,
  type VerticalConstraint
} from '@designo/core'

export type ConstraintAxis = 'horizontal' | 'vertical'

/** Whether a layer is pinned to the start edge (left or top) and to the end edge (right or bottom). */
export interface Pins {
  start: boolean
  end: boolean
}

interface AxisChoices {
  startOnly: string
  endOnly: string
  both: string
}

const CHOICES: Record<ConstraintAxis, AxisChoices> = {
  horizontal: { startOnly: 'left', endOnly: 'right', both: 'left-right' },
  vertical: { startOnly: 'top', endOnly: 'bottom', both: 'top-bottom' }
}

export const HORIZONTAL_CONSTRAINT_OPTIONS: readonly {
  value: HorizontalConstraint
  label: string
}[] = [
  { value: 'left', label: 'Left' },
  { value: 'right', label: 'Right' },
  { value: 'left-right', label: 'Left and right' },
  { value: 'center', label: 'Center' },
  { value: 'scale', label: 'Scale' }
]

export const VERTICAL_CONSTRAINT_OPTIONS: readonly { value: VerticalConstraint; label: string }[] =
  [
    { value: 'top', label: 'Top' },
    { value: 'bottom', label: 'Bottom' },
    { value: 'top-bottom', label: 'Top and bottom' },
    { value: 'center', label: 'Center' },
    { value: 'scale', label: 'Scale' }
  ]

/**
 * Reads a layer's constraint on one axis, with the default when none is set.
 * @param node - The layer.
 * @param axis - Which axis.
 * @returns The constraint's value.
 */
export const readConstraint = (node: DesignNode, axis: ConstraintAxis): string =>
  axis === 'horizontal'
    ? (node.constraintHorizontal ?? DEFAULT_HORIZONTAL_CONSTRAINT)
    : (node.constraintVertical ?? DEFAULT_VERTICAL_CONSTRAINT)

/**
 * Tells which edges a constraint holds, for the pin box to draw.
 * @param axis - Which axis.
 * @param constraint - The constraint's value.
 * @returns The pinned edges; neither for centre and scale, which hold no edge.
 */
export const readPins = (axis: ConstraintAxis, constraint: string): Pins => {
  const { startOnly, endOnly, both } = CHOICES[axis]
  return {
    start: constraint === startOnly || constraint === both,
    end: constraint === endOnly || constraint === both
  }
}

/**
 * Finds the constraint that holds the given edges. Holding none keeps the layer centred.
 * @param axis - Which axis.
 * @param pins - The edges to hold.
 * @returns The constraint's value.
 */
export const constraintFromPins = (axis: ConstraintAxis, pins: Pins): string => {
  const { startOnly, endOnly, both } = CHOICES[axis]
  if (pins.start && pins.end) return both
  if (pins.start) return startOnly
  return pins.end ? endOnly : 'center'
}

/**
 * Tells what clicking an edge of the pin box does: pins it if it was free, frees it if it was held.
 * @param axis - Which axis.
 * @param constraint - The constraint's value before the click.
 * @param edge - The edge that was clicked.
 * @returns The constraint's value after the click.
 */
export const togglePin = (axis: ConstraintAxis, constraint: string, edge: keyof Pins): string => {
  const pins = readPins(axis, constraint)
  return constraintFromPins(axis, { ...pins, [edge]: !pins[edge] })
}

/**
 * Tells whether a layer's constraints take effect: its frame places it by position, not by a layout.
 * @param node - The layer.
 * @param parent - The node it sits in.
 * @returns True for a layer in a frame that has no auto layout and is not a repeat.
 */
export const hasConstraints = (node: DesignNode, parent: DesignNode | undefined): boolean =>
  parent?.type === 'frame' && parent.layoutMode === 'none' && parent.repeatOf === undefined

/**
 * Builds the update that sets a layer's constraint on one axis.
 * @param axis - Which axis.
 * @param value - The constraint's value; one the axis does not have changes nothing.
 * @returns The patch, empty when the value is not one of the axis's constraints.
 */
export const constraintPatch = (axis: ConstraintAxis, value: string): DesignNodePatch => {
  if (axis === 'horizontal') {
    const option = HORIZONTAL_CONSTRAINT_OPTIONS.find((entry) => entry.value === value)
    return option ? { constraintHorizontal: option.value } : {}
  }
  const option = VERTICAL_CONSTRAINT_OPTIONS.find((entry) => entry.value === value)
  return option ? { constraintVertical: option.value } : {}
}
