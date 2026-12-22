// Drawing paths with the pen, and editing their anchors and bezier handles.
import { getPathContours } from '@designo/core'
import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect } from 'storybook/test'
import { userEvent } from '../testing/userEvent.ts'
import type { Point } from '../editing/types.ts'
import { clickAt, doubleClickAt, drag } from '../testing/canvasGestures.ts'
import {
  expectUndoRedo,
  nodeIds,
  nodeOf,
  rounded,
  openDocument,
  selectedNode
} from '../testing/storyDocument.ts'
import { SAMPLES, storyStores, waitForCanvas } from '../testing/storyHarness.ts'
import EditorWorkspace from './EditorWorkspace.vue'

const meta = {
  title: 'Editor/Paths',
  component: EditorWorkspace,
  parameters: { sample: SAMPLES.scratch }
} satisfies Meta<typeof EditorWorkspace>

export default meta
type Story = StoryObj<typeof meta>

const FIRST: Point = { x: 60, y: 300 }
const SECOND: Point = { x: 200, y: 300 }
const THIRD: Point = { x: 200, y: 420 }

const setUpPen = async () => {
  await waitForCanvas(SAMPLES.scratch)
  await userEvent.keyboard('p')
  return storyStores()
}

// Anchors in the page's coordinates.
const anchorsOf = (nodeId: string) => {
  const node = nodeOf(nodeId)
  if (!node) return []
  return rounded(getPathContours(node.pathData)).flatMap((contour) =>
    contour.anchors.map((anchor) => ({
      ...anchor,
      x: node.x + anchor.x,
      y: node.y + anchor.y
    }))
  )
}

const isClosed = (nodeId: string): boolean =>
  getPathContours(nodeOf(nodeId)?.pathData ?? '').every((contour) => contour.closed)

const placeThree = async (): Promise<void> => {
  await clickAt(FIRST)
  await clickAt(SECOND)
  await clickAt(THIRD)
}

const finishWith = (key: '{Enter}' | '{Escape}'): Story => ({
  play: async () => {
    const { editor } = await setUpPen()
    const before = openDocument()
    await placeThree()
    await expect(editor.pathDraft?.points).toHaveLength(3)
    await expect(openDocument()).toEqual(before)
    await userEvent.keyboard(key)
    await expect(editor.pathDraft).toBeUndefined()
    await expect(anchorsOf(selectedNode().id)).toMatchObject([FIRST, SECOND, THIRD])
    await expect(isClosed(selectedNode().id)).toBe(false)
    await expectUndoRedo(before)
  }
})

export const EnterFinishesAnOpenPath = finishWith('{Enter}')
export const EscapeKeepsWhatWasDrawn = finishWith('{Escape}')

export const ClickingTheFirstPointCloses: Story = {
  play: async () => {
    await setUpPen()
    const before = openDocument()
    await placeThree()
    await clickAt(FIRST)
    await expect(anchorsOf(selectedNode().id)).toHaveLength(3)
    await expect(isClosed(selectedNode().id)).toBe(true)
    await expectUndoRedo(before)
  }
}

export const DraggingAPointBendsTheCurve: Story = {
  play: async () => {
    await setUpPen()
    const before = openDocument()
    await clickAt(FIRST)
    await drag(SECOND, { x: SECOND.x + 40, y: SECOND.y + 30 })
    await clickAt(THIRD)
    await userEvent.keyboard('{Enter}')
    const [, second] = anchorsOf(selectedNode().id)
    await expect(second?.handleOut).toBeTruthy()
    await expectUndoRedo(before)
  }
}

export const EscapeWithOnePointLeavesNothing: Story = {
  play: async () => {
    const { editor } = await setUpPen()
    const before = openDocument()
    await clickAt(FIRST)
    await userEvent.keyboard('{Escape}')
    await expect(editor.pathDraft).toBeUndefined()
    await expect(openDocument()).toEqual(before)
  }
}

// A closed triangle with its anchors shown for editing.
const setUpEdit = async () => {
  const stores = await setUpPen()
  await placeThree()
  await clickAt(FIRST)
  const nodeId = selectedNode().id
  await userEvent.keyboard('{Enter}')
  await expect(stores.editor.pathEdit?.nodeId).toBe(nodeId)
  return { ...stores, nodeId }
}

export const DoubleClickOpensTheAnchors: Story = {
  play: async () => {
    const { editor } = await setUpPen()
    await placeThree()
    await clickAt(FIRST)
    const nodeId = selectedNode().id
    await doubleClickAt({ x: 170, y: 340 })
    await expect(editor.pathEdit?.nodeId).toBe(nodeId)
  }
}

export const MoveAnAnchor: Story = {
  play: async () => {
    const { nodeId } = await setUpEdit()
    const before = openDocument()
    const target = { x: 240, y: 280 }
    await drag(SECOND, target)
    const [, second] = anchorsOf(nodeId)
    await expect(second?.x).toBeCloseTo(target.x)
    await expect(second?.y).toBeCloseTo(target.y)
    await expectUndoRedo(before)
  }
}

export const AddAnAnchorOnTheOutline: Story = {
  play: async () => {
    const { nodeId } = await setUpEdit()
    const before = openDocument()
    await doubleClickAt({ x: 130, y: 300 })
    await expect(anchorsOf(nodeId)).toHaveLength(4)
    await expectUndoRedo(before)
  }
}

const removeWith = (key: '{Delete}' | '{Backspace}'): Story => ({
  play: async () => {
    const { nodeId } = await setUpEdit()
    await doubleClickAt({ x: 130, y: 300 })
    const before = openDocument()
    await clickAt(SECOND)
    await userEvent.keyboard(key)
    await expect(anchorsOf(nodeId)).toHaveLength(3)
    await expect(nodeIds()).toContain(nodeId)
    await expectUndoRedo(before)
  }
})

export const DeleteRemovesAnAnchor = removeWith('{Delete}')
export const BackspaceRemovesAnAnchor = removeWith('{Backspace}')

export const ToggleDragAndRemoveAHandle: Story = {
  play: async () => {
    const { nodeId } = await setUpEdit()
    const corner = openDocument()
    await doubleClickAt(SECOND)
    const smooth = anchorsOf(nodeId)[1]
    await expect(smooth?.handleOut).toBeTruthy()
    await expectUndoRedo(corner)

    const handle = smooth?.handleOut
    if (!smooth || !handle) throw new Error('The anchor has no handle to drag')
    // A handle is kept relative to its anchor.
    const onPage = { x: smooth.x + handle.x, y: smooth.y + handle.y }
    const beforeDrag = openDocument()
    await drag(onPage, { x: onPage.x + 30, y: onPage.y - 20 })
    await expect(anchorsOf(nodeId)[1]?.handleOut).not.toEqual(handle)
    await expectUndoRedo(beforeDrag)

    const dragged = anchorsOf(nodeId)[1]?.handleOut
    const moved = anchorsOf(nodeId)[1]
    if (!dragged || !moved) throw new Error('The dragged handle is gone')
    const beforeRemove = openDocument()
    await doubleClickAt({ x: moved.x + dragged.x, y: moved.y + dragged.y })
    await expect(anchorsOf(nodeId)[1]?.handleOut).toBeFalsy()
    await expectUndoRedo(beforeRemove)
  }
}

const leaveWith = (key: '{Escape}' | '{Enter}'): Story => ({
  play: async () => {
    const { editor, nodeId } = await setUpEdit()
    await userEvent.keyboard(key)
    await expect(editor.pathEdit).toBeUndefined()
    await expect(editor.selection).toEqual([nodeId])
  }
})

export const EscapeLeavesTheEdit = leaveWith('{Escape}')
export const EnterLeavesTheEdit = leaveWith('{Enter}')
