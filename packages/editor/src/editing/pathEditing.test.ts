import { DEFAULT_NODE_PROPERTIES, type DesignNode } from '@designo/core'
import { describe, expect, it } from 'vitest'
import {
  createBakeRotationOperations,
  createRemoveHandleOperations,
  findPathEditTarget,
  getPathEditHandles
} from './pathEditing.ts'

const makePath = (overrides: Partial<DesignNode> = {}): DesignNode => ({
  ...DEFAULT_NODE_PROPERTIES,
  id: 'p',
  type: 'path',
  parentId: 'page',
  order: 0,
  x: 100,
  y: 50,
  width: 10,
  height: 10,
  pathData: 'M0,0L10,0L10,10Z',
  ...overrides
})

describe('getPathEditHandles', () => {
  it('lists every anchor in world units', () => {
    const handles = getPathEditHandles(makePath(), undefined)
    expect(handles.map((handle) => handle.point)).toEqual([
      { x: 100, y: 50 },
      { x: 110, y: 50 },
      { x: 110, y: 60 }
    ])
  })

  it('adds the handles of the selected anchor only', () => {
    const node = makePath({ pathData: 'M0,0C0,10 10,10 10,0' })
    expect(getPathEditHandles(node, undefined)).toHaveLength(2)
    const handles = getPathEditHandles(node, { contour: 0, index: 0 })
    expect(handles.find((handle) => handle.part === 'handleOut')?.point).toEqual({
      x: 100,
      y: 60
    })
    expect(handles).toHaveLength(3)
  })
})

describe('findPathEditTarget', () => {
  const handles = getPathEditHandles(makePath(), undefined)

  it('finds the anchor within a few screen pixels, at any zoom', () => {
    expect(findPathEditTarget(handles, { x: 110.5, y: 50 }, 1)).toMatchObject({ index: 1 })
    expect(findPathEditTarget(handles, { x: 110.5, y: 50 }, 100)).toBeUndefined()
  })

  it('prefers a handle over the anchor it sits on', () => {
    const [anchor] = getPathEditHandles(makePath({ pathData: 'M0,0L10,0' }), undefined)
    const both = [
      ...(anchor ? [anchor] : []),
      { contour: 0, index: 0, part: 'handleOut' as const, point: { x: 100, y: 50 } }
    ]
    expect(findPathEditTarget(both, { x: 100, y: 50 }, 1)?.part).toBe('handleOut')
  })
})

describe('createBakeRotationOperations', () => {
  it('has nothing to do for a path that is not turned', () => {
    expect(createBakeRotationOperations(makePath())).toEqual([])
  })
})

describe('createRemoveHandleOperations', () => {
  const curved = makePath({ pathData: 'M0,0C0,10 10,10 10,0' })

  it('has nothing to remove from an anchor', () => {
    expect(createRemoveHandleOperations(curved, { contour: 0, index: 0, part: 'anchor' })).toEqual(
      []
    )
  })
})
