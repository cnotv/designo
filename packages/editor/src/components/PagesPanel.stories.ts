// Pages in the left sidebar: adding, renaming, ordering, deleting and showing them.
import { STATIONERY_TEMPLATES } from '@designo/core'
import { getChildren, getDesignPages } from '@designo/core'
import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect, fireEvent, waitFor, within } from 'storybook/test'
import { showLeftTab } from '../testing/leftTabs.ts'
import { userEvent } from '../testing/userEvent.ts'
import { expectUndoRedo, openDocument } from '../testing/storyDocument.ts'
import { SAMPLES, storyStores, waitForCanvas } from '../testing/storyHarness.ts'
import EditorWorkspace from './EditorWorkspace.vue'

const meta = {
  title: 'Editor/Left sidebar/Pages',
  component: EditorWorkspace,
  parameters: { sample: SAMPLES.scratch, leftTab: 'pages' }
} satisfies Meta<typeof EditorWorkspace>

export default meta
type Story = StoryObj<typeof meta>

const screen = () => within(document.body)
const pages = () => within(screen().getByRole('region', { name: 'Pages' }))

const pageNames = (): string[] => storyStores().editor.pages.map((page) => page.name)

const listedNames = (): (string | null)[] =>
  pages()
    .getAllByRole('button', { name: /^Actions for / })
    .map((actions) => actions.getAttribute('aria-label')?.replace('Actions for ', '') ?? null)

const pageButton = (name: string): HTMLElement => pages().getByRole('button', { name })

const chooseFrom = async (trigger: string, item: string | RegExp): Promise<void> => {
  await userEvent.click(pages().getByRole('button', { name: trigger }))
  await userEvent.click(await screen().findByRole('menuitem', { name: item }))
  await waitFor(() => expect(screen().queryByRole('menu')).toBeNull())
}

const addSecondPage = async () => {
  await waitForCanvas(SAMPLES.scratch)
  await userEvent.click(pages().getByRole('button', { name: 'Add page' }))
  const [first = '', second = ''] = pageNames()
  return { first, second }
}

export const AddAPage: Story = {
  play: async () => {
    await waitForCanvas(SAMPLES.scratch)
    const before = openDocument()
    await userEvent.click(pages().getByRole('button', { name: 'Add page' }))
    await expect(pageNames()).toHaveLength(2)
    await expect(listedNames()).toEqual(pageNames())
    await expect(pageButton(pageNames()[1] ?? '')).toHaveAttribute('aria-current', 'page')
    await expectUndoRedo(before)
  }
}

export const AddAPageFromATemplate: Story = {
  play: async () => {
    await waitForCanvas(SAMPLES.scratch)
    const before = openDocument()
    await userEvent.click(pages().getByRole('button', { name: 'Add page from a template' }))
    const [template] = await screen().findAllByRole('menuitem')
    const name = template?.textContent?.trim() ?? ''
    await userEvent.click(template as HTMLElement)
    await waitFor(() => expect(screen().queryByRole('menu')).toBeNull())
    await expect(pageNames()).toHaveLength(2)
    await expect(pageNames()[1]).toContain(name)
    await expectUndoRedo(before)
  }
}

export const EveryTemplateAddsItsPage: Story = {
  play: async () => {
    await waitForCanvas(SAMPLES.scratch)
    await STATIONERY_TEMPLATES.reduce<Promise<void>>(async (previous, template, position) => {
      await previous
      await userEvent.click(pages().getByRole('button', { name: 'Add page from a template' }))
      const entry = await screen().findByRole('menuitem', { name: new RegExp(`^${template.name}`) })
      await userEvent.click(entry)
      await waitFor(() => expect(screen().queryByRole('menu')).toBeNull())
      await expect(pageNames()).toHaveLength(position + 2)
    }, Promise.resolve())
  }
}

export const EndsCannotMoveFurther: Story = {
  play: async () => {
    const { first, second } = await addSecondPage()
    const disabled = async (page: string, item: string): Promise<void> => {
      await userEvent.click(pages().getByRole('button', { name: `Actions for ${page}` }))
      await expect(await screen().findByRole('menuitem', { name: item })).toHaveAttribute(
        'aria-disabled',
        'true'
      )
      await userEvent.keyboard('{Escape}')
      await waitFor(() => expect(screen().queryByRole('menu')).toBeNull())
    }
    await disabled(first, 'Move earlier')
    await disabled(second, 'Move later')
  }
}

export const ShowAnotherPage: Story = {
  play: async () => {
    const { first, second } = await addSecondPage()
    const { editor } = storyStores()
    await userEvent.click(pageButton(first))
    await expect(pageButton(first)).toHaveAttribute('aria-current', 'page')
    await expect(pageButton(second)).not.toHaveAttribute('aria-current')
    await expect(editor.pages[0]?.id).toBe(editor.activePageId)
  }
}

const rename = (start: (name: string) => Promise<void>, ending: string): Story => ({
  play: async () => {
    await waitForCanvas(SAMPLES.scratch)
    const [name = ''] = pageNames()
    const before = openDocument()
    await start(name)
    const field = pages().getByRole('textbox', { name: `Name of ${name}` })
    await userEvent.clear(field)
    await userEvent.type(field, `Cover${ending}`)
    if (!ending) await userEvent.tab()
    await waitFor(() => expect(pageNames()).toEqual(['Cover']))
    await expect(pageButton('Cover')).toBeVisible()
    await expectUndoRedo(before)
  }
})

export const RenameFromTheMenu = rename(
  (name) => chooseFrom(`Actions for ${name}`, 'Rename'),
  '{Enter}'
)
export const RenameByDoubleClick = rename((name) => userEvent.dblClick(pageButton(name)), '')

export const EscapeKeepsTheName: Story = {
  play: async () => {
    await waitForCanvas(SAMPLES.scratch)
    const [name = ''] = pageNames()
    const before = openDocument()
    await userEvent.dblClick(pageButton(name))
    await userEvent.type(pages().getByRole('textbox'), 'Dropped{Escape}')
    await expect(pageButton(name)).toBeVisible()
    await expect(openDocument()).toEqual(before)
  }
}

const move = (label: 'Move earlier' | 'Move later', from: 'first' | 'second'): Story => ({
  play: async () => {
    const names = await addSecondPage()
    const before = openDocument()
    await chooseFrom(`Actions for ${names[from]}`, label)
    await expect(pageNames()).toEqual([names.second, names.first])
    await expect(listedNames()).toEqual(pageNames())
    await expectUndoRedo(before)
  }
})

export const MoveAPageEarlier = move('Move earlier', 'second')
export const MoveAPageLater = move('Move later', 'first')

const layersOnPage = (pageIndex: number): number => {
  const { files, editor } = storyStores()
  const stored = files.activeDocument
  const pageId = editor.pages[pageIndex]?.id
  return stored && pageId ? getChildren(stored, pageId).length : -1
}

export const DuplicateAPage: Story = {
  play: async () => {
    await waitForCanvas(SAMPLES.scratch)
    const [name = ''] = pageNames()
    const before = openDocument()
    const layers = layersOnPage(0)
    await expect(layers).toBeGreaterThan(0)
    await chooseFrom(`Actions for ${name}`, 'Duplicate')
    await waitFor(() => expect(pageNames()).toEqual([name, `${name} copy`]))
    await expect(pageButton(`${name} copy`)).toHaveAttribute('aria-current', 'page')
    await expect(layersOnPage(1)).toBe(layers)
    await expectUndoRedo(before)
  }
}

export const DeleteAPage: Story = {
  play: async () => {
    const { first, second } = await addSecondPage()
    const before = openDocument()
    await chooseFrom(`Actions for ${second}`, 'Delete')
    await expect(pageNames()).toEqual([first])
    await expect(listedNames()).toEqual([first])
    await expectUndoRedo(before)
  }
}

export const TheOnlyPageStays: Story = {
  play: async () => {
    await waitForCanvas(SAMPLES.scratch)
    const [name = ''] = pageNames()
    await userEvent.click(pages().getByRole('button', { name: `Actions for ${name}` }))
    await expect(await screen().findByRole('menuitem', { name: 'Delete' })).toHaveAttribute(
      'aria-disabled',
      'true'
    )
    await userEvent.keyboard('{Escape}')
    await waitFor(() => expect(screen().queryByRole('menu')).toBeNull())
  }
}

export const AllPagesStacked: Story = {
  play: async () => {
    const { first } = await addSecondPage()
    const { editor } = storyStores()
    editor.commit([
      {
        kind: 'create',
        id: 'on-the-second-page',
        type: 'rectangle',
        parentId: editor.activePageId,
        properties: { x: 10, y: 0, width: 50, height: 50 }
      }
    ])
    const all = pages().getByRole('button', { name: 'Show all pages' })
    await userEvent.click(all)
    await expect(all).toHaveAttribute('aria-pressed', 'true')
    await expect(editor.isAllPages).toBe(true)
    await expect(pageButton(first)).not.toHaveAttribute('aria-current')
    // A column, 80 apart, drawn from a copy: the stored places stay.
    const stored = storyStores().files.activeDocument
    if (!stored) throw new Error('Nothing is open')
    const [top, bottom] = editor.pages.map((page) => getChildren(stored, page.id))
    const bottomEdge = Math.max(...(top ?? []).map((node) => node.y + node.height))
    const [moved] = bottom ?? []
    await expect(editor.document?.nodes[moved?.id ?? '']?.y).toBe((moved?.y ?? 0) + bottomEdge + 80)
    await userEvent.click(pageButton(first))
    await expect(editor.isAllPages).toBe(false)
  }
}

const activeName = (): string | undefined => {
  const { editor } = storyStores()
  return editor.pages.find((page) => page.id === editor.activePageId)?.name
}

const addThirdPage = async (): Promise<string[]> => {
  await addSecondPage()
  await userEvent.click(pages().getByRole('button', { name: 'Add page' }))
  return pageNames()
}

export const ANameIsTrimmedAndNeverEmpty: Story = {
  play: async () => {
    await waitForCanvas(SAMPLES.scratch)
    const retitle = async (from: string, typed: string): Promise<void> => {
      await userEvent.dblClick(pageButton(from))
      const field = pages().getByRole('textbox')
      await userEvent.clear(field)
      await userEvent.type(field, `${typed}{Enter}`)
      await waitFor(() => expect(pages().queryByRole('textbox')).toBeNull())
    }
    const [name = ''] = pageNames()
    const before = openDocument()
    await retitle(name, '   ')
    await retitle(name, name)
    await expect(openDocument()).toEqual(before)
    await retitle(name, '  Cover ')
    await expect(pageNames()).toEqual(['Cover'])
  }
}

export const DeletingShowsTheNeighbour: Story = {
  play: async () => {
    const [first = '', second = '', third = ''] = await addThirdPage()
    await expect(pageNames()).toEqual([first, second, third])
    await userEvent.click(pageButton(second))
    await chooseFrom(`Actions for ${second}`, 'Delete')
    await expect(activeName()).toBe(first)
    await chooseFrom(`Actions for ${first}`, 'Delete')
    await expect(pageNames()).toEqual([third])
    await expect(activeName()).toBe(third)
  }
}

const isEntryDisabled = async (page: string, item: string): Promise<boolean> => {
  await userEvent.click(screen().getByRole('button', { name: `Actions for ${page}` }))
  const entry = await screen().findByRole('menuitem', { name: item })
  const isDisabled = entry.getAttribute('aria-disabled') === 'true'
  await userEvent.keyboard('{Escape}')
  await waitFor(() => expect(screen().queryByRole('menu')).toBeNull())
  return isDisabled
}

export const ComponentPagesKeepToTheirOwnSection: Story = {
  play: async () => {
    const { first, second } = await addSecondPage()
    await showLeftTab('Components')
    const components = within(screen().getByRole('region', { name: 'Components' }))
    await userEvent.click(components.getByRole('button', { name: 'Add component page' }))
    await expect(pageNames()).toContain('Components 1')
    await expect(await isEntryDisabled('Components 1', 'Move earlier')).toBe(true)
    await showLeftTab('Pages')
    await userEvent.click(pages().getByRole('button', { name: 'Add page' }))
    const added = activeName() ?? ''
    await chooseFrom(`Actions for ${added}`, 'Move earlier')
    await expect(pageNames()).toEqual([first, added, 'Components 1', second])
    await expect(listedNames()).toEqual([first, added, second])
  }
}

export const EveryComponentPageCanGo: Story = {
  play: async () => {
    await waitForCanvas(SAMPLES.scratch)
    const [name = ''] = pageNames()
    await showLeftTab('Components')
    const components = within(screen().getByRole('region', { name: 'Components' }))
    await userEvent.click(components.getByRole('button', { name: 'Add component page' }))
    await showLeftTab('Pages')
    await expect(await isEntryDisabled(name, 'Delete')).toBe(true)
    await showLeftTab('Components')
    await userEvent.click(
      within(screen().getByRole('region', { name: 'Components' })).getByRole('button', {
        name: 'Actions for Components 1'
      })
    )
    await userEvent.click(await screen().findByRole('menuitem', { name: 'Delete' }))
    await expect(pageNames()).toEqual([name])
  }
}

export const AFileWithSeveralPagesKeepsItsViewInTheAddress: Story = {
  parameters: { sample: SAMPLES.components, leftTab: 'pages' },
  play: async () => {
    await waitForCanvas(SAMPLES.components)
    const { editor } = storyStores()
    await expect(editor.isAllPages).toBe(true)
    await waitFor(() => expect(window.location.search).toContain('page=all'))
    const [first] = editor.pages
    await userEvent.click(pageButton(first?.name ?? ''))
    await waitFor(() => expect(window.location.search).toContain(`page=${first?.id}`))
  }
}

export const AllPagesLeaveComponentPagesOut: Story = {
  parameters: { sample: SAMPLES.components, leftTab: 'pages' },
  play: async () => {
    await waitForCanvas(SAMPLES.components)
    const { editor } = storyStores()
    await expect(editor.isAllPages).toBe(true)
    const document = editor.document
    if (!document) throw new Error('Nothing is open')
    const stored = storyStores().files.activeDocument
    if (!stored) throw new Error('Nothing is open')
    const shown = getChildren(document, document.rootId).map((page) => page.id)
    await expect(shown).toEqual(getDesignPages(stored).map((page) => page.id))
    await expect(shown.length).toBeLessThan(getChildren(stored, stored.rootId).length)
  }
}

const showPictures = async (): Promise<void> => {
  await userEvent.click(pages().getByRole('button', { name: 'Show pages as pictures' }))
  await waitFor(() =>
    expect(pages().getAllByRole('button', { name: /^Show (?!all pages)/ }).length).toBeGreaterThan(
      1
    )
  )
}

const dragPicture = async (source: string, target: string): Promise<void> => {
  const dataTransfer = new DataTransfer()
  const picture = (name: string) => pageButton(`Show ${name}`).closest('li') as HTMLElement
  await fireEvent.dragStart(picture(source), { dataTransfer })
  await fireEvent.dragOver(picture(target), { dataTransfer })
  await fireEvent.drop(picture(target), { dataTransfer })
  await fireEvent.dragEnd(picture(source), { dataTransfer })
}

export const PagesAsPicturesCanBeDraggedIntoAnotherOrder: Story = {
  play: async () => {
    await addSecondPage()
    await userEvent.click(pages().getByRole('button', { name: 'Add page' }))
    await showPictures()
    const before = openDocument()
    const [first = '', second = '', third = ''] = pageNames()
    await dragPicture(first, third)
    await waitFor(() => expect(pageNames()).toEqual([second, third, first]))
    await expect(listedNames()).toEqual([second, third, first])
    await expectUndoRedo(before)
    // Back to the list, which a person leaves on: the toggle is a view setting.
    await userEvent.click(pages().getByRole('button', { name: 'Show pages as pictures' }))
  }
}

export const PicturesKeepTheMenuToMoveAPage: Story = {
  play: async () => {
    const { first, second } = await addSecondPage()
    await showPictures()
    await userEvent.click(pages().getByRole('button', { name: `Actions for ${first}` }))
    await userEvent.click(await screen().findByRole('menuitem', { name: 'Move later' }))
    await waitFor(() => expect(pageNames()).toEqual([second, first]))
    await waitFor(() => expect(screen().queryByRole('menu')).toBeNull())
    await userEvent.click(pages().getByRole('button', { name: 'Show pages as pictures' }))
  }
}
