// The notice that says a selected layer is a component or a copy of one.
import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect, within } from 'storybook/test'
import { nextTick } from 'vue'
import { showLeftTab } from '../testing/leftTabs.ts'
import { userEvent } from '../testing/userEvent.ts'
import { SAMPLES, storyStores, waitForCanvas } from '../testing/storyHarness.ts'
import EditorWorkspace from './EditorWorkspace.vue'

const meta = {
  title: 'Editor/Properties/Role notice',
  component: EditorWorkspace,
  parameters: { sample: SAMPLES.components }
} satisfies Meta<typeof EditorWorkspace>

export default meta
type Story = StoryObj<typeof meta>

const screen = () => within(document.body)
const properties = () => within(screen().getByRole('complementary', { name: 'Properties' }))

export const ComponentThenInstance: Story = {
  play: async () => {
    await waitForCanvas(SAMPLES.components)
    await showLeftTab('Pages')
    await userEvent.click(
      within(screen().getByRole('region', { name: 'Pages' })).getByRole('button', {
        name: 'Instances'
      })
    )
    await showLeftTab('Components')
    const { editor } = storyStores()
    const components = within(screen().getByRole('region', { name: 'Components' }))
    const [component] = editor.components
    await userEvent.click(components.getByText(component?.name ?? ''))
    await expect(await properties().findByText('Component')).toBeVisible()
    await userEvent.click(components.getByRole('button', { name: `Insert ${component?.name}` }))
    await expect(await properties().findByText('Instance')).toBeVisible()
  }
}

const open = async () => {
  await waitForCanvas(SAMPLES.components)
  return storyStores().editor
}

const says = (kind: string, label: string, pick: () => string): Story => ({
  play: async () => {
    const editor = await open()
    await showLeftTab('Pages')
    await userEvent.click(
      within(screen().getByRole('region', { name: 'Pages' })).getByRole('button', { name: kind })
    )
    await showLeftTab('Layers')
    editor.select([pick()])
    await expect(await properties().findByText(label)).toBeVisible()
  }
})

const libraryId = (): string =>
  Object.keys(storyStores().files.activeDocument?.libraries ?? {})[0] ?? ''

export const AnInstanceOfThisFile = says(
  'Instances',
  'Instance of Primary button, from this file',
  () => 'order-button'
)
export const AnInstanceFromALibrary = says(
  'Instances',
  'Instance of Tag, from Sample: brand',
  () =>
    Object.values(storyStores().files.activeDocument?.nodes ?? {}).find(
      (node) => node.sourceId === libraryId()
    )?.id ?? ''
)

export const AComponentAndItsDeletion: Story = {
  play: async () => {
    const editor = await open()
    editor.showNode({
      pageId: storyStores().files.activeDocument?.nodes['library-button']?.parentId ?? '',
      nodeId: 'library-button'
    })
    await expect(await properties().findByText('Component of this file')).toBeVisible()
    await userEvent.keyboard('{Delete}')
    editor.showNode({
      pageId: storyStores().files.activeDocument?.nodes['order-button']?.parentId ?? '',
      nodeId: 'order-button'
    })
    await expect(await properties().findByText('Instance of a deleted component')).toBeVisible()
  }
}

export const ALibraryCopyIsReadOnly: Story = {
  play: async () => {
    const editor = await open()
    const nodeId = libraryId()
    editor.showNode({
      pageId: storyStores().files.activeDocument?.nodes[nodeId]?.parentId ?? '',
      nodeId
    })
    await expect(
      await properties().findByText('Read only copy of a component from Sample: brand')
    ).toBeVisible()
  }
}

export const APartInsideAnInstanceSaysNothing: Story = {
  play: async () => {
    const editor = await open()
    await showLeftTab('Pages')
    await userEvent.click(
      within(screen().getByRole('region', { name: 'Pages' })).getByRole('button', {
        name: 'Instances'
      })
    )
    await showLeftTab('Layers')
    editor.select(['order-button:library-button-label'])
    await nextTick()
    await expect(properties().queryByText(/^(Component|Instance) of /)).toBeNull()
  }
}
