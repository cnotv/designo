// Moving, resizing and rotating what is selected, and what a drag snaps to.
import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect, waitFor } from 'storybook/test'
import { nextTick } from 'vue'
import { userEvent } from '../testing/userEvent.ts'
import { commitField } from '../testing/panelFields.ts'
import { rotatePoint } from '../editing/rotation.ts'
import type { Bounds, Point, ResizeHandle } from '../editing/types.ts'
import {
  cancelAt,
  clickAt,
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

export const AltDragCopiesTheLayer: Story = {
  play: async () => {
    const { editor, nodeId } = await setUp()
    const before = openDocument()
    await drag(MIDDLE, moved(MIDDLE, DELTA), { altKey: true })
    // The original stays, and the copy lands where the drag ended and is the one selected.
    await expect(nodeOf(nodeId)).toMatchObject(BOX)
    const [copyId] = editor.selection
    await expect(copyId).not.toBe(nodeId)
    await expect(nodeOf(copyId ?? '')).toMatchObject({
      ...BOX,
      x: BOX.x + DELTA.x,
      y: BOX.y + DELTA.y
    })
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

// Shift keeps the box's proportions: the dimension that changed most leads, the other follows.
const shiftResizeBy = (handle: ResizeHandle, box: Bounds): Story => ({
  play: async () => {
    const { nodeId } = await setUp()
    const { column, row } = RESIZES[handle]
    const before = openDocument()
    const from = at(BOX, column, row)
    await drag(from, moved(from, DELTA), { shiftKey: true })
    const node = nodeOf(nodeId)
    await expect(node?.x).toBeCloseTo(box.x)
    await expect(node?.y).toBeCloseTo(box.y)
    await expect(node?.width).toBeCloseTo(box.width)
    await expect(node?.height).toBeCloseTo(box.height)
    await expectUndoRedo(before)
  }
})

export const ShiftResizeBottomRight = shiftResizeBy('se', {
  x: 100,
  y: 300,
  width: 145,
  height: 96.67
})
export const ShiftResizeTopLeft = shiftResizeBy('nw', {
  x: 122.5,
  y: 315,
  width: 97.5,
  height: 65
})
export const ShiftResizeTop = shiftResizeBy('n', { x: 111.25, y: 315, width: 97.5, height: 65 })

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

export const AClickWithoutADragChangesNothing: Story = {
  play: async () => {
    const { editor } = await setUp()
    const before = openDocument()
    const steps = editor.history.undoStack.length
    await drag(MIDDLE, MIDDLE)
    await expect(openDocument()).toEqual(before)
    await expect(editor.history.undoStack).toHaveLength(steps)
  }
}

export const DraggingPastTheOppositeEdgeFlips: Story = {
  play: async () => {
    const { nodeId } = await setUp()
    const before = openDocument()
    const from = at(BOX, 1, 0.5)
    await drag(from, moved(from, { x: -180, y: 0 }), { ctrlKey: true })
    await expect(nodeOf(nodeId)).toMatchObject({ ...BOX, x: 40, width: 60 })
    await expectUndoRedo(before)
  }
}

export const AFrameMovesAndTurnsWithWhatItHolds: Story = {
  play: async () => {
    await waitForCanvas(SAMPLES.scratch)
    const { editor } = storyStores()
    await userEvent.keyboard('f')
    await drag({ x: 100, y: 300 }, { x: 200, y: 400 })
    const [frame = ''] = editor.selection
    const child = await drawRectangle({ x: 175, y: 340 }, { x: 195, y: 360 })
    const loose = await drawRectangle({ x: 320, y: 300 }, { x: 360, y: 340 })
    editor.select([frame, child])
    const before = openDocument()
    await userEvent.keyboard('{Shift>}{ArrowRight}{/Shift}{ArrowDown}')
    await expect(nodeOf(frame)).toMatchObject({ x: 110, y: 301 })
    await expect(nodeOf(child)).toMatchObject({ x: 185, y: 341 })
    await expect(nodeOf(loose)).toMatchObject({ x: 320, y: 300 })
    await expectUndoRedo(before, 2)

    editor.select([frame])
    await nextTick()
    const upright = openDocument()
    await commitField('Rotation', '90')
    await expect(nodeOf(frame)?.rotation).toBe(90)
    await expect(nodeOf(child)).toMatchObject({ rotation: 90, x: 150, y: 376 })
    await expectUndoRedo(upright)
  }
}

// A 40 by 40 box in a 400 by 300 frame beside a 60 by 60 one, and a hidden box further down.
const setUpSnapping = async () => {
  await waitForCanvas(SAMPLES.scratch)
  const { editor } = storyStores()
  await userEvent.keyboard('f')
  await drag({ x: 0, y: 300 }, { x: 400, y: 600 })
  await drawRectangle({ x: 270, y: 400 }, { x: 330, y: 460 })
  const hidden = await drawRectangle({ x: 90, y: 500 }, { x: 100, y: 510 })
  editor.updateNode(hidden, { visible: false })
  const mover = await drawRectangle({ x: 50, y: 350 }, { x: 90, y: 390 })
  return { ...storyStores(), mover }
}

// Drags the small box by its middle and says where it landed.
const landing = async (delta: Point, expected: Partial<Bounds>, scale?: number): Promise<void> => {
  const { editor, mover } = await setUpSnapping()
  if (scale) editor.setViewport({ offsetX: 0, offsetY: -800, scale })
  await nextTick()
  const from = { x: 70, y: 370 }
  await drag(from, moved(from, delta))
  await expect(nodeOf(mover)).toMatchObject(expected)
}

const snapMove = (delta: Point, expected: Partial<Bounds>): Story => ({
  play: () => landing(delta, expected)
})

// The right edge lands 4 short of the sibling's left edge.
export const SnapsToASiblingsEdge = snapMove({ x: 176, y: 0 }, { x: 230 })
// The centre lands 3 short of the sibling's centre.
export const SnapsCentreToCentre = snapMove({ x: 0, y: 57 }, { y: 410 })
export const SnapsToTheFramesEdge = snapMove({ x: -47, y: 0 }, { x: 0 })
export const DoesNotSnapFromFurtherAway = snapMove({ x: 20, y: 20 }, { x: 70, y: 370 })
// Level with the hidden box's left edge, which pulls nothing.
export const HiddenLayersDoNotPull = snapMove({ x: 43, y: 20 }, { x: 93 })

// At four times the zoom the same 4 short is 16 pixels on screen, out of reach.
export const SnappingReachesLessWhenZoomedIn: Story = {
  play: () => landing({ x: 176, y: 0 }, { x: 226 }, 4)
}

const snapResize = (column: number, row: number, delta: Point, expected: Bounds): Story => ({
  play: async () => {
    const { mover } = await setUpSnapping()
    const from = at({ x: 50, y: 350, width: 40, height: 40 }, column, row)
    await drag(from, moved(from, delta))
    await expect(nodeOf(mover)).toMatchObject(expected)
  }
})

// The east edge lands 3 short of the sibling: only that edge snaps.
export const ResizingSnapsTheDraggedEdge = snapResize(
  1,
  0.5,
  { x: 177, y: 3 },
  { x: 50, y: 350, width: 220, height: 40 }
)
export const ResizingSnapsToTheFrame = snapResize(
  0.5,
  0,
  { x: 0, y: -47 },
  { x: 50, y: 300, width: 40, height: 90 }
)

// A click is no move: a neighbour 3 short of the box's edge must not pull it when the pointer
// went nowhere.
export const AClickDoesNotMoveALayer: Story = {
  play: async () => {
    const { mover } = await setUpSnapping()
    await drawRectangle({ x: 93, y: 420 }, { x: 140, y: 470 })
    await userEvent.keyboard('v')
    const before = { x: nodeOf(mover)?.x, y: nodeOf(mover)?.y }
    await clickAt({ x: 70, y: 370 })
    await expect(nodeOf(mover)).toMatchObject({ x: before.x, y: before.y })
  }
}
