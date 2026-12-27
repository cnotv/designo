// Editing the fill, stroke and opacity of several selected layers at once.
import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect } from 'storybook/test'
import { nextTick } from 'vue'
import { commitField, pressInPanel, properties } from '../testing/panelFields.ts'
import { drawRectangle, expectUndoRedo, nodeOf, openDocument } from '../testing/storyDocument.ts'
import { SAMPLES, storyStores, waitForCanvas } from '../testing/storyHarness.ts'
import EditorWorkspace from './EditorWorkspace.vue'

const meta = {
  title: 'Editor/Properties/Several layers',
  component: EditorWorkspace,
  parameters: { sample: SAMPLES.scratch }
} satisfies Meta<typeof EditorWorkspace>

export default meta
type Story = StoryObj<typeof meta>

const drawTwoAndSelect = async (): Promise<string[]> => {
  await waitForCanvas(SAMPLES.scratch)
  const first = await drawRectangle({ x: 40, y: 290 }, { x: 100, y: 330 })
  const second = await drawRectangle({ x: 140, y: 320 }, { x: 220, y: 390 })
  const ids = [first, second]
  storyStores().editor.select(ids)
  await nextTick()
  return ids
}

export const ChangeTheFillOfEveryLayer: Story = {
  play: async () => {
    const ids = await drawTwoAndSelect()
    const before = openDocument()
    await commitField('Fill', '#336699')
    await expect(ids.map((id) => nodeOf(id)?.fill)).toEqual(['#336699', '#336699'])
    await expectUndoRedo(before)
  }
}

export const MixedFieldsSayMixed: Story = {
  play: async () => {
    const [first] = await drawTwoAndSelect()
    storyStores().editor.updateNode(first as string, { stroke: '#ff0000' })
    await nextTick()
    await expect(properties().getByLabelText('Stroke')).toHaveAttribute('placeholder', 'Mixed')
  }
}

export const SetTheOpacityOfEveryLayer: Story = {
  play: async () => {
    const ids = await drawTwoAndSelect()
    const before = openDocument()
    await pressInPanel('50')
    await expect(ids.map((id) => nodeOf(id)?.opacity)).toEqual([0.5, 0.5])
    await expectUndoRedo(before)
  }
}
