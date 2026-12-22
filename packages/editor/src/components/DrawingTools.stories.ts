import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect, userEvent, within } from 'storybook/test'
import { drag } from '../testing/canvasGestures.ts'
import { SAMPLES, storyStores, waitForCanvas } from '../testing/storyHarness.ts'
import EditorWorkspace from './EditorWorkspace.vue'

// The tools are only proved by drawing, so these stories show them in the whole workspace.
const meta = {
  title: 'Editor/Drawing tools',
  component: EditorWorkspace,
  parameters: { sample: SAMPLES.scratch }
} satisfies Meta<typeof EditorWorkspace>

export default meta
type Story = StoryObj<typeof meta>

const START = { x: 60, y: 120 }
const END = { x: 200, y: 200 }

export const Rectangle: Story = {
  play: async ({ canvasElement }) => {
    await waitForCanvas(SAMPLES.scratch)
    const { editor } = storyStores()
    const page = within(canvasElement)
    const nodesBefore = Object.keys(editor.document?.nodes ?? {})

    await userEvent.click(page.getByRole('button', { name: 'Shapes' }))
    await userEvent.click(within(document.body).getByRole('menuitem', { name: /Rectangle/ }))
    await drag(START, END)

    const [nodeId] = editor.selection
    await expect(editor.tool).toBe('select')
    await expect(nodesBefore).not.toContain(nodeId)
    await expect(editor.document?.nodes[nodeId ?? '']).toMatchObject({
      type: 'rectangle',
      x: START.x,
      y: START.y,
      width: END.x - START.x,
      height: END.y - START.y
    })
    await expect(page.getByRole('button', { name: /^Rectangle/ })).toBeVisible()

    await userEvent.keyboard('{Control>}z{/Control}')
    await expect(editor.document?.nodes[nodeId ?? '']).toBeUndefined()
    await userEvent.keyboard('{Control>}{Shift>}z{/Shift}{/Control}')
    await expect(editor.document?.nodes[nodeId ?? '']).toBeDefined()
  }
}
