// Select same fill picks every layer on the page with the colour of the selected one.
import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect } from 'storybook/test'
import { commitField, pressInPanel, properties } from '../testing/panelFields.ts'
import { drawRectangle } from '../testing/storyDocument.ts'
import { SAMPLES, storyStores, waitForCanvas } from '../testing/storyHarness.ts'
import EditorWorkspace from './EditorWorkspace.vue'

const meta = {
  title: 'Editor/Properties/Select same fill',
  component: EditorWorkspace,
  parameters: { sample: SAMPLES.scratch }
} satisfies Meta<typeof EditorWorkspace>

export default meta
type Story = StoryObj<typeof meta>

export const SelectsEveryLayerWithTheSameFill: Story = {
  play: async () => {
    await waitForCanvas(SAMPLES.scratch)
    const first = await drawRectangle({ x: 60, y: 310 }, { x: 100, y: 340 })
    const second = await drawRectangle({ x: 120, y: 310 }, { x: 160, y: 340 })
    const odd = await drawRectangle({ x: 180, y: 310 }, { x: 220, y: 340 })
    await commitField('Fill', '#f4a261')
    storyStores().editor.select([first])
    await pressInPanel('Select same fill')
    const { selection } = storyStores().editor
    await expect(selection).toContain(first)
    await expect(selection).toContain(second)
    await expect(selection).not.toContain(odd)
    await expect(properties().getByText('2 layers selected')).toBeVisible()
  }
}
