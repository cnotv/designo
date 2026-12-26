// Panning and zooming: the view changes, the document never does.
import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect, waitFor, within } from 'storybook/test'
import { userEvent } from '../testing/userEvent.ts'
import { screenToWorld } from '../editing/viewport.ts'
import type { Point } from '../editing/types.ts'
import {
  clientPointAt,
  designCanvas,
  drag,
  moveTo,
  pinch,
  pressAt,
  releaseAt,
  wheelAt
} from '../testing/canvasGestures.ts'
import { openDocument } from '../testing/storyDocument.ts'
import { SAMPLES, storyStores, waitForCanvas } from '../testing/storyHarness.ts'
import EditorWorkspace from './EditorWorkspace.vue'

const meta = {
  title: 'Editor/View',
  component: EditorWorkspace,
  parameters: { sample: SAMPLES.scratch }
} satisfies Meta<typeof EditorWorkspace>

export default meta
type Story = StoryObj<typeof meta>

const FROM: Point = { x: 100, y: 100 }
const TO: Point = { x: 160, y: 140 }

const setUp = async () => {
  await waitForCanvas(SAMPLES.scratch)
  const { editor } = storyStores()
  return { editor, document: openDocument(), view: { ...editor.viewport } }
}

// The point of the document under a place on the page, which zooming there must keep still.
const worldUnder = (client: Point): Point => {
  const box = designCanvas().getBoundingClientRect()
  return screenToWorld(storyStores().editor.viewport, {
    x: client.x - box.left,
    y: client.y - box.top
  })
}

const expectPannedBy = async (
  view: { offsetX: number; offsetY: number; scale: number },
  deltaX: number,
  deltaY: number
): Promise<void> => {
  const { viewport } = storyStores().editor
  await expect(viewport.offsetX).toBeCloseTo(view.offsetX + deltaX)
  await expect(viewport.offsetY).toBeCloseTo(view.offsetY + deltaY)
  await expect(viewport.scale).toBeCloseTo(view.scale)
}

export const HandDrag: Story = {
  play: async () => {
    const { editor, document, view } = await setUp()
    await expect(editor.tool).toBe('hand')
    // FROM is on the sample's background frame.
    await drag(FROM, TO)
    await expectPannedBy(view, (TO.x - FROM.x) * view.scale, (TO.y - FROM.y) * view.scale)
    await expect(editor.selection).toEqual([])
    await expect(openDocument()).toEqual(document)
  }
}

export const SpaceDrag: Story = {
  play: async () => {
    const { document, view } = await setUp()
    // One keyboard for both, so the release is of the key that was held.
    const user = userEvent.setup()
    await user.keyboard('v')
    await user.keyboard('[Space>]')
    await expect(designCanvas().style.cursor).toBe('grab')
    await drag(FROM, TO)
    await user.keyboard('[/Space]')
    await expectPannedBy(view, (TO.x - FROM.x) * view.scale, (TO.y - FROM.y) * view.scale)
    await expect(designCanvas().style.cursor).toBe('default')
    await expect(openDocument()).toEqual(document)
  }
}

export const MiddleButtonDrag: Story = {
  play: async () => {
    const { document, view } = await setUp()
    await userEvent.keyboard('r')
    await drag(FROM, TO, { button: 1 })
    await expectPannedBy(view, (TO.x - FROM.x) * view.scale, (TO.y - FROM.y) * view.scale)
    await expect(openDocument()).toEqual(document)
  }
}

export const WheelPans: Story = {
  play: async () => {
    const { document, view } = await setUp()
    // With the hand tool the wheel zooms, so panning by wheel is the other tools'.
    await userEvent.keyboard('v')
    await wheelAt(FROM, { x: 30, y: 50 })
    await expectPannedBy(view, -30, -50)
    await expect(openDocument()).toEqual(document)
  }
}

const zoomsAtThePointer = (tool: 'h' | 'v', options: object): Story => ({
  play: async () => {
    const { editor, view } = await setUp()
    await userEvent.keyboard(tool)
    const client = clientPointAt(FROM)
    await wheelAt(FROM, { x: 0, y: -100 }, options)
    await expect(editor.viewport.scale).toBeGreaterThan(view.scale)
    // A wheel event carries whole pixels, so the point holds to about one.
    await expect(worldUnder(client).x).toBeCloseTo(FROM.x, 0)
    await expect(worldUnder(client).y).toBeCloseTo(FROM.y, 0)
  }
})

export const CtrlWheelZooms = zoomsAtThePointer('v', { ctrlKey: true })
export const CmdWheelZooms = zoomsAtThePointer('v', { metaKey: true })
export const HandWheelZooms = zoomsAtThePointer('h', {})

export const Pinch: Story = {
  play: async () => {
    const { editor, document, view } = await setUp()
    await userEvent.keyboard('v')
    await pinch({ center: TO, startSpread: 100, endSpread: 200 })
    await expect(editor.viewport.scale).toBeCloseTo(view.scale * 2)
    await expect(openDocument()).toEqual(document)
    await expect(editor.selection).toEqual([])
  }
}

export const ZoomToFitAndActualSize: Story = {
  play: async ({ canvasElement }) => {
    const { editor, view } = await setUp()
    await userEvent.keyboard('{Shift>}[Digit0]{/Shift}')
    await expect(editor.viewport.scale).toBeCloseTo(1)
    await expect(within(canvasElement).getByRole('button', { name: /^Zoom 100%/ })).toBeVisible()
    await wheelAt(FROM, { x: 300, y: 300 })
    await userEvent.keyboard('{Shift>}[Digit1]{/Shift}')
    await expect(editor.viewport).toEqual(view)
    await userEvent.keyboard('{Shift>}[Digit0]{/Shift}')
    await userEvent.click(within(canvasElement).getByRole('button', { name: /^Zoom/ }))
    await userEvent.click(
      await within(document.body).findByRole('menuitem', { name: /^Zoom to fit/ })
    )
    await waitFor(() => expect(document.body.querySelector('[role="menu"]')).toBeNull())
    await expect(editor.viewport).toEqual(view)
  }
}

export const ZoomingInStopsAt6400Percent: Story = {
  play: async () => {
    const { editor } = await setUp()
    await userEvent.keyboard('v')
    await Array.from({ length: 12 }).reduce<Promise<void>>(async (previous) => {
      await previous
      await wheelAt(FROM, { x: 0, y: -300 }, { ctrlKey: true })
    }, Promise.resolve())
    await expect(editor.viewport.scale).toBe(64)
  }
}

export const ALiftedFingerEndsThePinch: Story = {
  play: async () => {
    const { editor, view } = await setUp()
    const touch = (pointerId: number) => ({ pointerType: 'touch' as const, pointerId })
    await pressAt(FROM, touch(1))
    await pressAt(TO, touch(2))
    await releaseAt(TO, touch(2))
    // The finger left on the screen no longer moves the view.
    await moveTo({ x: 20, y: 20 }, touch(1), true)
    await expect(editor.viewport).toEqual(view)
    await releaseAt({ x: 20, y: 20 }, touch(1))
    await drag(FROM, TO, touch(3))
    await expectPannedBy(view, (TO.x - FROM.x) * view.scale, (TO.y - FROM.y) * view.scale)
  }
}

export const APinchPutsTheSelectionBack: Story = {
  play: async () => {
    const { editor } = await setUp()
    await userEvent.keyboard('v')
    const touch = (pointerId: number) => ({ pointerType: 'touch' as const, pointerId })
    const onTheNote: Point = { x: 50, y: 50 }
    // The first finger picks the note, until the second shows it is a pinch.
    await pressAt(onTheNote, touch(1))
    await expect(editor.selection).toEqual(['note'])
    await pressAt(TO, touch(2))
    await expect(editor.selection).toEqual([])
    await releaseAt(TO, touch(2))
    await releaseAt(onTheNote, touch(1))
  }
}
