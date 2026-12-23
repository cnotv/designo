import { describe, expect, it } from 'vitest'
import { applyOperations, createDocument } from './document.ts'
import { invertOperations } from './history.ts'
import { withTheme } from './themes.ts'
import type { DesignDocument, DesignOperation } from './types.ts'

const apply = (document: DesignDocument, operations: readonly DesignOperation[]) => {
  const result = applyOperations(document, operations)
  if (!result.ok) throw new Error(result.error)
  return result.document
}

const base = createDocument('file', 'Themes', 'page')
const pageId = base.rootId
const themed = apply(base, [
  {
    kind: 'setVariable',
    variable: { id: 'ink', name: 'Ink', kind: 'color', value: '#111111', darkValue: '#eeeeee' }
  },
  {
    kind: 'create',
    id: 'card',
    type: 'frame',
    parentId: pageId,
    properties: { bindings: { fill: 'ink' }, isComponent: true }
  },
  { kind: 'createPage', id: 'other' },
  { kind: 'createInstance', id: 'copy', componentId: 'card', parentId: 'other' }
])
const dark: DesignOperation = { kind: 'update', id: 'other', patch: { theme: 'dark' } }

describe('themes', () => {
  it('draws bound layers of a dark page, instances included, in the dark values', () => {
    const document = apply(themed, [dark])
    expect(document.nodes.copy?.fill).toBe('#eeeeee')
    expect(document.nodes.card?.fill).toBe('#111111')
  })

  it('follows a dark value that changes, and gives the document back on undo', () => {
    const document = apply(themed, [dark])
    expect(apply(document, invertOperations(themed, [dark]))).toEqual(themed)
  })

  it('gives a null value back as null on undo', () => {
    const fill: DesignOperation = { kind: 'update', id: 'card', patch: { gradient: null } }
    expect(invertOperations(themed, [fill])[0]).toMatchObject({ patch: { gradient: null } })
  })

  it('shows either theme without touching the stored document', () => {
    expect(withTheme(themed, 'dark').nodes.card?.fill).toBe('#eeeeee')
    expect(withTheme(withTheme(themed, 'dark'), 'light')).toEqual(themed)
    expect(themed.nodes.card?.fill).toBe('#111111')
  })

  it('refuses a dark value on a number variable', () => {
    const result = applyOperations(themed, [
      {
        kind: 'setVariable',
        variable: { id: 'gap', name: 'Gap', kind: 'number', value: 4, darkValue: '#000000' }
      }
    ])
    expect(result.ok).toBe(false)
  })
})
