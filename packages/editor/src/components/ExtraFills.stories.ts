// More fills on one layer: add one with the plus, set its opacity and colour, make it a gradient, remove it.
import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect, fireEvent, within } from 'storybook/test'
import { commitField, properties } from '../testing/panelFields.ts'
import { drawRectangle, expectUndoRedo, nodeOf, openDocument } from '../testing/storyDocument.ts'
import { SAMPLES, waitForCanvas } from '../testing/storyHarness.ts'
import { userEvent } from '../testing/userEvent.ts'
import EditorWorkspace from './EditorWorkspace.vue'

const meta = {
  title: 'Editor/Properties/More fills',
  component: EditorWorkspace,
  parameters: { sample: SAMPLES.scratch }
} satisfies Meta<typeof EditorWorkspace>

export default meta
type Story = StoryObj<typeof meta>

const draw = async (): Promise<string> => {
  await waitForCanvas(SAMPLES.scratch)
  return drawRectangle({ x: 40, y: 290 }, { x: 140, y: 360 })
}

const press = async (name: string): Promise<void> => {
  await userEvent.click(properties().getByRole('button', { name }))
}

export const AddAFill = {
  play: async () => {
    const id = await draw()
    const before = openDocument()
    await press('Add another fill')
    await expect(nodeOf(id)).toMatchObject({
      extraFills: [{ fill: '#808080', gradient: null, opacity: 0.5 }]
    })
    await expectUndoRedo(before)
  }
} satisfies Story

export const SetItsOpacityAndColour = {
  play: async () => {
    const id = await draw()
    await press('Add another fill')
    await commitField('Fill 2 opacity', '25')
    const picker = properties().getByLabelText('Fill 2 colour')
    await fireEvent.input(picker, { target: { value: '#ff0000' } })
    await fireEvent.change(picker)
    await expect(nodeOf(id)).toMatchObject({
      extraFills: [{ fill: '#ff0000', opacity: 0.25 }]
    })
  }
} satisfies Story

// The new fill becomes a gradient with its own stops, and the layer's own fill is not touched.
export const MakeItAGradient = {
  play: async () => {
    const id = await draw()
    await press('Add another fill')
    const own = nodeOf(id)?.fill
    const gradientSwitches = properties().getAllByRole('button', { name: 'Gradient' })
    await userEvent.click(gradientSwitches.at(-1) ?? gradientSwitches[0]!)
    await expect(nodeOf(id)).toMatchObject({
      fill: own,
      gradient: null,
      extraFills: [{ gradient: { kind: 'linear' } }]
    })
  }
} satisfies Story

export const RemoveAFill = {
  play: async () => {
    const id = await draw()
    await press('Add another fill')
    await press('Add another fill')
    const before = openDocument()
    await press('Remove fill 3')
    await expect(nodeOf(id)?.extraFills).toHaveLength(1)
    await expectUndoRedo(before)
    await press('Remove fill 2')
    await expect(nodeOf(id)?.extraFills ?? null).toBeNull()
    await expect(within(document.body).queryByLabelText('Fill 2 opacity')).toBeNull()
  }
} satisfies Story
