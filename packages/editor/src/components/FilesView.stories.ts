// The files list: opening, making, renaming, deleting, finding and importing files.
import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect, spyOn, waitFor, within } from 'storybook/test'
import { createFeatureSampleDocuments } from '../samples/sampleDocuments.ts'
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

// The samples fill more than a page, so a file is found by its name, as a person would; the search
// is debounced, so it arrives a moment later.
const findInList = async (file: string): Promise<void> => {
  const field = screen().getByRole('searchbox', { name: 'Search files' })
  await userEvent.clear(field)
  await userEvent.type(field, file)
  await waitFor(() => expect(listed()).toContain(file), { timeout: 10_000 })
}

const clearSearch = (): Promise<void> =>
  userEvent.clear(screen().getByRole('searchbox', { name: 'Search files' }))

const fromMenu = async (file: string, item: string): Promise<void> => {
  await findInList(file)
  await userEvent.click(await list().findByRole('button', { name: `Actions for ${file}` }))
  await userEvent.click(await screen().findByRole('menuitem', { name: item }))
  await waitFor(() => expect(screen().queryByRole('menu')).toBeNull())
}

const dialogGone = (): Promise<void> =>
  waitFor(() => expect(screen().queryByRole('dialog')).toBeNull())

const pinned = () => screen().queryByRole('list', { name: 'Pinned files' })

export const PinAFileToKeepItAtTheTop: Story = {
  play: async () => {
    localStorage.removeItem('designo.pinned-files')
    await loaded()
    await expect(pinned()).toBeNull()
    await fromMenu(SCRATCH, 'Pin')
    const row = within(await screen().findByRole('list', { name: 'Pinned files' }))
    await expect(row.getByRole('button', { name: `Open ${SCRATCH}` })).toBeVisible()
    await expect(list().queryByRole('button', { name: `Open ${SCRATCH}` })).toBeNull()
    await expect(JSON.parse(localStorage.getItem('designo.pinned-files') ?? '[]')).toHaveLength(1)
    await userEvent.click(row.getByRole('button', { name: `Actions for ${SCRATCH}` }))
    await userEvent.click(await screen().findByRole('menuitem', { name: 'Unpin' }))
    await waitFor(() => expect(pinned()).toBeNull())
    await expect(list().getByRole('button', { name: `Open ${SCRATCH}` })).toBeVisible()
    localStorage.removeItem('designo.pinned-files')
  }
}

export const MoveAFileToAFolder: Story = {
  play: async () => {
    await loaded()
    await fromMenu(SCRATCH, 'Move to folder')
    const dialog = within(await screen().findByRole('dialog'))
    await userEvent.type(dialog.getByRole('textbox', { name: 'Folder name' }), 'Games')
    await userEvent.click(dialog.getByRole('button', { name: 'Move' }))
    await dialogGone()
    const folder = within(await screen().findByRole('list', { name: 'Games folder' }))
    await expect(folder.getByRole('button', { name: `Open ${SCRATCH}` })).toBeVisible()
    // The search still names only this file, so nothing is left outside the folder.
    await expect(screen().queryByRole('list', { name: 'File list' })).toBeNull()
    await expect(screen().getByRole('heading', { name: /^Games \d+$/ })).toBeVisible()
    await expect(
      storyStores().files.documentSummaries.find((file) => file.name === SCRATCH)?.folder
    ).toBe('Games')
    // Choosing the folder again from the list, then blank, takes the file out.
    await userEvent.click(folder.getByRole('button', { name: `Actions for ${SCRATCH}` }))
    await userEvent.click(await screen().findByRole('menuitem', { name: 'Move to folder' }))
    const again = within(await screen().findByRole('dialog'))
    await userEvent.clear(again.getByRole('textbox', { name: 'Folder name' }))
    await userEvent.click(again.getByRole('button', { name: 'Remove from folder' }))
    await dialogGone()
    await waitFor(() => expect(screen().queryByRole('list', { name: 'Games folder' })).toBeNull())
    await findInList(SCRATCH)
  }
}

// A folder's heading is a row of its own, so it is told apart from a file's name by its label.
const folderRow = (folder: string) => ({
  toggle: () => screen().getByRole('button', { name: new RegExp(`^${folder} \\d+ files?$`) }),
  menu: () => screen().getByRole('button', { name: `Actions for folder ${folder}` }),
  files: () => screen().queryByRole('list', { name: `${folder} folder` })
})

const putInFolder = async (file: string, folder: string): Promise<void> => {
  await fromMenu(file, 'Move to folder')
  const dialog = within(await screen().findByRole('dialog'))
  const field = dialog.getByRole('textbox', { name: 'Folder name' })
  await userEvent.clear(field)
  await userEvent.type(field, folder)
  await userEvent.click(dialog.getByRole('button', { name: 'Move' }))
  await dialogGone()
}

export const FoldersStartClosedAndOpenWithTheirChevron: Story = {
  play: async () => {
    localStorage.removeItem('designo.open-folders')
    await loaded()
    await putInFolder(SCRATCH, 'Games')
    await clearSearch()
    // The file just moved is shown where it went, so close the folder to see it fold away.
    const row = folderRow('Games')
    await waitFor(() => expect(row.files()).not.toBeNull())
    await userEvent.click(row.toggle())
    await waitFor(() => expect(row.files()).toBeNull())
    await expect(screen().getByRole('button', { name: /^Games \d+ files?$/ })).toHaveAttribute(
      'aria-expanded',
      'false'
    )
    await userEvent.click(row.toggle())
    await waitFor(() => expect(row.files()).not.toBeNull())
    await expect(JSON.parse(localStorage.getItem('designo.open-folders') ?? '[]')).toEqual([
      'Games'
    ])
    localStorage.removeItem('designo.open-folders')
  }
}

export const FoldersAreCardsInTheirOwnGrid: Story = {
  play: async () => {
    localStorage.removeItem('designo.open-folders')
    await loaded()
    await putInFolder(SCRATCH, 'Games')
    await clearSearch()
    const folders = within(await screen().findByRole('region', { name: 'Folders' }))
    // The folder is a card of its own, and its file is not among the folder cards.
    await expect(folders.getByRole('button', { name: /^Games 1 file$/ })).toBeVisible()
    await expect(folders.queryByRole('button', { name: `Open ${SCRATCH}` })).toBeNull()
    // The unfiled files keep a grid of their own, apart from the folders.
    await waitFor(() => expect(screen().queryByRole('list', { name: 'File list' })).not.toBeNull())
    localStorage.removeItem('designo.open-folders')
  }
}

export const RenameAFolderAndEveryFileFollows: Story = {
  play: async () => {
    localStorage.removeItem('designo.open-folders')
    await loaded()
    await putInFolder(SCRATCH, 'Games')
    await clearSearch()
    await userEvent.click(folderRow('Games').menu())
    await userEvent.click(await screen().findByRole('menuitem', { name: 'Rename folder' }))
    const dialog = within(await screen().findByRole('dialog'))
    const field = dialog.getByRole('textbox', { name: 'New folder name' })
    await userEvent.clear(field)
    await userEvent.type(field, 'Play')
    await userEvent.click(dialog.getByRole('button', { name: 'Rename' }))
    await dialogGone()
    await waitFor(() => expect(folderRow('Play').files()).not.toBeNull())
    await expect(screen().queryByRole('button', { name: 'Actions for folder Games' })).toBeNull()
    await expect(
      storyStores().files.documentSummaries.find((file) => file.name === SCRATCH)?.folder
    ).toBe('Play')
    localStorage.removeItem('designo.open-folders')
  }
}

export const DeleteAFolderAndKeepItsFiles: Story = {
  play: async () => {
    localStorage.removeItem('designo.open-folders')
    await loaded()
    await putInFolder(SCRATCH, 'Games')
    await clearSearch()
    await userEvent.click(folderRow('Games').menu())
    await userEvent.click(await screen().findByRole('menuitem', { name: 'Delete folder' }))
    const dialog = within(await screen().findByRole('dialog'))
    await waitFor(() => expect(dialog.getByText(/stay; they leave the folder/)).toBeVisible())
    await userEvent.click(dialog.getByRole('button', { name: 'Delete' }))
    await dialogGone()
    await waitFor(() =>
      expect(screen().queryByRole('button', { name: 'Actions for folder Games' })).toBeNull()
    )
    const kept = storyStores().files.documentSummaries.find((file) => file.name === SCRATCH)
    await expect(kept).toBeDefined()
    await expect(kept?.folder).toBeUndefined()
    localStorage.removeItem('designo.open-folders')
  }
}

export const OpenAFile: Story = {
  play: async () => {
    await loaded()
    await expect(storyStores().files.documentSummaries).toHaveLength(
      createFeatureSampleDocuments().length
    )
    await expect(storyStores().files.activeDocument).toBeUndefined()
    await findInList(SCRATCH)
    await userEvent.click(list().getByRole('button', { name: `Open ${SCRATCH}` }))
    await expect(storyStores().route.fileId).toBe('file-c52e96f4')
    await expect(await screen().findByTestId('design-canvas')).toBeVisible()
  }
}

// The demo's one bundled file holds every feature's sample as pages, and opens on all of them.
export const OpenTheSampleFile: Story = {
  parameters: { mergedSample: true },
  play: async () => {
    await waitFor(() => expect(listed()).toEqual(['Samples']))
    await userEvent.click(list().getByRole('button', { name: 'Open Samples' }))
    await expect(await screen().findByTestId('design-canvas')).toBeVisible()
    await waitFor(() => expect(storyStores().editor.isAllPages).toBe(true))
    const document = storyStores().files.activeDocument
    await expect(
      Object.values(document?.nodes ?? {}).filter((node) => node.type === 'page').length
    ).toBeGreaterThan(15)
  }
}

export const NewFile: Story = {
  play: async () => {
    await loaded()
    const before = storyStores().files.documentSummaries.length
    await userEvent.click(screen().getByRole('button', { name: 'New file' }))
    await expect(await screen().findByTestId('design-canvas')).toBeVisible()
    await expect(storyStores().files.documentSummaries).toHaveLength(before + 1)
    await expect(storyStores().files.documentSummaries.at(-1)).toMatchObject({
      name: 'Untitled',
      nodeCount: 1
    })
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
    await clearSearch()
    await waitFor(() => expect(listed()).toContain('Poster'))
    await expect(listed()).not.toContain(SCRATCH)
  }
})

export const RenameWithEnter = rename('enter')
export const RenameByLeaving = rename('blur')

export const RenameByDoubleClickThenEscape: Story = {
  play: async () => {
    await loaded()
    await findInList(SCRATCH)
    await userEvent.dblClick(list().getByText(SCRATCH))
    await userEvent.type(list().getByRole('textbox'), 'Dropped{Escape}')
    await expect(listed()).toContain(SCRATCH)
    await expect(list().queryByRole('textbox')).toBeNull()
  }
}

export const DuplicateAFile: Story = {
  play: async () => {
    await loaded()
    const before = storyStores().files.documentSummaries.length
    await fromMenu(SCRATCH, 'Duplicate')
    await waitFor(() => expect(storyStores().files.documentSummaries).toHaveLength(before + 1))
    await expect(storyStores().files.documentSummaries.map((file) => file.name)).toContain(
      `${SCRATCH} copy`
    )
    await expect(listed()).toContain(SCRATCH)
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
    const missing = Math.max(0, PAGE_SIZE + 1 - files.documentSummaries.length)
    await Array.from({ length: missing }).reduce<Promise<unknown>>(
      (previous, _, position) => previous.then(() => files.createFile(`Extra ${position}`)),
      Promise.resolve()
    )
    await waitFor(() => expect(listed()).toHaveLength(PAGE_SIZE))
    // The bundled samples grow with every feature, so the second page holds whatever is left over,
    // up to a full page.
    const onSecondPage = Math.min(PAGE_SIZE, files.documentSummaries.length - PAGE_SIZE)
    await userEvent.click(screen().getByRole('button', { name: 'Page 2' }))
    await waitFor(() => expect(listed()).toHaveLength(onSecondPage))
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

const backToTheList = async (): Promise<void> => {
  storyStores().route.openList()
  await loaded()
}

const newFile = async (): Promise<void> => {
  await userEvent.click(screen().getByRole('button', { name: 'New file' }))
  await expect(await screen().findByTestId('design-canvas')).toBeVisible()
  await backToTheList()
}

export const NewFilesAreNumberedAndFillGaps: Story = {
  play: async () => {
    await loaded()
    const names = () => storyStores().files.documentSummaries.map((file) => file.name)
    await newFile()
    await newFile()
    await newFile()
    await expect(names().slice(-3)).toEqual(['Untitled', 'Untitled 2', 'Untitled 3'])
    await userEvent.type(screen().getByRole('searchbox', { name: 'Search files' }), 'Untitled')
    await fromMenu('Untitled 2', 'Delete')
    const dialog = within(await screen().findByRole('dialog'))
    await userEvent.click(dialog.getByRole('button', { name: 'Delete' }))
    await dialogGone()
    await newFile()
    await expect(names().at(-1)).toBe('Untitled 2')
  }
}

export const ARenameIsTrimmedAndNeverBlank: Story = {
  play: async () => {
    await loaded()
    const retitle = async (from: string, typed: string): Promise<void> => {
      await fromMenu(from, 'Rename')
      const field = list().getByRole('textbox', { name: `Name of ${from}` })
      await userEvent.clear(field)
      await userEvent.type(field, `${typed}{Enter}`)
      await waitFor(() => expect(list().queryByRole('textbox')).toBeNull())
    }
    await retitle(SCRATCH, '   ')
    await expect(listed()).toContain(SCRATCH)
    await retitle(SCRATCH, '  Poster ')
    await clearSearch()
    await waitFor(() => expect(listed()).toContain('Poster'))
    // The new name is still there after the file was opened and left again.
    await userEvent.click(list().getByRole('button', { name: 'Open Poster' }))
    await expect(await screen().findByTestId('design-canvas')).toBeVisible()
    await backToTheList()
    await expect(storyStores().files.activeDocument).toBeUndefined()
    await expect(listed()).toContain('Poster')
  }
}

export const ALinkToAMissingFileShowsTheList: Story = {
  play: async () => {
    await loaded()
    storyStores().route.openFile('gone')
    await expect(
      await screen().findByText('This link names a file that does not exist')
    ).toBeVisible()
    await expect(storyStores().route.fileId).toBeUndefined()
    await expect(storyStores().files.selectedFileId).toBeUndefined()
    await expect(window.location.pathname).toBe('/files')
  }
}

export const AnotherFileStartsWithNothingSelected: Story = {
  play: async () => {
    await loaded()
    const { editor } = storyStores()
    await findInList(SCRATCH)
    await userEvent.click(list().getByRole('button', { name: `Open ${SCRATCH}` }))
    await expect(await screen().findByTestId('design-canvas')).toBeVisible()
    editor.select(['note'])
    await expect(editor.selection).toEqual(['note'])
    await backToTheList()
    await findInList(PALETTE)
    await userEvent.click(list().getByRole('button', { name: `Open ${PALETTE}` }))
    await waitFor(() => expect(editor.selection).toEqual([]))
  }
}

export const NoAccountMenuWithoutSignIn: Story = {
  play: async () => {
    await loaded()
    await expect(screen().queryByRole('button', { name: /account menu/ })).toBeNull()
  }
}

export const SettingsMenuMatchesTheEditor: Story = {
  play: async () => {
    await loaded()
    await userEvent.click(screen().getByRole('button', { name: 'Settings' }))
    await userEvent.click(await screen().findByRole('menuitemradio', { name: 'Dark' }))
    await waitFor(() => expect(document.documentElement.classList.contains('dark')).toBe(true))
    await waitFor(() => expect(screen().queryByRole('menu')).toBeNull())
    await userEvent.click(screen().getByRole('button', { name: 'Settings' }))
    await userEvent.click(await screen().findByRole('menuitemradio', { name: 'Light' }))
    await waitFor(() => expect(document.documentElement.classList.contains('dark')).toBe(false))
    await waitFor(() => expect(screen().queryByRole('menu')).toBeNull())
  }
}

export const SettingsMenuHoldsShortcutsAndSource: Story = {
  play: async () => {
    await loaded()
    await userEvent.click(screen().getByRole('button', { name: 'Settings' }))
    const source = await screen().findByRole('menuitem', { name: 'Designo on GitHub' })
    await waitFor(() => expect(source).toBeVisible())
    await userEvent.click(await screen().findByRole('menuitem', { name: 'Keyboard shortcuts' }))
    const dialog = await screen().findByRole('dialog', { name: 'Keyboard shortcuts' })
    await waitFor(() => expect(dialog).toBeVisible())
  }
}

export const AnEmptyListSaysWhatToDo: Story = {
  play: async () => {
    await loaded()
    const { files } = storyStores()
    await Promise.all(files.documentSummaries.map((summary) => files.deleteFile(summary.id)))
    const empty = await screen().findByRole('region', { name: 'No files yet' })
    await expect(within(empty).getByRole('button', { name: 'Import a PDF' })).toBeVisible()
    await userEvent.click(within(empty).getByRole('button', { name: 'Create your first file' }))
    await waitFor(() => expect(screen().queryByRole('region', { name: 'No files yet' })).toBeNull())
  }
}

export const AFailedListKeepsTheFilesAndSaysReconnecting: Story = {
  play: async () => {
    await loaded()
    const { files } = storyStores()
    const before = listed()
    files.$patch({ isReconnecting: true })
    const notice = await screen().findByRole('status', { name: 'Reconnecting to the server' })
    await userEvent.click(notice)
    await expect(await screen().findByRole('dialog')).toHaveTextContent(
      /The server is not answering/
    )
    await expect(listed()).toEqual(before)
    await expect(screen().queryByText('No files yet')).toBeNull()
    files.$patch({ isReconnecting: false })
    await waitFor(() =>
      expect(screen().queryByRole('status', { name: 'Reconnecting to the server' })).toBeNull()
    )
  }
}

// The first two files on the page, whichever the samples' order puts there.
const tickTwo = async (): Promise<string[]> => {
  const boxes = (await list().findAllByRole('checkbox')).slice(0, 2)
  await boxes.reduce<Promise<unknown>>(
    (previous, box) => previous.then(() => userEvent.click(box)),
    Promise.resolve()
  )
  return boxes.map((box) => (box.getAttribute('aria-label') ?? '').replace('Select ', ''))
}

export const DuplicateSeveralFilesAtOnce: Story = {
  play: async () => {
    await loaded()
    const [first = '', second = ''] = await tickTwo()
    const bar = within(await screen().findByRole('toolbar', { name: 'Selected files' }))
    await expect(bar.getByText('2 selected')).toBeVisible()
    await userEvent.click(bar.getByRole('button', { name: 'Duplicate' }))
    const names = () => storyStores().files.documentSummaries.map((file) => file.name)
    await waitFor(() => expect(names()).toContain(`${first} copy`))
    await expect(names()).toContain(`${second} copy`)
    await expect(screen().queryByRole('toolbar', { name: 'Selected files' })).toBeNull()
  }
}

export const DeleteSeveralFilesAtOnce: Story = {
  play: async () => {
    await loaded()
    const [first = '', second = ''] = await tickTwo()
    const bar = within(await screen().findByRole('toolbar', { name: 'Selected files' }))
    await userEvent.click(bar.getByRole('button', { name: 'Delete' }))
    const dialog = within(await screen().findByRole('dialog'))
    await waitFor(() => expect(dialog.getByText('Delete 2 files?')).toBeVisible())
    await userEvent.click(dialog.getByRole('button', { name: 'Delete' }))
    await dialogGone()
    const names = () => storyStores().files.documentSummaries.map((file) => file.name)
    await waitFor(() => expect(names()).not.toContain(first))
    await expect(names()).not.toContain(second)
  }
}
