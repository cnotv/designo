import { applyOperations, createDocument, type DesignDocument } from '@designo/core'
import { describe, expect, it } from 'vitest'
import { getGapMeasures } from './gapTarget.ts'

const rectangle = (id: string, x: number) =>
  ({
    kind: 'create',
    id,
    type: 'rectangle',
    parentId: 'page',
    properties: { x, y: 0, width: 50, height: 50 }
  }) as const

const result = applyOperations(createDocument('doc', 'Doc', 'page'), [
  rectangle('a', 0),
  rectangle('b', 100),
  rectangle('c', 300)
])
const document: DesignDocument = result.ok ? result.document : createDocument('doc', 'Doc', 'page')

describe('getGapMeasures', () => {
  it('measures the selected layer to the one pointed at while Alt is held', () => {
    expect(getGapMeasures(document, ['a'], 'b', true, false)[0]?.distance).toBe(50)
  })

  it('measures nothing without Alt, or when pointing at the selected layer or at nothing', () => {
    expect(getGapMeasures(document, ['a'], 'b', false, false)).toEqual([])
    expect(getGapMeasures(document, ['a'], 'a', true, false)).toEqual([])
    expect(getGapMeasures(document, ['a'], undefined, true, false)).toEqual([])
  })

  it('measures two selected layers only when measuring is always on', () => {
    expect(getGapMeasures(document, ['a', 'c'], undefined, false, true)[0]?.distance).toBe(250)
    expect(getGapMeasures(document, ['a', 'c'], undefined, false, false)).toEqual([])
  })
})
