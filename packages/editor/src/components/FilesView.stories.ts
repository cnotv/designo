// The files list: opening, making, renaming, deleting, finding and importing files.
import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect, spyOn, waitFor, within } from 'storybook/test'
import { userEvent } from '../testing/userEvent.ts'
import { storyStores } from '../testing/storyHarness.ts'
import { pdfFile } from '../testing/storyPdf.ts'
import SignedInWorkspace from './SignedInWorkspace.vue'

// The whole signed in app, so opening a file from the list shows its editor.
const meta = {
  title: 'Files view',
  component: SignedInWorkspace
} satisfies Meta<typeof SignedInWorkspace>

export default meta
type Story = StoryObj<typeof meta>

const PAGE_SIZE = 24
const PALETTE = 'Sample: palette'
const SCRATCH = 'Sample: scratch'

const screen = () => within(document.body)
const list = () => within(screen().getByRole('list', { name: 'File list' }))

const listed = (): (string | undefined)[] =>
  list()
    .queryAllByRole('button', { name: /^Open / })
    .map((button) => button.getAttribute('aria-label')?.replace('Open ', ''))

const loaded = (): Promise<void> =>
  waitFor(() => expect(listed().length).toBeGreaterThan(1), { timeout: 10_000 })

const fromMenu = async (file: string, item: string): Promise<void> => {
  await userEvent.click(list().getByRole('button', { name: `Actions for ${file}` }))
  await userEvent.click(await screen().findByRole('menuitem', { name: item }))
  await waitFor(() => expect(screen().queryByRole('menu')).toBeNull())
}

const dialogGone = (): Promise<void> =>
  waitFor(() => expect(screen().queryByRole('dialog')).toBeNull())

export const OpenAFile: Story = {
  play: async () => {
    await loaded()
    await userEvent.click(list().getByRole('button', { name: `Open ${SCRATCH}` }))
    await expect(storyStores().route.fileId).toBe('file-c52e96f4')
    await expect(await screen().findByTestId('design-canvas')).toBeVisible()
  }
}

export const NewFile: Story = {
  play: async () => {
    await loaded()
    const before = storyStores().files.documentSummaries.length
    await userEvent.click(screen().getByRole('button', { name: 'New file' }))
    await expect(await screen().findByTestId('design-canvas')).toBeVisible()
    await expect(storyStores().files.documentSummaries).toHaveLength(before + 1)
  }
}

const rename = (end: 'enter' | 'blur'): Story => ({
  play: async () => {
    await loaded()
    await fromMenu(SCRATCH, 'Rename')
    const field = list().getByRole('textbox', { name: `Name of ${SCRATCH}` })
    await userEvent.clear(field)
    await userEvent.type(field, 'Poster')
    if (end === 'enter') await userEvent.keyboard('{Enter}')
    else await userEvent.tab()
    await waitFor(() => expect(listed()).toContain('Poster'))
    await expect(listed()).not.toContain(SCRATCH)
  }
})

export const RenameWithEnter = rename('enter')
export const RenameByLeaving = rename('blur')

export const RenameByDoubleClickThenEscape: Story = {
  play: async () => {
    await loaded()
    await userEvent.dblClick(list().getByText(SCRATCH))
    await userEvent.type(list().getByRole('textbox'), 'Dropped{Escape}')
    await expect(listed()).toContain(SCRATCH)
    await expect(list().queryByRole('textbox')).toBeNull()
  }
}

export const DeleteAFile: Story = {
  play: async () => {
    await loaded()
    await fromMenu(SCRATCH, 'Delete')
    const dialog = within(await screen().findByRole('dialog'))
    await userEvent.click(dialog.getByRole('button', { name: 'Delete' }))
    await dialogGone()
    await waitFor(() => expect(listed()).not.toContain(SCRATCH))
  }
}

export const KeepAFile: Story = {
  play: async () => {
    await loaded()
    await fromMenu(SCRATCH, 'Delete')
    const dialog = within(await screen().findByRole('dialog'))
    await userEvent.click(dialog.getByRole('button', { name: 'Cancel' }))
    await dialogGone()
    await expect(listed()).toContain(SCRATCH)
  }
}

export const CopyALink: Story = {
  play: async () => {
    await loaded()
    const copy = spyOn(navigator.clipboard, 'writeText').mockResolvedValue()
    await fromMenu(SCRATCH, 'Copy link')
    await expect(copy).toHaveBeenCalledWith(expect.stringContaining('file-c52e96f4'))
    await expect(await list().findByRole('button', { name: 'Link copied' })).toBeVisible()
    copy.mockRestore()
  }
}

export const Search: Story = {
  play: async () => {
    await loaded()
    const field = screen().getByRole('searchbox', { name: 'Search files' })
    await userEvent.type(field, 'palette')
    await waitFor(() => expect(listed()).toEqual([PALETTE]))
    await userEvent.clear(field)
    await userEvent.type(field, 'nothing has this name')
    await expect(await screen().findByText('No file matches.')).toBeVisible()
  }
}

export const SortByName: Story = {
  play: async () => {
    await loaded()
    await userEvent.click(screen().getByRole('combobox', { name: 'Sort files' }))
    await userEvent.click(await screen().findByRole('option', { name: 'Name' }))
    await waitFor(() => expect(screen().queryByRole('listbox')).toBeNull())
    await waitFor(() =>
      expect(listed()).toEqual(
        listed().toSorted((left, right) => (left ?? '').localeCompare(right ?? ''))
      )
    )
  }
}

export const ChangePage: Story = {
  play: async () => {
    await loaded()
    const { files } = storyStores()
    const missing = PAGE_SIZE + 1 - files.documentSummaries.length
    await Array.from({ length: missing }).reduce<Promise<unknown>>(
      (previous, _, position) => previous.then(() => files.createFile(`Extra ${position}`)),
      Promise.resolve()
    )
    await waitFor(() => expect(listed()).toHaveLength(PAGE_SIZE))
    await userEvent.click(screen().getByRole('button', { name: 'Page 2' }))
    await waitFor(() => expect(listed()).toHaveLength(1))
    await userEvent.click(screen().getByRole('button', { name: 'Previous Page' }))
    await waitFor(() => expect(listed()).toHaveLength(PAGE_SIZE))
  }
}

export const ImportAPdf: Story = {
  play: async () => {
    await loaded()
    await userEvent.upload(screen().getByLabelText('PDF file to import'), pdfFile())
    await waitFor(
      async () => {
        const nodes = Object.values(storyStores().editor.document?.nodes ?? {})
        await expect(nodes.some((node) => node.text?.includes('Hello PDF'))).toBe(true)
      },
      { timeout: 15_000 }
    )
    await expect(storyStores().files.documentSummaries.map((file) => file.name)).toContain('letter')
  }
}

export const ScanAPdf: Story = {
  play: async () => {
    await loaded()
    await userEvent.upload(screen().getByLabelText('PDF file to scan'), pdfFile())
    const dialog = within(await screen().findByRole('dialog', {}, { timeout: 15_000 }))
    await waitFor(() => expect(dialog.getByText('ATS scan')).toBeVisible())
    await userEvent.keyboard('{Escape}')
    await dialogGone()
  }
}
