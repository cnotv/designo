// What the properties panel shows first: place and colour, with the name and link folded away.
import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect, waitFor } from 'storybook/test'
import { openLayerSection, properties } from '../testing/panelFields.ts'
import { drawRectangle } from '../testing/storyDocument.ts'
import { SAMPLES, waitForCanvas } from '../testing/storyHarness.ts'
import EditorWorkspace from './EditorWorkspace.vue'

const meta = {
  title: 'Editor/Properties/Order',
  component: EditorWorkspace,
  parameters: { sample: SAMPLES.scratch }
} satisfies Meta<typeof EditorWorkspace>

export default meta
type Story = StoryObj<typeof meta>

const draw = async (): Promise<void> => {
  await waitForCanvas(SAMPLES.scratch)
  await drawRectangle({ x: 40, y: 290 }, { x: 140, y: 360 })
}

const sectionTitles = (): string[] =>
  properties()
    .getAllByRole('region')
    .map((section) => section.getAttribute('aria-label') ?? '')
    .filter((title) => title !== 'Properties')

export const PlaceAndColourComeFirst: Story = {
  play: async () => {
    await draw()
    const titles = sectionTitles()
    await expect(titles.indexOf('Position and size')).toBe(0)
    await expect(titles.indexOf('Fill and stroke')).toBe(1)
    await expect(titles.indexOf('Appearance')).toBe(2)
    await expect(titles.indexOf('Layer')).toBeGreaterThan(titles.indexOf('Effects'))
  }
}

export const NameAndLinkStartFolded: Story = {
  play: async () => {
    await draw()
    await expect(properties().queryByLabelText('Name', { selector: 'input' })).toBeNull()
    await openLayerSection()
    await waitFor(() =>
      expect(properties().getByLabelText('Name', { selector: 'input' })).toBeVisible()
    )
  }
}

const rowsOfAlignment = (): number[][] => {
  const tops = properties()
    .getAllByRole('button', { name: /^(Align|Distribute)/ })
    .map((button) => Math.round(button.getBoundingClientRect().top))
  return [...new Set(tops)].map((top) =>
    tops.flatMap((value, index) => (value === top ? [index] : []))
  )
}

export const AlignmentIsTwoEvenRows: Story = {
  play: async () => {
    await draw()
    // Align and distribute along one axis share a row, so no row holds a stray pair.
    await expect(rowsOfAlignment().map((row) => row.length)).toEqual([4, 4])
  }
}
