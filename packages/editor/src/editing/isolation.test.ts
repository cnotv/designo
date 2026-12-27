import { applyOperations, createDocument, type DesignOperation } from '@designo/core'
import { describe, expect, it } from 'vitest'
import { DIMMED_OPACITY, createIsolationOpacity } from './isolation.ts'

const create = (
  id: string,
  parentId: string,
  type: 'group' | 'rectangle',
  opacity = 1
): DesignOperation => ({
  kind: 'create',
  id,
  type,
  parentId,
  properties: { x: 0, y: 0, width: 10, height: 10, opacity }
})

const built = applyOperations(createDocument('file', 'Test', 'page'), [
  create('group', 'page', 'group'),
  create('inside', 'group', 'rectangle', 0.8),
  create('outside', 'page', 'rectangle', 0.5)
])
if (!built.ok) throw new Error(built.error)
const { document } = built

describe('createIsolationOpacity', () => {
  it('leaves everything as it is when nothing is isolated or the layer is gone', () => {
    expect(createIsolationOpacity(document, undefined)('outside')).toBe(0.5)
    expect(createIsolationOpacity(document, 'gone')('outside')).toBe(0.5)
  })

  it('keeps the isolated layer and what is inside it as they are', () => {
    expect(createIsolationOpacity(document, 'group')('group')).toBe(1)
    expect(createIsolationOpacity(document, 'group')('inside')).toBe(0.8)
  })

  it('dims every other layer, keeping its own opacity in proportion', () => {
    expect(createIsolationOpacity(document, 'group')('outside')).toBeCloseTo(0.5 * DIMMED_OPACITY)
    expect(createIsolationOpacity(document, 'group')('page')).toBeCloseTo(DIMMED_OPACITY)
  })
})
