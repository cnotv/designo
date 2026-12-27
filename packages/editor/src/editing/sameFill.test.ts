import { applyOperations, createDocument, type DesignOperation } from '@designo/core'
import { describe, expect, it } from 'vitest'
import { findSameFillIds } from './sameFill.ts'

const box = (id: string, fill: string, extra: object = {}): DesignOperation => ({
  kind: 'create',
  id,
  type: 'rectangle',
  parentId: 'page',
  properties: { fill, ...extra }
})

const built = applyOperations(createDocument('file', 'Test', 'page'), [
  box('a', '#2D6A4F'),
  box('b', '#2d6a4f'),
  box('c', '#f4a261'),
  box('hidden', '#2d6a4f', { visible: false }),
  box('painted', '#2d6a4f', {
    gradient: {
      kind: 'linear',
      angle: 0,
      stops: [
        { offset: 0, color: '#2d6a4f' },
        { offset: 1, color: '#000000' }
      ]
    }
  }),
  { kind: 'createPage', id: 'other' },
  {
    kind: 'create',
    id: 'elsewhere',
    type: 'rectangle',
    parentId: 'other',
    properties: { fill: '#2d6a4f' }
  }
])
if (!built.ok) throw new Error(built.error)
const document = built.document

describe('findSameFillIds', () => {
  it('lists the layer first, then each match on its page, ignoring letter case', () => {
    expect(findSameFillIds(document, 'b')).toEqual(['b', 'a'])
  })

  it('leaves out hidden layers, gradients and other pages', () => {
    expect(findSameFillIds(document, 'a')).not.toContain('hidden')
    expect(findSameFillIds(document, 'a')).not.toContain('painted')
    expect(findSameFillIds(document, 'a')).not.toContain('elsewhere')
  })

  it('finds only itself when the colour is unique', () => {
    expect(findSameFillIds(document, 'c')).toEqual(['c'])
  })

  it('finds nothing for a layer with a gradient or an unknown id', () => {
    expect(findSameFillIds(document, 'painted')).toEqual([])
    expect(findSameFillIds(document, 'gone')).toEqual([])
  })
})
