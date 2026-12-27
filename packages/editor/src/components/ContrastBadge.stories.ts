// A text colour shows how well it reads against what is behind it, and offers a colour that passes.
import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect, waitFor, within } from 'storybook/test'
import { properties } from '../testing/panelFields.ts'
import { nodeOf } from '../testing/storyDocument.ts'
import { SAMPLES, storyStores, waitForCanvas } from '../testing/storyHarness.ts'
import { userEvent } from '../testing/userEvent.ts'
import EditorWorkspace from './EditorWorkspace.vue'

const meta = {
  title: 'Editor/Properties/Contrast badge',
  component: EditorWorkspace,
  parameters: { sample: SAMPLES.scratch }
} satisfies Meta<typeof EditorWorkspace>

export default meta
type Story = StoryObj<typeof meta>

const addText = async (fill: string): Promise<string> => {
  await waitForCanvas(SAMPLES.scratch)
  const { editor } = storyStores()
  const id = 'quiet-text'
  const pageId = editor.document?.rootId ?? 'page'
  editor.commit([
    {
      kind: 'create',
      id,
      type: 'text',
      parentId: pageId,
      properties: { x: 40, y: 400, text: 'Quiet text', fill, fontSize: 14, fontWeight: 400 }
    }
  ])
  editor.select([id])
  return id
}

export const PaleTextFailsAndOffersAColourThatPasses: Story = {
  play: async () => {
    const id = await addText('#dddddd')
    const badge = await within(document.body).findByTestId('contrast')
    await expect(badge).toHaveTextContent('Fails AA')
    const suggestion = within(badge).getByRole('button', { name: /^Use #/ })
    await userEvent.click(suggestion)
    await waitFor(() => expect(nodeOf(id)?.fill).not.toBe('#dddddd'))
    await waitFor(() =>
      expect(within(document.body).getByTestId('contrast')).toHaveTextContent('Passes AA')
    )
    await expect(properties().queryByRole('button', { name: /^Use #/ })).toBeNull()
  }
}

export const DarkTextPasses: Story = {
  play: async () => {
    await addText('#111111')
    await expect(await within(document.body).findByTestId('contrast')).toHaveTextContent(
      'Passes AA'
    )
  }
}
