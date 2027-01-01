// One search box for every action, page and layer: Search in the top bar, or Ctrl K.
import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect, waitFor, within } from 'storybook/test'
import { userEvent } from '../testing/userEvent.ts'
import { SAMPLES, storyStores, waitForCanvas } from '../testing/storyHarness.ts'
import EditorWorkspace from './EditorWorkspace.vue'

const meta = {
  title: 'Editor/Search',
  component: EditorWorkspace,
  parameters: { sample: SAMPLES.scratch }
} satisfies Meta<typeof EditorWorkspace>

export default meta
type Story = StoryObj<typeof meta>

const body = () => within(document.body)

// The dialog fades in, and on a busy machine its content is still transparent once the typing ends,
// so the stories wait for what it shows to be visible.
const openFromButton = async (): Promise<HTMLElement> => {
  await waitForCanvas(SAMPLES.scratch)
  await userEvent.click(body().getByRole('button', { name: /^Search/ }))
  return body().findByRole('textbox', { name: 'Search' })
}

const dialogGone = (): Promise<void> =>
  waitFor(() => expect(body().queryByRole('dialog')).toBeNull())

export const TypeToNarrowThenEnterRunsAnAction: Story = {
  play: async () => {
    const field = await openFromButton()
    const { editor } = storyStores()
    editor.zoomTo(0.25)
    await userEvent.type(field, 'zoom 100')
    await waitFor(() => expect(body().getByRole('option', { name: /^Zoom to 100%/ })).toBeVisible())
    await expect(body().queryByRole('option', { name: /^Undo/ })).toBeNull()
    await userEvent.keyboard('{Enter}')
    await dialogGone()
    await waitFor(() => expect(editor.viewport.scale).toBeCloseTo(1))
  }
}

export const ALayerCanBeFoundAndSelected: Story = {
  play: async () => {
    const field = await openFromButton()
    await userEvent.type(field, 'layer: text')
    await userEvent.click(await body().findByRole('option', { name: /^Layer: Text/ }))
    await dialogGone()
    await waitFor(() => expect(storyStores().editor.selection).toEqual(['note']))
  }
}

export const ControlKOpensItAndEscapeCloses: Story = {
  play: async () => {
    await waitForCanvas(SAMPLES.scratch)
    await userEvent.keyboard('{Control>}k{/Control}')
    const field = await body().findByRole('textbox', { name: 'Search' })
    await waitFor(() => expect(field).toBeVisible())
    await userEvent.keyboard('{Escape}')
    await dialogGone()
  }
}

export const NothingMatches: Story = {
  play: async () => {
    const field = await openFromButton()
    await userEvent.type(field, 'qqqq')
    await waitFor(() => expect(body().getByText('Nothing matches.')).toBeVisible())
  }
}
