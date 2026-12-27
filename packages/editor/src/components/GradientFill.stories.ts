// A fill is solid or a gradient: the switch in the Fill row, and the gradient's type, angle and colours.
import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect, fireEvent } from 'storybook/test'
import { chooseOption, commitField, pressInPanel, properties } from '../testing/panelFields.ts'
import { drawRectangle, expectUndoRedo, nodeOf, openDocument } from '../testing/storyDocument.ts'
import { SAMPLES, waitForCanvas } from '../testing/storyHarness.ts'
import EditorWorkspace from './EditorWorkspace.vue'

const meta = {
  title: 'Editor/Properties/Gradient fill',
  component: EditorWorkspace,
  parameters: { sample: SAMPLES.scratch }
} satisfies Meta<typeof EditorWorkspace>

export default meta
type Story = StoryObj<typeof meta>

const draw = async (): Promise<string> => {
  await waitForCanvas(SAMPLES.scratch)
  return drawRectangle({ x: 40, y: 290 }, { x: 140, y: 360 })
}

const change = (act: () => Promise<unknown>, expected: object, setUp?: string): Story => ({
  play: async () => {
    const id = await draw()
    if (setUp) await pressInPanel(setUp)
    const before = openDocument()
    await act()
    await expect(nodeOf(id)).toMatchObject(expected)
    await expectUndoRedo(before)
  }
})

const pickColour = async (label: string): Promise<void> => {
  const picker = properties().getByLabelText(label)
  await fireEvent.input(picker, { target: { value: '#ff0000' } })
  await fireEvent.change(picker)
}

export const SwitchToGradient = change(() => pressInPanel('Gradient'), {
  gradient: { kind: 'linear', angle: 0 }
})
export const SwitchBackToSolid = change(() => pressInPanel('Solid'), { gradient: null }, 'Gradient')
export const GradientType = change(
  () => chooseOption('Gradient type', 'radial'),
  { gradient: { kind: 'radial' } },
  'Gradient'
)
export const GradientAngle = change(
  () => commitField('Gradient angle', '90'),
  { gradient: { angle: 90 } },
  'Gradient'
)
export const GradientStop = change(
  () => pickColour('Gradient stop 2 colour'),
  { gradient: { stops: [{ offset: 0 }, { offset: 1, color: '#ff0000' }] } },
  'Gradient'
)
