// Gradient, blur, blend mode and shadow.
import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect, fireEvent } from 'storybook/test'
import { chooseOption, commitField, pressInPanel, properties } from '../testing/panelFields.ts'
import { drawRectangle, expectUndoRedo, nodeOf, openDocument } from '../testing/storyDocument.ts'
import { SAMPLES, waitForCanvas } from '../testing/storyHarness.ts'
import EditorWorkspace from './EditorWorkspace.vue'

const meta = {
  title: 'Editor/Properties/Effects',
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

export const AddGradient = change(() => pressInPanel('Add gradient'), {
  gradient: { kind: 'linear', angle: 0 }
})
export const RemoveGradient = change(
  () => pressInPanel('Remove gradient'),
  { gradient: null },
  'Add gradient'
)
export const GradientType = change(
  () => chooseOption('Gradient type', 'radial'),
  { gradient: { kind: 'radial' } },
  'Add gradient'
)
export const GradientAngle = change(
  () => commitField('Gradient angle', '90'),
  { gradient: { angle: 90 } },
  'Add gradient'
)
export const GradientStop = change(
  () => pickColour('Gradient stop 2 colour'),
  { gradient: { stops: [{ offset: 0 }, { offset: 1, color: '#ff0000' }] } },
  'Add gradient'
)
export const Blur = change(() => commitField('Blur', '8'), { blur: 8 })
export const BlendMode = change(() => chooseOption('Blend mode', 'Multiply'), {
  blendMode: 'multiply'
})
export const AddShadow = change(() => pressInPanel('Add shadow'), { shadow: {} })
export const RemoveShadow = change(
  () => pressInPanel('Remove shadow'),
  { shadow: null },
  'Add shadow'
)
export const ShadowX = change(
  () => commitField('Shadow x', '12'),
  { shadow: { x: 12 } },
  'Add shadow'
)
export const ShadowY = change(
  () => commitField('Shadow y', '14'),
  { shadow: { y: 14 } },
  'Add shadow'
)
export const ShadowBlur = change(
  () => commitField('Shadow blur', '20'),
  { shadow: { blur: 20 } },
  'Add shadow'
)
export const ShadowColour: Story = {
  play: async () => {
    const id = await draw()
    await pressInPanel('Add shadow')
    const before = openDocument()
    await pickColour('Shadow colour')
    await expect(nodeOf(id)?.shadow?.color).toContain('#ff0000')
    await expectUndoRedo(before)
  }
}
