// On a phone, plus and minus buttons sit on the canvas, so zooming needs no menu or pinch.
import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect, within } from 'storybook/test'
import { userEvent } from '../testing/userEvent.ts'
import { SAMPLES, storyStores, waitForCanvas, waitForPhone } from '../testing/storyHarness.ts'
import EditorWorkspace from './EditorWorkspace.vue'

const meta = {
  title: 'Phone/Zoom buttons',
  component: EditorWorkspace,
  parameters: {
    sample: SAMPLES.scratch,
    viewport: { options: { phone: { name: 'Phone', styles: { width: '390px', height: '844px' } } } }
  },
  globals: { viewport: { value: 'phone', isRotated: false } },
  loaders: [waitForPhone]
} satisfies Meta<typeof EditorWorkspace>

export default meta
type Story = StoryObj<typeof meta>

export const PlusAndMinusZoomTheView: Story = {
  play: async () => {
    await waitForCanvas(SAMPLES.scratch)
    const screen = within(document.body)
    const { editor } = storyStores()
    const before = editor.viewport.scale
    await userEvent.click(screen.getByRole('button', { name: 'Zoom in' }))
    await expect(editor.viewport.scale).toBeGreaterThan(before)
    await userEvent.click(screen.getByRole('button', { name: 'Zoom out' }))
    await expect(editor.viewport.scale).toBeCloseTo(before)
  }
}
