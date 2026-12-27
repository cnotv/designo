// The History button in the top bar lists the latest steps and goes back to an earlier one.
import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect, waitFor, within } from 'storybook/test'
import { userEvent } from '../testing/userEvent.ts'
import { drawRectangle, nodeIds } from '../testing/storyDocument.ts'
import { SAMPLES, waitForCanvas } from '../testing/storyHarness.ts'
import EditorWorkspace from './EditorWorkspace.vue'

const meta = {
  title: 'Editor/Top bar/History',
  component: EditorWorkspace,
  parameters: { sample: SAMPLES.scratch }
} satisfies Meta<typeof EditorWorkspace>

export default meta
type Story = StoryObj<typeof meta>

export const GoBackSeveralSteps: Story = {
  play: async () => {
    await waitForCanvas(SAMPLES.scratch)
    const start = nodeIds().length
    await drawRectangle({ x: 40, y: 290 }, { x: 100, y: 330 })
    await drawRectangle({ x: 140, y: 320 }, { x: 220, y: 390 })
    await expect(nodeIds()).toHaveLength(start + 2)
    const screen = within(document.body)
    await userEvent.click(
      within(screen.getByRole('banner')).getByRole('button', { name: 'History' })
    )
    const steps = await screen.findAllByRole('menuitem', { name: 'Added a layer' })
    await expect(steps).toHaveLength(2)
    // The list opens under its button, not off the screen.
    await expect(screen.getByRole('menu').getBoundingClientRect().top).toBeGreaterThanOrEqual(0)
    await userEvent.click(steps[1] as HTMLElement)
    await waitFor(() => expect(nodeIds()).toHaveLength(start))
  }
}
