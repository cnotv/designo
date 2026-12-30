import { applyOperations, createDocument, type DesignOperation } from '@designo/core'
import { describe, expect, it } from 'vitest'
import { createReleaseMaskOperations, createUseAsMaskOperations } from './masks.ts'

const build = (operations: DesignOperation[]) => {
  const result = applyOperations(createDocument('file', 'Test', 'page'), operations)
  if (!result.ok) throw new Error(result.error)
  return result.document
}

const layers = build([
  { kind: 'create', id: 'card', type: 'rectangle', parentId: 'page' },
  { kind: 'create', id: 'photo', type: 'image', parentId: 'page' },
  { kind: 'create', id: 'circle', type: 'ellipse', parentId: 'page' },
  { kind: 'create', id: 'label', type: 'text', parentId: 'page' }
])

const run = (document: ReturnType<typeof build>, operations: DesignOperation[]) => {
  const result = applyOperations(document, operations)
  if (!result.ok) throw new Error(result.error)
  return result.document
}

describe('createUseAsMaskOperations', () => {
  it('makes the topmost layer the mask of the others', () => {
    const masked = run(layers, createUseAsMaskOperations(layers, ['photo', 'circle']))
    expect(masked.nodes['circle']).toMatchObject({ isMask: true, maskedBy: null })
    expect(masked.nodes['photo']).toMatchObject({ maskedBy: 'circle' })
    expect(masked.nodes['card']?.maskedBy).toBeUndefined()
  })

  it('does nothing when the top layer cannot be a mask or only one layer is picked', () => {
    expect(createUseAsMaskOperations(layers, ['circle', 'label'])).toEqual([])
    expect(createUseAsMaskOperations(layers, ['circle'])).toEqual([])
  })
})

describe('createReleaseMaskOperations', () => {
  const masked = run(layers, createUseAsMaskOperations(layers, ['card', 'photo', 'circle']))

  it('frees the mask and every layer it cut, from either end', () => {
    const fromMask = run(masked, createReleaseMaskOperations(masked, ['circle']))
    const fromLayer = run(masked, createReleaseMaskOperations(masked, ['photo']))
    ;[fromMask, fromLayer].forEach((released) => {
      expect(released.nodes['circle']?.isMask).toBe(false)
      expect(released.nodes['photo']?.maskedBy).toBeNull()
      expect(released.nodes['card']?.maskedBy).toBeNull()
    })
  })

  it('does nothing when no mask is involved', () => {
    expect(createReleaseMaskOperations(layers, ['card'])).toEqual([])
  })
})
