// A fill is solid or a gradient: the switch in the Fill row, and the gradient's type, angle and colours.
import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect, fireEvent } from 'storybook/test'
import { userEvent } from '../testing/userEvent.ts'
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

const DRAG_TARGET_SHARE = 0.4
const DRAG_TOLERANCE = 0.05

const pressNamed = async (name: string): Promise<void> => {
  await userEvent.click(properties().getByRole('button', { name }))
}

// Add stop puts a third stop in the colour already there, so the picture does not change.
export const AddAStop = change(
  () => pressNamed('Add stop'),
  { gradient: { stops: [{ offset: 0 }, { offset: 0.5 }, { offset: 1 }] } },
  'Gradient'
)

export const MoveAStopByItsPosition = change(
  () => commitField('Gradient stop 1 position', '30'),
  { gradient: { stops: [{ offset: 0.3 }, { offset: 1 }] } },
  'Gradient'
)

export const RemoveAStop = {
  play: async () => {
    const id = await draw()
    await pressInPanel('Gradient')
    await pressNamed('Add stop')
    const before = openDocument()
    await pressNamed('Remove gradient stop 2')
    await expect(nodeOf(id)).toMatchObject({ gradient: { stops: [{ offset: 0 }, { offset: 1 }] } })
    await expectUndoRedo(before)
  }
} satisfies Story

// A gradient keeps its start and end, so the last two stops cannot be removed.
export const KeepsTwoStops = {
  play: async () => {
    await draw()
    await pressInPanel('Gradient')
    await expect(
      properties().getByRole('button', { name: 'Remove gradient stop 1' })
    ).toBeDisabled()
  }
} satisfies Story

// A handle dragged along the bar moves its stop; the bar itself is clicked to add one.
export const DragAHandle = {
  play: async () => {
    const id = await draw()
    await pressInPanel('Gradient')
    const bar = properties().getByTestId('gradient-bar')
    const box = bar.getBoundingClientRect()
    const handle = properties().getByRole('slider', { name: 'Gradient stop 2' })
    const at = {
      clientX: box.left + box.width * DRAG_TARGET_SHARE,
      clientY: box.top + 4,
      pointerId: 1
    }
    await fireEvent.pointerDown(handle, { ...at, clientX: box.right })
    await fireEvent.pointerMove(handle, at)
    await fireEvent.pointerUp(handle, at)
    const moved = nodeOf(id)?.gradient?.stops[1]?.offset ?? 1
    await expect(Math.abs(moved - DRAG_TARGET_SHARE)).toBeLessThan(DRAG_TOLERANCE)
  }
} satisfies Story

// A press on the bar itself, away from a handle, adds a stop where it landed.
export const ClickTheBarToAdd = {
  play: async () => {
    const id = await draw()
    await pressInPanel('Gradient')
    const box = properties().getByTestId('gradient-bar').getBoundingClientRect()
    await fireEvent.pointerDown(properties().getByTestId('gradient-bar'), {
      clientX: box.left + box.width * DRAG_TARGET_SHARE,
      clientY: box.top + 4,
      pointerId: 1
    })
    await expect(nodeOf(id)).toMatchObject({
      gradient: { stops: [{ offset: 0 }, { offset: expect.any(Number) }, { offset: 1 }] }
    })
  }
} satisfies Story
