// The top of the properties panel names the layers around the selected one, each a link to select it.
import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect, waitFor, within } from 'storybook/test'
import { nextTick } from 'vue'
import { userEvent } from '../testing/userEvent.ts'
import { drawRectangle, nodeOf } from '../testing/storyDocument.ts'
import { SAMPLES, storyStores, waitForCanvas } from '../testing/storyHarness.ts'
import { properties } from '../testing/panelFields.ts'
import EditorWorkspace from './EditorWorkspace.vue'

const meta = {
  title: 'Editor/Properties/Selection path',
  component: EditorWorkspace,
  parameters: { sample: SAMPLES.scratch }
} satisfies Meta<typeof EditorWorkspace>

export default meta
type Story = StoryObj<typeof meta>

export const OneTapSelectsTheFrameAround: Story = {
  play: async () => {
    await waitForCanvas(SAMPLES.scratch)
    const first = await drawRectangle({ x: 40, y: 290 }, { x: 140, y: 360 })
    const second = await drawRectangle({ x: 160, y: 290 }, { x: 260, y: 360 })
    storyStores().editor.select([first, second])
    storyStores().editor.groupSelection()
    const parentId = nodeOf(first)?.parentId ?? ''
    await expect(parentId).not.toBe('')
    storyStores().editor.select([first])
    await nextTick()
    const path = within(properties().getByRole('navigation', { name: 'Selection path' }))
    await userEvent.click(path.getAllByRole('button')[0] as HTMLElement)
    await waitFor(() => expect(storyStores().editor.selection).toEqual([parentId]))
  }
}
