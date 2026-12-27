import { applyOperations, createDocument } from '@designo/core'
import { describe, expect, it } from 'vitest'
import { createOpacityOperations, opacityForKey } from './opacityKeys.ts'

describe('opacityForKey', () => {
  it.each([
    ['1', 0.1],
    ['5', 0.5],
    ['9', 0.9],
    ['0', 1]
  ])('maps %s to %s', (key, opacity) => {
    expect(opacityForKey(key)).toBe(opacity)
  })

  it.each(['a', 'Enter', '10', ''])('ignores %j', (key) => {
    expect(opacityForKey(key)).toBeUndefined()
  })
})

describe('createOpacityOperations', () => {
  const started = applyOperations(createDocument('file', 'Test', 'page'), [
    { kind: 'create', id: 'a', type: 'rectangle', parentId: 'page', properties: {} },
    { kind: 'create', id: 'b', type: 'rectangle', parentId: 'page', properties: {} }
  ])
  if (!started.ok) throw new Error(started.error)

  it('updates each selected layer and skips one that is gone', () => {
    const operations = createOpacityOperations(started.document, ['a', 'b', 'gone'], 50)
    expect(operations).toEqual([
      { kind: 'update', id: 'a', patch: { opacity: 0.5 } },
      { kind: 'update', id: 'b', patch: { opacity: 0.5 } }
    ])
  })
})
