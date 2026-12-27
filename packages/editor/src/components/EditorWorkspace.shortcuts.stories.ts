// Every keyboard shortcut of the editor, and the places that keep their keys to themselves.
import { getPathContours, type DesignNode } from '@designo/core'
import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect, spyOn, waitFor, within } from 'storybook/test'
import { showLeftTab } from '../testing/leftTabs.ts'
import { userEvent } from '../testing/userEvent.ts'
import type { Point } from '../editing/types.ts'
import { clickAt, drag, rightClickAt } from '../testing/canvasGestures.ts'
import {
  drawRectangle,
  expectUndoRedo,
  nodeIds,
  nodeOf,
  openDocument,
  selectedNode
} from '../testing/storyDocument.ts'
import { SAMPLES, storyStores, waitForCanvas } from '../testing/storyHarness.ts'
import { openTextBox } from '../testing/textField.ts'
import EditorWorkspace from './EditorWorkspace.vue'

const meta = {
  title: 'Editor/Keyboard shortcuts',
  component: EditorWorkspace,
  parameters: { sample: SAMPLES.scratch }
} satisfies Meta<typeof EditorWorkspace>

export default meta
type Story = StoryObj<typeof meta>

const screen = () => within(document.body)

// Two rectangles below the sample's background frame, the second in front, both left selected
// one at a time.
const BACK = { from: { x: 40, y: 290 }, to: { x: 140, y: 360 }, inside: { x: 60, y: 300 } }
const FRONT = { from: { x: 100, y: 320 }, to: { x: 200, y: 390 }, inside: { x: 180, y: 380 } }

const setUp = async () => {
  await waitForCanvas(SAMPLES.scratch)
  const back = await drawRectangle(BACK.from, BACK.to)
  const front = await drawRectangle(FRONT.from, FRONT.to)
  return { ...storyStores(), back, front }
}

const node = (nodeId: string): DesignNode => nodeOf(nodeId) as DesignNode

const isInFront = (first: string, second: string): boolean => node(first).order > node(second).order

const addedSince = (before: readonly string[]): string[] =>
  nodeIds().filter((nodeId) => !before.includes(nodeId))

export const ToolKeys: Story = {
  play: async () => {
    await waitForCanvas(SAMPLES.scratch)
    const { editor } = storyStores()
    const keys = {
      v: 'select',
      h: 'hand',
      f: 'frame',
      r: 'rectangle',
      o: 'ellipse',
      l: 'line',
      p: 'pen',
      y: 'polygon',
      t: 'text'
    }
    await Object.entries(keys).reduce<Promise<void>>(async (previous, [key, tool]) => {
      await previous
      await userEvent.keyboard(key)
      await expect(editor.tool).toBe(tool)
    }, Promise.resolve())
    await userEvent.keyboard('{Shift>}R{/Shift}')
    await expect(editor.tool).toBe('text')
  }
}

export const SpaceHeldPans: Story = {
  play: async () => {
    await waitForCanvas(SAMPLES.scratch)
    const { interaction } = storyStores()
    const user = userEvent.setup()
    await user.keyboard('[Space>]')
    await expect(interaction.spaceHeld).toBe(true)
    await user.keyboard('[/Space]')
    await expect(interaction.spaceHeld).toBe(false)
  }
}

const nudge = (keys: string, dx: number, dy: number): Story => ({
  play: async () => {
    const { front } = await setUp()
    const before = openDocument()
    const { x, y } = node(front)
    await userEvent.keyboard(keys)
    await expect(node(front)).toMatchObject({ x: x + dx, y: y + dy })
    await expectUndoRedo(before)
  }
})

export const ArrowLeft = nudge('{ArrowLeft}', -1, 0)
export const ArrowRight = nudge('{ArrowRight}', 1, 0)
export const ArrowUp = nudge('{ArrowUp}', 0, -1)
export const ArrowDown = nudge('{ArrowDown}', 0, 1)
export const ShiftArrowNudgesFurther = nudge('{Shift>}{ArrowRight}{/Shift}', 10, 0)

const remove = (key: string): Story => ({
  play: async () => {
    const { front } = await setUp()
    const before = openDocument()
    await userEvent.keyboard(key)
    await expect(nodeOf(front)).toBeUndefined()
    await expectUndoRedo(before)
  }
})

export const DeleteKey = remove('{Delete}')
export const BackspaceKey = remove('{Backspace}')

export const EscapeClearsTheSelection: Story = {
  play: async () => {
    const { editor } = await setUp()
    await userEvent.keyboard('h')
    await userEvent.keyboard('{Escape}')
    await expect(editor.selection).toEqual([])
    await expect(editor.tool).toBe('select')
  }
}

export const EnterEditsTheSelectedText: Story = {
  play: async () => {
    await waitForCanvas(SAMPLES.scratch)
    await userEvent.keyboard('v')
    await clickAt({ x: 50, y: 50 })
    await userEvent.keyboard('{Enter}')
    await openTextBox()
    await userEvent.keyboard('{Escape}')
  }
}

export const ModifierASelectsEverything: Story = {
  play: async () => {
    const { editor, back, front } = await setUp()
    await userEvent.keyboard('{Control>}a{/Control}')
    await expect(editor.selection).toEqual(expect.arrayContaining([back, front]))
    const current = openDocument()
    const topLevel = Object.values(current.nodes).filter(
      (child) => child.parentId === current.rootId
    )
    await expect(editor.selection).toHaveLength(topLevel.length)
  }
}

export const ModifierDDuplicates: Story = {
  play: async () => {
    await setUp()
    const before = openDocument()
    const ids = nodeIds()
    await userEvent.keyboard('{Control>}d{/Control}')
    await expect(addedSince(ids)).toHaveLength(1)
    await expect(selectedNode().type).toBe('rectangle')
    await expectUndoRedo(before)
  }
}

export const CopyThenPaste: Story = {
  play: async () => {
    await setUp()
    const before = openDocument()
    const ids = nodeIds()
    await userEvent.keyboard('{Control>}c{/Control}')
    await expect(openDocument()).toEqual(before)
    await userEvent.keyboard('{Control>}v{/Control}')
    await expect(addedSince(ids)).toHaveLength(1)
    await expectUndoRedo(before)
  }
}

export const CutThenPaste: Story = {
  play: async () => {
    const { front } = await setUp()
    const before = openDocument()
    await userEvent.keyboard('{Control>}x{/Control}')
    await expect(nodeOf(front)).toBeUndefined()
    await expectUndoRedo(before)
    const ids = nodeIds()
    await userEvent.keyboard('{Control>}v{/Control}')
    await expect(addedSince(ids)).toHaveLength(1)
  }
}

const reorder = (keys: string, picked: 'back' | 'front'): Story => ({
  play: async () => {
    const stores = await setUp()
    await userEvent.keyboard('v')
    await clickAt(picked === 'back' ? BACK.inside : FRONT.inside)
    const before = openDocument()
    const other = picked === 'back' ? stores.front : stores.back
    await userEvent.keyboard(keys)
    await expect(isInFront(stores[picked], other)).toBe(picked === 'back')
    await expectUndoRedo(before)
  }
})

export const BringForwardKey = reorder('{Control>}[BracketRight]{/Control}', 'back')
export const BringToFrontKey = reorder('{Control>}{Shift>}[BracketRight]{/Shift}{/Control}', 'back')
export const SendBackwardKey = reorder('{Control>}[BracketLeft]{/Control}', 'front')
export const SendToBackKey = reorder('{Control>}{Shift>}[BracketLeft]{/Shift}{/Control}', 'front')

export const GroupAndUngroup: Story = {
  play: async () => {
    const { editor, back, front } = await setUp()
    await userEvent.keyboard('v')
    await clickAt(BACK.inside)
    await clickAt(FRONT.inside, { shiftKey: true })
    const apart = openDocument()
    await userEvent.keyboard('{Control>}g{/Control}')
    const group = selectedNode()
    await expect(group.type).toBe('group')
    await expect(node(front).parentId).toBe(group.id)
    const grouped = openDocument()
    await userEvent.keyboard('{Control>}{Shift>}g{/Shift}{/Control}')
    await expect(nodeOf(group.id)).toBeUndefined()
    await expect(node(back).parentId).toBe(node(front).parentId)
    await expect(editor.selection).toEqual([back, front])
    await expectUndoRedo(grouped)
    await expectUndoRedo(apart, 2)
  }
}

export const UndoAndRedoKeys: Story = {
  play: async () => {
    const { front } = await setUp()
    await userEvent.keyboard('{Control>}z{/Control}')
    await expect(nodeOf(front)).toBeUndefined()
    await userEvent.keyboard('{Control>}{Shift>}z{/Shift}{/Control}')
    await expect(nodeOf(front)).toBeTruthy()
    await userEvent.keyboard('{Control>}z{/Control}')
    await userEvent.keyboard('{Control>}y{/Control}')
    await expect(nodeOf(front)).toBeTruthy()
  }
}

export const ModifierShiftEExports: Story = {
  play: async () => {
    await setUp()
    const download = spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
    await userEvent.keyboard('{Control>}{Shift>}e{/Shift}{/Control}')
    await waitFor(() => expect(download).toHaveBeenCalled())
    download.mockRestore()
  }
}

export const ZoomKeys: Story = {
  play: async () => {
    await waitForCanvas(SAMPLES.scratch)
    const { editor } = storyStores()
    const fitted = editor.viewport.scale
    await userEvent.keyboard('{Shift>}[Digit0]{/Shift}')
    await expect(editor.viewport.scale).toBeCloseTo(1)
    await expect(screen().getByRole('button', { name: /^Zoom/ })).toHaveTextContent('100%')
    await userEvent.keyboard('{Shift>}[Digit1]{/Shift}')
    await expect(editor.viewport.scale).toBeCloseTo(fitted)
  }
}

export const ZoomToSelectionKey: Story = {
  play: async () => {
    await waitForCanvas(SAMPLES.scratch)
    const { editor } = storyStores()
    await drawRectangle({ x: 40, y: 290 }, { x: 100, y: 330 })
    const fitted = editor.viewport.scale
    await userEvent.keyboard('{Shift>}[Digit2]{/Shift}')
    await expect(editor.viewport.scale).toBeGreaterThan(fitted)
  }
}

const CORNERS: readonly Point[] = [
  { x: 60, y: 300 },
  { x: 200, y: 300 },
  { x: 200, y: 420 }
]

const placePath = async (): Promise<void> => {
  await waitForCanvas(SAMPLES.scratch)
  await userEvent.keyboard('p')
  await CORNERS.reduce<Promise<void>>(async (previous, corner) => {
    await previous
    await clickAt(corner)
  }, Promise.resolve())
}

const finishPath = (key: string): Story => ({
  play: async () => {
    await placePath()
    const { editor } = storyStores()
    const before = openDocument()
    await userEvent.keyboard(key)
    await expect(editor.pathDraft).toBeUndefined()
    await expect(selectedNode().type).toBe('path')
    await expectUndoRedo(before)
  }
})

export const EnterFinishesAPath = finishPath('{Enter}')
export const EscapeFinishesAPath = finishPath('{Escape}')

const anchorCount = (nodeId: string): number =>
  getPathContours(node(nodeId).pathData ?? '').flatMap((contour) => contour.anchors).length

const openAnchors = async () => {
  await placePath()
  await userEvent.keyboard('{Enter}')
  const nodeId = selectedNode().id
  await userEvent.keyboard('{Enter}')
  const { editor } = storyStores()
  await expect(editor.pathEdit?.nodeId).toBe(nodeId)
  return { editor, nodeId }
}

const removeAnchor = (key: string): Story => ({
  play: async () => {
    const { nodeId } = await openAnchors()
    const before = openDocument()
    await clickAt({ x: 200, y: 300 })
    await userEvent.keyboard(key)
    await expect(anchorCount(nodeId)).toBe(CORNERS.length - 1)
    await expectUndoRedo(before)
  }
})

export const DeleteRemovesAPickedAnchor = removeAnchor('{Delete}')
export const BackspaceRemovesAPickedAnchor = removeAnchor('{Backspace}')

const leaveAnchors = (key: string): Story => ({
  play: async () => {
    const { editor, nodeId } = await openAnchors()
    await userEvent.keyboard(key)
    await expect(editor.pathEdit).toBeUndefined()
    await expect(editor.selection).toEqual([nodeId])
  }
})

export const EnterLeavesTheAnchors = leaveAnchors('{Enter}')
export const EscapeLeavesTheAnchors = leaveAnchors('{Escape}')

// Keys that would change something if the editor took them.
const KEYS = 'r{Delete}{Backspace}{ArrowRight}{Control>}d{/Control}'

export const AFieldKeepsItsKeys: Story = {
  play: async () => {
    const { editor, front } = await setUp()
    const before = openDocument()
    const field = screen().getByRole('spinbutton', { name: 'X' })
    await userEvent.click(field)
    await userEvent.keyboard('{Control>}d{/Control}r{Control>}a{/Control}')
    await expect(editor.tool).toBe('select')
    await expect(editor.selection).toEqual([front])
    await expect(openDocument()).toEqual(before)
    await userEvent.keyboard('{Escape}')
    await expect(field).not.toHaveFocus()
  }
}

export const AMenuKeepsItsKeys: Story = {
  play: async () => {
    const { editor, front } = await setUp()
    const before = openDocument()
    await rightClickAt(FRONT.inside)
    await screen().findByRole('menu')
    await userEvent.keyboard(KEYS)
    await expect(editor.tool).toBe('select')
    await expect(editor.selection).toEqual([front])
    await expect(openDocument()).toEqual(before)
    await userEvent.keyboard('{Escape}')
    await waitFor(() => expect(screen().queryByRole('menu')).toBeNull())
  }
}

export const ADialogKeepsItsKeys: Story = {
  play: async () => {
    const { editor, front } = await setUp()
    const before = openDocument()
    await userEvent.click(screen().getByRole('button', { name: 'Share' }))
    await screen().findByRole('dialog')
    await userEvent.keyboard(KEYS)
    await expect(editor.tool).toBe('select')
    await expect(editor.selection).toEqual([front])
    await expect(openDocument()).toEqual(before)
    await userEvent.keyboard('{Escape}')
    await waitFor(() => expect(screen().queryByRole('dialog')).toBeNull())
  }
}

// A frame on the page holding one box, both below the sample's background frame.
const drawHolder = async (): Promise<{ frame: string; box: string }> => {
  await waitForCanvas(SAMPLES.scratch)
  await userEvent.keyboard('f')
  await drag({ x: 100, y: 300 }, { x: 300, y: 420 })
  const frame = selectedNode().id
  const box = await drawRectangle({ x: 120, y: 320 }, { x: 170, y: 370 })
  return { frame, box }
}

const childrenOf = (parentId: string): DesignNode[] =>
  nodeIds()
    .map(node)
    .filter((child) => child.parentId === parentId)
    .toSorted((first, second) => first.order - second.order)

export const DuplicatingAFrameCopiesWhatItHolds: Story = {
  play: async () => {
    const { frame, box } = await drawHolder()
    const { editor } = storyStores()
    // Both picked, and only the outermost is copied.
    editor.select([frame, box])
    const before = openDocument()
    const ids = nodeIds()
    await userEvent.keyboard('{Control>}d{/Control}')
    await expect(addedSince(ids)).toHaveLength(2)
    const copy = selectedNode()
    await expect(copy).toMatchObject({
      x: 110,
      y: 310,
      width: 200,
      parentId: openDocument().rootId
    })
    await expect(childrenOf(copy.id)).toMatchObject([{ type: 'rectangle', x: 130, y: 330 }])
    await expect(node(box)).toMatchObject({ x: 120, y: 320 })
    await expect(isInFront(copy.id, frame)).toBe(true)
    await expectUndoRedo(before)
  }
}

export const PastingAgainCascades: Story = {
  play: async () => {
    const { frame } = await drawHolder()
    await userEvent.keyboard('{Control>}c{/Control}{Control>}v{/Control}')
    await expect(selectedNode()).toMatchObject({ parentId: frame, x: 130 })
    await userEvent.keyboard('{Control>}v{/Control}')
    await expect(selectedNode()).toMatchObject({ parentId: frame, x: 140 })
  }
}

export const PastingOntoThePageWhenTheFrameIsGone: Story = {
  play: async () => {
    const { frame } = await drawHolder()
    const { editor } = storyStores()
    await userEvent.keyboard('{Control>}c{/Control}')
    editor.select([frame])
    await userEvent.keyboard('{Delete}')
    await userEvent.keyboard('{Control>}v{/Control}')
    await expect(selectedNode().parentId).toBe(openDocument().rootId)
  }
}

export const NothingToCopy: Story = {
  play: async () => {
    const { editor } = await setUp()
    await userEvent.keyboard('{Escape}')
    const before = openDocument()
    await userEvent.keyboard('{Control>}c{/Control}{Control>}v{/Control}{Control>}d{/Control}')
    await expect(openDocument()).toEqual(before)
    await expect(editor.selection).toEqual([])
  }
}

export const DeletingAFrameAndItsChildIsOneStep: Story = {
  play: async () => {
    const { frame, box } = await drawHolder()
    const { editor } = storyStores()
    editor.select([box, frame])
    const before = openDocument()
    await userEvent.keyboard('{Delete}')
    await expect(nodeOf(frame)).toBeUndefined()
    await expect(nodeOf(box)).toBeUndefined()
    await expectUndoRedo(before)
  }
}

export const GroupingNeedsOneParent: Story = {
  play: async () => {
    const { box } = await drawHolder()
    const loose = await drawRectangle({ x: 320, y: 320 }, { x: 370, y: 370 })
    storyStores().editor.select([box, loose])
    const before = openDocument()
    await userEvent.keyboard('{Control>}g{/Control}')
    await expect(openDocument()).toEqual(before)
  }
}

export const AGroupTakesTheLowestPlace: Story = {
  play: async () => {
    const { editor, back, front } = await setUp()
    const top = await drawRectangle({ x: 220, y: 300 }, { x: 260, y: 340 })
    editor.select([back, front])
    await userEvent.keyboard('{Control>}g{/Control}')
    const group = selectedNode()
    await expect(group).toMatchObject({ x: 40, y: 290, width: 160, height: 100 })
    await expect(childrenOf(group.id).map((child) => child.id)).toEqual([back, front])
    await expect(isInFront(top, group.id)).toBe(true)
  }
}

// Three layers above the sample's own two, drawn so that a is behind and c in front.
const drawStack = async () => {
  await waitForCanvas(SAMPLES.scratch)
  const under = childrenOf(openDocument().rootId).map((child) => child.id)
  const a = await drawRectangle({ x: 40, y: 290 }, { x: 80, y: 330 })
  const b = await drawRectangle({ x: 100, y: 290 }, { x: 140, y: 330 })
  const c = await drawRectangle({ x: 160, y: 290 }, { x: 200, y: 330 })
  const names: Record<string, string> = {
    [a]: 'a',
    [b]: 'b',
    [c]: 'c',
    ...Object.fromEntries(under.map((nodeId, position) => [nodeId, `under${position}`]))
  }
  const stack = (): string[] =>
    childrenOf(openDocument().rootId).map((child) => names[child.id] ?? child.id)
  return { ids: { a, b, c }, stack }
}

const FORWARD = '{Control>}[BracketRight]{/Control}'
const BACKWARD = '{Control>}[BracketLeft]{/Control}'
const FRONTMOST = '{Control>}{Shift>}[BracketRight]{/Shift}{/Control}'
const BACKMOST = '{Control>}{Shift>}[BracketLeft]{/Shift}{/Control}'

const restack = (keys: string, picked: ('a' | 'b' | 'c')[], expected: string): Story => ({
  play: async () => {
    const { ids, stack } = await drawStack()
    storyStores().editor.select(picked.map((name) => ids[name]))
    const before = openDocument()
    await userEvent.keyboard(keys)
    await expect(stack().join(' ')).toBe(expected)
    await expectUndoRedo(before)
  }
})

export const OneStepForward = restack(FORWARD, ['a'], 'under0 under1 b a c')
export const OneStepBackward = restack(BACKWARD, ['c'], 'under0 under1 a c b')
export const AllTheWayForward = restack(FRONTMOST, ['a'], 'under0 under1 b c a')
export const AllTheWayBack = restack(BACKMOST, ['c'], 'c under0 under1 a b')
export const TwoLayersToTheFront = restack(FRONTMOST, ['a', 'b'], 'under0 under1 c a b')
export const TwoLayersOneStepForward = restack(FORWARD, ['a', 'b'], 'under0 under1 c a b')
export const TwoLayersToTheBack = restack(BACKMOST, ['b', 'c'], 'b c under0 under1 a')

export const NothingFurtherThanTheEnd: Story = {
  play: async () => {
    const { ids, stack } = await drawStack()
    const { editor } = storyStores()
    const before = openDocument()
    editor.select([ids.c])
    await userEvent.keyboard(FORWARD + FRONTMOST)
    editor.select([childrenOf(openDocument().rootId)[0]?.id ?? ''])
    await userEvent.keyboard(BACKMOST)
    await expect(openDocument()).toEqual(before)
    await expect(stack().join(' ')).toBe('under0 under1 a b c')
  }
}

const copyInstanceWithItsStyles = async (): Promise<void> => {
  await waitForCanvas(SAMPLES.components)
  await showLeftTab('Pages')
  await userEvent.click(
    within(screen().getByRole('region', { name: 'Pages' })).getByRole('button', {
      name: 'Instances'
    })
  )
  await showLeftTab('Layers')
  storyStores().editor.select(['order-button'])
  await userEvent.keyboard('{Control>}c{/Control}')
}

export const PastingAnInstanceIntoItsOwnFileKeepsTheLink: Story = {
  parameters: { sample: SAMPLES.components },
  play: async () => {
    await copyInstanceWithItsStyles()
    await userEvent.keyboard('{Control>}v{/Control}')
    await expect(selectedNode().id).not.toBe('order-button')
    await expect(selectedNode().sourceId).toBe(nodeOf('order-button')?.sourceId)
  }
}

export const PastingAnInstanceIntoAnotherFileDetachesIt: Story = {
  parameters: { sample: SAMPLES.components },
  play: async () => {
    await copyInstanceWithItsStyles()
    storyStores().route.openFile(SAMPLES.scratch)
    await waitForCanvas(SAMPLES.scratch)
    const ids = nodeIds()
    await userEvent.keyboard('{Control>}v{/Control}')
    const added = addedSince(ids).map(node)
    await expect(added.length).toBeGreaterThan(1)
    await expect(added.filter((child) => child.sourceId || child.bindings)).toEqual([])
  }
}

export const TabStepsThroughTheLayers: Story = {
  play: async () => {
    const { editor, back, front } = await setUp()
    await userEvent.keyboard('{Escape}')
    await expect(editor.selection).toEqual([])
    // The panel lists the front layer first, so Tab goes from it towards the back.
    await userEvent.keyboard('{Tab}')
    await expect(editor.selection).toEqual([front])
    await userEvent.keyboard('{Tab}')
    await expect(editor.selection).toEqual([back])
    await userEvent.keyboard('{Shift>}{Tab}{/Shift}')
    await expect(editor.selection).toEqual([front])
  }
}

export const ShiftAAddsAutoLayout: Story = {
  play: async () => {
    const { editor, back, front } = await setUp()
    await clickAt(BACK.inside)
    await clickAt(FRONT.inside, { shiftKey: true })
    const before = openDocument()
    await userEvent.keyboard('{Shift>}a{/Shift}')
    const frame = selectedNode()
    await expect(editor.selection).toEqual([frame.id])
    await expect(frame).toMatchObject({ type: 'frame', name: 'Auto layout' })
    await expect(frame.layoutMode).not.toBe('none')
    await expect(node(back).parentId).toBe(frame.id)
    await expect(node(front).parentId).toBe(frame.id)
    await expectUndoRedo(before)
  }
}
