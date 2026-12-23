import {
  applyOperations,
  createDocument,
  type DesignDocument,
  type DesignNodePatch,
  type OperationResult
} from '@designo/core'
import { describe, expect, it, vi } from 'vitest'
import { estimateTextBox, estimateTextSize } from './geometry.ts'
import { createPropertyOperations } from './operations.ts'
import type { TextBoxMeasurer } from './types.ts'
import { screenToWorld, worldToScreen } from './viewport.ts'

const unwrap = (result: OperationResult): DesignDocument => {
  if (!result.ok) throw new Error(result.error)
  return result.document
}

// A frame at (100, 100) of 200 x 200 holding a box at (120, 120) of 50 x 50, and a circle outside it.
const document = unwrap(
  applyOperations(createDocument('file', 'File', 'page'), [
    {
      kind: 'create',
      id: 'frame',
      type: 'frame',
      parentId: 'page',
      properties: { x: 100, y: 100, width: 200, height: 200 }
    },
    {
      kind: 'create',
      id: 'box',
      type: 'rectangle',
      parentId: 'frame',
      properties: { x: 120, y: 120, width: 50, height: 50 }
    },
    {
      kind: 'create',
      id: 'dot',
      type: 'ellipse',
      parentId: 'page',
      properties: { x: 400, y: 100, width: 40, height: 40 }
    }
  ])
)

describe('viewport', () => {
  it('converts between screen and world both ways', () => {
    const viewport = { offsetX: 50, offsetY: -20, scale: 2 }
    expect(worldToScreen(viewport, screenToWorld(viewport, { x: 300, y: 140 }))).toEqual({
      x: 300,
      y: 140
    })
  })
})

describe('geometry', () => {
  it('sizes text by its longest line and line count', () => {
    const size = estimateTextSize('ab\nabcd', 10, 1.25)
    expect(size.height).toBe(25)
    expect(size.width).toBeGreaterThan(estimateTextSize('ab', 10, 1.25).width)
  })

  it('sizes text height by the line height', () => {
    expect(estimateTextSize('a\nb', 10, 2).height).toBe(40)
  })
})

describe('operations', () => {
  describe('text boxes that follow their words or hold a fixed width', () => {
    const withLabel = (properties: DesignNodePatch) =>
      unwrap(
        applyOperations(document, [
          { kind: 'create', id: 'note', type: 'text', parentId: 'page', properties }
        ])
      )
    const patchOf = (
      state: DesignDocument,
      patch: DesignNodePatch,
      measure: TextBoxMeasurer = estimateTextBox
    ): DesignNodePatch | undefined => {
      const [operation] = createPropertyOperations(state, 'note', patch, measure)
      return operation?.kind === 'update' ? operation.patch : undefined
    }

    it('takes the box from the measurer: a fixed width keeps its width and grows as tall as the lines wrap to', () => {
      const state = withLabel({ text: 'one', width: 77, height: 33, textWrap: true })
      const measure = vi.fn<TextBoxMeasurer>(() => ({ width: 50, height: 70.2 }))
      const patch = patchOf(state, { text: 'one two three four' }, measure)
      expect(patch).toEqual({ text: 'one two three four', height: 71 })
      expect(measure).toHaveBeenCalledWith(
        expect.objectContaining({ text: 'one two three four', wrapWidth: 77 })
      )
    })

    it('takes both sizes from the measurer for an auto-width box, and no wrap width', () => {
      const state = withLabel({ text: 'one', width: 77, height: 33 })
      const measure = vi.fn<TextBoxMeasurer>(() => ({ width: 41.2, height: 19.2 }))
      expect(patchOf(state, { text: 'two' }, measure)).toEqual({
        text: 'two',
        width: 42,
        height: 20
      })
      expect(measure).toHaveBeenCalledWith(expect.objectContaining({ wrapWidth: undefined }))
    })

    it('wraps at the width being typed, not the old one', () => {
      const state = withLabel({ text: 'one', width: 77, height: 33, textWrap: true })
      const measure = vi.fn<TextBoxMeasurer>(() => ({ width: 200, height: 40 }))
      patchOf(state, { width: 200 }, measure)
      expect(measure).toHaveBeenCalledWith(expect.objectContaining({ wrapWidth: 200 }))
    })

    it('measures with the alignment and the font family the node has', () => {
      const state = withLabel({ text: 'one', textAlign: 'right', fontFamily: 'Papyrus' })
      const measure = vi.fn<TextBoxMeasurer>(() => ({ width: 1, height: 1 }))
      patchOf(state, { lineHeight: 2 }, measure)
      expect(measure).toHaveBeenCalledWith(
        expect.objectContaining({ textAlign: 'right', fontFamily: 'Papyrus', lineHeight: 2 })
      )
    })
  })
})

describe('estimateTextBox', () => {
  it('is the unwrapped estimate for an auto-width box', () => {
    expect(
      estimateTextBox({
        text: 'ab\nabcd',
        fontFamily: 'Inter',
        fontWeight: 400,
        fontStyle: 'normal',
        letterSpacing: 0,
        fontSize: 10,
        lineHeight: 1.25,
        textAlign: 'left',
        wrapWidth: undefined,
        spans: [],
        listStyle: 'none',
        listIndent: 1.5
      })
    ).toEqual(estimateTextSize('ab\nabcd', 10, 1.25))
  })

  it('wraps a fixed-width box at the characters that fit, and keeps the width', () => {
    // 10 wide characters are 5.6 each, so 5 fit in 30.
    const size = estimateTextBox({
      text: 'abcdefghijkl',
      fontFamily: 'Inter',
      fontWeight: 400,
      fontStyle: 'normal',
      letterSpacing: 0,
      fontSize: 10,
      lineHeight: 1.2,
      textAlign: 'left',
      wrapWidth: 30,
      spans: [],
      listStyle: 'none',
      listIndent: 1.5
    })
    expect(size).toEqual({ width: 30, height: 36 })
  })
})
