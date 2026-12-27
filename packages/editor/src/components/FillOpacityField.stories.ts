// The percent field beside a fill's colour: it sets the fill's own opacity, not the layer's.
import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect } from 'storybook/test'
import { commitField, properties } from '../testing/panelFields.ts'
import { drawRectangle, expectUndoRedo, nodeOf, openDocument } from '../testing/storyDocument.ts'
import { SAMPLES, waitForCanvas } from '../testing/storyHarness.ts'
import EditorWorkspace from './EditorWorkspace.vue'

const meta = {
  title: 'Editor/Properties/Fill opacity',
  component: EditorWorkspace,
  parameters: { sample: SAMPLES.scratch }
} satisfies Meta<typeof EditorWorkspace>

export default meta
type Story = StoryObj<typeof meta>

export const TypingAPercentFadesTheFillAlone: Story = {
  play: async () => {
    await waitForCanvas(SAMPLES.scratch)
    const id = await drawRectangle({ x: 40, y: 290 }, { x: 140, y: 360 })
    const before = openDocument()
    await expect(properties().getByLabelText('Fill opacity')).toHaveValue(100)
    await commitField('Fill opacity', '40')
    await expect(nodeOf(id)).toMatchObject({ fill: '#d9d9d966', opacity: 1 })
    await expect(properties().getByLabelText('Fill opacity')).toHaveValue(40)
    await expect(properties().getByLabelText('Fill', { selector: 'input[id]' })).toHaveValue(
      '#d9d9d9'
    )
    await expectUndoRedo(before)
  }
}

export const ChoosingAColourKeepsTheOpacity: Story = {
  play: async () => {
    await waitForCanvas(SAMPLES.scratch)
    const id = await drawRectangle({ x: 40, y: 290 }, { x: 140, y: 360 })
    await commitField('Fill opacity', '40')
    await commitField('Fill', '#ff0000')
    await expect(nodeOf(id)?.fill).toBe('#ff000066')
  }
}
