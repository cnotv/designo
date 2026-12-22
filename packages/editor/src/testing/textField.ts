// Typing into the canvas text box. It is `contenteditable="plaintext-only"`, which user-event does
// not treat as editable: its click takes the focus away. The browser's own insert command types
// where the caret is and fires the same events a keyboard does.
import { expect, within } from 'storybook/test'

/**
 * The text box open on the canvas, once it has the focus.
 * @returns The editable element.
 */
export const openTextBox = async (): Promise<HTMLElement> => {
  const field = await within(document.body).findByTestId('text-edit-overlay')
  await expect(field).toHaveFocus()
  return field
}

/**
 * Types at the caret, replacing what is selected.
 * @param text - What is typed.
 */
export const typeText = (text: string): void => {
  document.execCommand('insertText', false, text)
}
