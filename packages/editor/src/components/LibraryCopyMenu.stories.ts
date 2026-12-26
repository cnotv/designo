// A library copy's menu: going to the original and taking its update.
import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect, waitFor, within } from 'storybook/test'
import { userEvent } from '../testing/userEvent.ts'
import { openDocument } from '../testing/storyDocument.ts'
import { SAMPLES, storyStores, waitForCanvas } from '../testing/storyHarness.ts'
import SignedInWorkspace from './SignedInWorkspace.vue'

// The whole app, since going to the original opens another file.
const meta = {
  title: 'Editor/Left sidebar/Library copy menu',
  component: SignedInWorkspace,
  parameters: { sample: SAMPLES.scratch, leftTab: 'components' }
} satisfies Meta<typeof SignedInWorkspace>

export default meta
type Story = StoryObj<typeof meta>

const screen = () => within(document.body)
const panel = () => within(screen().getByRole('region', { name: 'Components' }))

const insertCopy = async () => {
  await waitForCanvas(SAMPLES.scratch)
  await userEvent.click(panel().getByRole('button', { name: 'Browse libraries' }))
  const dialog = within(await screen().findByRole('dialog'))
  const [insert] = await dialog.findAllByRole('button', { name: /^Insert .+ from / })
  await userEvent.click(insert as HTMLElement)
  await waitFor(() => expect(screen().queryByRole('dialog')).toBeNull())
  const links = storyStores().files.activeDocument?.libraries ?? {}
  const [[componentId, link] = []] = Object.entries(links)
  if (!componentId || !link) throw new Error('Nothing was inserted')
  return { componentId, link, name: openDocument().nodes[componentId]?.name ?? '' }
}

const choose = async (name: string, item: string): Promise<void> => {
  await userEvent.click(panel().getByRole('button', { name: `Library options for ${name}` }))
  await userEvent.click(await screen().findByRole('menuitem', { name: item }))
  await waitFor(() => expect(screen().queryByRole('menu')).toBeNull())
}

export const GoToTheOriginal: Story = {
  play: async () => {
    const { link, name } = await insertCopy()
    await choose(name, 'Go to original')
    await waitFor(() => expect(storyStores().route.fileId).toBe(link.source.fileId))
    await waitFor(() => expect(storyStores().editor.selection).toEqual([link.source.componentId]))
  }
}

export const AcceptAnUpdate: Story = {
  play: async () => {
    const { componentId, link, name } = await insertCopy()
    const { editor, route } = storyStores()
    await choose(name, 'Go to original')
    await waitForCanvas(link.source.fileId)
    editor.updateNode(link.source.componentId, { opacity: 0.5 })
    route.openFile(SAMPLES.scratch)
    await waitForCanvas(SAMPLES.scratch)
    await waitFor(() => expect(panel().getByText('Update')).toBeVisible())
    await choose(name, 'Accept update')
    await waitFor(() => expect(openDocument().nodes[componentId]?.opacity).toBe(0.5))
    await expect(panel().getByText('Library')).toBeVisible()
    await waitFor(() => expect(panel().queryByText('Update')).toBeNull())
    // Taking the update is one step, which undo takes back.
    editor.undo()
    await expect(openDocument().nodes[componentId]?.opacity).toBe(1)
  }
}

export const TheSampleCopyTakesItsUpdate: Story = {
  parameters: { sample: SAMPLES.components, leftTab: 'components' },
  play: async () => {
    await waitForCanvas(SAMPLES.components)
    const { editor, files } = storyStores()
    const [first] = editor.pages
    editor.showPage(first?.id ?? '')
    const [componentId = ''] = Object.keys(files.activeDocument?.libraries ?? {})
    const name = openDocument().nodes[componentId]?.name ?? ''
    const before = openDocument().nodes['brand-tag']?.fill
    await waitFor(() => expect(panel().getByText('Update')).toBeVisible())
    await choose(name, 'Accept update')
    await waitFor(() => expect(openDocument().nodes['brand-tag']?.fill).not.toEqual(before))
    await expect(panel().getByText('Library')).toBeVisible()
    editor.undo()
    await expect(openDocument().nodes['brand-tag']?.fill).toEqual(before)
  }
}

export const ASourceThatIsGoneIsSaid: Story = {
  play: async () => {
    const { link, name } = await insertCopy()
    const { files, route } = storyStores()
    route.openList()
    await waitFor(() => expect(files.selectedFileId).toBeUndefined())
    files.deleteFile(link.source.fileId)
    route.openFile(SAMPLES.scratch)
    await waitForCanvas(SAMPLES.scratch)
    await waitFor(() => expect(panel().getByText('Source gone')).toBeVisible())
    await userEvent.click(panel().getByRole('button', { name: `Library options for ${name}` }))
    await expect(await screen().findByRole('menuitem', { name: 'Go to original' })).toHaveAttribute(
      'data-disabled'
    )
    await userEvent.keyboard('{Escape}')
    await waitFor(() => expect(screen().queryByRole('menu')).toBeNull())
  }
}
