// Exporting: the format, scale, PDF metadata and print settings, checks and the download itself.
import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect, spyOn, waitFor } from 'storybook/test'
import { nextTick } from 'vue'
import { userEvent } from '../testing/userEvent.ts'
import { chooseOption, commitField, pressInPanel, properties } from '../testing/panelFields.ts'
import { drawRectangle, expectUndoRedo, openDocument } from '../testing/storyDocument.ts'
import { interFont } from '../testing/storyFonts.ts'
import { SAMPLES, storyStores, waitForCanvas } from '../testing/storyHarness.ts'
import EditorWorkspace from './EditorWorkspace.vue'

const meta = {
  title: 'Editor/Properties/Export',
  component: EditorWorkspace,
  parameters: { sample: SAMPLES.scratch, server: interFont }
} satisfies Meta<typeof EditorWorkspace>

export default meta
type Story = StoryObj<typeof meta>

const savedBy = async (expected: () => string | RegExp): Promise<void> => {
  const download = spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
  const savedName = (): string => {
    const [link] = download.mock.contexts
    return link instanceof HTMLAnchorElement ? link.download : ''
  }
  await userEvent.click(properties().getByRole('button', { name: /^Export / }))
  await waitFor(() => expect(savedName()).toMatch(expected()), { timeout: 10_000 })
  download.mockRestore()
}

const exportAs = (format: string, expected: () => string | RegExp): Story => ({
  play: async () => {
    await waitForCanvas(SAMPLES.scratch)
    await chooseOption('Format', format)
    await savedBy(expected)
  }
})

// Nothing is selected, so the page is what is exported, under its name.
const pageName = (): string => storyStores().editor.pages[0]?.name ?? ''

export const Svg = exportAs('SVG', () => `${pageName()}.svg`)
export const Png = exportAs('PNG', () => `${pageName()}@2x.png`)
export const Pdf = exportAs('PDF', () => `${openDocument().name.replace(':', '-')}.pdf`)
export const HtmlAndCss = exportAs('HTML and CSS', () => /\.html$/)
export const Vue = exportAs('Vue', () => /\.vue$/)
export const React = exportAs('React', () => /\.jsx$/)
export const JavaScript = exportAs('JavaScript', () => /\.js$/)

// A slash would be a folder in a file name, so the layer's name is made safe.
export const ThePickedLayerAtThreeTimesTheSize: Story = {
  play: async () => {
    await waitForCanvas(SAMPLES.scratch)
    const drawn = await drawRectangle({ x: 40, y: 290 }, { x: 140, y: 360 })
    storyStores().editor.updateNode(drawn, { name: 'a/b' })
    await nextTick()
    await chooseOption('Format', 'PNG')
    await chooseOption('Scale', '3x')
    await savedBy(() => 'a-b@3x.png')
  }
}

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

// A ZIP is stored without compression, so its names read back as plain text.
export const EveryFrameInOneZip: Story = {
  play: async () => {
    await waitForCanvas(SAMPLES.scratch)
    const { editor } = storyStores()
    const frame = (id: string, x: number) =>
      ({
        kind: 'create',
        id,
        type: 'frame',
        parentId: openDocument().rootId,
        properties: { name: 'Card', x, y: 400, width: 80, height: 60 }
      }) as const
    editor.commit([frame('frame-one', 40), frame('frame-two', 160)])
    await nextTick()
    await chooseOption('Format', 'SVG')
    const download = spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
    const created = spyOn(URL, 'createObjectURL')
    await userEvent.click(properties().getByRole('button', { name: /^All frames \(\d+\) as ZIP$/ }))
    await waitFor(() => expect(download).toHaveBeenCalled(), { timeout: 10_000 })
    const [link] = download.mock.contexts
    expect(link instanceof HTMLAnchorElement ? link.download : '').toBe('frames.zip')
    const blob = created.mock.calls[0]?.[0]
    const text = blob instanceof Blob ? new TextDecoder().decode(await blob.arrayBuffer()) : ''
    expect(text.startsWith('PK')).toBe(true)
    expect(text).toContain('Card.svg')
    expect(text).toContain('Card 2.svg')
    download.mockRestore()
    created.mockRestore()
  }
}

// A picked layer is exported by itself, so the button for every frame goes while one is selected.
export const NoZipButtonWhileALayerIsPicked: Story = {
  play: async () => {
    await waitForCanvas(SAMPLES.scratch)
    await drawRectangle({ x: 40, y: 290 }, { x: 140, y: 360 })
    await expect(properties().queryByRole('button', { name: /^All frames/ })).toBeNull()
  }
}
