// Exporting: the format, scale, PDF metadata and print settings, checks and the download itself.
import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect, spyOn, waitFor } from 'storybook/test'
import { userEvent } from '../testing/userEvent.ts'
import { chooseOption, commitField, pressInPanel, properties } from '../testing/panelFields.ts'
import { expectUndoRedo, openDocument } from '../testing/storyDocument.ts'
import { interFont } from '../testing/storyFonts.ts'
import { SAMPLES, waitForCanvas } from '../testing/storyHarness.ts'
import EditorWorkspace from './EditorWorkspace.vue'

const meta = {
  title: 'Editor/Properties/Export',
  component: EditorWorkspace,
  parameters: { sample: SAMPLES.scratch, server: interFont }
} satisfies Meta<typeof EditorWorkspace>

export default meta
type Story = StoryObj<typeof meta>

const exportAs = (format: string, extension: string): Story => ({
  play: async () => {
    await waitForCanvas(SAMPLES.scratch)
    await chooseOption('Format', format)
    const download = spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
    const savedName = (): string => {
      const [link] = download.mock.contexts
      return link instanceof HTMLAnchorElement ? link.download : ''
    }
    await userEvent.click(properties().getByRole('button', { name: /^Export / }))
    await waitFor(() => expect(savedName()).toMatch(new RegExp(`\\.${extension}$`)), {
      timeout: 10_000
    })
    download.mockRestore()
  }
})

export const Svg = exportAs('SVG', 'svg')
export const Png = exportAs('PNG', 'png')
export const Pdf = exportAs('PDF', 'pdf')
export const HtmlAndCss = exportAs('HTML and CSS', 'html')
export const Vue = exportAs('Vue', 'vue')
export const React = exportAs('React', 'jsx')
export const JavaScript = exportAs('JavaScript', 'js')

export const Scale: Story = {
  play: async () => {
    await waitForCanvas(SAMPLES.scratch)
    await expect(properties().getByRole('combobox', { name: 'Scale' })).toBeDisabled()
    await chooseOption('Format', 'PNG')
    await chooseOption('Scale', '3x')
    await expect(properties().getByRole('combobox', { name: 'Scale' })).toHaveTextContent('3x')
  }
}

const openPdf = async (): Promise<void> => {
  await waitForCanvas(SAMPLES.scratch)
  await chooseOption('Format', 'PDF')
}

const metadata = (label: string, key: string): Story => ({
  play: async () => {
    await openPdf()
    const before = openDocument()
    await commitField(label, 'en')
    await expect(openDocument().metadata).toMatchObject({ [key]: 'en' })
    await expectUndoRedo(before)
  }
})

export const Title = metadata('Title', 'title')
export const Author = metadata('Author', 'author')
export const Subject = metadata('Subject', 'subject')
export const Language = metadata('Language', 'language')

export const PrintSettings: Story = {
  play: async () => {
    await openPdf()
    await chooseOption('Colour', 'CMYK, for print')
    await userEvent.click(properties().getByRole('checkbox', { name: 'Trim marks' }))
    await expect(properties().getByRole('checkbox', { name: 'Trim marks' })).toBeChecked()
    await expect(properties().getByRole('combobox', { name: 'Colour' })).toHaveTextContent('CMYK')
  }
}

export const CheckForAts: Story = {
  play: async () => {
    await openPdf()
    await pressInPanel('Check for ATS')
    await waitFor(
      () => expect(properties().getByRole('button', { name: 'Check for ATS' })).toBeEnabled(),
      { timeout: 10_000 }
    )
    await expect(properties().queryByRole('alert')).toBeNull()
  }
}
