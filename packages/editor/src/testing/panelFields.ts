// Using the controls of the properties panel as a person does.
import { expect, waitFor, within } from 'storybook/test'
import { userEvent } from './userEvent.ts'

/**
 * Queries inside the properties panel.
 * @returns The queries.
 */
export const properties = () =>
  within(within(document.body).getByRole('complementary', { name: 'Properties' }))

/**
 * Replaces what a field holds and leaves it, which is when the panel takes it.
 * @param label - The field's label.
 * @param value - What is typed.
 */
export const commitField = async (label: string | RegExp, value: string): Promise<void> => {
  const field = properties().getByLabelText(label, { selector: 'input, textarea' })
  await userEvent.clear(field)
  await userEvent.type(field, value)
  await userEvent.tab()
}

/**
 * Opens a select and picks one of its options.
 * @param label - The select's label.
 * @param option - The option's name.
 */
export const chooseOption = async (label: string, option: string | RegExp): Promise<void> => {
  await userEvent.click(properties().getByRole('combobox', { name: label }))
  const screen = within(document.body)
  await userEvent.click(await screen.findByRole('option', { name: option }))
  await waitFor(() => expect(screen.queryByRole('listbox')).toBeNull(), { timeout: 5000 })
}

/**
 * Presses a button or toggle of the panel.
 * @param name - Its name.
 * @returns Once it is pressed.
 */
export const pressInPanel = (name: string): Promise<void> =>
  userEvent.click(properties().getByRole('button', { name }))

/**
 * Opens the Layer section, which holds the name and the link and starts closed.
 * @returns Once its fields are shown.
 */
export const openLayerSection = async (): Promise<void> => {
  const trigger = properties().getByRole('button', { name: /^Layer/ })
  if (trigger.getAttribute('aria-expanded') !== 'true') await userEvent.click(trigger)
  await waitFor(() => expect(trigger).toHaveAttribute('aria-expanded', 'true'))
}
