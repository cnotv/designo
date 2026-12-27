import type { StrokePosition } from '@designo/core'

export const STROKE_POSITION_OPTIONS: readonly { value: StrokePosition; label: string }[] = [
  { value: 'inside', label: 'Inside' },
  { value: 'centre', label: 'Centre' },
  { value: 'outside', label: 'Outside' }
]

/** A dash and a gap that read clearly on a stroke of a few pixels. */
export const DEFAULT_STROKE_DASH = [8, 4] as const

/**
 * Reads what a control sent as a stroke position.
 * @param raw - What the control sent.
 * @returns The position, or undefined for anything else, including a deselect.
 */
export const readStrokePosition = (raw: unknown): StrokePosition | undefined =>
  STROKE_POSITION_OPTIONS.find((option) => option.value === raw)?.value
