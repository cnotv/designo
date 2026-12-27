// Isolate dims every other layer on the canvas and says so in a banner; the file is not changed.
import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect, waitFor, within } from 'storybook/test'
import { clickAt, rightClickAt } from '../testing/canvasGestures.ts'
import { drawRectangle, openDocument } from '../testing/storyDocument.ts'
import { SAMPLES, storyStores, waitForCanvas } from '../testing/storyHarness.ts'
import { userEvent } from '../testing/userEvent.ts'
import EditorWorkspace from './EditorWorkspace.vue'

const meta = {
  title: 'Editor/Isolate',
  component: EditorWorkspace,
  parameters: { sample: SAMPLES.scratch }
} satisfies Meta<typeof EditorWorkspace>

export default meta
type Story = StoryObj<typeof meta>

const AT = { x: 60, y: 300 }

const isolate = async (): Promise<string> => {
  await waitForCanvas(SAMPLES.scratch)
  const id = await drawRectangle({ x: 40, y: 290 }, { x: 140, y: 360 })
  await clickAt({ x: 320, y: 330 })
  await rightClickAt(AT)
  await userEvent.click(await within(document.body).findByRole('menuitem', { name: /^Isolate/ }))
  await waitFor(() => expect(within(document.body).queryByRole('menu')).toBeNull())
  return id
}

export const IsolateShowsABannerAndLeavesTheFileAlone: Story = {
  play: async () => {
    const before = openDocument()
    const id = await isolate()
    const banner = await within(document.body).findByRole('status')
    await expect(banner).toHaveTextContent('Isolating Rectangle. Other layers are dimmed.')
    await expect(storyStores().editor.isolatedId).toBe(id)
    await expect(Object.keys(openDocument().nodes)).toHaveLength(
      Object.keys(before.nodes).length + 1
    )
    await userEvent.click(within(banner).getByRole('button', { name: 'Exit' }))
    await waitFor(() => expect(within(document.body).queryByRole('status')).toBeNull())
    await expect(storyStores().editor.isolatedId).toBeUndefined()
  }
}

export const EscapeLeavesIsolationBeforeTheSelection: Story = {
  play: async () => {
    const id = await isolate()
    await userEvent.keyboard('{Escape}')
    await waitFor(() => expect(storyStores().editor.isolatedId).toBeUndefined())
    await expect(storyStores().editor.selection).toEqual([id])
    await userEvent.keyboard('{Escape}')
    await expect(storyStores().editor.selection).toEqual([])
  }
}
