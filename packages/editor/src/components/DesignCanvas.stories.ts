// Selecting on the canvas: what a click, a marquee, a key and a double click pick.
import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect, userEvent, waitFor, within } from 'storybook/test'
import { clickAt, doubleClickAt, drag, isMarkedAt, moveTo } from '../testing/canvasGestures.ts'
import { drawRectangle, nodeOf, openDocument } from '../testing/storyDocument.ts'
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
    await waitFor(() => expect(isMarkedAt(FIRST.from)).toBe(true))
    await clickAt(SECOND.inside)
    await expect(editor.selection).toEqual([second])
    await clickAt(FIRST.inside, { shiftKey: true })
    await expect(editor.selection).toEqual([second, first])
    await clickAt(SECOND.inside, { shiftKey: true })
    await expect(editor.selection).toEqual([first])
    await clickAt(NOTHING)
    await expect(editor.selection).toEqual([])
    await waitFor(() => expect(isMarkedAt(FIRST.from)).toBe(false))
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
    await expect(isMarkedAt(edge)).toBe(false)
    await moveTo(FIRST.inside)
    await expect(interaction.hoveredId).toBe(first)
    await waitFor(() => expect(isMarkedAt(edge)).toBe(true))
    await moveTo(NOTHING)
    await expect(interaction.hoveredId).toBeUndefined()
    await waitFor(() => expect(isMarkedAt(edge)).toBe(false))
  }
}

export const DoubleClickGoesIntoAComponent: Story = {
  parameters: { sample: SAMPLES.components },
  play: async ({ canvasElement }) => {
    await waitForCanvas(SAMPLES.components)
    const { editor } = storyStores()
    const pages = within(within(canvasElement).getByRole('region', { name: 'Pages' }))
    await userEvent.click(pages.getByRole('button', { name: 'Instances' }))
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
