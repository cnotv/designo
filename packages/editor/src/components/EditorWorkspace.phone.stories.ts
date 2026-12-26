// The editor on a phone: the bottom bar, the two sheets and one or two fingers on the canvas.
import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect, waitFor, within } from 'storybook/test'
import { showLeftTab } from '../testing/leftTabs.ts'
import { userEvent } from '../testing/userEvent.ts'
import { drag, clickAt, pinch } from '../testing/canvasGestures.ts'
import { expectUndoRedo, nodeIds, openDocument, selectedNode } from '../testing/storyDocument.ts'
import { SAMPLES, storyStores, waitForCanvas, waitForPhone } from '../testing/storyHarness.ts'
import EditorWorkspace from './EditorWorkspace.vue'

const meta = {
  title: 'Phone',
  component: EditorWorkspace,
  parameters: {
    sample: SAMPLES.scratch,
    viewport: { options: { phone: { name: 'Phone', styles: { width: '390px', height: '844px' } } } }
  },
  globals: { viewport: { value: 'phone', isRotated: false } },
  // Before the editor mounts, so that it fits the file to a phone.
  loaders: [waitForPhone]
} satisfies Meta<typeof EditorWorkspace>

export default meta
type Story = StoryObj<typeof meta>

const FINGER = { pointerType: 'touch' } as const
// Inside the sample's background frame and clear of its note.
const START = { x: 60, y: 120 }
const END = { x: 200, y: 200 }
const INSIDE = { x: 130, y: 160 }
// Up to where the box sits in the middle of the frame, so snapping agrees with the finger.
const MOVED = { x: 160, y: 130 }

const screen = () => within(document.body)

const bar = () => within(screen().getByRole('navigation', { name: 'Tools and panels' }))

const open = async (): Promise<ReturnType<typeof storyStores>> => {
  await waitForCanvas(SAMPLES.scratch)
  await expect(window.innerWidth).toBe(390)
  return storyStores()
}

const tap = async (name: string): Promise<void> => {
  await userEvent.click(bar().getByRole('button', { name }))
}

const drawBox = async (): Promise<void> => {
  await tap('Shapes')
  await userEvent.click(screen().getByRole('menuitem', { name: /^Rectangle/ }))
  await waitFor(() => expect(screen().queryByRole('menu')).toBeNull())
  await drag(START, END, FINGER)
}

const sheet = (name: string): HTMLElement | null => screen().queryByRole('dialog', { name })

export const BottomBar: Story = {
  play: async () => {
    await open()
    await expect(bar().getByRole('button', { name: 'Toggle left panel' })).toBeVisible()
    await expect(bar().getByRole('button', { name: 'Toggle right panel' })).toBeVisible()
    await expect(bar().getByRole('group', { name: 'Drawing tools' })).toBeVisible()
    await expect(sheet('Properties')).toBeNull()
  }
}

export const Sheets: Story = {
  play: async () => {
    const { editor } = await open()
    const resting = editor.viewport.offsetY
    await tap('Toggle left panel')
    await waitFor(() => expect(sheet('Pages and layers')).toBeVisible())
    // The view lifts so that what was in the middle stays above the sheet.
    await expect(editor.viewport.offsetY).toBeLessThan(resting)
    await tap('Toggle right panel')
    await waitFor(() => expect(sheet('Properties')).toBeVisible())
    await waitFor(() => expect(sheet('Pages and layers')).toBeNull())
    await userEvent.click(screen().getByRole('button', { name: 'Close Properties' }))
    await waitFor(() => expect(sheet('Properties')).toBeNull())
    await expect(editor.viewport.offsetY).toBeCloseTo(resting)
  }
}

export const ActionsWithoutHover: Story = {
  play: async () => {
    await open()
    await tap('Toggle left panel')
    const panel = await screen().findByRole('dialog', { name: 'Pages and layers' })
    const layerActions = within(panel).getAllByRole('button', { name: /^Hide / })
    layerActions.forEach((button) => expect(getComputedStyle(button).opacity).toBe('1'))
    await showLeftTab('Pages')
    const pageActions = within(panel).getAllByRole('button', { name: /^Actions for / })
    pageActions.forEach((button) => expect(getComputedStyle(button).opacity).toBe('1'))
    await userEvent.click(screen().getByRole('button', { name: 'Close Pages and layers' }))
    await waitFor(() => expect(sheet('Pages and layers')).toBeNull())
  }
}

export const DrawWithOneFinger: Story = {
  play: async () => {
    await open()
    const before = openDocument()
    await drawBox()
    await expect(nodeIds()).toHaveLength(Object.keys(before.nodes).length + 1)
    await expect(selectedNode()).toMatchObject({ type: 'rectangle', width: 140, height: 80 })
    await expectUndoRedo(before)
  }
}

export const SelectAndMoveWithOneFinger: Story = {
  play: async () => {
    const { editor } = await open()
    await drawBox()
    const box = selectedNode()
    await tap('Move')
    editor.select([])
    await clickAt(INSIDE, FINGER)
    await expect(editor.selection).toEqual([box.id])
    const before = openDocument()
    await drag(INSIDE, MOVED, FINGER)
    await expect(selectedNode()).toMatchObject({ x: box.x + 30, y: box.y - 30 })
    await expectUndoRedo(before)
  }
}

export const PinchToZoom: Story = {
  play: async () => {
    const { editor } = await open()
    const { scale } = editor.viewport
    await pinch({ center: INSIDE, startSpread: 80, endSpread: 160 })
    await waitFor(() => expect(editor.viewport.scale).toBeCloseTo(scale * 2))
    await pinch({ center: INSIDE, startSpread: 160, endSpread: 80 })
    await waitFor(() => expect(editor.viewport.scale).toBeCloseTo(scale))
    await expect(editor.selection).toEqual([])
  }
}

// A file of many pages opens on all of them, which on a phone starts on the first page at the width
// of the screen, so reading it takes a scroll down and no pinch.
export const ManyPagesOpenOnTheFirstPageAtScreenWidth: Story = {
  parameters: { sample: 'file-3f9a1c2e', mergedSample: true },
  play: async () => {
    await waitForCanvas('file-3f9a1c2e')
    const { editor } = storyStores()
    await expect(editor.isAllPages).toBe(true)
    await expect(editor.viewport.scale).toBeGreaterThan(0.5)
    await expect(editor.viewport.offsetY).toBeGreaterThan(0)
  }
}
