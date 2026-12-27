// The Versions dialog of a file: its saved points, and restoring one as a copy.
import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect, waitFor, within } from 'storybook/test'
import { userEvent } from '../testing/userEvent.ts'
import { storyStores } from '../testing/storyHarness.ts'
import FileVersionsDialog from './FileVersionsDialog.vue'

const FILE = { id: 'file-1', name: 'Poster' }
const EARLIER = Date.UTC(2026, 11, 26, 9, 30)

const posted: { value: unknown } = { value: undefined }

const meta = {
  title: 'Files/Versions',
  component: FileVersionsDialog,
  args: { file: FILE },
  parameters: {
    server: {
      'GET /api/files': () =>
        Response.json([{ id: FILE.id, name: FILE.name, nodeCount: 1, updatedAt: EARLIER }]),
      [`GET /api/files/${FILE.id}/versions`]: () =>
        Response.json([
          { id: `${EARLIER + 3_600_000}-agent`, savedAt: EARLIER + 3_600_000, author: 'agent' },
          { id: `${EARLIER}-you`, savedAt: EARLIER, author: 'you' }
        ]),
      'POST /api/files': (init: RequestInit | undefined) => {
        posted.value = JSON.parse(String(init?.body))
        return Response.json({ fileId: 'file-2' }, { status: 201 })
      }
    }
  }
} satisfies Meta<typeof FileVersionsDialog>

export default meta
type Story = StoryObj<typeof meta>

const screen = () => within(document.body)

export const ListsSavedPointsWithTheirAuthor: Story = {
  play: async () => {
    const dialog = within(await screen().findByRole('dialog', { name: 'Versions of Poster' }))
    const versions = await dialog.findByRole('list', { name: 'Versions' })
    await waitFor(() => expect(within(versions).getAllByRole('listitem')).toHaveLength(2))
    // The dialog fades in, so the rows count as shown once they are no longer transparent.
    await waitFor(() => expect(within(versions).getByText('You')).toBeVisible())
    await waitFor(() => expect(within(versions).getByText('Agent edit')).toBeVisible())
  }
}

export const RestoreOpensTheOldVersionAsACopy: Story = {
  play: async () => {
    const dialog = within(await screen().findByRole('dialog', { name: 'Versions of Poster' }))
    await waitFor(() => expect(dialog.getAllByRole('button', { name: /^Restore/ })).toHaveLength(2))
    // Oldest last: the second button restores the first saved point.
    await userEvent.click(dialog.getAllByRole('button', { name: /^Restore/ })[1]!)
    await waitFor(() =>
      expect(posted.value).toEqual({
        name: 'Poster (earlier version)',
        copyOf: FILE.id,
        version: `${EARLIER}-you`
      })
    )
    await waitFor(() =>
      expect(storyStores().files.documentSummaries.map((file) => file.name)).toContain(
        'Poster (earlier version)'
      )
    )
  }
}
