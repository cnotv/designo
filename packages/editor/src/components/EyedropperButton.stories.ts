// The eyedropper beside the fill and stroke colours: one click picks a colour from the screen.
import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect, waitFor } from 'storybook/test'
import { userEvent } from '../testing/userEvent.ts'
import { properties } from '../testing/panelFields.ts'
import { drawRectangle, nodeOf } from '../testing/storyDocument.ts'
import { SAMPLES, waitForCanvas } from '../testing/storyHarness.ts'
import EditorWorkspace from './EditorWorkspace.vue'

// Chromium's picker is a native overlay a test cannot drive, so a stand-in answers with red.
function PickRed(): { open: () => Promise<{ sRGBHex: string }> } {
  return { open: async () => ({ sRGBHex: '#FF0000' }) }
}

const meta = {
  title: 'Editor/Properties/Eyedropper',
  component: EditorWorkspace,
  parameters: { sample: SAMPLES.scratch },
  beforeEach: () => {
    Reflect.set(window, 'EyeDropper', PickRed)
    return () => Reflect.deleteProperty(window, 'EyeDropper')
  }
} satisfies Meta<typeof EditorWorkspace>

export default meta
type Story = StoryObj<typeof meta>

export const PickingSetsTheFill: Story = {
  play: async () => {
    await waitForCanvas(SAMPLES.scratch)
    const id = await drawRectangle({ x: 40, y: 290 }, { x: 140, y: 360 })
    await userEvent.click(
      properties().getByRole('button', { name: 'Pick fill colour from the screen' })
    )
    await waitFor(() => expect(nodeOf(id)?.fill).toBe('#ff0000'))
  }
}
