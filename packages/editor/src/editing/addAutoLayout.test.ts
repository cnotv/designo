import {
  applyOperations,
  createDocument,
  invertOperations,
  type DesignDocument
} from '@designo/core'
import { describe, expect, it } from 'vitest'
import { createAutoLayoutOperations } from './addAutoLayout.ts'

const PAGE = 'page'
const built = (properties: { x: number; y: number }[]): DesignDocument => {
  const result = applyOperations(
    createDocument('file', 'File', PAGE),
    properties.map((position, index) => ({
      kind: 'create' as const,
      id: `box-${index}`,
      type: 'rectangle' as const,
      parentId: PAGE,
      properties: { ...position, width: 20, height: 20 }
    }))
  )
  if (!result.ok) throw new Error(result.error)
  return result.document
}
const apply = (document: DesignDocument, ids: string[]): DesignDocument => {
  const { operations } = createAutoLayoutOperations(document, ids, 'frame')
  const result = applyOperations(document, operations)
  if (!result.ok) throw new Error(result.error)
  return result.document
}

describe('Add auto layout', () => {
  it('wraps layers lying side by side in a row that spaces them evenly', () => {
    const document = apply(
      built([
        { x: 0, y: 0 },
        { x: 100, y: 0 }
      ]),
      ['box-0', 'box-1']
    )
    expect(document.nodes.frame).toMatchObject({ layoutMode: 'horizontal', layoutGap: 10 })
    expect(document.nodes['box-1']?.parentId).toBe('frame')
    expect(document.nodes['box-1']?.x).toBe(30)
  })

  it('uses a column for layers stacked up and down', () => {
    const document = apply(
      built([
        { x: 0, y: 0 },
        { x: 0, y: 100 }
      ]),
      ['box-0', 'box-1']
    )
    expect(document.nodes.frame).toMatchObject({ layoutMode: 'vertical' })
  })

  it('starts a layout on a lone frame instead of wrapping it', () => {
    const wrapped = apply(
      built([
        { x: 0, y: 0 },
        { x: 100, y: 0 }
      ]),
      ['box-0', 'box-1']
    )
    const off = applyOperations(wrapped, [
      { kind: 'update', id: 'frame', patch: { layoutMode: 'none' } }
    ])
    if (!off.ok) throw new Error(off.error)
    const { operations } = createAutoLayoutOperations(off.document, ['frame'], 'unused')
    expect(operations).toEqual([
      { kind: 'update', id: 'frame', patch: { layoutMode: 'horizontal', layoutGap: 10 } }
    ])
  })
})

describe('undoing Add auto layout', () => {
  it('puts every layer back where it was', () => {
    const document = built([
      { x: 0, y: 0 },
      { x: 10, y: 30 }
    ])
    const { operations } = createAutoLayoutOperations(document, ['box-0', 'box-1'], 'frame')
    const forward = applyOperations(document, operations)
    if (!forward.ok) throw new Error(forward.error)
    const back = applyOperations(forward.document, invertOperations(document, operations))
    if (!back.ok) throw new Error(back.error)
    expect(back.document.nodes['box-1']).toMatchObject({ x: 10, y: 30, parentId: PAGE })
    expect(back.document.nodes['box-0']).toMatchObject({ x: 0, y: 0, parentId: PAGE })
  })
})
