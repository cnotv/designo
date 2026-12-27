// Components in the left sidebar: their pages, inserting them and the libraries of other files.
import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect, waitFor, within } from 'storybook/test'
import { screenToWorld } from '../editing/viewport.ts'
import { showLeftTab } from '../testing/leftTabs.ts'
import { userEvent } from '../testing/userEvent.ts'
import { expectUndoRedo, openDocument, selectedNode } from '../testing/storyDocument.ts'
import { SAMPLES, storyStores, waitForCanvas } from '../testing/storyHarness.ts'
import EditorWorkspace from './EditorWorkspace.vue'

const meta = {
  title: 'Editor/Left sidebar/Components',
  component: EditorWorkspace,
  parameters: { sample: SAMPLES.components, leftTab: 'components' }
} satisfies Meta<typeof EditorWorkspace>

export default meta
type Story = StoryObj<typeof meta>

const screen = () => within(document.body)
const panel = () => within(screen().getByRole('region', { name: 'Components' }))

// A file with several pages opens showing them all, which is read only, so a page is picked first.
const open = async () => {
  await waitForCanvas(SAMPLES.components)
  await showLeftTab('Pages')
  await userEvent.click(
    within(screen().getByRole('region', { name: 'Pages' })).getByRole('button', {
      name: 'Instances'
    })
  )
  await showLeftTab('Components')
  const { editor } = storyStores()
  const [component] = editor.components
  if (!component) throw new Error('The sample has no component')
  return { editor, component }
}

export const AddAComponentPage: Story = {
  play: async () => {
    const { editor } = await open()
    const before = openDocument()
    const pageCount = editor.pages.length
    await userEvent.click(panel().getByRole('button', { name: 'Add component page' }))
    await expect(editor.pages).toHaveLength(pageCount + 1)
    const added = editor.pages.find((page) => page.id === editor.activePageId)
    await expect(added?.isComponentPage).toBe(true)
    await expect(panel().getByRole('button', { name: `Actions for ${added?.name}` })).toBeTruthy()
    await expectUndoRedo(before)
  }
}

export const GoToAComponent: Story = {
  play: async () => {
    const { editor, component } = await open()
    await userEvent.click(panel().getByText(component.name))
    await expect(editor.activePageId).toBe(component.pageId)
    await expect(editor.selection).toEqual([component.id])
  }
}

export const InsertAnInstance: Story = {
  play: async () => {
    const { component } = await open()
    const before = openDocument()
    await userEvent.click(panel().getByRole('button', { name: `Insert ${component.name}` }))
    await expect(selectedNode().sourceId).toBe(component.id)
    // Centred on what the canvas shows.
    const { canvasSize, viewport } = storyStores().editor
    const middle = screenToWorld(viewport, { x: canvasSize.width / 2, y: canvasSize.height / 2 })
    await expect(selectedNode().x + selectedNode().width / 2).toBeCloseTo(middle.x, 0)
    await expect(selectedNode().y + selectedNode().height / 2).toBeCloseTo(middle.y, 0)
    await expectUndoRedo(before)
  }
}

export const InsertARepeat: Story = {
  play: async () => {
    const { component } = await open()
    const before = openDocument()
    await userEvent.click(
      panel().getByRole('button', { name: `Insert a repeat of ${component.name}` })
    )
    await expect(selectedNode().repeatOf).toBe(component.id)
    await expectUndoRedo(before)
  }
}

export const ShareWithOtherAccounts: Story = {
  play: async () => {
    await open()
    const before = openDocument()
    const box = panel().getByRole('checkbox', { name: 'Share with other accounts' })
    await userEvent.click(box)
    await expect(box).toBeChecked()
    await expect(openDocument().sharedLibrary).toBe(true)
    await expectUndoRedo(before)
  }
}

const insertFromLibrary = async () => {
  await waitForCanvas(SAMPLES.scratch)
  await userEvent.click(panel().getByRole('button', { name: 'Browse libraries' }))
  const dialog = within(await screen().findByRole('dialog'))
  const [insert] = await dialog.findAllByRole('button', { name: /^Insert .+ from / })
  await userEvent.click(insert as HTMLElement)
  await waitFor(() => expect(screen().queryByRole('dialog')).toBeNull())
  const { files } = storyStores()
  const [componentId = ''] = Object.keys(files.activeDocument?.libraries ?? {})
  const name = openDocument().nodes[componentId]?.name ?? ''
  return { componentId, name }
}

export const InsertFromALibrary: Story = {
  parameters: { sample: SAMPLES.scratch, leftTab: 'components' },
  play: async () => {
    await waitForCanvas(SAMPLES.scratch)
    const before = openDocument()
    const { componentId } = await insertFromLibrary()
    await expect(openDocument().nodes[componentId]).toBeTruthy()
    await expect(panel().getByText('Library')).toBeVisible()
    await expectUndoRedo(before)
  }
}

export const UnlinkALibraryCopy: Story = {
  parameters: { sample: SAMPLES.scratch, leftTab: 'components' },
  play: async () => {
    const { componentId, name } = await insertFromLibrary()
    const before = openDocument()
    await userEvent.click(panel().getByRole('button', { name: `Library options for ${name}` }))
    await userEvent.click(await screen().findByRole('menuitem', { name: 'Unlink' }))
    await waitFor(() => expect(panel().queryByText('Library')).toBeNull())
    await expect(openDocument().libraries?.[componentId]).toBeUndefined()
    await expectUndoRedo(before)
  }
}

export const EmptyTabInvitesTheFirstStep: Story = {
  parameters: { sample: SAMPLES.scratch, leftTab: 'components' },
  play: async () => {
    await waitForCanvas(SAMPLES.scratch)
    await showLeftTab('Components')
    await expect(panel().getByText(/^No components yet/)).toBeVisible()
    const before = openDocument()
    const pageCount = storyStores().editor.pages.length
    await userEvent.click(panel().getByRole('button', { name: 'Add a component page' }))
    await expect(storyStores().editor.pages).toHaveLength(pageCount + 1)
    await expectUndoRedo(before)
  }
}
