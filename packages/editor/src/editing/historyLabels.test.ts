import type { DesignOperation } from '@designo/core'
import { describe, expect, it } from 'vitest'
import { describeHistoryEntry } from './historyLabels.ts'

const label = (...forward: DesignOperation[]): string =>
  describeHistoryEntry({ forward, backward: [] })

const create = (id: string): DesignOperation => ({
  kind: 'create',
  id,
  type: 'rectangle',
  parentId: 'page'
})

describe('describeHistoryEntry', () => {
  it('names additions and deletions by how many layers', () => {
    expect(label(create('a'))).toBe('Added a layer')
    expect(label(create('a'), create('b'))).toBe('Added 2 layers')
    expect(label({ kind: 'delete', id: 'a' }, { kind: 'delete', id: 'b' })).toBe('Deleted 2 layers')
  })

  it('tells a move from a resize and a colour change', () => {
    expect(label({ kind: 'update', id: 'a', patch: { x: 1, y: 2 } })).toBe('Moved a layer')
    expect(
      label(
        { kind: 'update', id: 'a', patch: { width: 5, x: 1 } },
        { kind: 'update', id: 'b', patch: { width: 5, x: 1 } }
      )
    ).toBe('Resized 2 layers')
    expect(label({ kind: 'update', id: 'a', patch: { fill: '#fff' } })).toBe(
      'Changed fill of a layer'
    )
  })

  it('falls back to a general phrase', () => {
    expect(label({ kind: 'update', id: 'a', patch: { fill: '#fff', cornerRadius: 3 } })).toBe(
      'Edited a layer'
    )
    expect(label({ kind: 'renameDocument', name: 'x' })).toBe('Edited the design')
  })
})
