import { describe, expect, it } from 'vitest'
import { createCopyPagesOperation } from './copyPages.ts'
import { applyOperations, createDocument, getPageNodes } from './document.ts'
import { invertOperations } from './history.ts'
import type { DesignDocument, DesignOperation, OperationResult } from './types.ts'

const unwrap = (result: OperationResult): DesignDocument => {
  if (!result.ok) throw new Error(result.error)
  return result.document
}

const apply = (document: DesignDocument, operations: readonly DesignOperation[]) =>
  unwrap(applyOperations(document, operations))

const source = apply(createDocument('source', 'Strudel', 'page-a'), [
  {
    kind: 'setVariable',
    variable: { id: 'ink', name: 'Ink', kind: 'color', value: '#111111', darkValue: '#eeeeee' }
  },
  { kind: 'create', id: 'frame-a', type: 'frame', parentId: 'page-a', properties: { width: 200 } },
  {
    kind: 'create',
    id: 'label',
    type: 'text',
    parentId: 'frame-a',
    properties: { text: 'Hello', bindings: { fill: 'ink' } }
  },
  { kind: 'create', id: 'badge', type: 'frame', parentId: 'frame-a' },
  { kind: 'update', id: 'badge', patch: { isComponent: true } },
  { kind: 'createInstance', id: 'placed', componentId: 'badge', parentId: 'frame-a' },
  { kind: 'createPage', id: 'page-b', properties: { name: 'Second' } },
  { kind: 'create', id: 'frame-b', type: 'frame', parentId: 'page-b' },
  {
    kind: 'setComment',
    comment: {
      id: 'note',
      nodeId: 'label',
      x: 1,
      y: 2,
      text: 'Check this',
      author: 'cnotv',
      createdAt: '2026-12-30T00:00:00.000Z',
      resolved: false
    }
  }
])

const target = apply(createDocument('target', 'Merged', 'page-t'), [
  { kind: 'create', id: 'own', type: 'frame', parentId: 'page-t' }
])

const copyAll = (salt: string) => {
  const created = createCopyPagesOperation(source, target, ['page-a', 'page-b'], salt)
  if (!created.ok) throw new Error(created.error)
  return created.operation
}

describe('copying pages between files', () => {
  it('adds every page after the existing ones, under new ids', () => {
    const merged = apply(target, [copyAll('one')])
    const pages = getPageNodes(merged)
    expect(pages.map((page) => page.name)).toEqual(['Page 1', 'Page 1', 'Second'])
    expect(Object.keys(merged.nodes)).toHaveLength(
      Object.keys(target.nodes).length + Object.keys(source.nodes).length
    )
    expect(merged.nodes['page-a']).toBeUndefined()
    expect(merged.nodes['own']).toBeDefined()
  })

  it('keeps the variables the nodes use, with both values', () => {
    const merged = apply(target, [copyAll('one')])
    const label = Object.values(merged.nodes).find((node) => node.text === 'Hello')
    const variableId = label?.bindings?.['fill'] ?? ''
    expect(merged.variables?.[variableId]).toMatchObject({ name: 'Ink', darkValue: '#eeeeee' })
  })

  it('keeps instances and comments pointing at the copied nodes', () => {
    const merged = apply(target, [copyAll('one')])
    const nodes = Object.values(merged.nodes)
    const label = nodes.find((node) => node.text === 'Hello')
    const instance = nodes.find((node) => node.name === 'placed' || node.sourceId !== undefined)
    expect(merged.nodes[instance?.sourceId ?? '']?.isComponent).toBe(true)
    expect(Object.values(merged.comments ?? {})[0]?.nodeId).toBe(label?.id)
  })

  it('shares an identical variable the file already has instead of copying it', () => {
    const withInk = apply(target, [
      {
        kind: 'setVariable',
        variable: { id: 'ink', name: 'Ink', kind: 'color', value: '#111111', darkValue: '#eeeeee' }
      }
    ])
    const created = createCopyPagesOperation(source, withInk, ['page-a'], 'one')
    if (!created.ok) throw new Error(created.error)
    expect(created.operation.pages.variables).toEqual([])
    const merged = apply(withInk, [created.operation])
    expect(Object.keys(merged.variables ?? {})).toEqual(['ink'])
  })

  it('renames a variable that has the same id but another value', () => {
    const other = apply(target, [
      { kind: 'setVariable', variable: { id: 'ink', name: 'Ink', kind: 'color', value: '#abcdef' } }
    ])
    const merged = apply(other, [
      (() => {
        const created = createCopyPagesOperation(source, other, ['page-a'], 'one')
        if (!created.ok) throw new Error(created.error)
        return created.operation
      })()
    ])
    expect(Object.keys(merged.variables ?? {})).toHaveLength(2)
    expect(merged.variables?.['ink']?.value).toBe('#abcdef')
  })

  it('copies the same pages twice with different ids', () => {
    const twice = apply(target, [copyAll('one'), copyAll('two')])
    expect(getPageNodes(twice)).toHaveLength(5)
  })

  it('undoes in one step, leaving the file as it was', () => {
    const operation = copyAll('one')
    const merged = apply(target, [operation])
    const undone = apply(merged, invertOperations(target, [operation]))
    expect(undone).toEqual(target)
  })

  it('leaves the source file untouched', () => {
    const before = JSON.stringify(source)
    copyAll('one')
    expect(JSON.stringify(source)).toBe(before)
  })

  it('refuses a page that uses a component from a page left behind', () => {
    const split = apply(source, [
      { kind: 'createPage', id: 'page-c' },
      { kind: 'create', id: 'frame-c', type: 'frame', parentId: 'page-c' },
      { kind: 'createInstance', id: 'far', componentId: 'badge', parentId: 'frame-c' }
    ])
    const created = createCopyPagesOperation(split, target, ['page-c'], 'one')
    expect(created.ok).toBe(false)
  })

  it('refuses an id that is not a page', () => {
    expect(createCopyPagesOperation(source, target, ['label'], 'one').ok).toBe(false)
  })
})
