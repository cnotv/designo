import { applyOperations, createDocument, type DesignDocument } from '@designo/core'
import { describe, expect, it } from 'vitest'
import {
  createDetachOperations,
  createInsertInstanceOperations,
  findOriginal,
  getComponentList,
  withDrawnComponent,
  createInstanceOperations,
  createMakeComponentOperations,
  createResetOverridesOperations
} from './components.ts'

const base = createDocument('file', 'File', 'page')
const apply = (
  document: DesignDocument,
  change: { operations: Parameters<typeof applyOperations>[1] }
) => {
  const result = applyOperations(document, change.operations)
  if (!result.ok) throw new Error(result.error)
  return result.document
}

const withFrame = apply(base, {
  operations: [
    {
      kind: 'create',
      id: 'card',
      type: 'frame',
      parentId: 'page',
      properties: { x: 10, y: 20, width: 100 }
    },
    { kind: 'create', id: 'rect', type: 'rectangle', parentId: 'page' }
  ]
})
const withComponent = apply(withFrame, createMakeComponentOperations(withFrame, ['card']))

describe('component actions', () => {
  it('makes a component once, from one selected node', () => {
    expect(createMakeComponentOperations(withFrame, ['card']).operations).toHaveLength(1)
    expect(createMakeComponentOperations(withComponent, ['card']).operations).toEqual([])
    expect(createMakeComponentOperations(withFrame, ['card', 'rect']).operations).toEqual([])
  })

  it('places an instance beside the component and selects it', () => {
    const change = createInstanceOperations(withComponent, ['card'], 'copy')
    expect(change.selection).toEqual(['copy'])
    expect(apply(withComponent, change).nodes['copy']).toMatchObject({ x: 134, y: 20 })
    expect(createInstanceOperations(withFrame, ['card'], 'copy').operations).toEqual([])
  })

  it('detaches and resets only instances', () => {
    const withInstance = apply(
      withComponent,
      createInstanceOperations(withComponent, ['card'], 'copy')
    )
    expect(createDetachOperations(withInstance, ['copy', 'card']).operations).toEqual([
      { kind: 'detachInstance', id: 'copy' }
    ])
    expect(createResetOverridesOperations(withInstance, ['copy', 'card']).operations).toEqual([
      { kind: 'resetOverrides', id: 'copy' }
    ])
  })
})

const withLibrary = apply(base, {
  operations: [
    { kind: 'createPage', id: 'library', properties: { name: 'Buttons', isComponentPage: true } },
    {
      kind: 'create',
      id: 'button',
      type: 'frame',
      parentId: 'library',
      properties: { name: 'Button', width: 100, height: 40 }
    },
    { kind: 'update', id: 'button', patch: { isComponent: true } }
  ]
})

describe('the components section', () => {
  it('lists every component with the page it sits on', () => {
    expect(getComponentList(withLibrary)).toEqual([
      { id: 'button', name: 'Button', pageId: 'library' }
    ])
  })

  it('inserts an instance centred on a point of another page', () => {
    const change = createInsertInstanceOperations(withLibrary, {
      componentId: 'button',
      pageId: 'page',
      center: { x: 200, y: 100 },
      instanceId: 'go'
    })
    expect(change.selection).toEqual(['go'])
    expect(apply(withLibrary, change).nodes['go']).toMatchObject({
      parentId: 'page',
      sourceId: 'button',
      x: 150,
      y: 80
    })
  })

  it('finds the original of an instance and its page', () => {
    const placed = apply(withLibrary, {
      operations: [{ kind: 'createInstance', id: 'go', componentId: 'button', parentId: 'page' }]
    })
    expect(findOriginal(placed, ['go'])).toEqual({ nodeId: 'button', pageId: 'library' })
    expect(findOriginal(placed, ['button'])).toBeUndefined()
  })

  it('makes a frame drawn at the top of a component page a component', () => {
    const draw = (parentId: string, type: 'frame' | 'rectangle') =>
      withDrawnComponent(withLibrary, { kind: 'create', id: 'new', type, parentId })
    expect(draw('library', 'frame')[1]).toEqual({
      kind: 'update',
      id: 'new',
      patch: { isComponent: true }
    })
    expect(draw('library', 'rectangle')).toHaveLength(1)
    expect(draw('page', 'frame')).toHaveLength(1)
    expect(draw('button', 'frame')).toHaveLength(1)
  })
})
