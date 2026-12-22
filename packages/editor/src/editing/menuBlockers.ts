// Why a context menu entry would do nothing on the current selection, in a few words.
import { getBooleanOperations, type BooleanOperation, type DesignDocument } from '@designo/core'
import { createDetachOperations } from './components.ts'
import { createGroupOperations, createUngroupOperations } from './grouping.ts'
import { createLayerOrderOperations } from './stacking.ts'
import type { LayerOrderMode } from './types.ts'

const PROBE_ID = 'probe'
const NOT_AN_INSTANCE = 'Pick an instance'

const when = (isBlocked: boolean, reason: string): string | undefined =>
  isBlocked ? reason : undefined

/**
 * Finds the entries that would change nothing, by asking the code that runs them.
 * @param document - The shown document.
 * @param selection - The selected node ids.
 * @returns The reason by entry label; an entry that can run has none.
 */
export const getMenuBlockers = (
  document: DesignDocument,
  selection: readonly string[]
): Partial<Record<string, string>> => {
  const nodes = selection.flatMap((id) => document.nodes[id] ?? [])
  const [only, second] = nodes
  const combine = (operation: BooleanOperation): string | undefined =>
    when(
      getBooleanOperations(document, selection, operation, PROBE_ID).length === 0,
      'Needs two shapes'
    )
  const order = (mode: LayerOrderMode, reason: string): string | undefined =>
    when(createLayerOrderOperations(document, selection, mode).length === 0, reason)
  const noInstance = when(
    createDetachOperations(document, selection).operations.length === 0,
    NOT_AN_INSTANCE
  )
  return {
    Group: when(
      createGroupOperations(document, selection, PROBE_ID).operations.length === 0,
      'Pick layers in one frame'
    ),
    Ungroup: when(createUngroupOperations(document, selection).operations.length === 0, 'No group'),
    Union: combine('union'),
    Subtract: combine('subtract'),
    Intersect: combine('intersect'),
    Exclude: combine('exclude'),
    'New instance': when(Boolean(second) || !only?.isComponent, 'Pick a component'),
    'Go to component': when(Boolean(second) || only?.sourceId === undefined, NOT_AN_INSTANCE),
    'Reset overrides': when(!nodes.some((node) => node.sourceId !== undefined), NOT_AN_INSTANCE),
    'Detach instance': noInstance,
    'Bring forward': order('forward', 'Already in front'),
    'Send backward': order('backward', 'Already at the back'),
    'Bring to front': order('front', 'Already in front'),
    'Send to back': order('back', 'Already at the back')
  }
}
