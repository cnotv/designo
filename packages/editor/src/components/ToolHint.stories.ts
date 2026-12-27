// A line above the canvas edge says what the chosen tool does and how to leave it.
import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect, waitFor, within } from 'storybook/test'
import { userEvent } from '../testing/userEvent.ts'
import { SAMPLES, waitForCanvas } from '../testing/storyHarness.ts'
import EditorWorkspace from './EditorWorkspace.vue'

const meta = {
  title: 'Editor/Canvas/Tool hint',
  component: EditorWorkspace,
  parameters: { sample: SAMPLES.scratch }
} satisfies Meta<typeof EditorWorkspace>

export default meta
type Story = StoryObj<typeof meta>

const screen = () => within(document.body)
const banner = () => within(screen().getByRole('banner'))

export const TheHintFollowsTheTool: Story = {
  play: async () => {
    await waitForCanvas(SAMPLES.scratch)
    await expect(screen().getByRole('status')).toHaveTextContent(/^Hand: drag to move the view/)
    await userEvent.click(banner().getByRole('button', { name: 'Frame' }))
    await expect(screen().getByRole('status')).toHaveTextContent(
      'Frame: drag on the canvas to draw. Esc, or choose Move, to leave.'
    )
    await userEvent.click(banner().getByRole('button', { name: 'Move' }))
    await waitFor(() => expect(screen().queryByRole('status')).toBeNull())
  }
}
