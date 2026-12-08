import {
  applyOperations,
  createDocument,
  getChildren,
  invertOperations,
  type DesignDocument
} from '@designo/core'
import { describe, expect, it } from 'vitest'
import {
  createDetachOperations,
  createInsertInstanceOperations,
  findOriginal,
  getComponentList,
  withDrawnComponent,
  createInstanceOperations,
  createMakeComponentOperations,
  createResetOverridesOperations,
  createRemoveComponentOperations,
  createRepeatSelectionOperations,
  getComponentBlocker,
  getComponentPageHint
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
const withComponent = apply(withFrame, createMakeComponentOperations(withFrame, ['card'], 'wrap'))

describe('component actions', () => {
  it('makes a component once, from one selected node', () => {
    expect(createMakeComponentOperations(withFrame, ['card'], 'wrap').operations).toHaveLength(1)
    expect(createMakeComponentOperations(withComponent, ['card'], 'wrap').operations).toEqual([])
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

const withInstance = apply(withComponent, createInstanceOperations(withComponent, ['card'], 'copy'))

describe('removing a component', () => {
  it('turns it back into a layer and detaches its instances, and undo brings both back', () => {
    const change = createRemoveComponentOperations(withInstance, ['card'])
    const removed = apply(withInstance, change)
    expect(removed.nodes['card']?.isComponent).toBeFalsy()
    expect(removed.nodes['copy']?.sourceId).toBeUndefined()
    expect(getComponentList(removed)).toEqual([])
    const undone = apply(removed, {
      operations: invertOperations(withInstance, change.operations)
    })
    expect(undone.nodes['card']?.isComponent).toBe(true)
    expect(undone.nodes['copy']?.sourceId).toBe('card')
  })

  it('does nothing unless one component is selected', () => {
    expect(createRemoveComponentOperations(withFrame, ['card']).operations).toEqual([])
    expect(createRemoveComponentOperations(withComponent, ['card', 'rect']).operations).toEqual([])
  })
})

const withInnerGroup = apply(withComponent, {
  operations: [{ kind: 'create', id: 'inner', type: 'group', parentId: 'card' }]
})

describe('why a component cannot be made', () => {
  it.each([
    ['a frame on a page', withFrame, ['card'], undefined],
    ['a shape', withFrame, ['rect'], undefined],
    ['several layers', withFrame, ['card', 'rect'], undefined],
    ['a component', withComponent, ['card'], 'Already one'],
    ['a group inside a component', withInnerGroup, ['inner'], 'Inside a component'],
    [
      'a frame holding an instance',
      apply(withInstance, {
        operations: [
          { kind: 'create', id: 'holder', type: 'frame', parentId: 'page' },
          { kind: 'move', id: 'copy', parentId: 'holder', order: 0 }
        ]
      }),
      ['holder'],
      'Holds a component'
    ]
  ])('%s', (_case, document, selected, reason) => {
    expect(getComponentBlocker(document, selected)).toBe(reason)
  })
})

describe('a component page without a component', () => {
  const emptyPage = apply(base, {
    operations: [{ kind: 'createPage', id: 'parts', properties: { isComponentPage: true } }]
  })
  const loose = apply(emptyPage, {
    operations: [{ kind: 'create', id: 'label', type: 'text', parentId: 'parts' }]
  })

  it('says how to make one, whether the page is empty or holds loose layers', () => {
    expect(getComponentPageHint(emptyPage, 'parts')).toBe(
      'No component yet. Draw a frame on this page.'
    )
    expect(getComponentPageHint(loose, 'parts')).toBe(
      'No component yet. Choose Create component on a frame or group; group loose layers first.'
    )
  })

  it('says nothing once the page has a component', () => {
    const framed = apply(emptyPage, {
      operations: [
        { kind: 'create', id: 'button', type: 'frame', parentId: 'parts' },
        { kind: 'update', id: 'button', patch: { isComponent: true } }
      ]
    })
    expect(getComponentPageHint(framed, 'parts')).toBeUndefined()
  })
})

describe('any layer as a component or a repeat', () => {
  it('groups a shape and makes the group the component', () => {
    const change = createMakeComponentOperations(withFrame, ['rect'], 'wrap')
    const result = apply(withFrame, change)
    expect(change.selection).toEqual(['wrap'])
    expect(result.nodes['wrap']).toMatchObject({ type: 'group', isComponent: true })
    expect(result.nodes['rect']?.parentId).toBe('wrap')
  })

  it('groups several layers into one component', () => {
    const result = apply(
      withFrame,
      createMakeComponentOperations(withFrame, ['card', 'rect'], 'wrap')
    )
    expect(result.nodes['wrap']?.isComponent).toBe(true)
  })

  const ids = { groupId: 'wrap', repeatId: 'again', pageId: 'parts' }

  it('turns a shape into a repeat of one copy where it stood', () => {
    const before = withFrame.nodes['rect']
    const change = createRepeatSelectionOperations(withFrame, ['rect'], ids)
    const result = apply(withFrame, change)
    expect(change.selection).toEqual(['again'])
    expect(result.nodes['again']).toMatchObject({
      repeatOf: 'wrap',
      repeatCount: 1,
      parentId: before?.parentId,
      x: before?.x,
      y: before?.y
    })
    expect(Object.keys(result.nodes).filter((id) => id.startsWith('again:'))).toHaveLength(2)
  })

  it('moves the new component to a component page, leaving nothing else behind', () => {
    const result = apply(withFrame, createRepeatSelectionOperations(withFrame, ['rect'], ids))
    expect(result.nodes['parts']?.isComponentPage).toBe(true)
    expect(result.nodes['wrap']).toMatchObject({ parentId: 'parts', isComponent: true })
    expect(
      getChildren(result, result.nodes['again']?.parentId ?? '').map((n) => n.id)
    ).not.toContain('wrap')
  })

  it('swaps an instance for a repeat of its component', () => {
    const withCopy = apply(withComponent, createInstanceOperations(withComponent, ['card'], 'copy'))
    const result = apply(withCopy, createRepeatSelectionOperations(withCopy, ['copy'], ids))
    expect(result.nodes['copy']).toBeUndefined()
    expect(result.nodes['again']).toMatchObject({ repeatOf: 'card', repeatCount: 1 })
  })

  it('puts the repeat of a component beside it', () => {
    const result = apply(
      withComponent,
      createRepeatSelectionOperations(withComponent, ['card'], ids)
    )
    expect(result.nodes['again']?.repeatOf).toBe('card')
    expect(result.nodes['wrap']).toBeUndefined()
  })
})
