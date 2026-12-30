import { describe, expect, it } from 'vitest'
import { applyOperations, createDocument, type DesignNode, type DesignNodePatch } from './index.ts'

const BOX = { x: 120, y: 70, width: 40, height: 20 }

const build = (
  child: DesignNodePatch,
  frame: DesignNodePatch = {},
  childType: 'rectangle' | 'frame' = 'rectangle'
) => {
  const result = applyOperations(createDocument('file', 'Test', 'page'), [
    {
      kind: 'create',
      id: 'frame',
      type: 'frame',
      parentId: 'page',
      properties: { x: 100, y: 50, width: 200, height: 100, ...frame }
    },
    { kind: 'create', id: 'child', type: childType, parentId: 'frame', properties: child }
  ])
  if (!result.ok) throw new Error(result.error)
  return result.document
}

const resize = (
  document: ReturnType<typeof build>,
  patch: DesignNodePatch
): Record<string, DesignNode> => {
  const result = applyOperations(document, [{ kind: 'update', id: 'frame', patch }])
  if (!result.ok) throw new Error(result.error)
  return result.document.nodes
}

describe('constraints', () => {
  it('keeps the offset to the top left when none is set', () => {
    expect(resize(build(BOX), { width: 400, height: 300 }).child).toMatchObject(BOX)
  })

  it('moves a layer along with a frame resized from its left edge', () => {
    expect(resize(build(BOX), { x: 50, width: 250 }).child).toMatchObject({ x: 70, width: 40 })
  })

  it('holds the right and bottom edges', () => {
    const document = build({ ...BOX, constraintHorizontal: 'right', constraintVertical: 'bottom' })
    expect(resize(document, { width: 300, height: 200 }).child).toMatchObject({
      x: 220,
      y: 170,
      width: 40,
      height: 20
    })
  })

  it('stretches between both edges', () => {
    const document = build({
      ...BOX,
      constraintHorizontal: 'left-right',
      constraintVertical: 'top-bottom'
    })
    expect(resize(document, { width: 300, height: 200 }).child).toMatchObject({
      x: 120,
      y: 70,
      width: 140,
      height: 120
    })
  })

  it('never stretches a layer below one unit', () => {
    const document = build({ ...BOX, constraintHorizontal: 'left-right' })
    expect(resize(document, { width: 10 }).child?.width).toBe(1)
  })

  it('keeps a layer centred', () => {
    const document = build({
      ...BOX,
      constraintHorizontal: 'center',
      constraintVertical: 'center'
    })
    expect(resize(document, { width: 300, height: 200 }).child).toMatchObject({ x: 170, y: 120 })
  })

  it('scales position and size with the frame', () => {
    const document = build({
      ...BOX,
      constraintHorizontal: 'scale',
      constraintVertical: 'scale'
    })
    expect(resize(document, { width: 400, height: 50 }).child).toMatchObject({
      x: 140,
      y: 60,
      width: 80,
      height: 10
    })
  })

  it('leaves children alone when only the frame moves', () => {
    const document = build({ ...BOX, constraintHorizontal: 'right' })
    expect(resize(document, { x: 500 }).child).toMatchObject(BOX)
  })

  it('carries the resize into a stretched frame and what it holds', () => {
    const inner = applyOperations(
      build(
        { x: 110, y: 60, width: 180, height: 80, constraintHorizontal: 'left-right' },
        {},
        'frame'
      ),
      [
        {
          kind: 'create',
          id: 'grandchild',
          type: 'rectangle',
          parentId: 'child',
          properties: { x: 270, y: 70, width: 10, height: 10, constraintHorizontal: 'right' }
        }
      ]
    )
    if (!inner.ok) throw new Error(inner.error)
    const nodes = resize(inner.document, { width: 300 })
    expect(nodes.child).toMatchObject({ x: 110, width: 280 })
    expect(nodes.grandchild).toMatchObject({ x: 370 })
  })

  it('does not touch the children of a layout frame', () => {
    const document = build(BOX, { layoutMode: 'horizontal' })
    const before = document.nodes.child
    expect(resize(document, { width: 400 }).child).toMatchObject({
      y: before?.y,
      width: before?.width
    })
  })
})
