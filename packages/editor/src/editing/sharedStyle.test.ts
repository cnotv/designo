import { applyOperations, createDocument } from '@designo/core'
import { describe, expect, it } from 'vitest'
import { createSharedColourOperations, readSharedStyle } from './sharedStyle.ts'

const started = applyOperations(createDocument('file', 'Test', 'page'), [
  { kind: 'create', id: 'a', type: 'rectangle', parentId: 'page', properties: { fill: '#ff0000' } },
  { kind: 'create', id: 'b', type: 'rectangle', parentId: 'page', properties: { fill: '#ff0000' } },
  {
    kind: 'create',
    id: 'c',
    type: 'rectangle',
    parentId: 'page',
    properties: { fill: '#00ff0080', stroke: '#000000' }
  }
])
if (!started.ok) throw new Error(started.error)
const { document } = started

describe('readSharedStyle', () => {
  it('gives the value every layer holds', () => {
    expect(readSharedStyle(document, ['a', 'b'], 'fill')).toEqual({
      kind: 'same',
      value: '#ff0000'
    })
  })

  it('says mixed when the layers differ, including one with no value', () => {
    expect(readSharedStyle(document, ['a', 'c'], 'fill')).toEqual({ kind: 'mixed' })
    expect(readSharedStyle(document, ['a', 'c'], 'stroke')).toEqual({ kind: 'mixed' })
  })

  it('reads no value as shared when no layer has one', () => {
    expect(readSharedStyle(document, ['a', 'b'], 'stroke')).toEqual({ kind: 'same', value: null })
  })
})

describe('createSharedColourOperations', () => {
  it('sets the colour on each layer, keeping a see-through fill see-through, and skips a gone layer', () => {
    expect(createSharedColourOperations(document, ['a', 'c', 'gone'], 'fill', '#0000ff')).toEqual([
      { kind: 'update', id: 'a', patch: { fill: '#0000ff' } },
      { kind: 'update', id: 'c', patch: { fill: '#0000ff80' } }
    ])
  })

  it('sets a stroke as given', () => {
    expect(createSharedColourOperations(document, ['a'], 'stroke', '#112233')).toEqual([
      { kind: 'update', id: 'a', patch: { stroke: '#112233' } }
    ])
  })
})
