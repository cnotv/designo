// Rulers on the canvas edges, and the guides dragged out of them, which layers snap to.
import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect, waitFor, within } from 'storybook/test'
import { userEvent } from '../testing/userEvent.ts'
import { drag } from '../testing/canvasGestures.ts'
import { drawRectangle, nodeOf } from '../testing/storyDocument.ts'
import { SAMPLES, storyStores, waitForCanvas } from '../testing/storyHarness.ts'
import EditorWorkspace from './EditorWorkspace.vue'

const meta = {
  title: 'Editor/Rulers',
  component: EditorWorkspace,
  parameters: { sample: SAMPLES.scratch }
} satisfies Meta<typeof EditorWorkspace>

export default meta
type Story = StoryObj<typeof meta>

const body = () => within(document.body)

// The setting is a module level ref kept in the browser, so a story leaves it as it found it.
const toggleRulers = async (): Promise<void> => {
  await userEvent.click(body().getByRole('button', { name: /^Zoom/ }))
  await userEvent.click(await body().findByRole('menuitemcheckbox', { name: 'Rulers' }))
  await waitFor(() => expect(body().queryByRole('menu')).toBeNull())
}

const showRulers = async (): Promise<void> => {
  await waitForCanvas(SAMPLES.scratch)
  if (!body().queryByTestId('ruler-top')) await toggleRulers()
  await body().findByTestId('ruler-top')
}

// Dropped back on its own ruler, a guide goes.
const takeGuideBack = async (guide: Element): Promise<void> => {
  const canvas = body().getByTestId('design-canvas').getBoundingClientRect()
  const placed = guide.getBoundingClientRect()
  pointer('pointerdown', { x: placed.left + 6, y: placed.top + 100 }, guide)
  pointer('pointerup', { x: canvas.left + 4, y: canvas.top + 100 }, guide)
  await waitFor(() => expect(body().queryByTestId('guide')).toBeNull())
}

const centre = (element: Element): { x: number; y: number } => {
  const box = element.getBoundingClientRect()
  return { x: box.left + box.width / 2, y: box.top + box.height / 2 }
}

const pointer = (type: string, at: { x: number; y: number }, target: Element): void => {
  target.dispatchEvent(
    new PointerEvent(type, {
      bubbles: true,
      clientX: at.x,
      clientY: at.y,
      pointerId: 1,
      isPrimary: true
    })
  )
}

// A synthetic drag keeps the pointer on the element that has capture, as a real one does.
const pullGuide = (from: Element, to: { x: number; y: number }): void => {
  const start = centre(from)
  pointer('pointerdown', start, from)
  pointer('pointermove', to, from)
  pointer('pointerup', to, from)
}

export const RulersShowTheMarksAndPullOutAGuide: Story = {
  play: async () => {
    await showRulers()
    const left = await body().findByTestId('ruler-left')
    await expect(await body().findByTestId('ruler-top')).toBeVisible()
    const canvas = body().getByTestId('design-canvas').getBoundingClientRect()
    pullGuide(left, { x: canvas.left + 200, y: canvas.top + 200 })
    const guide = await body().findByTestId('guide')
    await expect(guide).toHaveAttribute('data-axis', 'x')
    await expect(JSON.parse(localStorage.getItem('designo.ruler-guides') ?? '{}')).not.toEqual({})
    await takeGuideBack(guide)
    await toggleRulers()
  }
}

export const ALayerSnapsToAGuide: Story = {
  play: async () => {
    await showRulers()
    const id = await drawRectangle({ x: 40, y: 290 }, { x: 140, y: 360 })
    const left = await body().findByTestId('ruler-left')
    const { editor } = storyStores()
    const wanted = 400
    const screenX = wanted * editor.viewport.scale + editor.viewport.offsetX
    const canvas = body().getByTestId('design-canvas').getBoundingClientRect()
    pullGuide(left, { x: canvas.left + screenX, y: canvas.top + 120 })
    const guide = await body().findByTestId('guide')
    // Dragging the layer's right edge to within a few pixels of the guide lands it on the line.
    const rightEdge = (): number => (nodeOf(id)?.x ?? 0) + (nodeOf(id)?.width ?? 0)
    const edge = rightEdge()
    await drag({ x: 90, y: 325 }, { x: 90 + (wanted - edge) - 2, y: 325 })
    await waitFor(() => expect(rightEdge()).toBe(wanted))
    await takeGuideBack(guide)
    await toggleRulers()
  }
}
