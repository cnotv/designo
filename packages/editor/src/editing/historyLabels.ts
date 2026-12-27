import type { DesignOperation } from '@designo/core'
import type { HistoryEntry } from './types.ts'

const MOVE_KEYS = new Set(['x', 'y'])
const RESIZE_KEYS = new Set(['x', 'y', 'width', 'height'])

const layersPhrase = (count: number): string => (count === 1 ? 'a layer' : `${count} layers`)

const countOf = (operations: readonly DesignOperation[], kind: DesignOperation['kind']): number =>
  operations.filter((operation) => operation.kind === kind).length

const changedKeys = (operations: readonly DesignOperation[]): string[] =>
  operations.flatMap((operation) =>
    operation.kind === 'update' ? Object.keys(operation.patch) : []
  )

const describeUpdates = (operations: readonly DesignOperation[]): string => {
  const keys = changedKeys(operations)
  const layers = new Set(
    operations.flatMap((operation) => ('id' in operation ? [operation.id] : []))
  )
  const subject = layersPhrase(layers.size)
  if (keys.every((key) => MOVE_KEYS.has(key))) return `Moved ${subject}`
  if (keys.every((key) => RESIZE_KEYS.has(key))) return `Resized ${subject}`
  const named = ['fill', 'stroke', 'opacity', 'name'].filter((key) => keys.includes(key))
  const [only] = named
  return named.length === 1 && keys.every((key) => key === only)
    ? `Changed ${only === 'name' ? 'name' : only} of ${subject}`
    : `Edited ${subject}`
}

/**
 * Names one undo step for the history list, from what its operations did.
 * @param entry - The step.
 * @returns A short phrase such as "Moved 2 layers" or "Deleted a layer".
 */
export const describeHistoryEntry = (entry: HistoryEntry): string => {
  const { forward } = entry
  const created = countOf(forward, 'create') + countOf(forward, 'createInstance')
  const deleted = countOf(forward, 'delete')
  if (created > 0 && deleted === 0) return `Added ${layersPhrase(created)}`
  if (deleted > 0 && created === 0) return `Deleted ${layersPhrase(deleted)}`
  if (forward.every((operation) => operation.kind === 'update')) return describeUpdates(forward)
  if (forward.every((operation) => operation.kind === 'move')) {
    return `Moved ${layersPhrase(forward.length)} in the layer order`
  }
  return 'Edited the design'
}
