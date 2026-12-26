// Selecting on the canvas: what a click, a marquee, a key and a double click pick.
import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect, within } from 'storybook/test'
import { showLeftTab } from '../testing/leftTabs.ts'
import { userEvent } from '../testing/userEvent.ts'
import { clickAt, doubleClickAt, drag, expectMark, moveTo } from '../testing/canvasGestures.ts'
import { drawRectangle, nodeOf, openDocument, selectedNode } from '../testing/storyDocument.ts'
import { SAMPLES, storyStores, waitForCanvas } from '../testing/storyHarness.ts'
import { openTextBox } from '../testing/textField.ts'
import EditorWorkspace from './EditorWorkspace.vue'

const meta = {
  title: 'Editor/Selection',
  component: EditorWorkspace,
  parameters: { sample: SAMPLES.scratch }
} satisfies Meta<typeof EditorWorkspace>

export default meta
type Story = StoryObj<typeof meta>

// Two rectangles below the sample's background frame, on the page itself.
const FIRST = { from: { x: 40, y: 290 }, to: { x: 120, y: 350 }, inside: { x: 80, y: 320 } }
const SECOND = { from: { x: 160, y: 290 }, to: { x: 240, y: 350 }, inside: { x: 200, y: 320 } }
const NOTHING = { x: 300, y: 330 }
const BEFORE_BOTH = { x: 20, y: 275 }
const BELOW_BETWEEN = { x: 140, y: 370 }
const ABOVE_BETWEEN = { x: 140, y: 275 }
const AFTER_BOTH = { x: 260, y: 370 }

const setUp = async () => {
  await waitForCanvas(SAMPLES.scratch)
  const first = await drawRectangle(FIRST.from, FIRST.to)
  const second = await drawRectangle(SECOND.from, SECOND.to)
  await clickAt(NOTHING)
  return { ...storyStores(), first, second }
}

export const ClickAndShiftClick: Story = {
  play: async () => {
    const { editor, first, second } = await setUp()
    await expect(editor.selection).toEqual([])
    await clickAt(FIRST.inside)
    await expect(editor.selection).toEqual([first])
    await expectMark(FIRST.from, true)
    await clickAt(SECOND.inside)
    await expect(editor.selection).toEqual([second])
    await clickAt(FIRST.inside, { shiftKey: true })
    await expect(editor.selection).toEqual([second, first])
    await clickAt(SECOND.inside, { shiftKey: true })
    await expect(editor.selection).toEqual([first])
    await clickAt(NOTHING)
    await expect(editor.selection).toEqual([])
    await expectMark(FIRST.from, false)
  }
}

export const Marquee: Story = {
  play: async () => {
    const { editor, interaction, first, second } = await setUp()
    await drag(BEFORE_BOTH, BELOW_BETWEEN)
    await expect(editor.selection).toEqual([first])
    await expect(interaction.marquee).toBeUndefined()
    await drag(AFTER_BOTH, ABOVE_BETWEEN)
    await expect(editor.selection).toEqual([second])
    await drag(BEFORE_BOTH, BELOW_BETWEEN)
    await drag(AFTER_BOTH, ABOVE_BETWEEN, { shiftKey: true })
    await expect(editor.selection).toEqual([first, second])
  }
}

export const SelectAllAndEscape: Story = {
  play: async () => {
    const { editor, first, second } = await setUp()
    await userEvent.keyboard('{Control>}a{/Control}')
    await expect(editor.selection).toEqual(['page-background', 'note', first, second])
    await userEvent.keyboard('{Escape}')
    await expect(editor.selection).toEqual([])
  }
}

export const HoverOutlines: Story = {
  play: async () => {
    const { interaction, first } = await setUp()
    const edge = { x: FIRST.from.x, y: FIRST.inside.y }
    await expectMark(edge, false)
    await moveTo(FIRST.inside)
    await expect(interaction.hoveredId).toBe(first)
    await expectMark(edge, true)
    await moveTo(NOTHING)
    await expect(interaction.hoveredId).toBeUndefined()
    await expectMark(edge, false)
  }
}

export const DoubleClickGoesIntoAComponent: Story = {
  parameters: { sample: SAMPLES.components },
  play: async ({ canvasElement }) => {
    await waitForCanvas(SAMPLES.components)
    const { editor } = storyStores()
    await showLeftTab('Pages')
    const pages = within(within(canvasElement).getByRole('region', { name: 'Pages' }))
    await userEvent.click(pages.getByRole('button', { name: 'Instances' }))
    await showLeftTab('Layers')
    const instance = nodeOf('order-button')
    const label = nodeOf('order-button:library-button-label')
    if (!instance || !label) throw new Error('The sample has no order button')
    const onLabel = { x: label.x + label.width / 2, y: label.y + label.height / 2 }

    // Every file opens with the hand tool, which selects nothing.
    await clickAt(onLabel)
    await expect(editor.selection).toEqual([])
    await userEvent.keyboard('v')
    await clickAt(onLabel)
    await expect(editor.selection).toEqual([instance.id])
    const before = openDocument()
    await doubleClickAt(onLabel)
    await expect(editor.selection).toEqual([label.id])
    await openTextBox()
    await userEvent.keyboard('{Escape}')
    await expect(openDocument()).toEqual(before)
  }
}

// A frame on the page with a box inside it and one sticking out of its right edge.
const drawNested = async () => {
  await waitForCanvas(SAMPLES.scratch)
  const { editor } = storyStores()
  await userEvent.keyboard('f')
  await drag({ x: 40, y: 290 }, { x: 240, y: 420 })
  const [frame = ''] = editor.selection
  const box = await drawRectangle({ x: 60, y: 310 }, { x: 120, y: 360 })
  const wide = await drawRectangle({ x: 180, y: 370 }, { x: 230, y: 400 })
  editor.updateNode(wide, { width: 140 })
  await userEvent.keyboard('v{Escape}')
  return { editor, frame, box, wide }
}

export const AClickPicksWhatIsOnTop: Story = {
  play: async () => {
    const { editor, frame, box, wide } = await drawNested()
    await clickAt({ x: 80, y: 330 })
    await expect(editor.selection).toEqual([box])
    await clickAt({ x: 150, y: 300 })
    await expect(editor.selection).toEqual([frame])
    await clickAt({ x: 200, y: 385 })
    await expect(editor.selection).toEqual([wide])
    // Past the frame's edge the part that sticks out is clipped away, so there is nothing to pick.
    await clickAt({ x: 280, y: 385 })
    await expect(editor.selection).toEqual([])
  }
}

export const ATurnedFrameClipsAsItIsDrawn: Story = {
  play: async () => {
    const { editor, frame } = await drawNested()
    // 200 by 20 turned a quarter stands upright around its middle.
    editor.updateNode(frame, { height: 20, rotation: 90 })
    await clickAt({ x: 140, y: 230 })
    await expect(editor.selection).toEqual([frame])
    await clickAt({ x: 80, y: 300 })
    await expect(editor.selection).toEqual([])
  }
}

export const AMarqueeTakesAFrameOnce: Story = {
  play: async () => {
    const { editor, frame } = await drawNested()
    await drag({ x: 20, y: 275 }, { x: 260, y: 435 })
    await expect(editor.selection).toEqual([frame])
  }
}

export const HiddenLayersCannotBePicked: Story = {
  play: async () => {
    const { editor, first, second } = await setUp()
    editor.updateNode(second, { visible: false })
    await clickAt(SECOND.inside)
    await expect(editor.selection).toEqual([])
    await drag(BEFORE_BOTH, AFTER_BOTH)
    await expect(editor.selection).toEqual([first])
    await userEvent.keyboard('{Escape}f')
    await drag({ x: 40, y: 400 }, { x: 240, y: 480 })
    const [frame = ''] = editor.selection
    await drawRectangle({ x: 60, y: 420 }, { x: 120, y: 460 })
    editor.updateNode(frame, { visible: false })
    await userEvent.keyboard('v{Escape}')
    await clickAt({ x: 80, y: 440 })
    await expect(editor.selection).toEqual([])
  }
}

export const AClickTakesAWholeComponentOrRepeat: Story = {
  play: async () => {
    const { editor, frame, box } = await drawNested()
    editor.updateNode(frame, { isComponent: true })
    await clickAt({ x: 80, y: 330 })
    await expect(editor.selection).toEqual([frame])
    editor.updateNode(frame, { isComponent: false })
    await clickAt({ x: 80, y: 330 })
    await expect(editor.selection).toEqual([box])
    editor.updateNode(frame, { isComponent: true })
    editor.insertRepeat(frame)
    const repeat = selectedNode()
    await userEvent.keyboard('{Escape}')
    await clickAt({ x: repeat.x + 30, y: repeat.y + 30 })
    await expect(editor.selection).toEqual([repeat.id])
  }
}

export const TheLaterLayerWinsAnOverlap: Story = {
  play: async () => {
    await waitForCanvas(SAMPLES.scratch)
    const { editor } = storyStores()
    const under = await drawRectangle({ x: 40, y: 290 }, { x: 140, y: 390 })
    const over = await drawRectangle({ x: 90, y: 340 }, { x: 190, y: 440 })
    await userEvent.keyboard('v{Escape}')
    await clickAt({ x: 115, y: 365 })
    await expect(editor.selection).toEqual([over])
    await clickAt({ x: 50, y: 300 })
    await expect(editor.selection).toEqual([under])
  }
}
