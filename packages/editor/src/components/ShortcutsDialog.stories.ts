// The shortcuts sheet: one list of every shortcut, from Settings or the ? key.
import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect, waitFor, within } from 'storybook/test'
import { userEvent } from '../testing/userEvent.ts'
import { SAMPLES, waitForCanvas } from '../testing/storyHarness.ts'
import EditorWorkspace from './EditorWorkspace.vue'

const meta = {
  title: 'Editor/Shortcuts sheet',
  component: EditorWorkspace,
  parameters: { sample: SAMPLES.scratch }
} satisfies Meta<typeof EditorWorkspace>

export default meta
type Story = StoryObj<typeof meta>

const screen = () => within(document.body)

const sheet = (): Promise<HTMLElement> =>
  screen().findByRole('dialog', { name: 'Keyboard shortcuts' })

export const OpensFromSettings: Story = {
  play: async () => {
    await waitForCanvas(SAMPLES.scratch)
    await userEvent.click(screen().getByRole('button', { name: 'Settings' }))
    await userEvent.click(await screen().findByRole('menuitem', { name: 'Keyboard shortcuts' }))
    const dialog = within(await sheet())
    // The dialog fades in, so it counts as shown once it is no longer transparent.
    await waitFor(() => expect(dialog.getByRole('region', { name: 'Tools' })).toBeVisible())
    await waitFor(() => expect(dialog.getByText('Undo')).toBeVisible())
  }
}

export const QuestionMarkOpensAndEscapeCloses: Story = {
  play: async () => {
    await waitForCanvas(SAMPLES.scratch)
    await userEvent.keyboard('?')
    await sheet()
    await userEvent.keyboard('{Escape}')
    await waitFor(() => expect(screen().queryByRole('dialog')).toBeNull())
  }
}

export const QuestionMarkInAFieldTypesIt: Story = {
  play: async () => {
    await waitForCanvas(SAMPLES.scratch)
    const field = screen().getByRole('textbox', { name: 'File name' })
    if (!(field instanceof HTMLInputElement)) throw new Error('The file name is not an input')
    await userEvent.click(field)
    await userEvent.keyboard('?')
    await expect(screen().queryByRole('dialog')).toBeNull()
    await expect(field.value).toContain('?')
    await userEvent.keyboard('{Escape}')
  }
}
