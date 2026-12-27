import { applyOperations, createDocument, type DesignDocument } from '@designo/core'
import { describe, expect, it } from 'vitest'
import { parentLayerId, steppedLayerId } from './layerStepping.ts'

const PAGE = 'page'
const built = applyOperations(createDocument('file', 'File', PAGE), [
  { kind: 'create', id: 'frame', type: 'frame', parentId: PAGE, properties: {} },
  { kind: 'create', id: 'inner', type: 'rectangle', parentId: 'frame', properties: {} },
  { kind: 'create', id: 'lone', type: 'rectangle', parentId: PAGE, properties: {} }
])
const document: DesignDocument = built.ok ? built.document : createDocument('file', 'File', PAGE)
// The panel lists the top layer first: lone, then frame and what is inside it.

describe('stepping through layers', () => {
  it('starts at the top going forward and at the bottom going back when nothing is selected', () => {
    expect(steppedLayerId(document, undefined, 'next')).toBe('lone')
    expect(steppedLayerId(document, undefined, 'previous')).toBe('inner')
  })

  it('goes down the panel and into groups and frames', () => {
    expect(steppedLayerId(document, 'lone', 'next')).toBe('frame')
    expect(steppedLayerId(document, 'frame', 'next')).toBe('inner')
  })

  it('wraps round at both ends', () => {
    expect(steppedLayerId(document, 'inner', 'next')).toBe('lone')
    expect(steppedLayerId(document, 'lone', 'previous')).toBe('inner')
  })

  it('finds the parent of a nested layer and none for a layer on the page', () => {
    expect(parentLayerId(document, 'inner')).toBe('frame')
    expect(parentLayerId(document, 'lone')).toBeUndefined()
  })
})
