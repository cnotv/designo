// The align and distribute buttons above the properties.
import type { DesignNode } from '@designo/core'
import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect, waitFor, within } from 'storybook/test'
import { nextTick } from 'vue'
import { drag } from '../testing/canvasGestures.ts'
import { userEvent } from '../testing/userEvent.ts'
import { commitField, pressInPanel, properties } from '../testing/panelFields.ts'
import {
  drawRectangle,
  expectUndoRedo,
  nodeOf,
  openDocument,
  rounded,
  selectedNode
} from '../testing/storyDocument.ts'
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
  await nextTick()
  return ids
}

const boxes = (ids: readonly string[]): DesignNode[] => ids.map((id) => nodeOf(id) as DesignNode)

// The three boxes together span x 40 to 340 and y 290 to 430.
const align = (label: string, line: number, measure: (box: DesignNode) => number): Story => ({
  play: async () => {
    const ids = await draw()
    const before = openDocument()
    await pressInPanel(label)
    await expect(rounded(boxes(ids).map(measure))).toEqual([line, line, line])
    await expectUndoRedo(before)
  }
})

export const Left = align('Align left', 40, (box) => box.x)
export const HorizontalCentre = align(
  'Align horizontal centre',
  190,
  (box) => box.x + box.width / 2
)
export const Right = align('Align right', 340, (box) => box.x + box.width)
export const Top = align('Align top', 290, (box) => box.y)
export const VerticalCentre = align('Align vertical centre', 360, (box) => box.y + box.height / 2)
export const Bottom = align('Align bottom', 430, (box) => box.y + box.height)

// The outer two keep their place and the gaps between the three come out equal.
const distribute = (label: string, position: 'x' | 'y', expected: number[]): Story => ({
  play: async () => {
    const ids = await draw()
    const before = openDocument()
    // Picked out of their order on the page, which must not matter.
    storyStores().editor.select(ids.toReversed())
    await nextTick()
    await pressInPanel(label)
    await expect(boxes(ids).map((box) => box[position])).toEqual(expected)
    await expectUndoRedo(before)
  }
})

export const DistributeHorizontally = distribute('Distribute horizontally', 'x', [40, 150, 300])
export const DistributeVertically = distribute('Distribute vertically', 'y', [290, 330, 400])

export const DisabledButtonsSayWhy: Story = {
  play: async () => {
    await waitForCanvas(SAMPLES.scratch)
    await drawRectangle({ x: 40, y: 290 }, { x: 100, y: 330 })
    const button = properties().getByRole('button', { name: 'Distribute horizontally' })
    await userEvent.hover(button.parentElement ?? button)
    await expect(
      await within(document.body).findByText('Select 3 or more layers to distribute', {
        selector: '[data-slot="tooltip-content"]'
      })
    ).toBeVisible()
  }
}

export const TappingAGreyedButtonSaysWhy: Story = {
  play: async () => {
    await waitForCanvas(SAMPLES.scratch)
    await drawRectangle({ x: 40, y: 290 }, { x: 100, y: 330 })
    const button = properties().getByRole('button', { name: 'Distribute vertically' })
    await userEvent.click(button.parentElement ?? button)
    const reason = await within(document.body).findByText('Select 3 or more layers to distribute', {
      selector: '[data-slot="tooltip-content"]'
    })
    await waitFor(() => expect(reason).toBeVisible())
  }
}

export const WhatTooFewLayersCannotDo: Story = {
  play: async () => {
    await waitForCanvas(SAMPLES.scratch)
    const first = await drawRectangle({ x: 40, y: 290 }, { x: 100, y: 330 })
    // A lone layer on the page has nothing to align to.
    await expect(properties().getByRole('button', { name: 'Align left' })).toBeDisabled()
    const distributing = () => properties().getByRole('button', { name: 'Distribute horizontally' })
    await expect(distributing()).toBeDisabled()
    const second = await drawRectangle({ x: 120, y: 320 }, { x: 220, y: 390 })
    storyStores().editor.select([first, second])
    await nextTick()
    await expect(properties().getByRole('button', { name: 'Align left' })).toBeEnabled()
    await expect(distributing()).toBeDisabled()
  }
}

const drawInFrame = async (): Promise<{ frame: string; inside: string }> => {
  await waitForCanvas(SAMPLES.scratch)
  await userEvent.keyboard('f')
  await drag({ x: 100, y: 300 }, { x: 400, y: 500 })
  const frame = selectedNode().id
  const inside = await drawRectangle({ x: 120, y: 320 }, { x: 160, y: 360 })
  return { frame, inside }
}

export const OneLayerAlignsToItsFrame: Story = {
  play: async () => {
    const { inside } = await drawInFrame()
    const before = openDocument()
    await pressInPanel('Align right')
    await expect(nodeOf(inside)?.x).toBe(360)
    await pressInPanel('Align vertical centre')
    await expect(nodeOf(inside)?.y).toBe(380)
    await expectUndoRedo(before, 2)
  }
}

const alignToSwitch = () => properties().getByRole('group', { name: 'Align to' })

export const TheSwitchSaysWhatAlignIsRelativeTo: Story = {
  play: async () => {
    const { inside } = await drawInFrame()
    const second = await drawRectangle({ x: 250, y: 400 }, { x: 300, y: 450 })
    // Both sit in the frame; two layers start out aligning to each other.
    storyStores().editor.select([inside, second])
    await nextTick()
    await expect(
      within(alignToSwitch()).getByRole('button', { name: 'Selection' })
    ).toHaveAttribute('data-state', 'on')
    await pressInPanel('Align left')
    await expect(nodeOf(inside)?.x).toBe(120)
    await expect(nodeOf(second)?.x).toBe(120)
    await userEvent.click(within(alignToSwitch()).getByRole('button', { name: 'Frame' }))
    await pressInPanel('Align right')
    await expect(nodeOf(inside)?.x).toBe(360)
    await expect(nodeOf(second)?.x).toBe(350)
  }
}

export const OneLayerCannotAlignToASelection: Story = {
  play: async () => {
    const { inside } = await drawInFrame()
    await expect(within(alignToSwitch()).getByRole('button', { name: 'Frame' })).toHaveAttribute(
      'data-state',
      'on'
    )
    await userEvent.click(within(alignToSwitch()).getByRole('button', { name: 'Selection' }))
    await expect(properties().getByRole('button', { name: 'Align left' })).toBeDisabled()
    await expect(nodeOf(inside)?.x).toBe(120)
  }
}

export const AFrameCarriesWhatItHolds: Story = {
  play: async () => {
    const { frame, inside } = await drawInFrame()
    const loose = await drawRectangle({ x: 40, y: 520 }, { x: 80, y: 560 })
    storyStores().editor.select([loose, frame])
    await nextTick()
    const before = openDocument()
    await pressInPanel('Align left')
    await expect(nodeOf(frame)?.x).toBe(40)
    await expect(nodeOf(inside)?.x).toBe(60)
    await expectUndoRedo(before)
  }
}

export const SetTheGapBetweenLayers: Story = {
  play: async () => {
    const ids = await draw()
    const before = openDocument()
    await commitField('Gap between layers', '10')
    // The first keeps its place; the rest follow, 10 apart edge to edge.
    await expect(rounded(boxes(ids).map((box) => box.x))).toEqual([40, 110, 220])
    await userEvent.click(properties().getByRole('button', { name: 'Down' }))
    await commitField('Gap between layers', '5')
    await expect(rounded(boxes(ids).map((box) => box.y))).toEqual([290, 335, 410])
    await expectUndoRedo(before, 2)
  }
}
