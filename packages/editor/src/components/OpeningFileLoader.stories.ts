// A file that is slow to arrive: a loader says so and no page count is shown until it is known.
import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { createDocument } from '@designo/core'
import { expect, waitFor, within } from 'storybook/test'
import { SAMPLES, storyStores } from '../testing/storyHarness.ts'
import EditorWorkspace from './EditorWorkspace.vue'

const FILE_ID = SAMPLES.scratch
const SLOW_FILE = createDocument(FILE_ID, 'Slow file', 'page-slow')

// Held until the story lets the file go, as a server that is still busy with its list would.
const fileGate = Promise.withResolvers<void>()

const meta = {
  title: 'Editor/Opening a file',
  component: EditorWorkspace,
  parameters: {
    sample: FILE_ID,
    leftTab: 'pages',
    server: {
      'GET /api/files': () =>
        Response.json([{ id: FILE_ID, name: 'Slow file', nodeCount: 1, updatedAt: 1 }]),
      [`GET /api/files/${FILE_ID}`]: async () => {
        await fileGate.promise
        return Response.json(SLOW_FILE)
      }
    }
  }
} satisfies Meta<typeof EditorWorkspace>

export default meta
type Story = StoryObj<typeof meta>

const screen = () => within(document.body)

export const ALoaderShowsWhileTheFileArrives: Story = {
  play: async () => {
    await expect(await screen().findByText('Opening file')).toBeVisible()
    // Nothing is known about the pages yet, so none is counted.
    const pagesSection = screen().getByRole('region', { name: 'Pages' })
    await expect(within(pagesSection).queryByText('0')).toBeNull()

    fileGate.resolve()
    await waitFor(() => expect(storyStores().editor.document?.id).toBe(FILE_ID))
    await waitFor(() => expect(screen().queryByText('Opening file')).toBeNull())
    await expect(await within(pagesSection).findByText('1')).toBeVisible()
  }
}
