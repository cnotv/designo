import { describe, expect, it } from 'vitest'
import { DEFAULT_NODE_PROPERTIES, type DesignNode } from '@designo/core'
import { createClipboardText } from './clipboardText.ts'

const textNode = (overrides: Partial<DesignNode>): DesignNode => ({
  ...DEFAULT_NODE_PROPERTIES,
  id: 'a',
  type: 'text',
  parentId: 'page',
  order: 0,
  ...overrides
})

describe('createClipboardText', () => {
  it('holds the words and keeps the font of the layer and of its spans', () => {
    const result = createClipboardText([
      textNode({ text: 'a <b', fontWeight: 700, spans: [{ start: 2, end: 4, fill: '#d62828' }] })
    ])
    expect(result?.plain).toBe('a <b')
    expect(result?.html).toContain('font-weight:700')
    expect(result?.html).toContain('color:#d62828')
    expect(result?.html).toContain('&lt;b')
  })

  it('has nothing for layers that are not text', () => {
    expect(createClipboardText([textNode({ type: 'rectangle', text: '' })])).toBeUndefined()
  })
})
