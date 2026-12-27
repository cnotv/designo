// The properties of a text layer.
import type { DesignNode } from '@designo/core'
import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect, within } from 'storybook/test'
import { nextTick } from 'vue'
import { userEvent } from '../testing/userEvent.ts'
import { listTextStyles } from '../editing/styleLibrary.ts'
import { clickAt } from '../testing/canvasGestures.ts'
import { chooseOption, commitField, pressInPanel, properties } from '../testing/panelFields.ts'
import {
  drawRectangle,
  expectUndoRedo,
  openDocument,
  selectedNode
} from '../testing/storyDocument.ts'
import { SAMPLES, storyStores, waitForCanvas } from '../testing/storyHarness.ts'
import EditorWorkspace from './EditorWorkspace.vue'

const meta = {
  title: 'Editor/Properties/Text',
  component: EditorWorkspace,
  parameters: { sample: SAMPLES.scratch }
} satisfies Meta<typeof EditorWorkspace>

export default meta
type Story = StoryObj<typeof meta>

const selectNote = async (): Promise<void> => {
  await waitForCanvas(SAMPLES.scratch)
  await userEvent.keyboard('v')
  await clickAt({ x: 50, y: 50 })
}

const change = (
  act: () => Promise<unknown>,
  expected: Partial<DesignNode>,
  setUp?: () => Promise<unknown>
): Story => ({
  play: async () => {
    await selectNote()
    await setUp?.()
    const before = openDocument()
    await act()
    await expect(selectedNode()).toMatchObject(expected)
    await expectUndoRedo(before)
  }
})

export const Words: Story = change(() => commitField('Text', 'Other words'), {
  text: 'Other words'
})
export const PdfTag: Story = change(() => chooseOption('PDF tag', 'Heading 2'), { pdfTag: 'h2' })
export const Weight: Story = change(() => chooseOption('Font weight', 'Bold'), {
  fontWeight: 700
})
export const Italic: Story = change(() => pressInPanel('Italic'), { fontStyle: 'italic' })
export const Underline: Story = change(() => pressInPanel('Underline'), { underline: true })
export const Strikethrough: Story = change(() => pressInPanel('Strikethrough'), {
  strikethrough: true
})
export const UppercaseThenOff: Story = {
  play: async () => {
    await selectNote()
    const before = openDocument()
    await pressInPanel('Uppercase')
    await expect(selectedNode()).toMatchObject({ textCase: 'uppercase' })
    await pressInPanel('Uppercase')
    await expect(selectedNode()).toMatchObject({ textCase: 'none' })
    await expectUndoRedo(before, 2)
  }
}
export const Size: Story = change(() => commitField('Font size', '28'), { fontSize: 28 })
export const LineHeight: Story = change(() => commitField('Line height', '2'), { lineHeight: 2 })
export const LetterSpacing: Story = change(() => commitField('Letter spacing (%)', '10'), {
  letterSpacing: 0.1
})
export const AlignCentre: Story = change(() => pressInPanel('Align text centre'), {
  textAlign: 'center'
})
export const AlignRight: Story = change(() => pressInPanel('Align text right'), {
  textAlign: 'right'
})
export const Justify: Story = change(() => pressInPanel('Justify text'), { textAlign: 'justify' })
export const AlignLeft: Story = change(
  () => pressInPanel('Align text left'),
  { textAlign: 'left' },
  () => pressInPanel('Align text right')
)
export const FixedWidth: Story = change(() => pressInPanel('Fixed width'), { textWrap: true })
export const AutoWidth: Story = change(
  () => pressInPanel('Auto width'),
  { textWrap: false },
  () => pressInPanel('Fixed width')
)
export const Bullets: Story = change(() => pressInPanel('Bulleted list'), {
  listStyle: 'bullet'
})
export const Numbers: Story = change(() => pressInPanel('Numbered list'), {
  listStyle: 'number'
})
export const NoList: Story = change(
  () => pressInPanel('No list'),
  { listStyle: 'none' },
  () => pressInPanel('Bulleted list')
)

const addTextStyle = async (): Promise<void> => {
  await userEvent.click(within(document.body).getByRole('button', { name: /^Styles/ }))
  await userEvent.click(
    within(document.body).getByRole('button', { name: 'Add text style from the selected text' })
  )
}

export const PickATextStyle: Story = {
  play: async () => {
    await selectNote()
    await addTextStyle()
    const [style] = listTextStyles(openDocument())
    const unlinked = openDocument()
    await chooseOption('Text style', style?.name ?? '')
    await expect(selectedNode().textStyleId).toBe(style?.id)
    await expectUndoRedo(unlinked)
    await chooseOption('Text style', 'No text style')
    await expect(selectedNode().textStyleId).toBeUndefined()
    // Detaching keeps the settings, and picking the style again brings its own back.
    const { fontSize } = selectedNode()
    await commitField('Font size', '30')
    await chooseOption('Text style', style?.name ?? '')
    await expect(selectedNode().fontSize).toBe(fontSize)
    await chooseOption('Text style', 'No text style')
    await expect(selectedNode().fontSize).toBe(fontSize)
  }
}

// The sample's note follows its words until a width is typed.
const measured = (act: () => Promise<void>): Story => ({
  play: async () => {
    await selectNote()
    await act()
  }
})

export const LongerWordsWidenTheBox = measured(async () => {
  const { width } = selectedNode()
  await commitField('Text', 'A much longer label than the note had before, on one line')
  await expect(selectedNode().width).toBeGreaterThan(width)
})

export const LineHeightChangesOnlyTheHeight = measured(async () => {
  await commitField('Line height', '1')
  const tight = selectedNode()
  await commitField('Line height', '2')
  await expect(selectedNode().width).toBe(tight.width)
  await expect(selectedNode().height).toBe(tight.height * 2)
})

export const AlignmentLeavesTheBox = measured(async () => {
  const { width, height } = selectedNode()
  await pressInPanel('Align text centre')
  await expect(selectedNode()).toMatchObject({ width, height })
})

export const ATypedWidthHoldsWhileTheWordsGrow = measured(async () => {
  await commitField('W', '150')
  await expect(selectedNode()).toMatchObject({ width: 150, textWrap: true })
  const { height } = selectedNode()
  await commitField('Text', 'A much longer label than the note had before, which has to wrap')
  await expect(selectedNode().width).toBe(150)
  await expect(selectedNode().height).toBeGreaterThan(height)
  await pressInPanel('Auto width')
  await expect(selectedNode().textWrap).toBe(false)
  await expect(selectedNode().width).toBeGreaterThan(150)
})

export const AShapeKeepsNoTextWrap: Story = {
  play: async () => {
    await waitForCanvas(SAMPLES.scratch)
    await drawRectangle({ x: 40, y: 290 }, { x: 140, y: 360 })
    await nextTick()
    await commitField('W', '150')
    await expect(selectedNode().width).toBe(150)
    await expect(selectedNode().textWrap).toBeFalsy()
  }
}

// Fonts are listed by the font API; a family it does not have is said so, and one click replaces it.
const fontList = {
  'GET https://api.fontsource.org/v1/fonts': () =>
    Response.json([
      { id: 'inter', family: 'Inter', category: 'sans-serif', weights: [400], styles: ['normal'] }
    ])
}

export const AMissingFontIsSaidAndReplaced: Story = {
  parameters: { server: fontList },
  play: async () => {
    await selectNote()
    const { id } = selectedNode()
    storyStores().editor.updateNode(id, { fontFamily: '"Nonexistent Font", serif' })
    await expect(await properties().findByText('Nonexistent Font is not available')).toBeVisible()
    const before = openDocument()
    await pressInPanel('Use Inter instead')
    await expect(selectedNode()).toMatchObject({ fontFamily: 'Inter' })
    await expect(properties().queryByText(/is not available/)).toBeNull()
    await expectUndoRedo(before)
  }
}
