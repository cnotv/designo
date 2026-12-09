import type { MigrationStep, RawDocument } from './types.ts'

const isRawObject = (value: unknown): value is RawDocument =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

/**
 * Version 12 to 13: `pathData` became required on every node with no upgrade step, so files saved
 * before paths existed failed validation and vanished from the file list. A node without it gets
 * the empty path every new node starts with.
 * @param raw - A raw version 12 document.
 * @returns The document with the property added; the pipeline sets formatVersion.
 */
export const migratePathData: MigrationStep = (raw) => {
  const { nodes } = raw
  if (!isRawObject(nodes)) return raw
  return {
    ...raw,
    nodes: Object.fromEntries(
      Object.entries(nodes).map(([nodeId, node]) => [
        nodeId,
        isRawObject(node) ? { pathData: '', ...node } : node
      ])
    )
  }
}
