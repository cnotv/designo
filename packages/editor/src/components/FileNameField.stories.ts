// The file's name in the top bar: the one place a name is seen and changed while editing.
import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect, waitFor, within } from 'storybook/test'
import { userEvent } from '../testing/userEvent.ts'
import { SAMPLES, storyStores, waitForCanvas } from '../testing/storyHarness.ts'
import EditorWorkspace from './EditorWorkspace.vue'

const meta = {
  title: 'Editor/File name',
  component: EditorWorkspace,
  parameters: { sample: SAMPLES.scratch }
} satisfies Meta<typeof EditorWorkspace>

export default meta
type Story = StoryObj<typeof meta>

const nameField = (): HTMLInputElement => {
  const field = within(document.body).getByRole('textbox', { name: 'File name' })
  if (!(field instanceof HTMLInputElement)) throw new Error('The file name is not an input')
  return field
}

const savedName = (): string | undefined => {
  const { files } = storyStores()
  return files.documentSummaries.find((summary) => summary.id === files.selectedFileId)?.name
}

const typeName = async (name: string): Promise<void> => {
  await userEvent.clear(nameField())
  if (name) await userEvent.type(nameField(), name)
}

export const NameShowsInTheTopBar: Story = {
  play: async () => {
    await waitForCanvas(SAMPLES.scratch)
    await expect(nameField()).toBeVisible()
    await expect(nameField()).toHaveValue(savedName() ?? '')
  }
}

export const EnterKeepsTheNewName: Story = {
  play: async () => {
    await waitForCanvas(SAMPLES.scratch)
    await typeName('Poster')
    await userEvent.keyboard('{Enter}')
    await waitFor(() => expect(savedName()).toBe('Poster'))
    await expect(nameField()).toHaveValue('Poster')
  }
}

export const EscapeLeavesTheName: Story = {
  play: async () => {
    await waitForCanvas(SAMPLES.scratch)
    const before = savedName()
    await typeName('Never kept')
    await userEvent.keyboard('{Escape}')
    await expect(savedName()).toBe(before)
    await expect(nameField()).toHaveValue(before ?? '')
  }
}

export const EmptyNameIsRefused: Story = {
  play: async () => {
    await waitForCanvas(SAMPLES.scratch)
    const before = savedName()
    await typeName('')
    await userEvent.keyboard('{Enter}')
    await expect(savedName()).toBe(before)
    await expect(nameField()).toHaveValue(before ?? '')
  }
}
