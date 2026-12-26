import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect, waitFor, within } from 'storybook/test'
import { showLeftTab } from '../testing/leftTabs.ts'
import { userEvent } from '../testing/userEvent.ts'
import { clickAt, clientPointAt, drag } from '../testing/canvasGestures.ts'
import { SAMPLES, storyStores, waitForCanvas } from '../testing/storyHarness.ts'
import { nodeOf } from '../testing/storyDocument.ts'
import EditorWorkspace from './EditorWorkspace.vue'

const meta = {
  title: 'Editor/Whole editor',
  component: EditorWorkspace,
  parameters: { sample: SAMPLES.scratch }
} satisfies Meta<typeof EditorWorkspace>

export default meta
type Story = StoryObj<typeof meta>

const START = { x: 60, y: 120 }
const END = { x: 200, y: 200 }
const INSIDE = { x: 130, y: 160 }
// Below the sample's background panel, which is 640 by 260.
const EMPTY = { x: 300, y: 330 }

export const DrawSelectEditUndo: Story = {
  play: async ({ canvasElement }) => {
    await waitForCanvas(SAMPLES.scratch)
    const { editor } = storyStores()
    const page = within(canvasElement)
    const nodeCount = () => Object.keys(editor.document?.nodes ?? {}).length
    const countBefore = nodeCount()

    await userEvent.keyboard('r')
    await drag(START, END)
    const [nodeId = ''] = editor.selection
    await expect(nodeCount()).toBe(countBefore + 1)

    await clickAt(EMPTY)
    await expect(editor.selection).toEqual([])
    await clickAt(INSIDE)
    await expect(editor.selection).toEqual([nodeId])

    const xField = page.getByRole('spinbutton', { name: 'X' })
    await userEvent.clear(xField)
    await userEvent.type(xField, '80')
    // Leaving the field is what commits a number.
    await userEvent.tab()
    await waitFor(() => expect(nodeOf(nodeId)?.x).toBe(80))
    await expect(xField).toHaveValue(80)

    await userEvent.click(page.getByRole('button', { name: 'Undo' }))
    await waitFor(() => expect(nodeOf(nodeId)?.x).toBe(START.x))
    await userEvent.click(page.getByRole('button', { name: 'Redo' }))
    await waitFor(() => expect(nodeOf(nodeId)?.x).toBe(80))
  }
}

export const PickAPageThenDraw: Story = {
  parameters: { sample: SAMPLES.palette },
  play: async ({ canvasElement }) => {
    await waitForCanvas(SAMPLES.palette)
    const { editor } = storyStores()
    const page = within(canvasElement)
    const nodeIds = () => Object.keys(editor.document?.nodes ?? {})
    const before = nodeIds()

    // A file with several pages opens on all pages, which is for looking: nothing can be drawn.
    await expect(editor.isAllPages).toBe(true)
    await userEvent.keyboard('r')
    await drag(START, END)
    await expect(nodeIds()).toEqual(before)

    await showLeftTab('Pages')
    const pages = within(page.getByRole('region', { name: 'Pages' }))
    await userEvent.click(pages.getByRole('button', { name: 'Palette' }))
    await showLeftTab('Layers')
    await expect(editor.isAllPages).toBe(false)
    const beforeOnPage = nodeIds()
    await userEvent.keyboard('r')
    await drag(START, END)
    const [nodeId = ''] = editor.selection
    await expect(beforeOnPage).not.toContain(nodeId)
    await expect(editor.document?.nodes[nodeId]?.type).toBe('rectangle')

    await userEvent.keyboard('{Control>}z{/Control}')
    await expect(nodeIds()).toEqual(beforeOnPage)
    await userEvent.keyboard('{Control>}{Shift>}z{/Shift}{/Control}')
    await expect(editor.document?.nodes[nodeId]?.type).toBe('rectangle')
  }
}

export const PressALayerOnAllPages: Story = {
  parameters: { sample: SAMPLES.palette },
  play: async () => {
    await waitForCanvas(SAMPLES.palette)
    const { editor } = storyStores()
    await expect(editor.isAllPages).toBe(true)
    await userEvent.keyboard('v')
    const layer = Object.values(editor.document?.nodes ?? {}).find(
      (node) => node.type === 'rectangle'
    )
    if (!layer) throw new Error('The sample has no rectangle')
    const middle = { x: layer.x + layer.width / 2, y: layer.y + layer.height / 2 }
    const onScreen = clientPointAt(middle)

    await clickAt(middle)
    await expect(editor.isAllPages).toBe(false)
    const [nodeId = ''] = editor.selection
    const node = nodeOf(nodeId)
    if (!node) throw new Error('Nothing is selected')
    // The page opens under the pointer, not somewhere else.
    const after = { x: node.x + node.width / 2, y: node.y + node.height / 2 }
    await expect(clientPointAt(after).x).toBeCloseTo(onScreen.x, 0)
    await expect(clientPointAt(after).y).toBeCloseTo(onScreen.y, 0)

    await drag(after, { x: after.x + 20, y: after.y + 10 })
    await expect(nodeOf(nodeId)?.x).not.toBe(node.x)
  }
}
