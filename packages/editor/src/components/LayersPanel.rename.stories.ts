// Renaming a layer from its row: a double-click or the row's menu opens a field, as the pages list does.
import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect, waitFor, within } from 'storybook/test'
import { userEvent } from '../testing/userEvent.ts'
import { drawRectangle, nodeOf } from '../testing/storyDocument.ts'
import { SAMPLES, storyStores, waitForCanvas } from '../testing/storyHarness.ts'
import EditorWorkspace from './EditorWorkspace.vue'

const meta = {
  title: 'Editor/Left sidebar/Layers/Rename',
  component: EditorWorkspace,
  parameters: { sample: SAMPLES.scratch }
} satisfies Meta<typeof EditorWorkspace>

export default meta
type Story = StoryObj<typeof meta>

const screen = () => within(document.body)
const layers = () => within(screen().getByRole('region', { name: 'Layers' }))

const drawNamedRectangle = async (): Promise<{ id: string; row: HTMLElement }> => {
  await waitForCanvas(SAMPLES.scratch)
  const id = await drawRectangle({ x: 40, y: 290 }, { x: 140, y: 360 })
  storyStores().editor.updateNode(id, { name: 'Shape' })
  await userEvent.keyboard('v{Escape}')
  const row = await layers().findByRole('button', { name: 'Shape' })
  return { id, row }
}

export const DoubleClickRenamesALayer: Story = {
  play: async () => {
    const { id, row } = await drawNamedRectangle()
    await userEvent.dblClick(row)
    const field = await layers().findByRole('textbox', { name: /^Name of/ })
    await userEvent.clear(field)
    await userEvent.type(field, 'Hero{Enter}')
    await waitFor(() => expect(nodeOf(id)?.name).toBe('Hero'))
    await expect(layers().getByRole('button', { name: 'Hero' })).toBeVisible()
  }
}

export const RowMenuRenamesALayer: Story = {
  play: async () => {
    const { id, row } = await drawNamedRectangle()
    await userEvent.pointer({ keys: '[MouseRight]', target: row })
    await userEvent.click(await screen().findByRole('menuitem', { name: /^Rename/ }))
    await waitFor(() => expect(screen().queryByRole('menu')).toBeNull())
    const field = await layers().findByRole('textbox', { name: /^Name of/ })
    await userEvent.clear(field)
    await userEvent.type(field, 'Badge{Enter}')
    await waitFor(() => expect(nodeOf(id)?.name).toBe('Badge'))
  }
}

export const EscapeAndBlankKeepTheName: Story = {
  play: async () => {
    const { id, row } = await drawNamedRectangle()
    const before = nodeOf(id)?.name
    await userEvent.dblClick(row)
    const escaped = await layers().findByRole('textbox', { name: /^Name of/ })
    await userEvent.clear(escaped)
    await userEvent.type(escaped, 'Dropped{Escape}')
    await waitFor(() => expect(layers().queryByRole('textbox', { name: /^Name of/ })).toBeNull())
    await expect(nodeOf(id)?.name).toBe(before)
    await userEvent.dblClick(await layers().findByRole('button', { name: 'Shape' }))
    const blank = await layers().findByRole('textbox', { name: /^Name of/ })
    await userEvent.clear(blank)
    await userEvent.keyboard('{Enter}')
    await waitFor(() => expect(layers().queryByRole('textbox', { name: /^Name of/ })).toBeNull())
    await expect(nodeOf(id)?.name).toBe(before)
  }
}
