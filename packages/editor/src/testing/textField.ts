// Typing into the canvas text box. It is `contenteditable="plaintext-only"`, which user-event does
// not treat as editable: its click takes the focus away. The browser's own insert command types
// where the caret is and fires the same events a keyboard does.
import { expect, within } from 'storybook/test'
import { beat, currentPace, wait } from './pace.ts'

/**
 * The text box open on the canvas, once it has the focus.
 * @returns The editable element.
 */
export const openTextBox = async (): Promise<HTMLElement> => {
  const field = await within(document.body).findByTestId('text-edit-overlay')
  await expect(field).toHaveFocus()
  return field
}

const insert = (text: string): void => {
  document.execCommand('insertText', false, text)
}

/**
 * Types at the caret, replacing what is selected: letter by letter when a person is watching.
 * @param text - What is typed.
 */
export const typeText = async (text: string): Promise<void> => {
  await beat()
  const { betweenLetters } = currentPace()
  if (betweenLetters === 0) {
    insert(text)
    return
  }
  await [...text].reduce(async (previous, letter) => {
    await previous
    insert(letter)
    await wait(betweenLetters)
  }, Promise.resolve())
}
