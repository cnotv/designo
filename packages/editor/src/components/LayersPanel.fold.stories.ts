// One button above the list folds every layer that holds others, and opens them again.
import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect, within } from 'storybook/test'
import { userEvent } from '../testing/userEvent.ts'
import { drawRectangle } from '../testing/storyDocument.ts'
import { SAMPLES, storyStores, waitForCanvas } from '../testing/storyHarness.ts'
import EditorWorkspace from './EditorWorkspace.vue'

const meta = {
  title: 'Editor/Left sidebar/Layers/Fold all',
  component: EditorWorkspace,
  parameters: { sample: SAMPLES.scratch }
} satisfies Meta<typeof EditorWorkspace>

export default meta
type Story = StoryObj<typeof meta>

const layers = () => within(within(document.body).getByRole('region', { name: 'Layers' }))
const OPEN_ROW = /^Collapse (?!all layers)/
const FOLDED_ROW = /^Expand (?!all layers)/

export const CollapseThenExpandEveryLayer: Story = {
  play: async () => {
    await waitForCanvas(SAMPLES.scratch)
    const first = await drawRectangle({ x: 40, y: 290 }, { x: 140, y: 360 })
    const second = await drawRectangle({ x: 160, y: 290 }, { x: 260, y: 360 })
    storyStores().editor.select([first, second])
    storyStores().editor.groupSelection()
    await userEvent.keyboard('{Escape}')
    await expect(layers().getAllByRole('button', { name: OPEN_ROW }).length).toBeGreaterThan(0)
    await userEvent.click(layers().getByRole('button', { name: 'Collapse all layers' }))
    await expect(layers().queryByRole('button', { name: OPEN_ROW })).toBeNull()
    await expect(layers().getAllByRole('button', { name: FOLDED_ROW }).length).toBeGreaterThan(0)
    await userEvent.click(layers().getByRole('button', { name: 'Expand all layers' }))
    await expect(layers().queryByRole('button', { name: FOLDED_ROW })).toBeNull()
    await expect(layers().getAllByRole('button', { name: OPEN_ROW }).length).toBeGreaterThan(0)
  }
}
