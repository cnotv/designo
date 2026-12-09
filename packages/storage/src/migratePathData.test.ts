import { createDocument } from '@designo/core'
import { describe, expect, it } from 'vitest'
import { parseStoredDocument } from './migrations.ts'

const withoutPathData = (formatVersion: number): Record<string, unknown> => {
  const document = createDocument('file-p', 'Paths', 'page-p')
  const nodes = Object.fromEntries(
    Object.entries(document.nodes).map(([id, node]) => {
      const { pathData: _pathData, ...rest } = node
      return [id, rest]
    })
  )
  return { ...document, nodes, formatVersion }
}

describe('files saved before paths existed', () => {
  it('gives every node empty path data', () => {
    expect(parseStoredDocument(withoutPathData(12))).toEqual(
      createDocument('file-p', 'Paths', 'page-p')
    )
  })

  it('keeps the path data a node already has', () => {
    const document = createDocument('file-p', 'Paths', 'page-p')
    const page = document.nodes['page-p']!
    const drawn = {
      ...document,
      nodes: { ...document.nodes, 'page-p': { ...page, pathData: 'M0 0 L10 10' } },
      formatVersion: 12
    }
    expect(parseStoredDocument(drawn).nodes['page-p']?.pathData).toBe('M0 0 L10 10')
  })
})
