import { applyOperations, createDocument, type OperationResult } from '@designo/core'
import { describe, expect, it } from 'vitest'
import { copySubtrees, createPasteOperations } from './clipboard.ts'

const unwrap = (result: OperationResult) => {
  if (!result.ok) throw new Error(result.error)
  return result.document
}

const source = unwrap(
  applyOperations(createDocument('source', 'Source', 'page'), [
    { kind: 'setVariable', variable: { id: 'ink', name: 'Ink', kind: 'color', value: '#000000' } },
    { kind: 'create', id: 'card', type: 'frame', parentId: 'page' },
    {
      kind: 'create',
      id: 'box',
      type: 'rectangle',
      parentId: 'card',
      properties: { bindings: { fill: 'ink' } }
    },
    { kind: 'update', id: 'card', patch: { isComponent: true } },
    { kind: 'createInstance', id: 'copy', componentId: 'card', parentId: 'page', x: 300 }
  ])
)

const target = createDocument('target', 'Target', 'sheet')

describe('pasting into another file', () => {
  it('detaches an instance whose component stays behind, and drops links with no entry', () => {
    const content = copySubtrees(source, ['copy'])
    if (!content) throw new Error('Nothing copied')
    const ids = { next: 0 }
    const { operations } = createPasteOperations(target, content, 0, () => `new-${(ids.next += 1)}`)
    const pasted = unwrap(applyOperations(target, operations))
    const nodes = Object.values(pasted.nodes)
    expect(nodes).toHaveLength(3)
    expect(nodes.some((node) => node.sourceId || node.bindings)).toBe(false)
  })

  it('keeps the instance and the binding within the same file', () => {
    const content = copySubtrees(source, ['copy'])
    if (!content) throw new Error('Nothing copied')
    const ids = { next: 0 }
    const { operations } = createPasteOperations(source, content, 0, () => `new-${(ids.next += 1)}`)
    const pasted = unwrap(applyOperations(source, operations))
    expect(pasted.nodes['new-1']?.sourceId).toBe('card')
    expect(pasted.nodes['new-2']?.bindings).toEqual({ fill: 'ink' })
  })
})
