// The phone's settings menu, which holds what the wide toolbar shows as buttons.
import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect, waitFor, within } from 'storybook/test'
import { userEvent } from '../testing/userEvent.ts'
import { SAMPLES, storyStores, waitForCanvas, waitForPhone } from '../testing/storyHarness.ts'
import EditorWorkspace from './EditorWorkspace.vue'

const meta = {
  title: 'Phone/Settings menu',
  component: EditorWorkspace,
  parameters: {
    sample: SAMPLES.scratch,
    viewport: { options: { phone: { name: 'Phone', styles: { width: '390px', height: '844px' } } } }
  },
  globals: { viewport: { value: 'phone', isRotated: false } },
  // Before the editor mounts, so that it fits the file to a phone.
  loaders: [waitForPhone]
} satisfies Meta<typeof EditorWorkspace>

export default meta
type Story = StoryObj<typeof meta>

const screen = () => within(document.body)

const choose = async (role: 'menuitem' | 'menuitemradio', name: string): Promise<void> => {
  await userEvent.click(screen().getByRole('button', { name: 'Settings' }))
  await userEvent.click(await screen().findByRole(role, { name }))
  await waitFor(() => expect(screen().queryByRole('menu')).toBeNull())
}

export const ZoomToFit: Story = {
  play: async () => {
    await waitForCanvas(SAMPLES.scratch)
    const { editor } = storyStores()
    const fitted = editor.viewport.scale
    editor.setViewport({ ...editor.viewport, scale: fitted * 3 })
    await choose('menuitem', 'Zoom to fit')
    await waitFor(() => expect(editor.viewport.scale).toBeCloseTo(fitted))
  }
}

export const ZoomToSelection: Story = {
  play: async () => {
    await waitForCanvas(SAMPLES.scratch)
    const { editor } = storyStores()
    editor.select(['note'])
    const fitted = editor.viewport.scale
    await choose('menuitem', 'Zoom to selection')
    await waitFor(() => expect(editor.viewport.scale).toBeGreaterThan(fitted))
  }
}

export const ZoomToActualSize: Story = {
  play: async () => {
    await waitForCanvas(SAMPLES.scratch)
    await choose('menuitem', 'Zoom to 100%')
    await waitFor(() => expect(storyStores().editor.viewport.scale).toBeCloseTo(1))
  }
}

export const Share: Story = {
  play: async () => {
    await waitForCanvas(SAMPLES.scratch)
    await choose('menuitem', 'Share')
    await expect(await screen().findByRole('dialog', { name: 'Share for viewing' })).toBeTruthy()
  }
}

export const DarkTheme: Story = {
  play: async () => {
    await waitForCanvas(SAMPLES.scratch)
    await choose('menuitemradio', 'Dark')
    await expect(document.documentElement.classList.contains('dark')).toBe(true)
    await choose('menuitemradio', 'Light')
    await expect(document.documentElement.classList.contains('dark')).toBe(false)
  }
}
