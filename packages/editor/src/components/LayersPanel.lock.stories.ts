// Locking a layer from its row: the canvas leaves it alone until it is unlocked.
import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect, waitFor, within } from 'storybook/test'
import { clickAt, drag } from '../testing/canvasGestures.ts'
import { userEvent } from '../testing/userEvent.ts'
import { drawRectangle, nodeOf } from '../testing/storyDocument.ts'
import { SAMPLES, storyStores, waitForCanvas } from '../testing/storyHarness.ts'
import EditorWorkspace from './EditorWorkspace.vue'

const meta = {
  title: 'Editor/Left sidebar/Layers/Lock',
  component: EditorWorkspace,
  parameters: { sample: SAMPLES.scratch }
} satisfies Meta<typeof EditorWorkspace>

export default meta
type Story = StoryObj<typeof meta>

const layers = () => within(within(document.body).getByRole('region', { name: 'Layers' }))
const INSIDE = { x: 90, y: 325 }

const drawShape = async (): Promise<string> => {
  await waitForCanvas(SAMPLES.scratch)
  const id = await drawRectangle({ x: 40, y: 290 }, { x: 140, y: 360 })
  storyStores().editor.updateNode(id, { name: 'Shape' })
  await userEvent.keyboard('v{Escape}')
  await layers().findByRole('button', { name: 'Shape' })
  return id
}

export const LockedLayerIsSkippedOnTheCanvas: Story = {
  play: async () => {
    const id = await drawShape()
    await userEvent.click(layers().getByRole('button', { name: 'Lock Shape' }))
    await waitFor(() => expect(nodeOf(id)?.locked).toBe(true))
    await clickAt(INSIDE)
    await expect(storyStores().editor.selection).toEqual([])
    await drag({ x: 20, y: 270 }, { x: 160, y: 380 })
    await expect(storyStores().editor.selection).toEqual([])
    await userEvent.click(layers().getByRole('button', { name: 'Unlock Shape' }))
    await clickAt(INSIDE)
    await expect(storyStores().editor.selection).toEqual([id])
  }
}

export const LockedLayerCanStillBePickedInTheList: Story = {
  play: async () => {
    const id = await drawShape()
    await userEvent.click(layers().getByRole('button', { name: 'Lock Shape' }))
    await userEvent.click(layers().getByRole('button', { name: 'Shape', pressed: false }))
    await expect(storyStores().editor.selection).toEqual([id])
  }
}
