import type { DesignDocument } from '@designo/core'
import { getNodeBounds } from './geometry.ts'
import { measureGaps } from './gaps.ts'
import type { GapMeasure } from './types.ts'

/**
 * Picks the two layers to measure and measures them: the selected layer and the one pointed at
 * while Alt is held, or the two selected layers when measuring is always on.
 * @param document - The document on show.
 * @param selection - The selected node ids.
 * @param hoveredId - The layer the pointer is over, if any.
 * @param isAltHeld - Whether Alt is down.
 * @param isAlways - Whether measuring is on for two selected layers.
 * @returns The measurements in world units, none when there is nothing to measure.
 */
export const getGapMeasures = (
  document: DesignDocument,
  selection: readonly string[],
  hoveredId: string | undefined,
  isAltHeld: boolean,
  isAlways: boolean
): GapMeasure[] => {
  const [first, second] = selection
  const pair =
    selection.length === 1 && isAltHeld && hoveredId !== undefined && hoveredId !== first
      ? [first, hoveredId]
      : selection.length === 2 && isAlways
        ? [first, second]
        : []
  const [one, other] = pair.map((id) => (id === undefined ? undefined : document.nodes[id]))
  return one && other ? measureGaps(getNodeBounds(one), getNodeBounds(other)) : []
}
