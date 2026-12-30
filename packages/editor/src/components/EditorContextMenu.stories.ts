// The canvas's context menu: each entry run once where it applies, and greyed with its reason
// where it would change nothing.
import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect, spyOn, waitFor, within } from 'storybook/test'
import { showLeftTab } from '../testing/leftTabs.ts'
import { userEvent } from '../testing/userEvent.ts'
import type { Point } from '../editing/types.ts'
import { clickAt, rightClickAt } from '../testing/canvasGestures.ts'
import {
  drawRectangle,
  expectUndoRedo,
  nodeIds,
  nodeOf,
  openDocument,
  selectedNode
} from '../testing/storyDocument.ts'
import { SAMPLES, storyStores, waitForCanvas } from '../testing/storyHarness.ts'
import EditorWorkspace from './EditorWorkspace.vue'

const meta = {
  title: 'Editor/Context menu',
  component: EditorWorkspace,
  parameters: { sample: SAMPLES.scratch }
} satisfies Meta<typeof EditorWorkspace>

export default meta
type Story = StoryObj<typeof meta>

// Two rectangles that overlap, the second in front, below the sample's background frame.
const BACK = { from: { x: 40, y: 290 }, to: { x: 140, y: 360 }, alone: { x: 60, y: 300 } }
const FRONT = { from: { x: 100, y: 320 }, to: { x: 200, y: 390 }, alone: { x: 180, y: 380 } }
const NOTHING = { x: 320, y: 330 }

const ENTRIES = [
  'Duplicate',
  'Copy',
  'Cut',
  'Paste',
  'Copy style',
  'Paste style',
  'Copy as CSS',
  'Copy as Vue',
  'Copy as SVG',
  'Flip horizontal',
  'Flip vertical',
  'Select next layer',
  'Select previous layer',
  'Select parent',
  'Isolate',
  'Copy link to layer',
  'Add auto layout',
  'Group',
  'Ungroup',
  'Use as mask',
  'Release mask',
  'Union',
  'Subtract',
  'Intersect',
  'Exclude',
  'Create component',
  'Remove component',
  'Repeat',
  'New instance',
  'Go to component',
  'Reset overrides',
  'Detach instance',
  'Bring forward',
  'Send backward',
  'Bring to front',
  'Send to back',
  'Delete'
]

const setUp = async () => {
  await waitForCanvas(SAMPLES.scratch)
  const back = await drawRectangle(BACK.from, BACK.to)
  const front = await drawRectangle(FRONT.from, FRONT.to)
  await clickAt(NOTHING)
  return { ...storyStores(), back, front }
}

const menu = () => within(document.body)

const item = (label: string): HTMLElement =>
  menu().getByRole('menuitem', { name: new RegExp(`^${label}(?! style| link| as)`) })

const openMenu = async (at: Point): Promise<void> => {
  await rightClickAt(at)
  await menu().findByRole('menu')
}

const choose = async (at: Point, label: string): Promise<void> => {
  await openMenu(at)
  await userEvent.click(item(label))
  await waitFor(() => expect(menu().queryByRole('menu')).toBeNull())
}

const closeMenu = async (): Promise<void> => {
  await userEvent.keyboard('{Escape}')
  await waitFor(() => expect(menu().queryByRole('menu')).toBeNull())
}

const isDisabled = (label: string): boolean => item(label).getAttribute('aria-disabled') === 'true'

const selectBoth = async (): Promise<void> => {
  await clickAt(BACK.alone)
  await clickAt(FRONT.alone, { shiftKey: true })
}

export const NothingSelected: Story = {
  play: async () => {
    await setUp()
    await openMenu(NOTHING)
    await expect(menu().getAllByRole('menuitem')).toHaveLength(ENTRIES.length)
    await expect(ENTRIES.filter((label) => !isDisabled(label))).toEqual([])
    await expect(item('Paste')).toHaveTextContent('Nothing copied')
    await closeMenu()
  }
}

export const WhatOneShapeCannotDo: Story = {
  play: async () => {
    const { editor, back } = await setUp()
    // A right click on a layer selects it.
    await openMenu(BACK.alone)
    await expect(editor.selection).toEqual([back])
    const reasons: Record<string, string> = {
      Paste: 'Nothing copied',
      'Paste style': 'No style copied',
      'Flip horizontal': 'Nothing to mirror',
      'Flip vertical': 'Nothing to mirror',
      Ungroup: 'No group',
      'Use as mask': 'Pick layers under a shape',
      'Release mask': 'No mask',
      Union: 'Needs two shapes',
      Subtract: 'Needs two shapes',
      Intersect: 'Needs two shapes',
      Exclude: 'Needs two shapes',
      'Remove component': 'Not a component',
      'New instance': 'Pick a component',
      'Go to component': 'Pick an instance',
      'Reset overrides': 'Pick an instance',
      'Detach instance': 'Pick an instance',
      'Select parent': 'On the page'
    }
    await expect(ENTRIES.filter(isDisabled).toSorted()).toEqual(Object.keys(reasons).toSorted())
    await Object.entries(reasons).reduce<Promise<void>>(async (previous, [label, reason]) => {
      await previous
      await expect(item(label)).toHaveTextContent(reason)
    }, Promise.resolve())
    await closeMenu()
  }
}

export const Duplicate: Story = {
  play: async () => {
    const { back } = await setUp()
    const before = openDocument()
    await choose(BACK.alone, 'Duplicate')
    await expect(nodeIds()).toHaveLength(Object.keys(before.nodes).length + 1)
    await expect(selectedNode().id).not.toBe(back)
    await expect(selectedNode().type).toBe('rectangle')
    await expectUndoRedo(before)
  }
}

// The top rectangle cuts the one behind it: the canvas stops drawing the mask itself, and the
// layers panel marks it with a badge.
export const UseAsMask: Story = {
  play: async () => {
    const { editor, back, front } = await setUp()
    await selectBoth()
    const before = openDocument()
    await choose(FRONT.alone, 'Use as mask')
    await expect(nodeOf(front)).toMatchObject({ isMask: true })
    await expect(nodeOf(back)).toMatchObject({ maskedBy: front })
    await expect(editor.selection).toEqual([back, front])
    await showLeftTab('Layers')
    await expect(
      within(within(document.body).getByRole('region', { name: 'Layers' })).getByText('Mask')
    ).toBeVisible()
    await expectUndoRedo(before)
  }
}

export const ReleaseMask: Story = {
  play: async () => {
    const { back, front } = await setUp()
    await selectBoth()
    await choose(FRONT.alone, 'Use as mask')
    const before = openDocument()
    await choose(FRONT.alone, 'Release mask')
    await expect(nodeOf(front)).toMatchObject({ isMask: false })
    await expect(nodeOf(back)).toMatchObject({ maskedBy: null })
    await expectUndoRedo(before)
  }
}

export const CopyAndPaste: Story = {
  play: async () => {
    const { back } = await setUp()
    const before = openDocument()
    await choose(BACK.alone, 'Copy')
    await expect(openDocument()).toEqual(before)
    await choose(NOTHING, 'Paste')
    await expect(nodeIds()).toHaveLength(Object.keys(before.nodes).length + 1)
    await expect(selectedNode()).toMatchObject({ width: 100, height: 70 })
    await expect(selectedNode().id).not.toBe(back)
    await expectUndoRedo(before)
  }
}

// Copy style and Paste style carry a look between layers and leave their size alone.
export const CopyAndPasteStyle: Story = {
  play: async () => {
    const { back, front } = await setUp()
    await clickAt(BACK.alone)
    storyStores().editor.updateNode(back, { fill: '#2d6a4f', cornerRadius: 12, opacity: 0.5 })
    const before = openDocument()
    await choose(BACK.alone, 'Copy style')
    await expect(openDocument()).toEqual(before)
    await choose(FRONT.alone, 'Paste style')
    await expect(nodeOf(front)).toMatchObject({
      fill: '#2d6a4f',
      cornerRadius: 12,
      opacity: 0.5,
      width: 100,
      height: 70
    })
    await expectUndoRedo(before)
  }
}

export const StyleShortcuts: Story = {
  play: async () => {
    const { editor, back, front } = await setUp()
    editor.updateNode(back, { fill: '#f4a261', strokeWidth: 4, stroke: '#111111' })
    editor.select([back])
    await userEvent.keyboard('{Control>}{Alt>}c{/Alt}{/Control}')
    editor.select([front])
    await userEvent.keyboard('{Control>}{Alt>}v{/Alt}{/Control}')
    await expect(nodeOf(front)).toMatchObject({
      fill: '#f4a261',
      strokeWidth: 4,
      stroke: '#111111'
    })
  }
}

// Flip mirrors a layer in place: a turned layer turns the other way, and its box stays put.
export const FlipHorizontalAndVertical: Story = {
  play: async () => {
    const { back } = await setUp()
    storyStores().editor.updateNode(back, {
      rotation: 20,
      shadow: { x: 8, y: 6, blur: 4, color: '#00000066' }
    })
    const before = openDocument()
    await choose(BACK.alone, 'Flip horizontal')
    await expect(nodeOf(back)).toMatchObject({
      rotation: -20,
      shadow: { x: -8, y: 6 },
      width: 100,
      height: 70
    })
    await expectUndoRedo(before)
    await choose(BACK.alone, 'Flip vertical')
    await expect(nodeOf(back)).toMatchObject({ rotation: 20, shadow: { x: -8, y: -6 } })
  }
}

export const FlipShortcuts: Story = {
  play: async () => {
    const { editor, back } = await setUp()
    editor.updateNode(back, { shadow: { x: 8, y: 6, blur: 4, color: '#00000066' } })
    editor.select([back])
    await userEvent.keyboard('{Shift>}H{/Shift}')
    await expect(nodeOf(back)).toMatchObject({ shadow: { x: -8, y: 6 } })
    await userEvent.keyboard('{Shift>}V{/Shift}')
    await expect(nodeOf(back)).toMatchObject({ shadow: { x: -8, y: -6 } })
  }
}

// Copy as puts the layer on the clipboard as code and says what it copied.
export const CopyAsCode: Story = {
  play: async () => {
    const { back } = await setUp()
    const before = openDocument()
    const write = spyOn(navigator.clipboard, 'writeText').mockResolvedValue()
    const written = (index: number): string | undefined => write.mock.calls[index]?.[0]
    await choose(BACK.alone, 'Copy as CSS')
    await expect(await within(document.body).findByText('Copied as CSS')).toBeVisible()
    await expect(written(0)).toContain('width: 100px')
    await choose(BACK.alone, 'Copy as SVG')
    await expect(written(1)?.startsWith('<svg')).toBe(true)
    await choose(BACK.alone, 'Copy as Vue')
    await expect(written(2)).toContain('<template>')
    await expect(selectedNode().id).toBe(back)
    await expect(openDocument()).toEqual(before)
    write.mockRestore()
  }
}

export const Cut: Story = {
  play: async () => {
    const { back } = await setUp()
    const before = openDocument()
    await choose(BACK.alone, 'Cut')
    await expect(nodeOf(back)).toBeUndefined()
    await expectUndoRedo(before)
    await choose(NOTHING, 'Paste')
    await expect(selectedNode()).toMatchObject({ width: 100, height: 70 })
  }
}

export const Group: Story = {
  play: async () => {
    const { back, front } = await setUp()
    await selectBoth()
    const before = openDocument()
    await choose(BACK.alone, 'Group')
    await expect(selectedNode().type).toBe('group')
    await expect(nodeOf(back)?.parentId).toBe(selectedNode().id)
    await expect(nodeOf(front)?.parentId).toBe(selectedNode().id)
    await expectUndoRedo(before)
  }
}

export const Ungroup: Story = {
  play: async () => {
    const { back } = await setUp()
    await selectBoth()
    await userEvent.keyboard('{Control>}g{/Control}')
    const groupId = selectedNode().id
    const before = openDocument()
    await choose(BACK.alone, 'Ungroup')
    await expect(nodeOf(groupId)).toBeUndefined()
    await expect(nodeOf(back)?.parentId).toBe(openDocument().rootId)
    await expectUndoRedo(before)
  }
}

const combine = (label: string): Story => ({
  play: async () => {
    const { back, front } = await setUp()
    await selectBoth()
    const before = openDocument()
    await choose(BACK.alone, label)
    await expect(selectedNode().type).toBe('path')
    await expect(nodeOf(back)).toBeUndefined()
    await expect(nodeOf(front)).toBeUndefined()
    await expectUndoRedo(before)
  }
})

export const Union = combine('Union')
export const Subtract = combine('Subtract')
export const Intersect = combine('Intersect')
export const Exclude = combine('Exclude')

export const CreateAndRemoveComponent: Story = {
  play: async () => {
    await setUp()
    const before = openDocument()
    await choose(BACK.alone, 'Create component')
    const componentId = selectedNode().id
    await expect(selectedNode().isComponent).toBe(true)
    await expectUndoRedo(before)

    await clickAt(NOTHING)
    await choose(BACK.alone, 'New instance')
    const instance = selectedNode().id
    const asComponent = openDocument()
    await clickAt(NOTHING)
    await choose(BACK.alone, 'Remove component')
    await expect(nodeOf(componentId)?.isComponent).toBeFalsy()
    await expect(nodeOf(instance)).toBeTruthy()
    await expect(nodeOf(instance)?.sourceId).toBeUndefined()
    await expectUndoRedo(asComponent)
  }
}

export const Repeat: Story = {
  play: async () => {
    await setUp()
    const before = openDocument()
    const shape = Object.values(before.nodes).find(
      (node) => node.x === BACK.from.x && node.y === BACK.from.y
    )
    await choose(BACK.alone, 'Repeat')
    await expect(selectedNode().repeatOf).toBeDefined()
    // One copy where the shape stood; the new component moved to a component page.
    await expect(selectedNode()).toMatchObject({
      repeatCount: 1,
      parentId: shape?.parentId,
      x: shape?.x,
      y: shape?.y
    })
    const component = nodeOf(selectedNode().repeatOf ?? '')
    await expect(component?.isComponent).toBe(true)
    await expect(nodeOf(component?.parentId ?? '')?.isComponentPage).toBe(true)
    await expectUndoRedo(before)
  }
}

export const NewInstanceAndGoToComponent: Story = {
  play: async () => {
    const { editor } = await setUp()
    await choose(BACK.alone, 'Create component')
    const componentId = selectedNode().id
    const before = openDocument()
    await choose(BACK.alone, 'New instance')
    const instance = selectedNode()
    await expect(instance.sourceId).toBe(componentId)
    // Beside the component, a gap to the right of it.
    const component = nodeOf(componentId)
    await expect(instance).toMatchObject({
      x: (component?.x ?? 0) + (component?.width ?? 0) + 24,
      y: component?.y
    })
    await expectUndoRedo(before)

    await clickAt(NOTHING)
    await choose({ x: instance.x + 10, y: instance.y + 10 }, 'Go to component')
    await expect(editor.selection).toEqual([componentId])
  }
}

// The sample's instance of its button overrides the label's words.
const INSTANCE = 'order-button'
const LABEL = 'order-button:library-button-label'

const setUpInstance = async () => {
  await waitForCanvas(SAMPLES.components)
  await showLeftTab('Pages')
  await userEvent.click(
    within(within(document.body).getByRole('region', { name: 'Pages' })).getByRole('button', {
      name: 'Instances'
    })
  )
  await showLeftTab('Layers')
  await userEvent.keyboard('v')
  const node = nodeOf(INSTANCE)
  if (!node) throw new Error('The sample has no order button')
  // Left of the label, on the button itself.
  return { x: node.x + 4, y: node.y + 4 }
}

export const ResetOverrides: Story = {
  parameters: { sample: SAMPLES.components },
  play: async () => {
    const onInstance = await setUpInstance()
    const before = openDocument()
    await choose(onInstance, 'Reset overrides')
    await expect(nodeOf(LABEL)?.text).toBe(
      nodeOf('library-button-label')?.text ?? nodeOf(LABEL)?.text
    )
    await expect(nodeOf(LABEL)?.text).not.toBe(before.nodes[LABEL]?.text)
    await expectUndoRedo(before)
  }
}

export const DetachInstance: Story = {
  parameters: { sample: SAMPLES.components },
  play: async () => {
    const onInstance = await setUpInstance()
    const before = openDocument()
    await choose(onInstance, 'Detach instance')
    await expect(nodeOf(INSTANCE)?.sourceId).toBeUndefined()
    await expectUndoRedo(before)
  }
}

// At the very front or back there is nowhere further to go, so the entry greys out.
const reorder = (label: string, picked: 'back' | 'front', isThenAtTheEnd: boolean): Story => ({
  play: async () => {
    const stores = await setUp()
    const before = openDocument()
    await choose(picked === 'back' ? BACK.alone : FRONT.alone, label)
    await expect(nodeOf(stores.back)?.order ?? 0).toBeGreaterThan(nodeOf(stores.front)?.order ?? 0)
    await expectUndoRedo(before)
    await openMenu(picked === 'back' ? BACK.alone : FRONT.alone)
    await expect(isDisabled(label)).toBe(isThenAtTheEnd)
    await closeMenu()
  }
})

export const BringForward = reorder('Bring forward', 'back', true)
export const SendBackward = reorder('Send backward', 'front', false)
export const BringToFront = reorder('Bring to front', 'back', true)
export const SendToBack = reorder('Send to back', 'front', true)

export const Delete: Story = {
  play: async () => {
    const { back } = await setUp()
    const before = openDocument()
    await choose(BACK.alone, 'Delete')
    await expect(nodeOf(back)).toBeUndefined()
    await expectUndoRedo(before)
  }
}

export const CopyALinkToTheLayer: Story = {
  play: async () => {
    const { editor, back } = await setUp()
    const copy = spyOn(navigator.clipboard, 'writeText').mockResolvedValue()
    await openMenu(BACK.alone)
    await expect(editor.selection).toEqual([back])
    await userEvent.click(menu().getByRole('menuitem', { name: /^Copy link to layer/ }))
    await expect(copy).toHaveBeenCalledWith(expect.stringContaining(`layer=${back}`))
    // The menu hides the page from assistive technology until it has fully closed.
    await waitFor(() => expect(menu().queryByRole('menu')).toBeNull())
    copy.mockRestore()
  }
}
