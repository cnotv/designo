import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect, waitFor, within } from 'storybook/test'
import { userEvent } from '../testing/userEvent.ts'
import type { Tool } from '../editing/types.ts'
import { createScratchDocument } from '../samples/scratchDocument.ts'
import { clickAt, drag, moveTo } from '../testing/canvasGestures.ts'
import {
  expectUndoRedo,
  nodeIds,
  nodeOf,
  openDocument,
  selectedNode
} from '../testing/storyDocument.ts'
import { SAMPLES, storyStores, waitForCanvas } from '../testing/storyHarness.ts'
import { serveDocument } from '../testing/storyServer.ts'
import { openTextBox, typeText } from '../testing/textField.ts'
import EditorWorkspace from './EditorWorkspace.vue'

// The tools are only proved by drawing, so these stories show them in the whole workspace.
const meta = {
  title: 'Editor/Drawing tools',
  component: EditorWorkspace,
  parameters: { sample: SAMPLES.scratch }
} satisfies Meta<typeof EditorWorkspace>

export default meta
type Story = StoryObj<typeof meta>

// Inside the sample's background frame, which is 640 by 260, and clear of its note.
const START = { x: 60, y: 120 }
const END = { x: 200, y: 200 }
const THIRD = { x: 260, y: 130 }
// Below the frame, on the page itself.
const BELOW = { x: 80, y: 300 }
const BELOW_END = { x: 180, y: 360 }
const NOTE = { x: 45, y: 48 }

const SHAPE_TOOLS: Partial<Record<Tool, string>> = {
  rectangle: 'Rectangle',
  ellipse: 'Ellipse',
  line: 'Line',
  pen: 'Pen',
  polygon: 'Polygon'
}
const BUTTON_NAMES: Partial<Record<Tool, string>> = {
  select: 'Move',
  hand: 'Hand',
  frame: 'Frame',
  text: 'Text'
}
const KEYS: Record<Tool, string> = {
  select: 'v',
  hand: 'h',
  frame: 'f',
  rectangle: 'r',
  ellipse: 'o',
  line: 'l',
  pen: 'p',
  polygon: 'y',
  text: 't'
}

type ChooseTool = (tool: Tool) => Promise<void>

const fromKey: ChooseTool = async (tool) => {
  await userEvent.keyboard(KEYS[tool])
}

const fromButton: ChooseTool = async (tool) => {
  const page = within(document.body)
  const shape = SHAPE_TOOLS[tool]
  if (!shape) {
    const tools = within(page.getByRole('group', { name: 'Drawing tools' }))
    await userEvent.click(tools.getByRole('button', { name: BUTTON_NAMES[tool] }))
    return
  }
  await userEvent.click(page.getByRole('button', { name: 'Shapes' }))
  await userEvent.click(page.getByRole('menuitem', { name: new RegExp(`^${shape}`) }))
  // While the menu is closing the keys are still its own.
  await waitFor(() => expect(page.queryByRole('menu')).toBeNull())
}

const open = async (): Promise<ReturnType<typeof storyStores>> => {
  await waitForCanvas(SAMPLES.scratch)
  return storyStores()
}

const selectTool = (choose: ChooseTool): Story => ({
  play: async () => {
    const { editor } = await open()
    await choose('select')
    await expect(editor.tool).toBe('select')
    await clickAt(NOTE)
    await expect(editor.selection).toEqual(['note'])
  }
})

export const SelectFromButton = selectTool(fromButton)
export const SelectFromKey = selectTool(fromKey)

const handTool = (choose: ChooseTool): Story => ({
  play: async () => {
    const { editor } = await open()
    await choose('select')
    await choose('hand')
    await expect(editor.tool).toBe('hand')
    const before = openDocument()
    const { offsetX, offsetY, scale } = editor.viewport
    await drag(NOTE, END)
    await expect(editor.viewport.offsetX).toBeCloseTo(offsetX + (END.x - NOTE.x) * scale)
    await expect(editor.viewport.offsetY).toBeCloseTo(offsetY + (END.y - NOTE.y) * scale)
    await expect(editor.selection).toEqual([])
    await expect(openDocument()).toEqual(before)
  }
})

export const HandFromButton = handTool(fromButton)
export const HandFromKey = handTool(fromKey)

// A drag that makes a box: the node fills it, is selected, and the tool goes back to select.
const boxTool = (
  tool: 'frame' | 'rectangle' | 'ellipse',
  choose: ChooseTool,
  fill: string
): Story => ({
  play: async () => {
    const { editor } = await open()
    await choose(tool)
    await expect(editor.tool).toBe(tool)
    const before = openDocument()
    await drag(START, END)
    await expect(Object.keys(before.nodes)).not.toContain(selectedNode().id)
    await expect(selectedNode()).toMatchObject({
      type: tool,
      parentId: 'page-background',
      fill,
      x: START.x,
      y: START.y,
      width: END.x - START.x,
      height: END.y - START.y
    })
    await expect(editor.tool).toBe('select')
    await expectUndoRedo(before)
  }
})

export const FrameFromButton = boxTool('frame', fromButton, '#ffffff')
export const FrameFromKey = boxTool('frame', fromKey, '#ffffff')
export const RectangleFromButton = boxTool('rectangle', fromButton, '#d9d9d9')
export const RectangleFromKey = boxTool('rectangle', fromKey, '#d9d9d9')
export const EllipseFromButton = boxTool('ellipse', fromButton, '#d9d9d9')
export const EllipseFromKey = boxTool('ellipse', fromKey, '#d9d9d9')

const lineTool = (choose: ChooseTool): Story => ({
  play: async () => {
    const { editor } = await open()
    await choose('line')
    await expect(editor.tool).toBe('line')
    const before = openDocument()
    await drag(START, END)
    await expect(selectedNode()).toMatchObject({
      type: 'path',
      name: 'Line',
      fill: null,
      x: START.x,
      y: START.y,
      width: END.x - START.x,
      height: END.y - START.y
    })
    await expect(editor.tool).toBe('select')
    await expectUndoRedo(before)
  }
})

export const LineFromButton = lineTool(fromButton)
export const LineFromKey = lineTool(fromKey)

// The pen leaves an open outline on Enter; the polygon closes itself.
const pathTool = (
  tool: 'pen' | 'polygon',
  choose: ChooseTool,
  expected: { name: string; fill: string | null }
): Story => ({
  play: async () => {
    const { editor } = await open()
    await choose(tool)
    await expect(editor.tool).toBe(tool)
    const before = openDocument()
    await clickAt(START)
    await clickAt(THIRD)
    await clickAt(END)
    await userEvent.keyboard('{Enter}')
    await expect(selectedNode()).toMatchObject({ type: 'path', ...expected })
    await expect(selectedNode()).toMatchObject({ x: START.x, width: THIRD.x - START.x })
    await expect(editor.tool).toBe('select')
    await expectUndoRedo(before)
  }
})

export const PenFromButton = pathTool('pen', fromButton, { name: 'Path', fill: null })
export const PenFromKey = pathTool('pen', fromKey, { name: 'Path', fill: null })
export const PolygonFromButton = pathTool('polygon', fromButton, {
  name: 'Polygon',
  fill: '#d9d9d9'
})
export const PolygonFromKey = pathTool('polygon', fromKey, { name: 'Polygon', fill: '#d9d9d9' })

const textTool = (choose: ChooseTool): Story => ({
  play: async () => {
    const { editor } = await open()
    await choose('text')
    await expect(editor.tool).toBe('text')
    const before = openDocument()
    await clickAt(START)
    const field = await openTextBox()
    await typeText('Hello')
    await userEvent.keyboard('{Escape}')
    await expect(selectedNode()).toMatchObject({ type: 'text', text: 'Hello', x: START.x })
    await expect(field).not.toBeInTheDocument()
    await expect(editor.tool).toBe('select')
    // One step made the node and one wrote its words.
    await expectUndoRedo(before, 2)
  }
})

export const TextFromButton = textTool(fromButton)
export const TextFromKey = textTool(fromKey)

export const ShapesButtonKeepsTheLastTool: Story = {
  play: async ({ canvasElement }) => {
    const { editor } = await open()
    const shapes = within(canvasElement).getByRole('button', { name: 'Shapes' })
    await expect(shapes.querySelector('.lucide-square')).not.toBeNull()
    await fromButton('ellipse')
    await expect(shapes).toHaveAttribute('aria-pressed', 'true')
    await fromKey('select')
    await expect(editor.tool).toBe('select')
    await expect(shapes).toHaveAttribute('aria-pressed', 'false')
    await expect(shapes.querySelector('.lucide-circle')).not.toBeNull()
  }
}

export const ShiftKeepsASquare: Story = {
  play: async () => {
    await open()
    await fromKey('rectangle')
    const before = openDocument()
    await drag(START, END, { shiftKey: true })
    const side = END.x - START.x
    await expect(selectedNode()).toMatchObject({ width: side, height: side })
    await expectUndoRedo(before)
  }
}

export const DrawingInsideAFrameMakesAChild: Story = {
  play: async () => {
    await open()
    await fromKey('frame')
    await drag(START, THIRD)
    await expect(selectedNode().type).toBe('frame')
    await drag(START, THIRD)
    await fromKey('frame')
    await drag(BELOW, BELOW_END)
    const outside = selectedNode()
    await expect(outside.parentId).toBe(openDocument().rootId)
    await fromKey('rectangle')
    const before = openDocument()
    await moveTo(BELOW)
    await drag({ x: BELOW.x + 10, y: BELOW.y + 10 }, { x: BELOW.x + 40, y: BELOW.y + 40 })
    await expect(selectedNode().parentId).toBe(outside.id)
    await expectUndoRedo(before)
  }
}

const pictureFile = async (): Promise<File> => {
  const canvas = new OffscreenCanvas(40, 20)
  canvas.getContext('2d')?.fillRect(0, 0, 40, 20)
  return new File([await canvas.convertToBlob()], 'picture.png', { type: 'image/png' })
}

export const AddImage: Story = {
  parameters: { server: serveDocument(createScratchDocument()) },
  play: async ({ canvasElement }) => {
    await open()
    const page = within(canvasElement)
    await expect(page.getByRole('button', { name: 'Add image' })).toBeEnabled()
    const before = openDocument()
    await userEvent.upload(page.getByLabelText('Image file'), await pictureFile())
    await waitFor(() => expect(nodeIds()).toHaveLength(Object.keys(before.nodes).length + 1))
    await expect(selectedNode()).toMatchObject({ type: 'image', width: 40, height: 20 })
    await expect(nodeOf(selectedNode().id)).toHaveProperty(
      'imageAsset',
      expect.stringMatching(/\.png$/)
    )
    await expectUndoRedo(before)
  }
}

export const AddImageNeedsAServer: Story = {
  play: async ({ canvasElement }) => {
    await open()
    await expect(within(canvasElement).getByRole('button', { name: 'Add image' })).toBeDisabled()
  }
}
