// With the proportions locked, typing one side of a layer's size sets the other in proportion.
import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect } from 'storybook/test'
import { userEvent } from '../testing/userEvent.ts'
import { commitField, pressInPanel, properties } from '../testing/panelFields.ts'
import { drawRectangle, nodeOf } from '../testing/storyDocument.ts'
import { SAMPLES, waitForCanvas } from '../testing/storyHarness.ts'
import EditorWorkspace from './EditorWorkspace.vue'

const meta = {
  title: 'Editor/Properties/Lock proportions',
  component: EditorWorkspace,
  parameters: { sample: SAMPLES.scratch }
} satisfies Meta<typeof EditorWorkspace>

export default meta
type Story = StoryObj<typeof meta>

const drawTwoToOne = (): Promise<string> => drawRectangle({ x: 60, y: 310 }, { x: 160, y: 360 })

export const LockedProportionsFollowTheTypedSide: Story = {
  play: async () => {
    await waitForCanvas(SAMPLES.scratch)
    const id = await drawTwoToOne()
    await pressInPanel('Lock proportions')
    await expect(properties().getByRole('button', { name: 'Proportions locked' })).toHaveAttribute(
      'aria-pressed',
      'true'
    )
    await commitField('W', '200')
    await expect(nodeOf(id)).toMatchObject({ width: 200, height: 100 })
    await commitField('H', '50')
    await expect(nodeOf(id)).toMatchObject({ width: 100, height: 50 })
  }
}

export const UnlockedSidesChangeAlone: Story = {
  play: async () => {
    await waitForCanvas(SAMPLES.scratch)
    const id = await drawTwoToOne()
    await commitField('W', '300')
    await expect(nodeOf(id)).toMatchObject({ width: 300, height: 50 })
    await pressInPanel('Lock proportions')
    await userEvent.click(properties().getByRole('button', { name: 'Proportions locked' }))
    await commitField('W', '60')
    await expect(nodeOf(id)).toMatchObject({ width: 60, height: 50 })
  }
}
