// The align and distribute buttons above the properties.
import type { DesignNode } from '@designo/core'
import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect } from 'storybook/test'
import { pressInPanel, properties } from '../testing/panelFields.ts'
import { drawRectangle, expectUndoRedo, nodeOf, openDocument } from '../testing/storyDocument.ts'
import { SAMPLES, storyStores, waitForCanvas } from '../testing/storyHarness.ts'
import EditorWorkspace from './EditorWorkspace.vue'

const meta = {
  title: 'Editor/Properties/Alignment',
  component: EditorWorkspace,
  parameters: { sample: SAMPLES.scratch }
} satisfies Meta<typeof EditorWorkspace>

export default meta
type Story = StoryObj<typeof meta>

// Three rectangles of different sizes, unevenly spaced both ways.
const draw = async (): Promise<string[]> => {
  await waitForCanvas(SAMPLES.scratch)
  const first = await drawRectangle({ x: 40, y: 290 }, { x: 100, y: 330 })
  const second = await drawRectangle({ x: 120, y: 320 }, { x: 220, y: 390 })
  const third = await drawRectangle({ x: 300, y: 400 }, { x: 340, y: 430 })
  const ids = [first, second, third]
  storyStores().editor.select(ids)
  return ids
}

const boxes = (ids: readonly string[]): DesignNode[] => ids.map((id) => nodeOf(id) as DesignNode)

const align = (label: string, measure: (box: DesignNode) => number): Story => ({
  play: async () => {
    const ids = await draw()
    const before = openDocument()
    await pressInPanel(label)
    const [first, ...others] = boxes(ids).map(measure)
    others.forEach((value) => expect(value).toBeCloseTo(first ?? Number.NaN))
    await expectUndoRedo(before)
  }
})

export const Left = align('Align left', (box) => box.x)
export const HorizontalCentre = align('Align horizontal centre', (box) => box.x + box.width / 2)
export const Right = align('Align right', (box) => box.x + box.width)
export const Top = align('Align top', (box) => box.y)
export const VerticalCentre = align('Align vertical centre', (box) => box.y + box.height / 2)
export const Bottom = align('Align bottom', (box) => box.y + box.height)

const distribute = (label: string, position: 'x' | 'y', size: 'width' | 'height'): Story => ({
  play: async () => {
    const ids = await draw()
    const before = openDocument()
    await pressInPanel(label)
    const [first, second, third] = boxes(ids)
    if (!first || !second || !third) throw new Error('A rectangle is gone')
    await expect(second[position] - first[position] - first[size]).toBeCloseTo(
      third[position] - second[position] - second[size]
    )
    await expectUndoRedo(before)
  }
})

export const DistributeHorizontally = distribute('Distribute horizontally', 'x', 'width')
export const DistributeVertically = distribute('Distribute vertically', 'y', 'height')

export const OneLayerHasNothingToDistribute: Story = {
  play: async () => {
    await waitForCanvas(SAMPLES.scratch)
    await drawRectangle({ x: 40, y: 290 }, { x: 100, y: 330 })
    await expect(
      properties().getByRole('button', { name: 'Distribute horizontally' })
    ).toBeDisabled()
  }
}
