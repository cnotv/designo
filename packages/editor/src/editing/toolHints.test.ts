import { describe, expect, it } from 'vitest'
import { getToolHint } from './toolHints.ts'
import type { Tool } from './types.ts'

const TOOLS: readonly Tool[] = [
  'select',
  'hand',
  'frame',
  'rectangle',
  'ellipse',
  'line',
  'text',
  'pen',
  'polygon'
]

describe('getToolHint', () => {
  it('says nothing for Select, the Move tool', () => {
    expect(getToolHint('select')).toBeUndefined()
  })

  it.each(TOOLS.filter((tool) => tool !== 'select'))('names %s and how to leave it', (tool) => {
    const hint = getToolHint(tool)
    expect(hint?.toLowerCase().startsWith(tool)).toBe(true)
    expect(hint).toContain('Esc')
  })
})
