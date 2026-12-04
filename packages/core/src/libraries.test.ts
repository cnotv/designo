import { describe, expect, it } from 'vitest'
import { applyOperation, applyOperations, createDocument, getPage } from './document.ts'
import { invertOperations } from './history.ts'
import {
  createImportOperation,
  getLibraryState,
  listLibraryComponents,
  readLibraryComponent
} from './libraries.ts'
import type { DesignDocument, DesignOperation, OperationResult } from './types.ts'

const unwrap = (result: OperationResult): DesignDocument => {
  if (!result.ok) throw new Error(result.error)
  return result.document
}

const apply = (document: DesignDocument, operations: readonly DesignOperation[]) =>
  unwrap(applyOperations(document, operations))

const source = apply(createDocument('source', 'Brand', 'page-1'), [
  {
    kind: 'setVariable',
    variable: { id: 'brand', name: 'Brand', kind: 'color', value: '#ff0000' }
  },
  {
    kind: 'setTextStyle',
    style: {
      id: 'label-style',
      name: 'Label',
      fontFamily: 'Inter',
      fontSize: 20,
      fontWeight: 700,
      fontStyle: 'normal',
      lineHeight: 1.2,
      letterSpacing: 0
    }
  },
  { kind: 'createPage', id: 'library', properties: { name: 'Parts', isComponentPage: true } },
  {
    kind: 'create',
    id: 'button',
    type: 'frame',
    parentId: 'library',
    properties: { name: 'Button', x: 50, y: 60, bindings: { fill: 'brand' } }
  },
  {
    kind: 'create',
    id: 'label',
    type: 'text',
    parentId: 'button',
    properties: { text: 'Go', x: 60, y: 70, textStyleId: 'label-style' }
  },
  {
    kind: 'create',
    id: 'icon',
    type: 'rectangle',
    parentId: 'button',
    properties: { x: 90, y: 70 }
  },
  { kind: 'update', id: 'button', patch: { isComponent: true } }
])

const address = { fileId: 'source', componentId: 'button' }

const read = (document: DesignDocument) => {
  const component = readLibraryComponent(document, address)
  if (!component) throw new Error('No component')
  return component
}

const target = createDocument('target', 'Poster', 'sheet')
const component = read(source)
const localId = component.componentId
const localIdOf = (sourceName: string) =>
  component.nodes.find((node) => node.name === sourceName)?.id ?? ''

const importOperation = createImportOperation(target, component, 'library-page')
const imported = apply(target, [importOperation])
const placed = apply(imported, [
  { kind: 'createInstance', id: 'copy', componentId: localId, parentId: 'sheet', x: 10, y: 10 }
])

const changedSource = apply(source, [{ kind: 'update', id: 'label', patch: { text: 'Buy' } }])

describe('library components', () => {
  it('lists the components of a file', () => {
    expect(listLibraryComponents(source).map((entry) => entry.name)).toEqual(['Button'])
  })

  it('gives a copy ids that cannot meet the ids of the source', () => {
    expect(component.nodes.every((node) => !(node.id in source.nodes))).toBe(true)
  })

  it('imports onto a component page with its variables and text styles', () => {
    expect(getPage(imported, localId)?.isComponentPage).toBe(true)
    expect(Object.values(imported.variables ?? {}).map((variable) => variable.name)).toEqual([
      'Brand (Brand)'
    ])
    expect(imported.nodes[localId]?.fill).toBe('#ff0000')
    expect(imported.libraries?.[localId]?.source).toEqual(address)
  })

  it('places instances that mirror the local copy', () => {
    expect(placed.nodes['copy']?.sourceId).toBe(localId)
    expect(Object.values(placed.nodes).filter((node) => node.parentId === 'copy')).toHaveLength(2)
  })

  it('refuses edits to the local copy', () => {
    const refused: DesignOperation[] = [
      { kind: 'update', id: localIdOf('Text'), patch: { text: 'No' } },
      { kind: 'delete', id: localId },
      { kind: 'delete', id: 'library-page' },
      { kind: 'create', id: 'extra', type: 'rectangle', parentId: localId },
      { kind: 'move', id: localId, parentId: 'sheet' }
    ]
    refused.forEach((operation) => expect(applyOperation(imported, operation).ok).toBe(false))
  })

  it('reports an update only once the source changes', () => {
    const link = imported.libraries?.[localId]
    if (!link) throw new Error('No link')
    const moved = apply(source, [{ kind: 'update', id: 'button', patch: { x: 500.3, y: 0.1 } }])
    const movedChildren = apply(moved, [
      { kind: 'update', id: 'label', patch: { x: 510.3, y: 10.1 } },
      { kind: 'update', id: 'icon', patch: { x: 540.3, y: 10.1 } }
    ])
    expect(getLibraryState(link, readLibraryComponent(source, address))).toBe('current')
    expect(getLibraryState(link, readLibraryComponent(movedChildren, address))).toBe('current')
    expect(getLibraryState(link, readLibraryComponent(changedSource, address))).toBe('update')
    expect(getLibraryState(link, undefined)).toBe('missing')
  })

  it('updates the copy and its instances, keeping overrides', () => {
    const overridden = apply(placed, [
      { kind: 'update', id: `copy:${localIdOf('Rectangle')}`, patch: { fill: '#00ff00' } }
    ])
    const updated = apply(overridden, [
      createImportOperation(overridden, read(changedSource), 'unused')
    ])
    expect(updated.nodes[`copy:${localIdOf('Text')}`]?.text).toBe('Buy')
    expect(updated.nodes[`copy:${localIdOf('Rectangle')}`]?.fill).toBe('#00ff00')
    expect(updated.nodes['unused']).toBeUndefined()
  })

  it('drops overrides with a removed layer, and undo brings them back', () => {
    const iconCopy = `copy:${localIdOf('Rectangle')}`
    const overridden = apply(placed, [{ kind: 'update', id: iconCopy, patch: { fill: '#00ff00' } }])
    const without = apply(source, [{ kind: 'delete', id: 'icon' }])
    const operations = [createImportOperation(overridden, read(without), 'unused')]
    const updated = apply(overridden, operations)
    expect(updated.nodes[iconCopy]).toBeUndefined()
    expect(apply(updated, invertOperations(overridden, operations))).toEqual(overridden)
  })

  it('undoes an import', () => {
    expect(apply(imported, invertOperations(target, [importOperation]))).toEqual(target)
  })

  it('unlinks into an ordinary component, and undo links it again', () => {
    const operations: DesignOperation[] = [{ kind: 'unlinkLibraryComponent', id: localId }]
    const unlinked = apply(imported, operations)
    expect(unlinked.libraries).toBeUndefined()
    expect(applyOperation(unlinked, { kind: 'delete', id: localId }).ok).toBe(true)
    expect(apply(unlinked, invertOperations(imported, operations))).toEqual(imported)
  })

  it('switches sharing on and off', () => {
    const operations: DesignOperation[] = [{ kind: 'setSharedLibrary', shared: true }]
    const shared = apply(source, operations)
    expect(shared.sharedLibrary).toBe(true)
    expect(apply(shared, invertOperations(source, operations))).toEqual(source)
  })

  it('does not offer a copy from a library to a third file', () => {
    expect(listLibraryComponents(imported)).toEqual([])
  })
})
