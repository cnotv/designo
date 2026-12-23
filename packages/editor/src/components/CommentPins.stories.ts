// A comment's pin on the canvas, which tells who wrote what.
import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect, waitFor, within } from 'storybook/test'
import { userEvent } from '../testing/userEvent.ts'
import { SAMPLES, waitForCanvas } from '../testing/storyHarness.ts'
import EditorWorkspace from './EditorWorkspace.vue'

const meta = {
  title: 'Editor/Comment pins',
  component: EditorWorkspace,
  parameters: { sample: SAMPLES.scratch }
} satisfies Meta<typeof EditorWorkspace>

export default meta
type Story = StoryObj<typeof meta>

const screen = () => within(document.body)

export const ReadAComment: Story = {
  play: async () => {
    await waitForCanvas(SAMPLES.scratch)
    const panel = within(screen().getByRole('region', { name: 'Comments' }))
    await userEvent.click(panel.getByRole('button', { name: /^Comments/ }))
    await userEvent.type(panel.getByRole('textbox', { name: 'New comment' }), 'Looks good{Enter}')
    const pin = await screen().findByRole('button', { name: /^Comment 1 by / })
    await userEvent.hover(pin)
    await waitFor(() => expect(screen().getAllByText('Looks good').at(-1)).toBeVisible())
  }
}

export const PinsAreNumberedOldestFirst: Story = {
  play: async () => {
    await waitForCanvas(SAMPLES.scratch)
    const panel = within(screen().getByRole('region', { name: 'Comments' }))
    await userEvent.click(panel.getByRole('button', { name: /^Comments/ }))
    const field = panel.getByRole('textbox', { name: 'New comment' })
    await userEvent.type(field, 'First{Enter}')
    await userEvent.type(field, 'Second{Enter}')
    await userEvent.hover(await screen().findByRole('button', { name: /^Comment 2 by / }))
    await waitFor(() => expect(screen().getAllByText('Second').length).toBeGreaterThan(1))
    await userEvent.click(panel.getByRole('button', { name: 'Resolve comment 1' }))
    // A resolved comment loses its pin and the rest move up.
    await expect(screen().queryByRole('button', { name: /^Comment 2 by / })).toBeNull()
    await expect(screen().getByRole('button', { name: /^Comment 1 by / })).toBeVisible()
  }
}
