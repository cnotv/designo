// The State picker of an instance whose component has several states, named "Group/State".
import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect, waitFor, within } from 'storybook/test'
import { componentStatesOperations } from '../samples/componentStatesDocument.ts'
import { userEvent } from '../testing/userEvent.ts'
import { expectUndoRedo, openDocument } from '../testing/storyDocument.ts'
import { SAMPLES, storyStores, waitForCanvas } from '../testing/storyHarness.ts'
import EditorWorkspace from './EditorWorkspace.vue'

const meta = {
  title: 'Editor/Properties/Component states',
  component: EditorWorkspace,
  parameters: { sample: SAMPLES.scratch }
} satisfies Meta<typeof EditorWorkspace>

export default meta
type Story = StoryObj<typeof meta>

const screen = () => within(document.body)
const properties = () => within(screen().getByRole('complementary', { name: 'Properties' }))

const openInstance = async () => {
  await waitForCanvas(SAMPLES.scratch)
  const { editor } = storyStores()
  editor.commit(componentStatesOperations(openDocument().rootId))
  editor.select(['order'])
  return editor
}

export const SwapTheStateAndKeepTheWords: Story = {
  play: async () => {
    const editor = await openInstance()
    const picker = await properties().findByRole('combobox', { name: 'State' })
    await expect(picker).toHaveTextContent('Default')
    const before = openDocument()
    await userEvent.click(picker)
    await userEvent.click(await screen().findByRole('option', { name: 'Disabled' }))
    await waitFor(() => expect(editor.document?.nodes['order']?.sourceId).toBe('state-disabled'))
    await expect(editor.document?.nodes['order']).toMatchObject({ fill: '#d4d4d4', x: 280, y: 100 })
    await expect(editor.document?.nodes['order:state-disabled-label']).toMatchObject({
      text: 'Order'
    })
    await waitFor(() => expect(screen().queryByRole('listbox')).toBeNull())
    await expectUndoRedo(before)
  }
}

export const NoPickerForALoneComponent: Story = {
  play: async () => {
    await waitForCanvas(SAMPLES.scratch)
    const { editor } = storyStores()
    editor.commit(componentStatesOperations(openDocument().rootId))
    editor.select(['state-default'])
    await expect(await properties().findByText('Component')).toBeVisible()
    await expect(properties().queryByRole('combobox', { name: 'State' })).toBeNull()
  }
}
