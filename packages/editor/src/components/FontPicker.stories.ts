// Picking a font family: the list, searching it, and what it says when the list does not load.
import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect, waitFor, within } from 'storybook/test'
import { userEvent } from '../testing/userEvent.ts'
import { clickAt } from '../testing/canvasGestures.ts'
import { properties } from '../testing/panelFields.ts'
import { expectUndoRedo, openDocument, selectedNode } from '../testing/storyDocument.ts'
import { SAMPLES, waitForCanvas } from '../testing/storyHarness.ts'
import type { ServerAnswers } from '../testing/types.ts'
import EditorWorkspace from './EditorWorkspace.vue'

const meta = {
  title: 'Editor/Properties/Font picker',
  component: EditorWorkspace,
  parameters: { sample: SAMPLES.scratch }
} satisfies Meta<typeof EditorWorkspace>

export default meta
type Story = StoryObj<typeof meta>

const family = (id: string, name: string) => ({
  id,
  family: name,
  category: 'serif',
  weights: [400, 700],
  styles: ['normal', 'italic']
})

const fontList: ServerAnswers = {
  'GET https://api.fontsource.org/v1/fonts': () =>
    Response.json([family('lora', 'Lora'), family('merriweather', 'Merriweather')])
}

// The library's combobox keeps its search field and the upload button inside the list it opens,
// which the list role does not allow. Only the stories that end with it open turn the rule off.
const openListRule = {
  a11y: { config: { rules: [{ id: 'aria-required-children', enabled: false }] } }
}

const screen = () => within(document.body)

const openPicker = async (): Promise<void> => {
  await waitForCanvas(SAMPLES.scratch)
  await userEvent.keyboard('v')
  await clickAt({ x: 50, y: 50 })
  await userEvent.click(properties().getByRole('combobox', { name: /, font$/ }))
}

export const SearchAndPick: Story = {
  parameters: { server: fontList },
  play: async () => {
    await openPicker()
    const before = openDocument()
    await screen().findByRole('option', { name: 'Lora' })
    await userEvent.type(screen().getByPlaceholderText('Search fonts'), 'merri')
    await waitFor(() => expect(screen().getAllByRole('option')).toHaveLength(1))
    await userEvent.click(screen().getByRole('option', { name: 'Merriweather' }))
    await waitFor(() => expect(screen().queryByRole('listbox')).toBeNull())
    await expect(selectedNode().fontFamily).toContain('Merriweather')
    await expect(properties().getByRole('combobox', { name: /, font$/ })).toHaveTextContent(
      'Merriweather'
    )
    await expectUndoRedo(before)
  }
}

// The library's search field also keeps pointing at the option the search filtered away.
const emptyListRules = {
  a11y: {
    config: {
      rules: [
        { id: 'aria-required-children', enabled: false },
        { id: 'aria-valid-attr-value', enabled: false }
      ]
    }
  }
}

export const NothingMatches: Story = {
  parameters: { server: fontList, ...emptyListRules },
  play: async () => {
    await openPicker()
    await screen().findByRole('option', { name: 'Lora' })
    await userEvent.type(screen().getByPlaceholderText('Search fonts'), 'zzz')
    const empty = await screen().findByText('No font matches')
    await waitFor(() => expect(empty).toBeVisible())
  }
}

export const ListDoesNotLoad: Story = {
  parameters: openListRule,
  play: async () => {
    await openPicker()
    await expect(await screen().findByText(/The font list could not be loaded/)).toBeTruthy()
  }
}

const uploaded = {
  id: `${'a'.repeat(64)}.ttf`,
  family: 'Studio Sans',
  fontWeight: 400,
  fontStyle: 'normal'
}

export const UploadAFont: Story = {
  parameters: {
    server: {
      ...fontList,
      'GET /api/files/fonts': () => Response.json([]),
      'POST /api/files/fonts': () => Response.json(uploaded, { status: 201 })
    },
    ...openListRule
  },
  play: async () => {
    await openPicker()
    await userEvent.upload(
      await screen().findByLabelText('Font file to upload'),
      new File([new Uint8Array([0, 1, 0, 0])], 'studio.ttf')
    )
    await waitFor(() => expect(selectedNode().fontFamily).toContain('Studio Sans'))
    await userEvent.click(properties().getByRole('combobox', { name: /, font$/ }))
    await expect(await screen().findByRole('option', { name: 'Studio Sans' })).toBeTruthy()
    await expect(screen().getByRole('button', { name: 'Upload a font' })).toBeEnabled()
  }
}
