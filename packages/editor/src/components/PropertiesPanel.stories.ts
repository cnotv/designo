// The properties of one or several layers: name, place, size, fill, stroke and deleting.
import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect, fireEvent, waitFor, within } from 'storybook/test'
import { userEvent } from '../testing/userEvent.ts'
import { commitField, openLayerSection, pressInPanel, properties } from '../testing/panelFields.ts'
import { drawRectangle, expectUndoRedo, nodeOf, openDocument } from '../testing/storyDocument.ts'
import { SAMPLES, storyStores, waitForCanvas } from '../testing/storyHarness.ts'
import EditorWorkspace from './EditorWorkspace.vue'

const meta = {
  title: 'Editor/Properties/Layer',
  component: EditorWorkspace,
  parameters: { sample: SAMPLES.scratch }
} satisfies Meta<typeof EditorWorkspace>

export default meta
type Story = StoryObj<typeof meta>

const draw = async (): Promise<string> => {
  await waitForCanvas(SAMPLES.scratch)
  return drawRectangle({ x: 40, y: 290 }, { x: 140, y: 360 })
}

const field = (
  label: string,
  typed: string,
  expected: object,
  shown = typed,
  inLayerSection = false
): Story => ({
  play: async () => {
    const id = await draw()
    const before = openDocument()
    if (inLayerSection) await openLayerSection()
    await commitField(label, typed)
    await expect(nodeOf(id)).toMatchObject(expected)
    await expect(
      String(
        properties().getByLabelText<HTMLInputElement>(label, { selector: 'input, textarea' }).value
      )
    ).toBe(shown)
    await expectUndoRedo(before)
  }
})

export const Name = field('Name', 'Card', { name: 'Card' }, 'Card', true)
export const Link = field(
  'Link',
  'https://example.test',
  { link: 'https://example.test' },
  'https://example.test',
  true
)
export const PositionX = field('X', '64', { x: 64 })
export const PositionY = field('Y', '300', { y: 300 })
export const Width = field('W', '220', { width: 220 })
export const Height = field('H', '90', { height: 90 })
export const Rotation = field('Rotation', '30', { rotation: 30 })
export const Opacity = field('Opacity %', '50', { opacity: 0.5 })
export const Radius = field('Radius', '12', { cornerRadius: 12 })

// One corner can be rounded alone; the single Radius field comes back with the switch.
export const EachCorner: Story = {
  play: async () => {
    const id = await draw()
    const before = openDocument()
    await userEvent.click(properties().getByRole('button', { name: 'Each corner' }))
    await commitField('Top right radius', '16')
    await expect(nodeOf(id)).toMatchObject({ cornerRadii: [0, 16, 0, 0] })
    await userEvent.click(properties().getByRole('button', { name: 'Each corner' }))
    await expect(nodeOf(id)?.cornerRadii ?? null).toBeNull()
    await expectUndoRedo(before, 3)
  }
}

export const RefusedLink: Story = {
  play: async () => {
    const id = await draw()
    const before = openDocument()
    await openLayerSection()
    await commitField('Link', 'javascript:alert(1)')
    await expect(properties().getByText(/Use an https:/)).toBeVisible()
    await expect(openDocument()).toEqual(before)
    await expect(nodeOf(id)?.link ?? '').toBe('')
  }
}

export const RemoveAndAddFill: Story = {
  play: async () => {
    const id = await draw()
    const before = openDocument()
    await pressInPanel('Remove fill')
    await expect(nodeOf(id)?.fill).toBeNull()
    await expectUndoRedo(before)
    await pressInPanel('Add fill')
    await expect(nodeOf(id)?.fill).toBe('#d9d9d9')
  }
}

export const FillHex = field('Fill', '336699', { fill: '#336699' }, '#336699')

export const FillColourPicker: Story = {
  play: async () => {
    const id = await draw()
    const before = openDocument()
    const picker = properties().getByLabelText('Fill colour')
    await fireEvent.input(picker, { target: { value: '#ff0000' } })
    await fireEvent.change(picker)
    await expect(nodeOf(id)?.fill).toBe('#ff0000')
    await expectUndoRedo(before)
  }
}

const addStroke = async (): Promise<string> => {
  const id = await draw()
  await pressInPanel('Add stroke')
  return id
}

export const AddAndRemoveStroke: Story = {
  play: async () => {
    const id = await addStroke()
    await expect(nodeOf(id)?.stroke).toBe('#000000')
    const before = openDocument()
    await pressInPanel('Remove stroke')
    await expect(nodeOf(id)?.stroke).toBeNull()
    await expectUndoRedo(before)
  }
}

export const StrokeColourAndWidth: Story = {
  play: async () => {
    const id = await addStroke()
    const before = openDocument()
    await commitField('Stroke', '#336699')
    await commitField('Stroke width', '6')
    await expect(nodeOf(id)).toMatchObject({ stroke: '#336699', strokeWidth: 6 })
    await expectUndoRedo(before, 2)
    const picker = properties().getByLabelText('Stroke colour')
    await fireEvent.input(picker, { target: { value: '#ff0000' } })
    await fireEvent.change(picker)
    await expect(nodeOf(id)?.stroke).toBe('#ff0000')
  }
}

// The line sits inside, on or outside the edge, and a dash and a gap make it a dashed line.
export const StrokePositionAndDash: Story = {
  play: async () => {
    const id = await addStroke()
    const before = openDocument()
    await pressInPanel('Outside stroke')
    await expect(nodeOf(id)).toMatchObject({ strokePosition: 'outside' })
    await userEvent.click(properties().getByRole('combobox', { name: 'Stroke line style' }))
    await userEvent.click(await within(document.body).findByRole('option', { name: 'Dashed' }))
    await waitFor(() => expect(within(document.body).queryByRole('listbox')).toBeNull())
    await expect(nodeOf(id)).toMatchObject({ strokeDash: [8, 4] })
    await commitField('Stroke gap length', '6')
    await expect(nodeOf(id)).toMatchObject({ strokeDash: [8, 6] })
    await expectUndoRedo(before, 3)
    await userEvent.click(properties().getByRole('combobox', { name: 'Stroke line style' }))
    await userEvent.click(await within(document.body).findByRole('option', { name: 'Solid' }))
    await waitFor(() => expect(within(document.body).queryByRole('listbox')).toBeNull())
    await expect(nodeOf(id)?.strokeDash ?? null).toBeNull()
  }
}

export const NothingSelected: Story = {
  play: async () => {
    await waitForCanvas(SAMPLES.scratch)
    await expect(properties().getByText('Select a layer to edit its properties.')).toBeVisible()
  }
}

export const SeveralSelected: Story = {
  play: async () => {
    const first = await draw()
    const second = await drawRectangle({ x: 200, y: 290 }, { x: 260, y: 360 })
    storyStores().editor.select([first, second])
    const before = openDocument()
    await expect(await properties().findByText('2 layers selected')).toBeVisible()
    await pressInPanel('Delete')
    await expect(nodeOf(first)).toBeUndefined()
    await expect(nodeOf(second)).toBeUndefined()
    await expectUndoRedo(before)
  }
}

// Each job has a heading of its own, so a person finds size or opacity without reading the form.
export const SectionsAreNamedByJob: Story = {
  play: async () => {
    await draw()
    const names = ['Layer', 'Position and size', 'Appearance', 'Fill and stroke']
    await Promise.all(
      names.map((name) => expect(properties().getByRole('region', { name })).toBeVisible())
    )
    await expect(
      properties()
        .getByRole('region', { name: 'Position and size' })
        .querySelector('[aria-label="Align and distribute"]')
    ).toBeTruthy()
    await expect(
      properties().getByRole('region', { name: 'Appearance' }).querySelector('#property-opacity')
    ).toBeTruthy()
  }
}
