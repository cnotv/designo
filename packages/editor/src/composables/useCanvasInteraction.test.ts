import { describe, expect, it } from 'vitest'
import { reactive, ref } from 'vue'
import { createPaletteDocument } from '../samples/paletteDocument.ts'
import type { Tool, Viewport } from '../editing/types.ts'
import type { EditorStore } from '../stores/types.ts'
import { useCanvasInteraction } from './useCanvasInteraction.ts'

const startCanvas = (tool: Tool) => {
  const selection = ref<string[]>([])
  const viewport = ref<Viewport>({ offsetX: 0, offsetY: 0, scale: 1 })
  // Only what panning, zooming and a plain selection reach for.
  const editor = reactive({
    document: createPaletteDocument(),
    tool,
    viewport,
    selection,
    pathDraft: undefined,
    pathEdit: undefined,
    select: (nodeIds: readonly string[]) => {
      selection.value = [...nodeIds]
    },
    setViewport: (next: Viewport) => {
      viewport.value = next
    },
    commit: () => true
  }) as unknown as EditorStore
  return { editor, canvas: useCanvasInteraction(editor) }
}

const target = {
  getBoundingClientRect: () => ({ left: 0, top: 0 }),
  setPointerCapture: () => {}
}

const pointer = (pointerId: number, x: number, y: number) =>
  ({
    pointerId,
    clientX: x,
    clientY: y,
    button: 0,
    shiftKey: false,
    ctrlKey: false,
    metaKey: false,
    currentTarget: target
  }) as unknown as PointerEvent

const wheel = (deltaY: number) =>
  ({
    deltaX: 0,
    deltaY,
    clientX: 100,
    clientY: 100,
    ctrlKey: false,
    metaKey: false,
    currentTarget: target,
    preventDefault: () => {}
  }) as unknown as WheelEvent

describe('hand tool', () => {
  it('moves the canvas on a drag over a layer without selecting it', () => {
    const { editor, canvas } = startCanvas('hand')
    canvas.onPointerDown(pointer(1, 100, 100))
    canvas.onPointerMove(pointer(1, 130, 90))
    canvas.onPointerUp(pointer(1, 130, 90))
    expect(editor.viewport).toEqual({ offsetX: 30, offsetY: -10, scale: 1 })
    expect(editor.selection).toEqual([])
  })

  it('zooms on a plain scroll', () => {
    const { editor, canvas } = startCanvas('hand')
    canvas.onWheel(wheel(-100))
    expect(editor.viewport.scale).toBeGreaterThan(1)
  })

  it('leaves a plain scroll panning with the move tool', () => {
    const { editor, canvas } = startCanvas('select')
    canvas.onWheel(wheel(-100))
    expect(editor.viewport).toEqual({ offsetX: 0, offsetY: 100, scale: 1 })
  })
})

describe('pinch', () => {
  it('zooms around the fingers and puts the selection back', () => {
    const { editor, canvas } = startCanvas('select')
    canvas.onPointerDown(pointer(1, 100, 100))
    canvas.onPointerDown(pointer(2, 200, 100))
    canvas.onPointerMove(pointer(1, 50, 100))
    canvas.onPointerMove(pointer(2, 250, 100))
    expect(editor.viewport).toEqual({ offsetX: -150, offsetY: -100, scale: 2 })
    expect(editor.selection).toEqual([])
  })

  it('stops when a finger lifts, and the next touch starts afresh', () => {
    const { editor, canvas } = startCanvas('hand')
    canvas.onPointerDown(pointer(1, 100, 100))
    canvas.onPointerDown(pointer(2, 200, 100))
    canvas.onPointerUp(pointer(2, 200, 100))
    canvas.onPointerMove(pointer(1, 0, 0))
    expect(editor.viewport.offsetX).toBe(0)
    canvas.onPointerUp(pointer(1, 0, 0))
    canvas.onPointerDown(pointer(3, 10, 10))
    canvas.onPointerMove(pointer(3, 20, 10))
    expect(editor.viewport.offsetX).toBe(10)
  })
})
