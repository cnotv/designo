// Opacity is set from the keyboard and from preset chips, to every selected layer at once.
import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect, waitFor } from 'storybook/test'
import { userEvent } from '../testing/userEvent.ts'
import { drag } from '../testing/canvasGestures.ts'
import { pressInPanel, properties } from '../testing/panelFields.ts'
import { drawRectangle, nodeOf } from '../testing/storyDocument.ts'
import { SAMPLES, storyStores, waitForCanvas } from '../testing/storyHarness.ts'
import EditorWorkspace from './EditorWorkspace.vue'

const meta = {
  title: 'Editor/Properties/Opacity',
  component: EditorWorkspace,
  parameters: { sample: SAMPLES.scratch }
} satisfies Meta<typeof EditorWorkspace>

export default meta
type Story = StoryObj<typeof meta>

const opacityOf = (id: string): number | undefined => nodeOf(id)?.opacity

export const NumberKeysSetOpacity: Story = {
  play: async () => {
    await waitForCanvas(SAMPLES.scratch)
    const id = await drawRectangle({ x: 60, y: 310 }, { x: 140, y: 380 })
    await userEvent.keyboard('5')
    await expect(opacityOf(id)).toBe(0.5)
    await expect(properties().getByLabelText('Opacity %')).toHaveValue(50)
    await userEvent.keyboard('0')
    await expect(opacityOf(id)).toBe(1)
  }
}

export const PresetChipsSetOpacity: Story = {
  play: async () => {
    await waitForCanvas(SAMPLES.scratch)
    const id = await drawRectangle({ x: 60, y: 310 }, { x: 140, y: 380 })
    await pressInPanel('25')
    await expect(opacityOf(id)).toBe(0.25)
    await pressInPanel('75')
    await expect(opacityOf(id)).toBe(0.75)
  }
}

export const NumberKeysChangeEverySelectedLayerInOneStep: Story = {
  play: async () => {
    await waitForCanvas(SAMPLES.scratch)
    const first = await drawRectangle({ x: 60, y: 310 }, { x: 110, y: 350 })
    const second = await drawRectangle({ x: 140, y: 310 }, { x: 190, y: 350 })
    storyStores().editor.select([first, second])
    await userEvent.keyboard('3')
    await expect(opacityOf(first)).toBe(0.3)
    await expect(opacityOf(second)).toBe(0.3)
    await userEvent.keyboard('{Control>}z{/Control}')
    await waitFor(() => expect(opacityOf(first)).toBe(1))
    await expect(opacityOf(second)).toBe(1)
  }
}

export const NumberKeysDoNothingWithoutASelection: Story = {
  play: async () => {
    await waitForCanvas(SAMPLES.scratch)
    const id = await drawRectangle({ x: 60, y: 310 }, { x: 140, y: 380 })
    storyStores().editor.select([])
    await drag({ x: 400, y: 600 }, { x: 402, y: 602 })
    await userEvent.keyboard('5')
    await expect(opacityOf(id)).toBe(1)
  }
}
