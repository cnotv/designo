import {
  applyOperations,
  createDocument,
  type DesignDocument,
  type DesignOperation,
  type OperationResult
} from '@designo/core'
import { describe, expect, it } from 'vitest'
import { createNewTextStyleOperations, listTextStyles } from './styleLibrary.ts'

const unwrap = (result: OperationResult): DesignDocument => {
  if (!result.ok) throw new Error(result.error)
  return result.document
}

const run = (document: DesignDocument, operations: readonly DesignOperation[]): DesignDocument =>
  unwrap(applyOperations(document, operations))

const base = run(createDocument('file', 'File', 'page'), [
  {
    kind: 'create',
    id: 'label',
    type: 'text',
    parentId: 'page',
    properties: { text: 'Hello', fill: '#111111', fontSize: 12 }
  },
  {
    kind: 'create',
    id: 'box',
    type: 'rectangle',
    parentId: 'page',
    properties: { fill: '#222222' }
  }
])

describe('applying to a node', () => {
  it('lists text styles in name order', () => {
    const one = run(base, createNewTextStyleOperations(base, 'label', 's1'))
    expect(listTextStyles(one).map((style) => style.id)).toEqual(['s1'])
  })
})
