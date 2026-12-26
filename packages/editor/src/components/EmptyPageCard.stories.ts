// The card on an empty page: two ways to begin, gone once the page has a layer.
import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect, waitFor, within } from 'storybook/test'
import { SAMPLES, storyStores, waitForCanvas } from '../testing/storyHarness.ts'
import { userEvent } from '../testing/userEvent.ts'
import EditorWorkspace from './EditorWorkspace.vue'

const meta = {
  title: 'Editor/Empty page card',
  component: EditorWorkspace,
  parameters: { sample: SAMPLES.scratch }
} satisfies Meta<typeof EditorWorkspace>

export default meta
type Story = StoryObj<typeof meta>

const MINIMUM_TOUCH_TARGET = 32

const screen = () => within(document.body)

// The sample page holds layers, so they are removed the way a person would: through the document.
const emptyThePage = async (): Promise<void> => {
  const { editor } = storyStores()
  const current = editor.document
  if (!current) return
  const topLevelIds = Object.values(current.nodes)
    .filter((node) => node.parentId === current.rootId)
    .map((node) => node.id)
  editor.commit(topLevelIds.map((id) => ({ kind: 'delete' as const, id })))
  await waitFor(() => expect(Object.keys(editor.document?.nodes ?? {})).toHaveLength(1))
}

export const NotShownWhileThePageHasLayers: Story = {
  play: async () => {
    await waitForCanvas(SAMPLES.scratch)
    await expect(screen().queryByRole('button', { name: 'Add a frame' })).toBeNull()
  }
}

export const AddAFrameStartsTheDesign: Story = {
  play: async () => {
    await waitForCanvas(SAMPLES.scratch)
    await emptyThePage()
    const { editor } = storyStores()
    await userEvent.click(await screen().findByRole('button', { name: 'Add a frame' }))

    await waitFor(() => expect(editor.selection).toHaveLength(1))
    const [frameId = ''] = editor.selection
    await expect(editor.document?.nodes[frameId]?.type).toBe('frame')
    await expect(editor.tool).toBe('select')
    await waitFor(() => expect(screen().queryByRole('button', { name: 'Add a frame' })).toBeNull())
  }
}

export const AskAiOpensTheChat: Story = {
  play: async () => {
    await waitForCanvas(SAMPLES.scratch)
    await emptyThePage()
    await userEvent.click(await screen().findByRole('button', { name: 'Ask AI' }))
    await waitFor(() => expect(storyStores().route.isChat).toBe(true))
  }
}

export const TheCardGoesWhenALayerIsDrawn: Story = {
  play: async () => {
    await waitForCanvas(SAMPLES.scratch)
    await emptyThePage()
    await screen().findByText('Start your design')
    await userEvent.click(screen().getByRole('button', { name: 'Add a frame' }))
    await waitFor(() => expect(screen().queryByText('Start your design')).toBeNull())
  }
}

export const ButtonsAreTouchSized: Story = {
  play: async () => {
    await waitForCanvas(SAMPLES.scratch)
    await emptyThePage()
    const buttons = [
      await screen().findByRole('button', { name: 'Add a frame' }),
      screen().getByRole('button', { name: 'Ask AI' })
    ]
    buttons.forEach((button) =>
      expect(button.getBoundingClientRect().height).toBeGreaterThanOrEqual(MINIMUM_TOUCH_TARGET)
    )
  }
}
