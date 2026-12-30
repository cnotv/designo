// What only a frame, a repeat or a picture has: automatic layout, PDF page, master and fit.
import { applyOperations, type DesignDocument } from '@designo/core'
import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect, waitFor, within } from 'storybook/test'
import { showLeftTab } from '../testing/leftTabs.ts'
import { userEvent } from '../testing/userEvent.ts'
import { createScratchDocument } from '../samples/scratchDocument.ts'
import { drag } from '../testing/canvasGestures.ts'
import {
  chooseOption,
  commitField,
  openLayerSection,
  pressInPanel,
  properties
} from '../testing/panelFields.ts'
import {
  drawRectangle,
  expectUndoRedo,
  nodeOf,
  openDocument,
  selectedNode
} from '../testing/storyDocument.ts'
import { SAMPLES, storyStores, waitForCanvas } from '../testing/storyHarness.ts'
import { serveDocument } from '../testing/storyServer.ts'
import EditorWorkspace from './EditorWorkspace.vue'

const meta = {
  title: 'Editor/Properties/Frame, repeat and image',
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

const change = (act: () => Promise<unknown>, expected: object, setUp?: () => Promise<void>) => ({
  play: async () => {
    const id = await drawFrame()
    await setUp?.()
    const before = openDocument()
    await act()
    await expect(nodeOf(id)).toMatchObject(expected)
    await expectUndoRedo(before)
  }
})

// The box is the frame's: off lets what lies beyond it show, and the switch comes back on.
export const ClipContentOff: Story = {
  play: async () => {
    const id = await drawFrame()
    const before = openDocument()
    await userEvent.click(properties().getByRole('checkbox', { name: 'Clip content' }))
    await expect(nodeOf(id)).toMatchObject({ clipContent: false })
    await expectUndoRedo(before)
  }
}

const inRow = (): Promise<void> => pressInPanel('Row')

export const Row: Story = change(inRow, { layoutMode: 'horizontal' })
export const Column: Story = change(() => pressInPanel('Column'), { layoutMode: 'vertical' })
export const LayoutOff: Story = change(() => pressInPanel('Off'), { layoutMode: 'none' }, inRow)
export const Gap: Story = change(() => commitField('Gap', '12'), { layoutGap: 12 }, inRow)
// Four sides typed alike are one padding again, so a variable may still drive it.
export const PaddingEverySide: Story = {
  play: async () => {
    const id = await drawFrame()
    await inRow()
    await commitField('Top padding', '16')
    await expect(nodeOf(id)).toMatchObject({ layoutPaddings: [16, 0, 0, 0] })
    await commitField('Right padding', '16')
    await commitField('Bottom padding', '16')
    await commitField('Left padding', '16')
    await expect(nodeOf(id)).toMatchObject({ layoutPadding: 16, layoutPaddings: null })
  }
}

export const PaddingOneSide: Story = change(
  () => commitField('Left padding', '24'),
  { layoutPaddings: [0, 0, 0, 24] },
  inRow
)
export const Wrap: Story = change(
  () => userEvent.click(properties().getByRole('checkbox', { name: 'Wrap' })),
  { layoutWrap: true },
  inRow
)
export const AlignAlong: Story = change(
  () => chooseOption('Align along the layout', 'Centre'),
  { layoutAlign: 'center' },
  inRow
)
export const AlignAcross: Story = change(
  () => chooseOption('Align across the layout', 'End'),
  { layoutCrossAlign: 'end' },
  inRow
)
export const WidthSizing: Story = change(
  () => chooseOption('Width sizing', 'Hug contents'),
  { widthSizing: 'hug' },
  inRow
)
export const HeightSizing: Story = change(
  () => chooseOption('Height sizing', 'Hug contents'),
  { heightSizing: 'hug' },
  inRow
)
export const PdfPage: Story = change(() => commitField('PDF page', '2'), { pdfPage: 2 })
export const UseAsAMaster: Story = change(() => pressInPanel('Use as a master page'), {
  isMaster: true
})

export const RemoveAMaster: Story = {
  play: async () => {
    await drawFrame()
    await pressInPanel('Use as a master page')
    await openLayerSection()
    await commitField('Name', 'Template')
    storyStores().editor.select([])
    await userEvent.keyboard('f')
    await drag({ x: 300, y: 290 }, { x: 420, y: 400 })
    const page = selectedNode().id
    await chooseOption('Master page', 'Template')
    await chooseOption('Master page', 'None')
    await expect(nodeOf(page)?.masterId).toBeNull()
  }
}

export const PickAMaster: Story = {
  play: async () => {
    const master = await drawFrame()
    await pressInPanel('Use as a master page')
    await openLayerSection()
    await commitField('Name', 'Template')
    storyStores().editor.select([])
    await userEvent.keyboard('f')
    await drag({ x: 300, y: 290 }, { x: 420, y: 400 })
    const page = selectedNode().id
    const before = openDocument()
    await chooseOption('Master page', 'Template')
    await expect(nodeOf(page)?.masterId).toBe(master)
    await expectUndoRedo(before)
  }
}

const insertRepeat = async (): Promise<string> => {
  await waitForCanvas(SAMPLES.components)
  const screen = within(document.body)
  await showLeftTab('Pages')
  const pages = within(screen.getByRole('region', { name: 'Pages' }))
  await userEvent.click(pages.getByRole('button', { name: 'Instances' }))
  await showLeftTab('Components')
  const [component] = storyStores().editor.components
  await userEvent.click(
    screen.getByRole('button', { name: `Insert a repeat of ${component?.name}` })
  )
  return selectedNode().id
}

const repeatField = (label: string, expected: object): Story => ({
  parameters: { sample: SAMPLES.components },
  play: async () => {
    const id = await insertRepeat()
    const before = openDocument()
    await commitField(label, '4')
    await expect(nodeOf(id)).toMatchObject(expected)
    await expectUndoRedo(before)
  }
})

export const Copies = repeatField('Copies', { repeatCount: 4 })
export const Columns = repeatField('Columns', { repeatColumns: 4 })

const ASSET = `${'b'.repeat(64)}.png`

const withPicture = (): DesignDocument => {
  const result = applyOperations(createScratchDocument(), [
    {
      kind: 'create',
      id: 'picture',
      type: 'image',
      parentId: 'page',
      properties: { x: 40, y: 290, width: 80, height: 60, imageAsset: ASSET }
    }
  ])
  if (!result.ok) throw new Error(result.error)
  return result.document
}

const selectPicture = async (): Promise<void> => {
  await waitForCanvas(SAMPLES.scratch)
  storyStores().editor.select(['picture'])
  await waitFor(() =>
    expect(properties().getByRole('button', { name: 'Replace image' })).toBeVisible()
  )
}

export const ImageFit: Story = {
  parameters: { server: serveDocument(withPicture()) },
  play: async () => {
    await selectPicture()
    const before = openDocument()
    await chooseOption('Fit', 'Fit inside')
    await expect(nodeOf('picture')?.imageFit).toBe('fit')
    await expectUndoRedo(before)
  }
}

export const ReplaceImage: Story = {
  parameters: { server: serveDocument(withPicture()) },
  play: async () => {
    await selectPicture()
    const before = openDocument()
    const canvas = new OffscreenCanvas(40, 20)
    canvas.getContext('2d')?.fillRect(0, 0, 40, 20)
    const file = new File([await canvas.convertToBlob()], 'new.png', { type: 'image/png' })
    await userEvent.upload(properties().getByLabelText('Replacement image file'), file)
    await waitFor(() => expect(nodeOf('picture')?.imageAsset).not.toBe(ASSET))
    await expectUndoRedo(before)
  }
}

export const ReplaceImageNeedsAServer: Story = {
  parameters: { sample: SAMPLES.scratch },
  play: async () => {
    await waitForCanvas(SAMPLES.scratch)
    storyStores().editor.commit([
      {
        kind: 'create',
        id: 'picture',
        type: 'image',
        parentId: 'page',
        properties: { x: 40, y: 290, width: 80, height: 60, imageAsset: ASSET }
      }
    ])
    storyStores().editor.select(['picture'])
    await waitFor(() =>
      expect(properties().getByRole('button', { name: 'Replace image' })).toBeDisabled()
    )
  }
}

export const RectangleHasNoLayout: Story = {
  play: async () => {
    await waitForCanvas(SAMPLES.scratch)
    await drawRectangle({ x: 40, y: 290 }, { x: 140, y: 360 })
    await expect(properties().queryByRole('button', { name: 'Layout' })).toBeNull()
    await expect(properties().queryByRole('button', { name: 'Page setup' })).toBeNull()
  }
}

// PDF page and master page are print settings, so they sit in Page setup, not among the shape fields.
export const PrintSettingsAreInPageSetup: Story = {
  play: async () => {
    await drawFrame()
    const setup = within(properties().getByRole('region', { name: 'Page setup' }))
    await expect(setup.getByLabelText('PDF page')).toBeVisible()
    await expect(setup.getByRole('combobox', { name: 'Master page' })).toBeVisible()
    const layer = within(properties().getByRole('region', { name: 'Layer' }))
    await expect(layer.queryByLabelText('PDF page')).toBeNull()
  }
}
