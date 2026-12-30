import { describe, expect, it } from 'vitest'
import { DEFAULT_NODE_PROPERTIES, type DesignNode } from '@designo/core'
import {
  constraintFromPins,
  hasConstraints,
  readConstraint,
  readPins,
  togglePin
} from './constraintPins.ts'

const node = (properties: Partial<DesignNode>): DesignNode => ({
  ...DEFAULT_NODE_PROPERTIES,
  id: 'a',
  type: 'rectangle',
  parentId: 'p',
  order: 0,
  ...properties
})

describe('constraint pins', () => {
  it('reads the defaults when nothing is set', () => {
    expect(readConstraint(node({}), 'horizontal')).toBe('left')
    expect(readConstraint(node({}), 'vertical')).toBe('top')
  })

  it('reads which edges a constraint holds', () => {
    expect(readPins('horizontal', 'left-right')).toEqual({ start: true, end: true })
    expect(readPins('vertical', 'bottom')).toEqual({ start: false, end: true })
    expect(readPins('horizontal', 'scale')).toEqual({ start: false, end: false })
  })

  it('turns pinned edges into a constraint, and none into centre', () => {
    expect(constraintFromPins('horizontal', { start: true, end: false })).toBe('left')
    expect(constraintFromPins('vertical', { start: true, end: true })).toBe('top-bottom')
    expect(constraintFromPins('vertical', { start: false, end: false })).toBe('center')
  })

  it('pins a second edge to stretch, and frees one to go back', () => {
    expect(togglePin('horizontal', 'left', 'end')).toBe('left-right')
    expect(togglePin('horizontal', 'left-right', 'start')).toBe('right')
    expect(togglePin('horizontal', 'right', 'end')).toBe('center')
  })

  it('applies only inside a frame without a layout', () => {
    const plain = node({ type: 'frame', layoutMode: 'none' })
    expect(hasConstraints(node({}), plain)).toBe(true)
    expect(hasConstraints(node({}), { ...plain, layoutMode: 'horizontal' })).toBe(false)
    expect(hasConstraints(node({}), node({ type: 'page' }))).toBe(false)
    expect(hasConstraints(node({}), undefined)).toBe(false)
  })
})
