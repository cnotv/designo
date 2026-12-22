// The notice that says a selected layer is a component or a copy of one.
import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect, within } from 'storybook/test'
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
    await userEvent.click(
      within(screen().getByRole('region', { name: 'Pages' })).getByRole('button', {
        name: 'Instances'
      })
    )
    const { editor } = storyStores()
    const components = within(screen().getByRole('region', { name: 'Components' }))
    const [component] = editor.components
    await userEvent.click(components.getByText(component?.name ?? ''))
    await expect(await properties().findByText('Component')).toBeVisible()
    await userEvent.click(components.getByRole('button', { name: `Insert ${component?.name}` }))
    await expect(await properties().findByText('Instance')).toBeVisible()
  }
}
