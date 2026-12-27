import { applyOperations, createDocument, type DesignOperation } from '@designo/core'
import { describe, expect, it } from 'vitest'
import { copyStyle, createPasteStyleOperations } from './styleClipboard.ts'

const create = (id: string, properties: object): DesignOperation => ({
  kind: 'create',
  id,
  type: 'rectangle',
  parentId: 'page',
  properties: { width: 40, height: 40, ...properties }
})

const built = applyOperations(createDocument('file', 'Test', 'page'), [
  create('source', {
    fill: '#2d6a4f',
    stroke: '#111111',
    strokeWidth: 3,
    cornerRadius: 12,
    opacity: 0.5,
    shadow: { x: 0, y: 4, blur: 8, color: '#00000040' }
  }),
  create('target', { fill: '#f4a261', width: 90 }),
  create('other', { fill: '#ffffff' })
])
if (!built.ok) throw new Error(built.error)
const document = built.document

describe('copyStyle', () => {
  it('takes the look of a layer and leaves out its place and size', () => {
    const style = copyStyle(document, 'source')
    expect(style).toMatchObject({
      fill: '#2d6a4f',
      stroke: '#111111',
      strokeWidth: 3,
      opacity: 0.5
    })
    expect(style).not.toHaveProperty('width')
    expect(style).not.toHaveProperty('x')
  })

  it('finds nothing to copy from a layer that is gone', () => {
    expect(copyStyle(document, 'gone')).toBeUndefined()
  })
})

describe('createPasteStyleOperations', () => {
  it('sets the copied look on each layer and keeps its size', () => {
    const style = copyStyle(document, 'source')
    if (!style) throw new Error('no style')
    const operations = createPasteStyleOperations(document, ['target', 'other'], style)
    const result = applyOperations(document, operations)
    if (!result.ok) throw new Error(result.error)
    expect(result.document.nodes.target).toMatchObject({
      fill: '#2d6a4f',
      cornerRadius: 12,
      width: 90
    })
    expect(result.document.nodes.other).toMatchObject({ fill: '#2d6a4f', strokeWidth: 3 })
  })

  it('skips layers that no longer exist', () => {
    const style = copyStyle(document, 'source')
    if (!style) throw new Error('no style')
    expect(createPasteStyleOperations(document, ['gone'], style)).toEqual([])
  })
})
