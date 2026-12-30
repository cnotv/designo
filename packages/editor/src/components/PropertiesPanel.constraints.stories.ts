// A layer's constraints say which edge it holds when the frame around it is resized.
import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect } from 'storybook/test'
import { nextTick } from 'vue'
import { drag } from '../testing/canvasGestures.ts'
import { chooseOption, commitField, pressInPanel } from '../testing/panelFields.ts'
import { drawRectangle, nodeOf, selectedNode } from '../testing/storyDocument.ts'
import { SAMPLES, storyStores, waitForCanvas } from '../testing/storyHarness.ts'
import { userEvent } from '../testing/userEvent.ts'
import EditorWorkspace from './EditorWorkspace.vue'

const meta = {
  title: 'Editor/Properties/Constraints',
  component: EditorWorkspace,
  parameters: { sample: SAMPLES.scratch }
} satisfies Meta<typeof EditorWorkspace>

export default meta
type Story = StoryObj<typeof meta>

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

// A frame 200 by 130 with a small box near its top right corner.
const frameWithBox = async () => {
  await waitForCanvas(SAMPLES.scratch)
  await userEvent.keyboard('f')
  await drag({ x: 40, y: 290 }, { x: 240, y: 420 })
  const frame = selectedNode().id
  const child = await drawRectangle({ x: 190, y: 300 }, { x: 230, y: 320 })
  await expect(boxOf(child).parentId).toBe(frame)
  return { frame, child }
}

export const HoldTheRightEdge: Story = {
  play: async () => {
    const { frame, child } = await frameWithBox()
    await select(child)
    const gap = boxOf(frame).x + boxOf(frame).width - (boxOf(child).x + boxOf(child).width)
    await chooseOption('Horizontal constraint', 'Right')
    await expect(boxOf(child).constraintHorizontal).toBe('right')
    await select(frame)
    await commitField('W', '300')
    await expect(boxOf(frame).x + boxOf(frame).width - (boxOf(child).x + boxOf(child).width)).toBe(
      gap
    )
  }
}

export const PinBoxEdgesStretchALayer: Story = {
  play: async () => {
    const { frame, child } = await frameWithBox()
    await select(child)
    const width = boxOf(child).width
    await pressInPanel('Pin right')
    await expect(boxOf(child).constraintHorizontal).toBe('left-right')
    await select(frame)
    await commitField('W', '300')
    await expect(boxOf(child).width).toBe(width + 100)
    await select(child)
    await pressInPanel('Pin left')
    await expect(boxOf(child).constraintHorizontal).toBe('right')
    await pressInPanel('Pin right')
    await expect(boxOf(child).constraintHorizontal).toBe('center')
  }
}

export const LeftAndTopAreTheDefault: Story = {
  play: async () => {
    const { frame, child } = await frameWithBox()
    const offset = boxOf(child).y - boxOf(frame).y
    await select(frame)
    await commitField('H', '260')
    await expect(boxOf(child).y - boxOf(frame).y).toBe(offset)
    await select(child)
    await chooseOption('Vertical constraint', 'Bottom')
    await select(frame)
    await commitField('H', '300')
    await expect(boxOf(child).y - boxOf(frame).y).toBe(offset + 40)
  }
}
