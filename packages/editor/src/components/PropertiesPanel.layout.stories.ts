// Automatic layout moves what a frame holds, after each change to the frame or to its children.
import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect } from 'storybook/test'
import { userEvent } from '../testing/userEvent.ts'
import { nextTick } from 'vue'
import { drag } from '../testing/canvasGestures.ts'
import { chooseOption, commitField, pressInPanel, properties } from '../testing/panelFields.ts'
import { drawRectangle, nodeOf, selectedNode } from '../testing/storyDocument.ts'
import { SAMPLES, storyStores, waitForCanvas } from '../testing/storyHarness.ts'
import EditorWorkspace from './EditorWorkspace.vue'

const meta = {
  title: 'Editor/Properties/Automatic layout',
  component: EditorWorkspace,
  parameters: { sample: SAMPLES.scratch }
} satisfies Meta<typeof EditorWorkspace>

export default meta
type Story = StoryObj<typeof meta>

// The panel shows the new selection only after Vue has drawn it.
// Focus leaves the last field too, so the shortcuts act again.
const select = async (id: string): Promise<void> => {
  if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
  storyStores().editor.select([id])
  await nextTick()
}

const boxOf = (id: string) => {
  const node = nodeOf(id)
  if (!node) throw new Error(`No layer ${id}`)
  return node
}

// A frame 200 by 130 holding two boxes of different sizes, apart from each other.
const frameWithTwo = async () => {
  await waitForCanvas(SAMPLES.scratch)
  await userEvent.keyboard('f')
  await drag({ x: 40, y: 290 }, { x: 240, y: 420 })
  const frame = selectedNode().id
  const first = await drawRectangle({ x: 60, y: 310 }, { x: 100, y: 340 })
  const second = await drawRectangle({ x: 140, y: 350 }, { x: 200, y: 400 })
  await expect(boxOf(first).parentId).toBe(frame)
  await expect(boxOf(second).parentId).toBe(frame)
  await select(frame)
  return { frame, first, second }
}

// Where a child sits inside its frame.
const placed = (frame: string, child: string): [number, number] => [
  boxOf(child).x - boxOf(frame).x,
  boxOf(child).y - boxOf(frame).y
]

const inRow = async () => {
  const ids = await frameWithTwo()
  await pressInPanel('Row')
  return ids
}

export const DirectionsMoveTheChildren: Story = {
  play: async () => {
    const { frame, first, second } = await inRow()
    await expect(placed(frame, first)).toEqual([0, 0])
    await expect(placed(frame, second)).toEqual([40, 0])
    await pressInPanel('Column')
    await expect(placed(frame, second)).toEqual([0, 30])
    await pressInPanel('Off')
    await expect(boxOf(frame).layoutMode).toBe('none')
  }
}

export const SpacingAndAlignmentMoveTheChildren: Story = {
  play: async () => {
    const { frame, first, second } = await inRow()
    await commitField('Gap', '10')
    await expect(placed(frame, second)).toEqual([50, 0])
    await commitField('Top padding', '5')
    await commitField('Right padding', '5')
    await commitField('Bottom padding', '5')
    await commitField('Left padding', '5')
    await expect(placed(frame, first)).toEqual([5, 5])
    await chooseOption('Align along the layout', 'End')
    await expect(placed(frame, second)).toEqual([135, 5])
    await chooseOption('Align across the layout', 'End')
    await expect(placed(frame, second)).toEqual([135, 75])
  }
}

export const HugAndFillSizing: Story = {
  play: async () => {
    const { frame, first, second } = await inRow()
    await chooseOption('Width sizing', 'Hug contents')
    await expect(boxOf(frame).width).toBe(100)
    await chooseOption('Height sizing', 'Hug contents')
    await expect(boxOf(frame).height).toBe(50)
    await chooseOption('Width sizing', 'Fixed')
    await chooseOption('Height sizing', 'Fixed')
    await commitField('W', '200')
    await commitField('H', '130')
    await select(first)
    await chooseOption('Width sizing', 'Fill container')
    await expect(boxOf(first).width).toBe(140)
    await chooseOption('Height sizing', 'Fill container')
    await expect(boxOf(first).height).toBe(130)
    await expect(placed(frame, second)).toEqual([140, 0])
  }
}

export const ChildrenThatChange: Story = {
  play: async () => {
    const { frame, first, second } = await inRow()
    const third = await drawRectangle({ x: 200, y: 300 }, { x: 220, y: 320 })
    await expect(boxOf(third).parentId).toBe(frame)
    await expect(placed(frame, third)).toEqual([100, 0])
    await select(first)
    await commitField('W', '70')
    await expect(placed(frame, second)).toEqual([70, 0])
    storyStores().editor.updateNode(first, { visible: false })
    await expect(placed(frame, second)).toEqual([0, 0])
    storyStores().editor.updateNode(first, { visible: true })
    await select(first)
    await userEvent.keyboard('{Control>}[BracketRight]{/Control}')
    await expect(placed(frame, second)).toEqual([0, 0])
    await expect(placed(frame, first)).toEqual([60, 0])
    await expect(placed(frame, third)).toEqual([130, 0])
    await userEvent.keyboard('{Delete}')
    await expect(placed(frame, third)).toEqual([60, 0])
  }
}

export const NestedLayout: Story = {
  play: async () => {
    const { frame, first, second } = await inRow()
    await userEvent.keyboard('f')
    await drag({ x: 180, y: 300 }, { x: 230, y: 350 })
    const inner = selectedNode().id
    await expect(boxOf(inner).parentId).toBe(frame)
    await pressInPanel('Column')
    const child = await drawRectangle(
      { x: boxOf(inner).x + 5, y: boxOf(inner).y + 5 },
      { x: boxOf(inner).x + 25, y: boxOf(inner).y + 25 }
    )
    await expect(boxOf(child).parentId).toBe(inner)
    await expect(placed(inner, child)).toEqual([0, 0])
    await select(first)
    await commitField('W', '10')
    await expect(placed(frame, second)).toEqual([10, 0])
    await expect(placed(frame, inner)).toEqual([70, 0])
    await expect(placed(inner, child)).toEqual([0, 0])
  }
}

export const WrapAndPadEachSide: Story = {
  play: async () => {
    const { frame, first, second } = await inRow()
    await commitField('W', '70')
    await commitField('Left padding', '10')
    await commitField('Top padding', '4')
    await expect(placed(frame, first)).toEqual([10, 4])
    await expect(placed(frame, second)).toEqual([50, 4])
    await userEvent.click(properties().getByRole('checkbox', { name: 'Wrap' }))
    await expect(boxOf(frame).layoutWrap).toBe(true)
    await expect(placed(frame, second)).toEqual([10, 34])
    await userEvent.click(properties().getByRole('checkbox', { name: 'Wrap' }))
    await expect(placed(frame, second)).toEqual([50, 4])
  }
}
