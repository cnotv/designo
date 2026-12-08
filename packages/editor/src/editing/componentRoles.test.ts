import { applyOperations, createDocument } from '@designo/core'
import { describe, expect, it } from 'vitest'
import { createComponentsDocument } from '../samples/componentsDocument.ts'
import { getNodeRole } from './componentRoles.ts'

const document = createComponentsDocument()
const libraryComponentId = Object.keys(document.libraries ?? {})[0] ?? ''
const libraryInstance = Object.values(document.nodes).find(
  (node) => node.sourceId === libraryComponentId
)

describe('what a layer is, as far as components go', () => {
  it.each([
    ['library-button', { kind: 'component', label: 'Component of this file' }],
    ['order-button', { kind: 'instance', label: 'Instance of Primary button, from this file' }],
    [
      libraryComponentId,
      { kind: 'libraryComponent', label: 'Read only copy of a component from Sample: brand' }
    ],
    [
      libraryInstance?.id ?? '',
      { kind: 'libraryInstance', label: 'Instance of Tag, from Sample: brand' }
    ],
    ['page', undefined],
    ['order-button:library-button-label', undefined]
  ])('%s', (nodeId, role) => {
    expect(getNodeRole(document, nodeId)).toEqual(role)
  })

  it('says when the component of an instance was deleted', () => {
    const result = applyOperations(createDocument('file', 'File', 'page'), [
      { kind: 'create', id: 'card', type: 'frame', parentId: 'page' },
      { kind: 'update', id: 'card', patch: { isComponent: true } },
      { kind: 'createInstance', id: 'copy', componentId: 'card', parentId: 'page', x: 0, y: 0 },
      { kind: 'delete', id: 'card' }
    ])
    if (!result.ok) throw new Error(result.error)
    expect(getNodeRole(result.document, 'copy')).toEqual({
      kind: 'instance',
      label: 'Instance of a deleted component'
    })
  })
})
