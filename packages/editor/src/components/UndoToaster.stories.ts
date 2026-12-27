// Deleting layers shows a toast with an Undo button, so a slip is one click to fix.
import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect, waitFor, within } from 'storybook/test'
import { userEvent } from '../testing/userEvent.ts'
import { drawRectangle, nodeOf } from '../testing/storyDocument.ts'
import { SAMPLES, storyStores, waitForCanvas } from '../testing/storyHarness.ts'
import EditorWorkspace from './EditorWorkspace.vue'

const meta = {
  title: 'Editor/Undo toast',
  component: EditorWorkspace,
  parameters: { sample: SAMPLES.scratch }
} satisfies Meta<typeof EditorWorkspace>

export default meta
type Story = StoryObj<typeof meta>

const screen = () => within(document.body)

const drawAndSelect = async (): Promise<string> => {
  await waitForCanvas(SAMPLES.scratch)
  const id = await drawRectangle({ x: 40, y: 290 }, { x: 140, y: 360 })
  await userEvent.keyboard('v')
  return id
}

export const DeleteOffersUndo: Story = {
  play: async () => {
    const id = await drawAndSelect()
    await userEvent.keyboard('{Delete}')
    await expect(nodeOf(id)).toBeUndefined()
    // The toast slides in, so it counts as shown once it is no longer transparent.
    await waitFor(async () => expect(await screen().findByText('Layer deleted')).toBeVisible())
    const toast = within(screen().getByText('Layer deleted').closest('li') ?? document.body)
    await userEvent.click(await toast.findByRole('button', { name: 'Restore' }))
    await waitFor(() => expect(nodeOf(id)).toBeDefined())
  }
}

export const CutDoesNotShowIt: Story = {
  play: async () => {
    const id = await drawAndSelect()
    storyStores().editor.cutSelection()
    await waitFor(() => expect(nodeOf(id)).toBeUndefined())
    await expect(screen().queryByText('Layer deleted')).toBeNull()
  }
}
