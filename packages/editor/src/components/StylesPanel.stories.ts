// Colour and number variables and text styles in the right panel.
import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect, fireEvent, within } from 'storybook/test'
import { nextTick } from 'vue'
import { userEvent } from '../testing/userEvent.ts'
import { clickAt } from '../testing/canvasGestures.ts'
import { chooseOption } from '../testing/panelFields.ts'
import { drawRectangle, expectUndoRedo, nodeOf, openDocument } from '../testing/storyDocument.ts'
import { SAMPLES, storyStores, waitForCanvas } from '../testing/storyHarness.ts'
import { listTextStyles, listVariables } from '../editing/styleLibrary.ts'
import EditorWorkspace from './EditorWorkspace.vue'

const meta = {
  title: 'Editor/Right sidebar/Styles',
  component: EditorWorkspace,
  parameters: { sample: SAMPLES.scratch }
} satisfies Meta<typeof EditorWorkspace>

export default meta
type Story = StoryObj<typeof meta>

const panel = () => within(within(document.body).getByRole('region', { name: 'Styles' }))

const open = async (): Promise<void> => {
  await waitForCanvas(SAMPLES.scratch)
  await userEvent.click(panel().getByRole('button', { name: /^Styles/ }))
}

const variables = () => listVariables(openDocument())
const textStyles = () => listTextStyles(openDocument())

const press = (name: string): Promise<void> =>
  userEvent.click(panel().getByRole('button', { name }))

const retype = async (name: string, value: string): Promise<void> => {
  const field = panel().getByRole('textbox', { name })
  await userEvent.clear(field)
  await userEvent.type(field, value)
  await userEvent.tab()
}

const add = (label: string, kind: 'color' | 'number'): Story => ({
  play: async () => {
    await open()
    const before = openDocument()
    await press(label)
    const [variable] = variables()
    await expect(variable?.kind).toBe(kind)
    await expect(
      panel().getByRole('textbox', { name: `Name of variable ${variable?.name}` })
    ).toHaveValue(variable?.name)
    await expectUndoRedo(before)
  }
})

export const AddAColourVariable = add('Add colour variable', 'color')
export const AddANumberVariable = add('Add number variable', 'number')

const addColour = async (): Promise<string> => {
  await open()
  await press('Add colour variable')
  return variables()[0]?.name ?? ''
}

export const RenameAVariable: Story = {
  play: async () => {
    const name = await addColour()
    const before = openDocument()
    await retype(`Name of variable ${name}`, 'Brand')
    await expect(variables()[0]?.name).toBe('Brand')
    await expectUndoRedo(before)
  }
}

export const ChangeAValue: Story = {
  play: async () => {
    const name = await addColour()
    const before = openDocument()
    await retype(`Value of ${name}`, '#336699')
    await expect(variables()[0]?.value).toBe('#336699')
    await expectUndoRedo(before)
  }
}

export const PickAColour: Story = {
  play: async () => {
    const name = await addColour()
    const before = openDocument()
    const picker = panel().getByLabelText(`Colour of ${name}`)
    await fireEvent.input(picker, { target: { value: '#ff0000' } })
    await fireEvent.change(picker)
    await expect(variables()[0]?.value).toBe('#ff0000')
    await expectUndoRedo(before)
  }
}

export const DeleteAVariable: Story = {
  play: async () => {
    const name = await addColour()
    const before = openDocument()
    await press(`Delete variable ${name}`)
    await expect(variables()).toEqual([])
    await expect(panel().getByText('No variables or text styles yet.')).toBeVisible()
    await expectUndoRedo(before)
  }
}

const addStyle = async (): Promise<string> => {
  await open()
  await expect(
    panel().getByRole('button', { name: 'Add text style from the selected text' })
  ).toBeDisabled()
  await userEvent.keyboard('v')
  await clickAt({ x: 50, y: 50 })
  await press('Add text style from the selected text')
  return textStyles()[0]?.name ?? ''
}

export const AddATextStyle: Story = {
  play: async () => {
    const name = await addStyle()
    await expect(panel().getByRole('textbox', { name: `Name of text style ${name}` })).toHaveValue(
      name
    )
    await expect(textStyles()).toMatchObject([
      { name: 'Text style 1', fontSize: openDocument().nodes.note?.fontSize }
    ])
    // A shape has no type settings to make a style from.
    await userEvent.keyboard('{Escape}')
    await drawRectangle({ x: 40, y: 290 }, { x: 100, y: 340 })
    await expect(
      panel().getByRole('button', { name: 'Add text style from the selected text' })
    ).toBeDisabled()
  }
}

export const RenameATextStyle: Story = {
  play: async () => {
    const name = await addStyle()
    const before = openDocument()
    await retype(`Name of text style ${name}`, 'Heading')
    await expect(textStyles()[0]?.name).toBe('Heading')
    await expectUndoRedo(before)
  }
}

export const DeleteATextStyle: Story = {
  play: async () => {
    const name = await addStyle()
    const before = openDocument()
    await press(`Delete text style ${name}`)
    await expect(textStyles()).toEqual([])
    await expectUndoRedo(before)
  }
}

export const NewVariablesGetTheirOwnNames: Story = {
  play: async () => {
    await open()
    await press('Add colour variable')
    await press('Add colour variable')
    await press('Add number variable')
    await expect(variables().map((variable) => variable.name)).toEqual(
      expect.arrayContaining(['Colour 1', 'Colour 2', 'Number 1'])
    )
  }
}

export const ABlankOrUnchangedNameIsIgnored: Story = {
  play: async () => {
    const name = await addColour()
    const before = openDocument()
    await retype(`Name of variable ${name}`, '   ')
    await retype(`Name of variable ${name}`, name)
    await expect(openDocument()).toEqual(before)
    await retype(`Name of variable ${name}`, ' Paper ')
    await expect(variables()[0]?.name).toBe('Paper')
  }
}

const bindFill = async (nodeId: string, option: string): Promise<void> => {
  storyStores().editor.select([nodeId])
  await nextTick()
  await chooseOption('Fill variable', option)
}

export const AVariableReachesEveryLayerBoundToIt: Story = {
  play: async () => {
    const name = await addColour()
    const first = await drawRectangle({ x: 40, y: 290 }, { x: 100, y: 340 })
    const second = await drawRectangle({ x: 120, y: 290 }, { x: 180, y: 340 })
    const value = variables()[0]?.value
    await bindFill(first, name)
    await bindFill(second, name)
    await expect(nodeOf(first)).toMatchObject({
      fill: value,
      bindings: { fill: variables()[0]?.id }
    })
    await retype(`Value of ${name}`, '#ff0000')
    await expect(nodeOf(first)?.fill).toBe('#ff0000')
    await expect(nodeOf(second)?.fill).toBe('#ff0000')
    // Not a hex colour, so it is not taken.
    await retype(`Value of ${name}`, 'red')
    await expect(variables()[0]?.value).toBe('#ff0000')
    await bindFill(first, 'No variable')
    await expect(nodeOf(first)?.bindings).toBeUndefined()
    await expect(nodeOf(first)?.fill).toBe('#ff0000')
  }
}

export const ANumberVariableTakesOnlyNumbers: Story = {
  play: async () => {
    await open()
    await press('Add number variable')
    const name = variables()[0]?.name ?? ''
    await retype(`Value of ${name}`, '14')
    await expect(variables()[0]?.value).toBe(14)
    await retype(`Value of ${name}`, 'abc')
    await expect(variables()[0]?.value).toBe(14)
  }
}

export const SwitchThePageTheme: Story = {
  parameters: { sample: SAMPLES.themes },
  play: async () => {
    await waitForCanvas(SAMPLES.themes)
    await userEvent.click(panel().getByRole('button', { name: /^Styles/ }))
    const light = openDocument()
    await press('Switch page to dark theme')
    await expect(nodeOf('themes-frame')?.fill).toBe('#101813')
    await expectUndoRedo(light)
    await retype('Value of Paper', '#000000')
    await expect(nodeOf('themes-frame')?.fill).toBe('#000000')
    await expect(panel().getByLabelText('Dark colour of Paper')).toHaveValue('#000000')
    await press('Switch page to light theme')
    await expect(nodeOf('themes-frame')?.fill).toBe('#ffffff')
  }
}
