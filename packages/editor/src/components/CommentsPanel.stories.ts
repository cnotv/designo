// Comments in the left sidebar, and their pins on the canvas.
import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect, within } from 'storybook/test'
import { userEvent } from '../testing/userEvent.ts'
import { clickAt } from '../testing/canvasGestures.ts'
import { expectUndoRedo, openDocument } from '../testing/storyDocument.ts'
import { SAMPLES, waitForCanvas } from '../testing/storyHarness.ts'
import EditorWorkspace from './EditorWorkspace.vue'

const meta = {
  title: 'Editor/Left sidebar/Comments',
  component: EditorWorkspace,
  parameters: { sample: SAMPLES.scratch }
} satisfies Meta<typeof EditorWorkspace>

export default meta
type Story = StoryObj<typeof meta>

const panel = () => within(within(document.body).getByRole('region', { name: 'Comments' }))

const open = async (): Promise<void> => {
  await waitForCanvas(SAMPLES.scratch)
  await userEvent.click(panel().getByRole('button', { name: /^Comments/ }))
}

const comments = () => Object.values(openDocument().comments ?? {})

const write = (text: string): Promise<void> =>
  userEvent.type(panel().getByRole('textbox', { name: 'New comment' }), text)

const addOne = async (): Promise<void> => {
  await open()
  await write('Looks good{Enter}')
}

export const AddWithEnter: Story = {
  play: async () => {
    await open()
    const before = openDocument()
    await write('  Looks good  {Enter}')
    await expect(comments()).toMatchObject([{ text: 'Looks good', resolved: false }])
    await expect(comments()[0]?.nodeId).toBe(openDocument().rootId)
    await expect(panel().getByText('Looks good')).toBeVisible()
    await expect(panel().getByRole('textbox', { name: 'New comment' })).toHaveValue('')
    await expectUndoRedo(before)
  }
}

export const AddOnASelection: Story = {
  play: async () => {
    await open()
    await userEvent.keyboard('{Escape}v')
    await clickAt({ x: 50, y: 50 })
    await expect(panel().getByPlaceholderText('Comment on the selection')).toBeVisible()
    await write('Shorter')
    await userEvent.click(panel().getByRole('button', { name: 'Add comment' }))
    // Pinned to the top right corner of what is picked.
    await expect(comments()[0]).toMatchObject({
      nodeId: 'note',
      x: openDocument().nodes.note?.width,
      y: 0
    })
  }
}

export const NothingToAdd: Story = {
  play: async () => {
    await open()
    await expect(panel().getByRole('button', { name: 'Add comment' })).toBeDisabled()
  }
}

export const Resolve: Story = {
  play: async () => {
    await addOne()
    const before = openDocument()
    await userEvent.click(panel().getByRole('button', { name: 'Resolve comment 1' }))
    await expect(comments()).toMatchObject([{ resolved: true }])
    await expect(panel().queryByText('Looks good')).toBeNull()
    await expectUndoRedo(before)
  }
}

export const Delete: Story = {
  play: async () => {
    await addOne()
    const before = openDocument()
    await userEvent.click(panel().getByRole('button', { name: 'Delete comment 1' }))
    await expect(comments()).toEqual([])
    await expect(panel().queryByText('Looks good')).toBeNull()
    await expectUndoRedo(before)
  }
}

export const StepThroughComments: Story = {
  play: async () => {
    await open()
    await write('First{Enter}')
    await write('Second{Enter}')
    await expect(panel().getByText('2 of 2')).toBeVisible()
    await userEvent.click(panel().getByRole('button', { name: 'Next comment' }))
    await expect(panel().getByText('1 of 2')).toBeVisible()
    await expect(panel().getByText('First').closest('li')).toHaveAttribute('aria-current', 'true')
    await userEvent.click(panel().getByRole('button', { name: 'Next comment' }))
    await expect(panel().getByText('2 of 2')).toBeVisible()
    // Past the last it goes round to the first, and Previous goes back from there.
    await userEvent.click(panel().getByRole('button', { name: 'Next comment' }))
    await expect(panel().getByText('1 of 2')).toBeVisible()
    await userEvent.click(panel().getByRole('button', { name: 'Previous comment' }))
    await expect(panel().getByText('2 of 2')).toBeVisible()
  }
}

export const ResolvedCommentsHaveTheirOwnList: Story = {
  play: async () => {
    await addOne()
    await userEvent.click(panel().getByRole('button', { name: 'Resolve comment 1' }))
    await expect(panel().getByText('No open comments.')).toBeVisible()
    await userEvent.click(panel().getByRole('button', { name: 'Resolved' }))
    await expect(panel().getByText('Looks good')).toBeVisible()
    await userEvent.click(panel().getByRole('button', { name: 'Reopen comment 1' }))
    await expect(comments()).toMatchObject([{ resolved: false }])
    await expect(panel().getByText('No resolved comments.')).toBeVisible()
  }
}
