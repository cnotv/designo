// The text box on the canvas: how it opens, what ends the edit, and styling part of the words.
import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect, fireEvent, waitFor, within } from 'storybook/test'
import { userEvent } from '../testing/userEvent.ts'
import type { DesignNode } from '@designo/core'
import { placeSelection } from '../editing/editableSelection.ts'
import { getStyleAt } from '../editing/textSpanEditing.ts'
import { clickAt, designCanvas, doubleClickAt, drag } from '../testing/canvasGestures.ts'
import { expectUndoRedo, nodeOf, openDocument, selectedNode } from '../testing/storyDocument.ts'
import { SAMPLES, storyStores, waitForCanvas } from '../testing/storyHarness.ts'
import { openTextBox, typeText } from '../testing/textField.ts'
import EditorWorkspace from './EditorWorkspace.vue'

const meta = {
  title: 'Editor/Text editing',
  component: EditorWorkspace,
  parameters: { sample: SAMPLES.scratch }
} satisfies Meta<typeof EditorWorkspace>

export default meta
type Story = StoryObj<typeof meta>

// On the sample's note.
const ON_NOTE = { x: 50, y: 50 }

const screen = () => within(document.body)

const textBoxIsGone = (): Promise<void> =>
  waitFor(() => expect(screen().queryByTestId('text-edit-overlay')).toBeNull())

// Opens the sample's note with all its words selected.
const openNote = async () => {
  await waitForCanvas(SAMPLES.scratch)
  const before = openDocument()
  await userEvent.keyboard('v')
  await doubleClickAt(ON_NOTE)
  const box = await openTextBox()
  const noteId = selectedNode().id
  return { before, box, noteId, note: (): DesignNode => nodeOf(noteId) as DesignNode }
}

const leaveWithEscape = async (): Promise<void> => {
  await userEvent.keyboard('{Escape}')
  await textBoxIsGone()
}

const styleAt = (node: DesignNode, offset: number) => getStyleAt(node, node.spans ?? [], offset)

export const CreateTypeAndLeave: Story = {
  play: async () => {
    await waitForCanvas(SAMPLES.scratch)
    const before = openDocument()
    await userEvent.keyboard('t')
    await drag({ x: 40, y: 290 }, { x: 240, y: 330 })
    await openTextBox()
    await typeText('Written here')
    // A click elsewhere takes the focus, which commits.
    await userEvent.click(designCanvas())
    await textBoxIsGone()
    const created = Object.values(openDocument().nodes).find((node) => !before.nodes[node.id])
    await expect(created).toMatchObject({ type: 'text', text: 'Written here' })
    await expectUndoRedo(before, 2)
  }
}

export const EscapeCommits: Story = {
  play: async () => {
    const { before, box, note } = await openNote()
    await typeText('New words')
    await expect(box).toHaveTextContent('New words')
    await leaveWithEscape()
    await expect(note().text).toBe('New words')
    await expectUndoRedo(before)
  }
}

export const ModifierEnterCommits: Story = {
  play: async () => {
    const { before, note } = await openNote()
    await typeText('Kept')
    await userEvent.keyboard('{Control>}{Enter}{/Control}')
    await textBoxIsGone()
    await expect(note().text).toBe('Kept')
    await expectUndoRedo(before)
  }
}

export const LeavingUnchangedChangesNothing: Story = {
  play: async () => {
    const { before } = await openNote()
    await leaveWithEscape()
    await expect(openDocument()).toEqual(before)
  }
}

export const EnterOpensTheSelectedText: Story = {
  play: async () => {
    await waitForCanvas(SAMPLES.scratch)
    await userEvent.keyboard('v')
    await clickAt(ON_NOTE)
    await userEvent.keyboard('{Enter}')
    const box = await openTextBox()
    await expect(box).toHaveTextContent(selectedNode().text ?? '')
    await leaveWithEscape()
    await expect(storyStores().editor.editingText).toBeUndefined()
  }
}

// Selects as a drag would, and waits for the browser to report it as it does before a person can
// reach the toolbar.
const select = async (box: HTMLElement, end: number): Promise<void> => {
  const reported = new Promise((resolve) =>
    document.addEventListener('selectionchange', resolve, { once: true })
  )
  placeSelection(box, { start: 0, end })
  await reported
}

const styleFirstWord = (
  apply: () => Promise<unknown>,
  expected: Partial<ReturnType<typeof styleAt>>
): Story => ({
  play: async () => {
    const { before, box, note } = await openNote()
    const end = (note().text ?? '').indexOf(' ')
    const rest = styleAt(note(), end + 1)
    await select(box, end)
    await apply()
    await waitFor(() => expect(box).toHaveFocus())
    await leaveWithEscape()
    await expect(styleAt(note(), 0)).toMatchObject(expected)
    await expect(styleAt(note(), end + 1)).toEqual(rest)
    await expectUndoRedo(before)
  }
})

const pressToolbar = (name: string) => (): Promise<unknown> =>
  userEvent.click(screen().getByRole('button', { name }))

const pressShortcut = (key: string) => (): Promise<unknown> =>
  userEvent.keyboard(`{Control>}${key}{/Control}`)

export const BoldButton = styleFirstWord(pressToolbar('Bold selection'), { fontWeight: 700 })
export const BoldShortcut = styleFirstWord(pressShortcut('b'), { fontWeight: 700 })
export const ItalicButton = styleFirstWord(pressToolbar('Italic selection'), {
  fontStyle: 'italic'
})
export const ItalicShortcut = styleFirstWord(pressShortcut('i'), { fontStyle: 'italic' })

export const SizeOfTheSelection = styleFirstWord(
  async () => {
    const field = screen().getByRole('spinbutton', { name: 'Font size of the selection' })
    await userEvent.clear(field)
    await userEvent.type(field, '40')
    await userEvent.tab()
  },
  { fontSize: 40 }
)

export const ColourOfTheSelection = styleFirstWord(
  async () => {
    // The system's colour picker cannot be driven, so its answer is set on the field.
    const field = screen().getByLabelText('Colour of the selection')
    await fireEvent.input(field, { target: { value: '#ff0000' } })
    await fireEvent.change(field)
  },
  { fill: '#ff0000' }
)

const paste = (box: HTMLElement, contents: Record<string, string>): void => {
  const clipboardData = new DataTransfer()
  Object.entries(contents).forEach(([type, value]) => clipboardData.setData(type, value))
  box.dispatchEvent(new ClipboardEvent('paste', { clipboardData, bubbles: true, cancelable: true }))
}

export const PastePlainText: Story = {
  play: async () => {
    const { before, box, note } = await openNote()
    paste(box, { 'text/plain': 'Pasted words' })
    await waitFor(() => expect(box).toHaveTextContent('Pasted words'))
    await leaveWithEscape()
    await expect(note().text).toBe('Pasted words')
    await expectUndoRedo(before)
  }
}

export const PasteKeepsFormatting: Story = {
  play: async () => {
    const { before, box, note } = await openNote()
    paste(box, { 'text/html': '<b>Strong</b> and plain', 'text/plain': 'Strong and plain' })
    await waitFor(() => expect(box).toHaveTextContent('Strong and plain'))
    await leaveWithEscape()
    await expect(note().text).toBe('Strong and plain')
    await expect(styleAt(note(), 0).fontWeight).toBe(700)
    await expect(styleAt(note(), 8).fontWeight).toBeLessThan(700)
    await expectUndoRedo(before)
  }
}

export const LinesMakeTheBoxTaller: Story = {
  play: async () => {
    const { box, note } = await openNote()
    paste(box, { 'text/plain': 'one\ntwo\nthree' })
    await waitFor(() => expect(box).toHaveTextContent('three'))
    await leaveWithEscape()
    await expect(note().text).toBe('one\ntwo\nthree')
    await expect(note().height).toBe(Math.ceil(3 * (note().fontSize ?? 0) * note().lineHeight))
  }
}

export const ANewTextLeftBlankIsDropped: Story = {
  play: async () => {
    await waitForCanvas(SAMPLES.scratch)
    const before = openDocument()
    await userEvent.keyboard('t')
    await clickAt({ x: 40, y: 290 })
    await openTextBox()
    await typeText('  ')
    await leaveWithEscape()
    await expect(Object.keys(openDocument().nodes)).toEqual(Object.keys(before.nodes))
  }
}

const boldFirstWord = async () => {
  const opened = await openNote()
  const end = (opened.note().text ?? '').indexOf(' ')
  await select(opened.box, end)
  await userEvent.keyboard('{Control>}b{/Control}')
  return { ...opened, end }
}

// Puts the caret, or a selection, at these places in the words.
const pick = async (box: HTMLElement, start: number, end = start): Promise<void> => {
  const reported = new Promise((resolve) =>
    document.addEventListener('selectionchange', resolve, { once: true })
  )
  placeSelection(box, { start, end })
  await reported
}

const retype = (
  act: (box: HTMLElement, end: number) => Promise<void>,
  expected: (end: number) => object[]
): Story => ({
  play: async () => {
    const { box, note, end } = await boldFirstWord()
    await act(box, end)
    await leaveWithEscape()
    await expect(note().spans ?? []).toEqual(expected(end))
  }
})

export const TypingBeforeAStyleShiftsIt = retype(
  async (box) => {
    await pick(box, 0)
    await typeText('X ')
  },
  (end) => [{ start: 2, end: end + 2, fontWeight: 700 }]
)

export const TypingAtTheEndOfAStyleJoinsIt = retype(
  async (box, end) => {
    await pick(box, end)
    await typeText('s')
  },
  (end) => [{ start: 0, end: end + 1, fontWeight: 700 }]
)

export const DeletingStyledWordsDropsTheStyle = retype(
  async (box, end) => {
    await pick(box, 0, end)
    await typeText('')
  },
  () => []
)
