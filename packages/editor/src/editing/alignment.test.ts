import { applyOperations, createDocument, type DesignOperation } from '@designo/core'
import { describe, expect, it } from 'vitest'
import { canAlign, createAlignOperations, createDistributeOperations } from './alignment.ts'

const create = (
  id: string,
  parentId: string,
  type: 'frame' | 'rectangle',
  box: { x: number; y: number; width: number; height: number }
): DesignOperation => ({ kind: 'create', id, type, parentId, properties: box })

const built = applyOperations(createDocument('file', 'Test', 'page'), [
  create('frame', 'page', 'frame', { x: 0, y: 0, width: 200, height: 100 }),
  create('small', 'frame', 'rectangle', { x: 10, y: 10, width: 20, height: 20 }),
  create('wide', 'frame', 'rectangle', { x: 100, y: 50, width: 60, height: 20 }),
  create('loose', 'page', 'rectangle', { x: 300, y: 300, width: 20, height: 20 })
])
if (!built.ok) throw new Error(built.error)
const { document } = built

const aligned = (ids: string[], kind: 'left' | 'centerX', relativeTo: 'frame' | 'selection') => {
  const result = applyOperations(document, createAlignOperations(document, ids, kind, relativeTo))
  if (!result.ok) throw new Error(result.error)
  return result.document.nodes
}

describe('align relative to the frame', () => {
  it('moves each selected layer to the middle of the frame that holds it', () => {
    const nodes = aligned(['small', 'wide'], 'centerX', 'frame')
    expect(nodes.small?.x).toBe(90)
    expect(nodes.wide?.x).toBe(70)
  })

  it('works for one layer and has nothing to align a layer outside any frame to', () => {
    expect(aligned(['small'], 'left', 'frame').small?.x).toBe(0)
    expect(createAlignOperations(document, ['loose'], 'left', 'frame')).toEqual([])
    expect(canAlign(document, ['loose'], 'frame')).toBe(false)
    expect(canAlign(document, ['small'], 'frame')).toBe(true)
  })
})

describe('align relative to the selection', () => {
  it('moves the layers to each other, whatever frame holds them', () => {
    const nodes = aligned(['small', 'wide'], 'left', 'selection')
    expect(nodes.small?.x).toBe(10)
    expect(nodes.wide?.x).toBe(10)
  })

  it('needs two layers', () => {
    expect(createAlignOperations(document, ['small'], 'left', 'selection')).toEqual([])
    expect(canAlign(document, ['small'], 'selection')).toBe(false)
    expect(canAlign(document, ['small', 'loose'], 'selection')).toBe(true)
  })
})

describe('set the gap between layers', () => {
  const row = applyOperations(createDocument('file', 'Test', 'page'), [
    create('a', 'page', 'rectangle', { x: 0, y: 0, width: 20, height: 20 }),
    create('b', 'page', 'rectangle', { x: 30, y: 0, width: 20, height: 20 }),
    create('c', 'page', 'rectangle', { x: 200, y: 0, width: 20, height: 20 })
  ])
  if (!row.ok) throw new Error(row.error)

  it('keeps the first layer and leaves exactly that gap before each next one', () => {
    const operations = createDistributeOperations(row.document, ['a', 'b', 'c'], 'horizontal', 8)
    const result = applyOperations(row.document, operations)
    if (!result.ok) throw new Error(result.error)
    expect([
      result.document.nodes.a?.x,
      result.document.nodes.b?.x,
      result.document.nodes.c?.x
    ]).toEqual([0, 28, 56])
  })

  it('does nothing for fewer than three layers', () => {
    expect(createDistributeOperations(row.document, ['a', 'b'], 'horizontal', 8)).toEqual([])
  })
})
