// Moving, resizing and rotating what is selected, and what a drag snaps to.
import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect, waitFor } from 'storybook/test'
import { userEvent } from '../testing/userEvent.ts'
import { rotatePoint } from '../editing/rotation.ts'
import type { Bounds, Point, ResizeHandle } from '../editing/types.ts'
import {
  cancelAt,
  drag,
  isMarkedAt,
  moveHeld,
  pressAt,
  releaseAt
} from '../testing/canvasGestures.ts'
import {
  drawRectangle,
  expectUndoRedo,
  nodeOf,
  openDocument,
  selectedNode
} from '../testing/storyDocument.ts'
import { SAMPLES, storyStores, waitForCanvas } from '../testing/storyHarness.ts'
import EditorWorkspace from './EditorWorkspace.vue'

const meta = {
  title: 'Editor/Transform',
  component: EditorWorkspace,
  parameters: { sample: SAMPLES.scratch }
} satisfies Meta<typeof EditorWorkspace>

export default meta
type Story = StoryObj<typeof meta>

// Below the sample's background frame, away from every edge a drag could snap to.
const BOX: Bounds = { x: 100, y: 300, width: 120, height: 80 }
const MIDDLE: Point = { x: 160, y: 340 }
const DELTA: Point = { x: 25, y: 15 }

const at = (box: Bounds, column: number, row: number): Point => ({
  x: box.x + box.width * column,
  y: box.y + box.height * row
})
const moved = (point: Point, delta: Point): Point => ({
  x: point.x + delta.x,
  y: point.y + delta.y
})

const setUp = async () => {
  await waitForCanvas(SAMPLES.scratch)
  const nodeId = await drawRectangle(at(BOX, 0, 0), at(BOX, 1, 1))
  return { ...storyStores(), nodeId }
}

export const Move: Story = {
  play: async () => {
    const { nodeId } = await setUp()
    const before = openDocument()
    await drag(MIDDLE, moved(MIDDLE, DELTA))
    await expect(nodeOf(nodeId)).toMatchObject({ ...BOX, x: BOX.x + DELTA.x, y: BOX.y + DELTA.y })
    await expectUndoRedo(before)
  }
}

const RESIZES: Record<ResizeHandle, { column: number; row: number; box: Bounds }> = {
  nw: { column: 0, row: 0, box: { x: 125, y: 315, width: 95, height: 65 } },
  n: { column: 0.5, row: 0, box: { x: 100, y: 315, width: 120, height: 65 } },
  ne: { column: 1, row: 0, box: { x: 100, y: 315, width: 145, height: 65 } },
  e: { column: 1, row: 0.5, box: { x: 100, y: 300, width: 145, height: 80 } },
  se: { column: 1, row: 1, box: { x: 100, y: 300, width: 145, height: 95 } },
  s: { column: 0.5, row: 1, box: { x: 100, y: 300, width: 120, height: 95 } },
  sw: { column: 0, row: 1, box: { x: 125, y: 300, width: 95, height: 95 } },
  w: { column: 0, row: 0.5, box: { x: 125, y: 300, width: 95, height: 80 } }
}

const resizeBy = (handle: ResizeHandle): Story => ({
  play: async () => {
    const { nodeId } = await setUp()
    const { column, row, box } = RESIZES[handle]
    const before = openDocument()
    const from = at(BOX, column, row)
    await drag(from, moved(from, DELTA))
    const node = nodeOf(nodeId)
    await expect(node?.x).toBeCloseTo(box.x)
    await expect(node?.y).toBeCloseTo(box.y)
    await expect(node?.width).toBeCloseTo(box.width)
    await expect(node?.height).toBeCloseTo(box.height)
    await expectUndoRedo(before)
  }
})

export const ResizeTopLeft = resizeBy('nw')
export const ResizeTop = resizeBy('n')
export const ResizeTopRight = resizeBy('ne')
export const ResizeRight = resizeBy('e')
export const ResizeBottomRight = resizeBy('se')
export const ResizeBottom = resizeBy('s')
export const ResizeBottomLeft = resizeBy('sw')
export const ResizeLeft = resizeBy('w')

// Just outside the bottom right corner, where a drag turns instead of resizing.
const ROTATE_FROM: Point = { x: 232, y: 392 }

const rotateBy = (degrees: number, expected: number, shiftKey: boolean): Story => ({
  play: async () => {
    const { nodeId } = await setUp()
    const before = openDocument()
    await drag(ROTATE_FROM, rotatePoint(ROTATE_FROM, MIDDLE, degrees), { shiftKey })
    await expect(nodeOf(nodeId)?.rotation).toBeCloseTo(expected, 0)
    await expect(nodeOf(nodeId)).toMatchObject(BOX)
    await expectUndoRedo(before)
  }
})

export const Rotate = rotateBy(37, 37, false)
export const ShiftRotatesInSteps = rotateBy(37, 30, true)

// A second box whose left edge the first one is dragged towards.
const NEIGHBOUR = { from: { x: 300, y: 450 }, to: { x: 380, y: 500 } }
// Leaves the dragged box's left edge 3 world units short of the neighbour's.
const NEARLY_ALIGNED: Point = { x: MIDDLE.x + 197, y: MIDDLE.y + 15 }

const setUpNeighbour = async () => {
  await waitForCanvas(SAMPLES.scratch)
  await drawRectangle(NEIGHBOUR.from, NEIGHBOUR.to)
  const nodeId = await drawRectangle(at(BOX, 0, 0), at(BOX, 1, 1))
  return { ...storyStores(), nodeId }
}

export const SnapsToAnEdgeAndShowsAGuide: Story = {
  play: async () => {
    const { interaction, nodeId } = await setUpNeighbour()
    const guideAt = { x: NEIGHBOUR.from.x, y: (BOX.y + NEIGHBOUR.from.y) / 2 + 20 }
    await pressAt(MIDDLE)
    await moveHeld(MIDDLE, NEARLY_ALIGNED)
    await expect(interaction.guides).not.toEqual([])
    await waitFor(() => expect(isMarkedAt(guideAt)).toBe(true))
    await releaseAt(NEARLY_ALIGNED)
    await expect(nodeOf(nodeId)?.x).toBe(NEIGHBOUR.from.x)
    await expect(interaction.guides).toEqual([])
  }
}

const withoutSnapping = (modifier: 'ctrlKey' | 'metaKey'): Story => ({
  play: async () => {
    const { interaction, nodeId } = await setUpNeighbour()
    const options = { [modifier]: true }
    await pressAt(MIDDLE, options)
    await moveHeld(MIDDLE, NEARLY_ALIGNED, options)
    await expect(interaction.guides).toEqual([])
    await releaseAt(NEARLY_ALIGNED, options)
    await expect(nodeOf(nodeId)?.x).toBeCloseTo(BOX.x + 197)
  }
})

export const CtrlTurnsSnappingOff = withoutSnapping('ctrlKey')
export const CmdTurnsSnappingOff = withoutSnapping('metaKey')

export const ArrowKeysNudge: Story = {
  play: async () => {
    await setUp()
    const before = openDocument()
    await userEvent.keyboard('{ArrowRight}{ArrowDown}{ArrowDown}')
    await expect(selectedNode()).toMatchObject({ x: BOX.x + 1, y: BOX.y + 2 })
    await userEvent.keyboard('{Shift>}{ArrowLeft}{ArrowUp}{/Shift}')
    await expect(selectedNode()).toMatchObject({ x: BOX.x - 9, y: BOX.y - 8 })
    await expectUndoRedo(before, 5)
  }
}

export const PointerCancelDropsTheDrag: Story = {
  play: async () => {
    const { editor, interaction } = await setUp()
    const before = openDocument()
    const steps = editor.history.undoStack.length
    await pressAt(MIDDLE)
    await moveHeld(MIDDLE, moved(MIDDLE, DELTA))
    await expect(interaction.isBusy).toBe(true)
    await cancelAt(moved(MIDDLE, DELTA))
    await expect(interaction.isBusy).toBe(false)
    await expect(openDocument()).toEqual(before)
    await expect(editor.history.undoStack).toHaveLength(steps)
  }
}
