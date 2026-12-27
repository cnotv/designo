// Size presets for a frame: Phone, Tablet and Desktop set its width and height in one step.
import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect } from 'storybook/test'
import { drag } from '../testing/canvasGestures.ts'
import { userEvent } from '../testing/userEvent.ts'
import { chooseOption, properties } from '../testing/panelFields.ts'
import { expectUndoRedo, openDocument, selectedNode } from '../testing/storyDocument.ts'
import { SAMPLES, waitForCanvas } from '../testing/storyHarness.ts'
import EditorWorkspace from './EditorWorkspace.vue'

const meta = {
  title: 'Editor/Properties/Frame size presets',
  component: EditorWorkspace,
  parameters: { sample: SAMPLES.scratch }
} satisfies Meta<typeof EditorWorkspace>

export default meta
type Story = StoryObj<typeof meta>

const drawFrame = async (): Promise<void> => {
  await waitForCanvas(SAMPLES.scratch)
  await userEvent.keyboard('f')
  await drag({ x: 100, y: 300 }, { x: 300, y: 420 })
}

export const APresetSetsTheSize: Story = {
  play: async () => {
    await drawFrame()
    const before = openDocument()
    await chooseOption('Size preset', /^Phone/)
    await expect(selectedNode()).toMatchObject({ width: 390, height: 844 })
    await expect(properties().getByRole('combobox', { name: 'Size preset' })).toHaveTextContent(
      'Phone'
    )
    await expectUndoRedo(before)
  }
}

export const OtherShapesHaveNoPresets: Story = {
  play: async () => {
    await waitForCanvas(SAMPLES.scratch)
    await userEvent.keyboard('r')
    await drag({ x: 100, y: 300 }, { x: 200, y: 360 })
    await expect(properties().queryByRole('combobox', { name: 'Size preset' })).toBeNull()
  }
}
