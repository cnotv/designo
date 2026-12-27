// Finding a layer by name: typing above the list narrows it, and clearing the field brings it back.
import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect, within } from 'storybook/test'
import { userEvent } from '../testing/userEvent.ts'
import { drawRectangle } from '../testing/storyDocument.ts'
import { SAMPLES, storyStores, waitForCanvas } from '../testing/storyHarness.ts'
import EditorWorkspace from './EditorWorkspace.vue'

const meta = {
  title: 'Editor/Left sidebar/Layers/Search',
  component: EditorWorkspace,
  parameters: { sample: SAMPLES.scratch }
} satisfies Meta<typeof EditorWorkspace>

export default meta
type Story = StoryObj<typeof meta>

const screen = () => within(document.body)
const layers = () => within(screen().getByRole('region', { name: 'Layers' }))

const nameTwoLayers = async (): Promise<void> => {
  await waitForCanvas(SAMPLES.scratch)
  const first = await drawRectangle({ x: 40, y: 290 }, { x: 140, y: 360 })
  const second = await drawRectangle({ x: 160, y: 290 }, { x: 260, y: 360 })
  storyStores().editor.updateNode(first, { name: 'Header' })
  storyStores().editor.updateNode(second, { name: 'Footer' })
  await userEvent.keyboard('v{Escape}')
}

export const TypingNarrowsTheList: Story = {
  play: async () => {
    await nameTwoLayers()
    await userEvent.type(layers().getByRole('textbox', { name: 'Search layers' }), 'head')
    await expect(layers().getByRole('button', { name: 'Header' })).toBeVisible()
    await expect(layers().queryByRole('button', { name: 'Footer' })).toBeNull()
  }
}

export const EscapeShowsEverythingAgain: Story = {
  play: async () => {
    await nameTwoLayers()
    const field = layers().getByRole('textbox', { name: 'Search layers' })
    await userEvent.type(field, 'head{Escape}')
    await expect(field).toHaveValue('')
    await expect(layers().getByRole('button', { name: 'Footer' })).toBeVisible()
  }
}

export const NoMatchSaysSo: Story = {
  play: async () => {
    await nameTwoLayers()
    await userEvent.type(layers().getByRole('textbox', { name: 'Search layers' }), 'zzz')
    await expect(layers().getByText('No layer has that name.')).toBeVisible()
  }
}
