import {
  applyOperations,
  createDocument,
  invertOperations,
  type DesignDocument
} from '@designo/core'
import { describe, expect, it } from 'vitest'
import { createSwapStateOperations, getComponentStates } from './componentStates.ts'

const unwrap = (result: ReturnType<typeof applyOperations>): DesignDocument => {
  if (!result.ok) throw new Error(result.error)
  return result.document
}

const component = (id: string, name: string, fill: string, label: string, y: number) => [
  {
    kind: 'create' as const,
    id,
    type: 'frame' as const,
    parentId: 'page',
    properties: { name, x: 0, y, width: 120, height: 40, fill, isComponent: true }
  },
  {
    kind: 'create' as const,
    id: `${id}-label`,
    type: 'text' as const,
    parentId: id,
    properties: { name: 'Label', x: 8, y: y + 8, text: label }
  }
]

const document = unwrap(
  applyOperations(createDocument('file', 'File', 'page'), [
    ...component('normal', 'Button/Default', '#2d6a4f', 'Save', 0),
    ...component('off', 'Button/Disabled', '#cccccc', 'Save', 60),
    ...component('lone', 'Card/Default', '#ffffff', 'Card', 120),
    { kind: 'createInstance', id: 'use', componentId: 'normal', parentId: 'page', x: 300, y: 0 },
    { kind: 'update', id: 'use:normal-label', patch: { text: 'Order prints' } }
  ])
)

describe('getComponentStates', () => {
  it('lists the components that share the part of the name before the slash', () => {
    expect(getComponentStates(document, 'use')).toEqual({
      group: 'Button',
      currentId: 'normal',
      states: [
        { id: 'normal', label: 'Default' },
        { id: 'off', label: 'Disabled' }
      ]
    })
  })

  it('has none for a component with no slash, a single state, or a node that is no instance', () => {
    const lone = unwrap(
      applyOperations(document, [
        { kind: 'createInstance', id: 'card', componentId: 'lone', parentId: 'page' }
      ])
    )
    expect(getComponentStates(lone, 'card')).toBeUndefined()
    expect(getComponentStates(document, 'normal')).toBeUndefined()
  })
})

describe('createSwapStateOperations', () => {
  const swapped = unwrap(
    applyOperations(document, createSwapStateOperations(document, 'use', 'off'))
  )

  it('makes the instance follow the other state, in the same place', () => {
    expect(swapped.nodes['use']).toMatchObject({ sourceId: 'off', x: 300, y: 0, fill: '#cccccc' })
  })

  it('keeps the words typed into the instance', () => {
    expect(swapped.nodes['use:off-label']).toMatchObject({ text: 'Order prints' })
    expect(swapped.nodes['use:normal-label']).toBeUndefined()
  })

  it('does nothing for the state it already has or one outside the group', () => {
    expect(createSwapStateOperations(document, 'use', 'normal')).toEqual([])
    expect(createSwapStateOperations(document, 'use', 'lone')).toEqual([])
  })
})

describe('undoing a swap', () => {
  it('brings back the old copies with the words typed into them', () => {
    const operations = createSwapStateOperations(document, 'use', 'off')
    const swapped = unwrap(applyOperations(document, operations))
    const backward = invertOperations(document, operations)
    const undone = unwrap(applyOperations(swapped, backward))
    expect(undone.nodes['use']).toEqual(document.nodes['use'])
    expect(undone.nodes['use:normal-label']).toEqual(document.nodes['use:normal-label'])
    expect(Object.keys(undone.nodes).toSorted()).toEqual(Object.keys(document.nodes).toSorted())
  })
})
