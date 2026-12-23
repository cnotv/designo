// The layers list: selecting, folding, hiding, dragging and the menu of a row.
import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect, fireEvent, waitFor, within } from 'storybook/test'
import { userEvent } from '../testing/userEvent.ts'
import { drag } from '../testing/canvasGestures.ts'
import {
  drawRectangle,
  expectUndoRedo,
  nodeOf,
  openDocument,
  selectedNode
} from '../testing/storyDocument.ts'
import { SAMPLES, storyStores, waitForCanvas } from '../testing/storyHarness.ts'
import EditorWorkspace from './EditorWorkspace.vue'

const meta = {
  title: 'Editor/Left sidebar/Layers',
  component: EditorWorkspace,
  parameters: { sample: SAMPLES.scratch }
} satisfies Meta<typeof EditorWorkspace>

export default meta
type Story = StoryObj<typeof meta>

const screen = () => within(document.body)
const layers = () => within(screen().getByRole('region', { name: 'Layers' }))

const setUp = async () => {
  await waitForCanvas(SAMPLES.scratch)
  const back = await drawRectangle({ x: 40, y: 290 }, { x: 140, y: 360 })
  const front = await drawRectangle({ x: 160, y: 290 }, { x: 260, y: 360 })
  const { editor } = storyStores()
  editor.updateNode(back, { name: 'Back' })
  editor.updateNode(front, { name: 'Front' })
  await userEvent.keyboard('v{Escape}')
  return { editor, back, front }
}

const layer = (name: string): HTMLElement => layers().getByRole('button', { name })

const rowOf = (name: string): HTMLElement => layer(name).closest('li') as HTMLElement

// The layer names, without the fold and visibility buttons, which carry no pressed state.
const listed = (): (string | undefined)[] =>
  [false, true]
    .flatMap((pressed) => layers().queryAllByRole('button', { pressed }))
    .map((button) => button.textContent?.trim())

const isAbove = (first: string, second: string): boolean =>
  Boolean(rowOf(first).compareDocumentPosition(rowOf(second)) & Node.DOCUMENT_POSITION_FOLLOWING)

export const SelectALayer: Story = {
  play: async () => {
    const { editor, back, front } = await setUp()
    await expect(listed()).toEqual(expect.arrayContaining(['Back', 'Front']))
    await expect(isAbove('Front', 'Back')).toBe(true)
    await userEvent.click(layer('Back'))
    await expect(editor.selection).toEqual([back])
    await expect(layer('Back')).toHaveAttribute('aria-pressed', 'true')
    const user = userEvent.setup()
    await user.keyboard('{Shift>}')
    await user.click(layer('Front'))
    await expect(editor.selection).toEqual([back, front])
    await user.click(layer('Back'))
    await user.keyboard('{/Shift}')
    await expect(editor.selection).toEqual([front])
  }
}

export const HideAndShow: Story = {
  play: async () => {
    const { front } = await setUp()
    const before = openDocument()
    await userEvent.click(layers().getByRole('button', { name: 'Hide Front' }))
    await expect(nodeOf(front)?.visible).toBe(false)
    await expectUndoRedo(before)
    await userEvent.click(layers().getByRole('button', { name: 'Show Front' }))
    await expect(nodeOf(front)?.visible).toBe(true)
  }
}

export const FoldAGroup: Story = {
  play: async () => {
    await setUp()
    await userEvent.click(layer('Back'))
    await userEvent.keyboard('{Control>}g{/Control}')
    const fold = layers().getByRole('button', { name: 'Collapse Group' })
    await expect(layer('Back')).toBeVisible()
    await userEvent.click(fold)
    await expect(layers().queryByRole('button', { name: 'Back' })).toBeNull()
    await userEvent.click(layers().getByRole('button', { name: 'Expand Group' }))
    await expect(layer('Back')).toBeVisible()
  }
}

// Drops one row on another: near its top, its bottom or its middle.
const dragRow = async (from: string, onto: string, share: number): Promise<void> => {
  const dataTransfer = new DataTransfer()
  const source = rowOf(from)
  const target = rowOf(onto)
  const box = target.getBoundingClientRect()
  const at = { dataTransfer, clientY: box.top + box.height * share }
  await fireEvent.dragStart(source, { dataTransfer })
  await fireEvent.dragOver(target, at)
  await fireEvent.drop(target, at)
  await fireEvent.dragEnd(source, { dataTransfer })
}

const reorder = (from: 'Back' | 'Front', onto: 'Back' | 'Front', share: number): Story => ({
  play: async () => {
    await setUp()
    const before = openDocument()
    await dragRow(from, onto, share)
    await waitFor(() => expect(isAbove('Back', 'Front')).toBe(true))
    await expectUndoRedo(before)
  }
})

export const DragALayerInFront = reorder('Back', 'Front', 0.1)
export const DragALayerBehind = reorder('Front', 'Back', 0.9)

export const DragIntoAFrame: Story = {
  play: async () => {
    const { front } = await setUp()
    const frame = await drawFrame()
    const before = openDocument()
    await dragRow('Front', 'Holder', 0.5)
    await expect(nodeOf(front)?.parentId).toBe(frame)
    await expectUndoRedo(before)
  }
}

const drawFrame = async (): Promise<string> => {
  const { editor } = storyStores()
  await userEvent.keyboard('f')
  await drag({ x: 300, y: 290 }, { x: 420, y: 400 })
  const [frameId = ''] = editor.selection
  editor.updateNode(frameId, { name: 'Holder' })
  await waitFor(() => expect(layer('Holder')).toBeVisible())
  return frameId
}

const fromRowMenu = async (name: string, item: RegExp): Promise<void> => {
  await userEvent.pointer({ keys: '[MouseRight]', target: layer(name) })
  await userEvent.click(await screen().findByRole('menuitem', { name: item }))
  await waitFor(() => expect(screen().queryByRole('menu')).toBeNull())
}

export const MenuOfARow: Story = {
  play: async () => {
    const { editor, back } = await setUp()
    const before = openDocument()
    await fromRowMenu('Back', /^Delete/)
    await expect(nodeOf(back)).toBeUndefined()
    await expect(layers().queryByRole('button', { name: 'Back' })).toBeNull()
    await expect(editor.selection).toEqual([])
    await expectUndoRedo(before)
  }
}

// Every row's name, top to bottom.
const rowNames = (): (string | undefined)[] =>
  layers()
    .queryAllByRole('listitem')
    .map((row) => row.querySelector('button[aria-pressed]')?.textContent?.trim())

// Three rectangles, drawn so that C is in front.
const drawThree = async () => {
  await waitForCanvas(SAMPLES.scratch)
  const { editor } = storyStores()
  const names = ['A', 'B', 'C']
  const ids = await names.reduce<Promise<string[]>>(async (previous, name, position) => {
    const drawn = await previous
    const x = 40 + position * 80
    const id = await drawRectangle({ x, y: 290 }, { x: x + 60, y: 340 })
    editor.updateNode(id, { name })
    return [...drawn, id]
  }, Promise.resolve([]))
  await userEvent.keyboard('v{Escape}')
  return { editor, ids }
}

const own = (): string =>
  rowNames()
    .filter((name) => ['A', 'B', 'C', 'Holder'].includes(name ?? ''))
    .join(' ')

export const SeveralDraggedLayersKeepTheirOrder: Story = {
  play: async () => {
    const { editor, ids } = await drawThree()
    const [first = '', , third = ''] = ids
    await drawFrame()
    await expect(own()).toBe('Holder C B A')
    editor.select([third, first])
    const before = openDocument()
    await dragRow('C', 'Holder', 0.1)
    await waitFor(() => expect(own()).toBe('C A Holder B'))
    await expectUndoRedo(before)
  }
}

export const ALayerCannotGoIntoItself: Story = {
  play: async () => {
    await setUp()
    await drawFrame()
    const before = openDocument()
    await dragRow('Holder', 'Holder', 0.5)
    await expect(openDocument()).toEqual(before)
  }
}

export const RowsNestUnderTheirFrame: Story = {
  play: async () => {
    const { editor, ids } = await drawThree()
    const [first = ''] = ids
    const frame = await drawFrame()
    await dragRow('A', 'Holder', 0.5)
    await expect(own()).toBe('Holder A C B')
    await userEvent.click(layers().getByRole('button', { name: 'Collapse Holder' }))
    await expect(own()).toBe('Holder C B')
    // Picking what is folded away opens the layers around it.
    editor.select([first])
    await waitFor(() => expect(layer('A')).toBeVisible())
    await expect(layers().queryByRole('button', { name: 'Collapse C' })).toBeNull()
    await expect(nodeOf(first)?.parentId).toBe(frame)
  }
}

export const AComponentAndARepeatStartFolded: Story = {
  play: async () => {
    await waitForCanvas(SAMPLES.scratch)
    const { editor } = storyStores()
    const card = await drawFrame()
    await userEvent.keyboard('v{Escape}')
    await drawRectangle({ x: 320, y: 310 }, { x: 360, y: 350 })
    const inside = selectedNode().id
    editor.updateNode(inside, { name: 'Inside' })
    editor.updateNode(card, { isComponent: true })
    await userEvent.keyboard('v{Escape}')
    await waitFor(() => expect(layers().queryByRole('button', { name: 'Inside' })).toBeNull())
    await userEvent.click(layers().getByRole('button', { name: 'Expand Holder' }))
    await expect(layer('Inside')).toBeVisible()
    // Picking a layer elsewhere opens what is folded around it.
    await userEvent.click(layers().getByRole('button', { name: 'Collapse Holder' }))
    await waitFor(() => expect(layers().queryByRole('button', { name: 'Inside' })).toBeNull())
    editor.select([inside])
    await waitFor(() => expect(layer('Inside')).toBeVisible())
    editor.insertRepeat(card)
    const repeat = selectedNode()
    editor.updateNode(repeat.id, { name: 'Row' })
    await userEvent.keyboard('{Escape}')
    const expand = await layers().findByRole('button', { name: 'Expand Row' })
    const folded = layers().queryAllByRole('listitem').length
    await userEvent.click(expand)
    await expect(layers().queryAllByRole('listitem')).toHaveLength(folded + 3)
  }
}
