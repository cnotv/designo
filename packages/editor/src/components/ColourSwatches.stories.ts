// Swatches under Fill: the colours applied lately and the colours the file already uses.
import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect, waitFor } from 'storybook/test'
import { userEvent } from '../testing/userEvent.ts'
import { commitField, properties } from '../testing/panelFields.ts'
import { drawRectangle, nodeOf } from '../testing/storyDocument.ts'
import { SAMPLES, storyStores, waitForCanvas } from '../testing/storyHarness.ts'
import EditorWorkspace from './EditorWorkspace.vue'

const meta = {
  title: 'Editor/Properties/Colour swatches',
  component: EditorWorkspace,
  parameters: { sample: SAMPLES.scratch },
  beforeEach: () => {
    localStorage.removeItem('designo.recent-colours')
    return () => localStorage.removeItem('designo.recent-colours')
  }
} satisfies Meta<typeof EditorWorkspace>

export default meta
type Story = StoryObj<typeof meta>

export const AColourAppliedIsOfferedAgain: Story = {
  play: async () => {
    await waitForCanvas(SAMPLES.scratch)
    const first = await drawRectangle({ x: 60, y: 310 }, { x: 100, y: 340 })
    await commitField('Fill', '#f4a261')
    const second = await drawRectangle({ x: 120, y: 310 }, { x: 160, y: 340 })
    await userEvent.click(
      await properties().findByRole('button', { name: 'Recent colours: #f4a261' })
    )
    await waitFor(() => expect(nodeOf(second)?.fill).toBe('#f4a261'))
    await expect(nodeOf(first)?.fill).toBe('#f4a261')
  }
}

export const FileColoursListWhatTheFileUses: Story = {
  play: async () => {
    await waitForCanvas(SAMPLES.scratch)
    await drawRectangle({ x: 60, y: 310 }, { x: 100, y: 340 })
    await commitField('Fill', '#123456')
    localStorage.removeItem('designo.recent-colours')
    storyStores().editor.select([])
    await drawRectangle({ x: 120, y: 310 }, { x: 160, y: 340 })
    await expect(
      await properties().findByRole('button', { name: /^Colours in this file: #123456$/ })
    ).toBeVisible()
  }
}
