import { getSubtreeIds, type DesignDocument } from '@designo/core'

/** How much of itself a layer outside the isolated one still shows. */
export const DIMMED_OPACITY = 0.15

/**
 * Prepares how opaque each layer is drawn while another is isolated. Nothing in the file changes:
 * the canvas only draws the rest faintly.
 * @param document - The document.
 * @param isolatedId - The isolated layer, if any.
 * @returns A function from a layer id to its opacity: its own inside the isolated layer or with no
 * isolation, and a fraction of it everywhere else.
 */
export const createIsolationOpacity = (
  document: DesignDocument,
  isolatedId: string | undefined
): ((nodeId: string) => number) => {
  const own = (nodeId: string): number => document.nodes[nodeId]?.opacity ?? 1
  if (isolatedId === undefined || !document.nodes[isolatedId]) return own
  const inside = new Set(getSubtreeIds(document, isolatedId))
  return (nodeId) => (inside.has(nodeId) ? own(nodeId) : own(nodeId) * DIMMED_OPACITY)
}
