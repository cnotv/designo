// The properties of a text layer.
import type { DesignNode } from '@designo/core'
import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect, within } from 'storybook/test'
import { userEvent } from '../testing/userEvent.ts'
import { listTextStyles } from '../editing/styleLibrary.ts'
import { clickAt } from '../testing/canvasGestures.ts'
import { chooseOption, commitField, pressInPanel } from '../testing/panelFields.ts'
import { expectUndoRedo, openDocument, selectedNode } from '../testing/storyDocument.ts'
import { SAMPLES, waitForCanvas } from '../testing/storyHarness.ts'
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
  }
}
