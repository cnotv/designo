// The files line at the top of the left sidebar.
import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect, within } from 'storybook/test'
import { userEvent } from '../testing/userEvent.ts'
import { SAMPLES, storyStores, waitForCanvas } from '../testing/storyHarness.ts'
import EditorWorkspace from './EditorWorkspace.vue'

const meta = {
  title: 'Editor/Left sidebar/Files',
  component: EditorWorkspace,
  parameters: { sample: SAMPLES.scratch }
} satisfies Meta<typeof EditorWorkspace>

export default meta
type Story = StoryObj<typeof meta>

const panel = () => within(within(document.body).getByRole('region', { name: 'Files' }))

export const BackToTheFilesList: Story = {
  play: async () => {
    await waitForCanvas(SAMPLES.scratch)
    const { files, route } = storyStores()
    const all = panel().getByRole('button', { name: /show all/ })
    await expect(all).toHaveTextContent('Sample: scratch')
    await expect(all).toHaveTextContent(String(files.documentSummaries.length))
    await userEvent.click(all)
    await expect(route.fileId).toBeFalsy()
  }
}

export const SelfHostingLink: Story = {
  play: async () => {
    await waitForCanvas(SAMPLES.scratch)
    await expect(panel().getByRole('link', { name: 'Self-host Designo' })).toHaveAttribute(
      'href',
      'https://cnotv.github.io/designo/guides/self-hosting'
    )
  }
}
