// Opens a tab of the left panel the way a person does: by choosing it.
import { expect, waitFor, within } from 'storybook/test'
import { userEvent } from './userEvent.ts'

/**
 * Chooses a tab of the left panel, unless it is already open.
 * @param name - The tab's visible name.
 */
export const showLeftTab = async (
  name: 'Pages' | 'Layers' | 'Comments' | 'Components'
): Promise<void> => {
  const tab = await within(document.body).findByRole('tab', { name })
  if (tab.getAttribute('aria-selected') !== 'true') await userEvent.click(tab)
  await waitFor(() => expect(tab).toHaveAttribute('aria-selected', 'true'))
}
