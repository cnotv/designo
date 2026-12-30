import { describe, expect, it } from 'vitest'
import { applyOperations, createDocument, type DesignOperation } from './index.ts'
import { canBeMask, getMaskClips, getMaskOf, getMaskedLayers } from './masks.ts'

const build = (operations: DesignOperation[]) => {
  const result = applyOperations(createDocument('file', 'Test', 'page'), operations)
  if (!result.ok) throw new Error(result.error)
  return result.document
}

const document = build([
  {
    kind: 'create',
    id: 'circle',
    type: 'ellipse',
    parentId: 'page',
    properties: { isMask: true, width: 40, height: 40 }
  },
  {
    kind: 'create',
    id: 'photo',
    type: 'rectangle',
    parentId: 'page',
    properties: { maskedBy: 'circle' }
  },
  {
    kind: 'create',
    id: 'plain',
    type: 'rectangle',
    parentId: 'page',
    properties: { maskedBy: 'photo' }
  },
  {
    kind: 'create',
    id: 'frame',
    type: 'frame',
    parentId: 'page',
    properties: { maskedBy: 'circle' }
  },
  { kind: 'create', id: 'inner', type: 'rectangle', parentId: 'frame' }
])

describe('masks', () => {
  it('lets only rectangles and ellipses be masks', () => {
    expect(canBeMask({ type: 'ellipse' })).toBe(true)
    expect(canBeMask({ type: 'rectangle' })).toBe(true)
    expect(canBeMask({ type: 'text' })).toBe(false)
  })

  it('finds the mask of a layer, and none when the named layer is not a mask', () => {
    expect(getMaskOf(document, document.nodes['photo']!)?.id).toBe('circle')
    expect(getMaskOf(document, document.nodes['plain']!)).toBeUndefined()
    expect(getMaskOf(document, { maskedBy: 'gone' })).toBeUndefined()
  })

  it('lets a layer inside a masked frame be cut by the frame mask', () => {
    expect(getMaskClips(document, 'inner').map((mask) => mask.id)).toEqual(['circle'])
    expect(getMaskClips(document, 'circle')).toEqual([])
  })

  it('lists the layers a mask cuts', () => {
    expect(
      getMaskedLayers(document, 'circle')
        .map((layer) => layer.id)
        .toSorted()
    ).toEqual(['frame', 'photo'])
  })
})
