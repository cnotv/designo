import { describe, expect, it } from 'vitest'
import { createDefaultFillLayer, expandFills } from './fills.ts'
import { applyOperations, createDocument, type DesignNode, type DesignNodePatch } from './index.ts'

const createNode = (
  type: 'rectangle' | 'ellipse' | 'frame',
  properties: DesignNodePatch & { id: string }
): DesignNode => {
  const { id, ...rest } = properties
  const result = applyOperations(createDocument('file', 'Test', 'page'), [
    { kind: 'create', id, type, parentId: 'page', properties: rest }
  ])
  const node = result.ok ? result.document.nodes[id] : undefined
  if (!node) throw new Error('could not create the node')
  return node
}

describe('expandFills', () => {
  const layer = createDefaultFillLayer()

  it('leaves a layer with one fill as it is', () => {
    const node = createNode('rectangle', { id: 'a' })
    expect(expandFills(node)).toEqual([node])
  })

  it('draws the layer, each extra fill, then the stroke on its own', () => {
    const node = createNode('rectangle', {
      id: 'a',
      fill: '#ff0000',
      stroke: '#000000',
      strokeWidth: 2,
      opacity: 0.8,
      extraFills: [layer, { ...layer, fill: null, opacity: 0.25 }]
    })
    const pieces = expandFills(node)
    expect(pieces.map((piece) => piece.id)).toEqual(['a', 'a~fill-0', 'a~fill-1', 'a~stroke'])
    expect(pieces[0]).toMatchObject({ fill: '#ff0000', stroke: null })
    expect(pieces[1]).toMatchObject({ fill: '#808080', stroke: null, opacity: 0.4 })
    expect(pieces[2]?.opacity).toBeCloseTo(0.2)
    expect(pieces[3]).toMatchObject({ fill: null, gradient: null, stroke: '#000000' })
    pieces.forEach((piece) => expect(piece.extraFills).toBeUndefined())
  })

  it('adds no stroke piece when there is no stroke', () => {
    const node = createNode('ellipse', { id: 'a', extraFills: [layer] })
    expect(expandFills(node)).toHaveLength(2)
  })

  it('ignores extra fills on a frame', () => {
    const node = createNode('frame', { id: 'a', extraFills: [layer] })
    expect(expandFills(node)).toEqual([node])
  })
})
