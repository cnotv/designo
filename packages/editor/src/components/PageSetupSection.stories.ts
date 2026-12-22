// Paper size, units, bleed and guides of a frame.
import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect } from 'storybook/test'
import { userEvent } from '../testing/userEvent.ts'
import { drag } from '../testing/canvasGestures.ts'
import { chooseOption, commitField, pressInPanel, properties } from '../testing/panelFields.ts'
import {
  expectUndoRedo,
  nodeOf,
  openDocument,
  rounded,
  selectedNode
} from '../testing/storyDocument.ts'
import { SAMPLES, waitForCanvas } from '../testing/storyHarness.ts'
import EditorWorkspace from './EditorWorkspace.vue'

const meta = {
  title: 'Editor/Properties/Page setup',
  component: EditorWorkspace,
  parameters: { sample: SAMPLES.scratch }
} satisfies Meta<typeof EditorWorkspace>

export default meta
type Story = StoryObj<typeof meta>

const drawFrame = async (): Promise<string> => {
  await waitForCanvas(SAMPLES.scratch)
  await userEvent.keyboard('f')
  await drag({ x: 40, y: 290 }, { x: 240, y: 420 })
  return selectedNode().id
}

const change = (
  act: () => Promise<unknown>,
  expected: object,
  setUp?: () => Promise<void>
): Story => ({
  play: async () => {
    const id = await drawFrame()
    await setUp?.()
    const before = openDocument()
    await act()
    await expect(nodeOf(id)).toMatchObject(rounded(expected))
    await expectUndoRedo(before)
  }
})

const addGuides = (): Promise<void> => pressInPanel('Add')

export const PaperSize: Story = change(() => chooseOption('Paper size', /^A4/), {
  width: (210 * 72) / 25.4,
  height: (297 * 72) / 25.4
})
export const Unit: Story = change(() => chooseOption('Unit', 'mm'), { pageUnit: 'mm' })
export const Facing: Story = change(() => chooseOption('Facing', 'Left page'), { facing: 'left' })
export const Width: Story = change(() => commitField(/^Width \(/, '300'), { width: 300 })
export const Height: Story = change(() => commitField(/^Height \(/, '200'), { height: 200 })
export const Bleed: Story = change(() => commitField(/^Bleed \(/, '9'), { bleed: 9 })
export const AddGuides: Story = change(addGuides, { guides: { columns: 1 } })
export const RemoveGuides: Story = change(() => pressInPanel('Remove'), { guides: null }, addGuides)

const margin = (label: string, side: string): Story =>
  change(
    () => commitField(`${label} margin`, '21'),
    { guides: { margins: { [side]: 21 } } },
    addGuides
  )

export const TopMargin = margin('Top', 'top')
export const BottomMargin = margin('Bottom', 'bottom')
export const InnerMargin = margin('Inner', 'inner')
export const OuterMargin = margin('Outer', 'outer')
export const GuideColumns: Story = change(
  () => commitField('Columns', '3'),
  { guides: { columns: 3 } },
  addGuides
)
export const Gutter: Story = change(
  () => commitField(/^Gutter \(/, '7'),
  { guides: { gutter: 7 } },
  addGuides
)

export const Fold: Story = {
  play: async () => {
    const id = await drawFrame()
    await addGuides()
    await pressInPanel('Show fold')
    await expect(nodeOf(id)?.guides?.fold).toBe(true)
    await expect(properties().getByRole('button', { name: 'Hide fold' })).toHaveAttribute(
      'aria-pressed',
      'true'
    )
  }
}
