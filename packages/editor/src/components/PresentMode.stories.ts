// Present shows one frame at a time, full screen with no panels; the file is not changed.
import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect, waitFor, within } from 'storybook/test'
import { nextTick } from 'vue'
import { userEvent } from '../testing/userEvent.ts'
import { openDocument } from '../testing/storyDocument.ts'
import { SAMPLES, storyStores, waitForCanvas } from '../testing/storyHarness.ts'
import EditorWorkspace from './EditorWorkspace.vue'

const meta = {
  title: 'Editor/Present',
  component: EditorWorkspace,
  parameters: { sample: SAMPLES.scratch }
} satisfies Meta<typeof EditorWorkspace>

export default meta
type Story = StoryObj<typeof meta>

const body = () => within(document.body)

const addFrames = async (): Promise<void> => {
  const frame = (id: string, x: number) =>
    ({
      kind: 'create',
      id,
      type: 'frame',
      parentId: openDocument().rootId,
      properties: { name: id, x, y: 500, width: 80, height: 60 }
    }) as const
  storyStores().editor.commit([frame('slide-one', 40), frame('slide-two', 160)])
  await nextTick()
}

const present = async (): Promise<string> => {
  await waitForCanvas(SAMPLES.scratch)
  await addFrames()
  const withFrames = JSON.stringify(openDocument())
  await userEvent.click(body().getByRole('button', { name: /^Zoom/ }))
  await userEvent.click(await body().findByRole('menuitem', { name: 'Present' }))
  await waitFor(() => expect(body().queryByRole('menu')).toBeNull())
  return withFrames
}

const counter = (): HTMLElement => within(body().getByRole('dialog')).getByText(/^\d+ \/ \d+$/)

export const PresentShowsOneFrameAtATime: Story = {
  play: async () => {
    const before = await present()
    const dialog = within(await body().findByRole('dialog', { name: 'Presentation' }))
    await expect(await dialog.findByRole('img', { name: 'The frame on show' })).toBeVisible()
    await expect(counter()).toHaveTextContent(/^1 \/ 3$/)
    await expect(dialog.getByRole('button', { name: 'Previous frame' })).toBeDisabled()
    await userEvent.click(dialog.getByRole('button', { name: 'Next frame' }))
    await expect(counter()).toHaveTextContent(/^2 \/ 3$/)
    await userEvent.keyboard('{ArrowRight}')
    await expect(counter()).toHaveTextContent(/^3 \/ 3$/)
    await expect(dialog.getByRole('button', { name: 'Next frame' })).toBeDisabled()
    await userEvent.keyboard('{ArrowLeft}')
    await expect(counter()).toHaveTextContent(/^2 \/ 3$/)
    await expect(JSON.stringify(openDocument())).toBe(before)
  }
}

export const EscapeAndExitLeave: Story = {
  play: async () => {
    await present()
    await expect(await body().findByRole('dialog')).toBeVisible()
    await userEvent.keyboard('{Escape}')
    await waitFor(() => expect(body().queryByRole('dialog')).toBeNull())
    await userEvent.click(body().getByRole('button', { name: /^Zoom/ }))
    await userEvent.click(await body().findByRole('menuitem', { name: 'Present' }))
    await waitFor(() => expect(body().queryByRole('menu')).toBeNull())
    await userEvent.click(await body().findByRole('button', { name: 'Exit' }))
    await waitFor(() => expect(body().queryByRole('dialog')).toBeNull())
  }
}
