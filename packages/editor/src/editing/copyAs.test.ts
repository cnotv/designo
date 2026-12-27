import { applyOperations, createDocument } from '@designo/core'
import { describe, expect, it } from 'vitest'
import { COPY_AS_LABELS, createCopyAsText } from './copyAs.ts'

const built = applyOperations(createDocument('file', 'Test', 'page'), [
  {
    kind: 'create',
    id: 'buy',
    type: 'rectangle',
    parentId: 'page',
    properties: {
      name: 'Buy now',
      x: 0,
      y: 0,
      width: 120,
      height: 40,
      cornerRadius: 8,
      fill: '#2d6a4f'
    }
  }
])
if (!built.ok) throw new Error(built.error)
const { document } = built

describe('createCopyAsText', () => {
  it('writes CSS with the layer size, radius and colour', () => {
    const css = createCopyAsText(document, 'buy', 'css')
    expect(css).toContain('width: 120px')
    expect(css).toContain('border-radius: 8px')
    expect(css).toContain('#2d6a4f')
    expect(css).not.toContain('<')
  })

  it('writes a Vue component, with its styles after it', () => {
    const vue = createCopyAsText(document, 'buy', 'vue') ?? ''
    expect(vue).toContain('<template>')
    expect(vue).toContain('#2d6a4f')
  })

  it('writes the layer as an SVG', () => {
    const svg = createCopyAsText(document, 'buy', 'svg') ?? ''
    expect(svg.startsWith('<svg')).toBe(true)
    expect(svg).toContain('#2d6a4f')
  })

  it('has nothing to copy for a layer that is gone', () => {
    expect(createCopyAsText(document, 'gone', 'css')).toBeUndefined()
  })
})

describe('COPY_AS_LABELS', () => {
  it('names each kind for the menu and the toast', () => {
    expect(COPY_AS_LABELS).toEqual({ css: 'CSS', vue: 'Vue', svg: 'SVG' })
  })
})
