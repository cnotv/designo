// The Export button in the top bar saves with the format and scale chosen in the Export section.
import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect, spyOn, waitFor, within } from 'storybook/test'
import { userEvent } from '../testing/userEvent.ts'
import { chooseOption } from '../testing/panelFields.ts'
import { interFont } from '../testing/storyFonts.ts'
import { SAMPLES, storyStores, waitForCanvas } from '../testing/storyHarness.ts'
import EditorWorkspace from './EditorWorkspace.vue'

const meta = {
  title: 'Editor/Top bar/Export',
  component: EditorWorkspace,
  parameters: { sample: SAMPLES.scratch, server: interFont }
} satisfies Meta<typeof EditorWorkspace>

export default meta
type Story = StoryObj<typeof meta>

const saveFromTheTopBar = async (): Promise<string> => {
  const download = spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
  await userEvent.click(
    within(within(document.body).getByRole('banner')).getByRole('button', { name: 'Export' })
  )
  await waitFor(() => expect(download.mock.contexts.length).toBeGreaterThan(0), { timeout: 10_000 })
  const [link] = download.mock.contexts
  download.mockRestore()
  return link instanceof HTMLAnchorElement ? link.download : ''
}

export const ExportsWithTheChosenFormat: Story = {
  play: async () => {
    await waitForCanvas(SAMPLES.scratch)
    const page = storyStores().editor.pages[0]?.name ?? ''
    await expect(await saveFromTheTopBar()).toBe(`${page}.svg`)
    await chooseOption('Format', 'PNG')
    await expect(await saveFromTheTopBar()).toBe(`${page}@2x.png`)
  }
}
