// Making, copying and ending a file's view link.
import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { h, ref } from 'vue'
import { Button } from '../components/ui/button'
import { expect, fn, spyOn, waitFor, within } from 'storybook/test'
import { userEvent } from '../testing/userEvent.ts'
import type { ServerAnswers } from '../testing/types.ts'
import ShareDialog from './ShareDialog.vue'

const meta = {
  title: 'Screens/Share dialog',
  component: ShareDialog,
  args: {
    open: false,
    fileId: 'file-1',
    isDemo: false,
    'onUpdate:open': fn(),
    onAccessRefused: fn()
  },
  // The dialog reads the link as it opens, so it starts closed behind a button.
  render: (args) => ({
    setup: () => {
      const open = ref(false)
      const setOpen = (value: boolean): void => {
        open.value = value
        args['onUpdate:open']?.(value)
      }
      return () => [
        h(Button, { onClick: () => setOpen(true) }, () => 'Share'),
        h(ShareDialog, { ...args, open: open.value, 'onUpdate:open': setOpen })
      ]
    }
  })
} satisfies Meta<typeof ShareDialog>

export default meta
type Story = StoryObj<typeof meta>

const answering = (token: string | null) => () => Response.json({ token })

const server: ServerAnswers = {
  'GET /api/files/file-1/share': answering(null),
  'POST /api/files/file-1/share': answering('abc'),
  'DELETE /api/files/file-1/share': answering(null)
}

const screen = () => within(document.body)

const openDialog = async (): Promise<void> => {
  await userEvent.click(screen().getByRole('button', { name: 'Share' }))
}

const linkField = () => screen().findByRole('textbox', { name: 'View link' })

export const CreateCopyAndStop: Story = {
  parameters: { server },
  play: async () => {
    await openDialog()
    const copy = spyOn(navigator.clipboard, 'writeText').mockResolvedValue()
    await userEvent.click(await screen().findByRole('button', { name: 'Create view link' }))
    await waitFor(async () =>
      expect(await linkField()).toHaveProperty(
        'value',
        `${new URL('.', window.location.href).href}?share=abc`
      )
    )
    await expect(screen().getByRole('link', { name: 'Open the viewer' })).toHaveAttribute(
      'href',
      expect.stringContaining('?share=abc')
    )
    await userEvent.click(screen().getByRole('button', { name: 'Copy' }))
    await expect(copy).toHaveBeenCalledWith(expect.stringContaining('?share=abc'))
    await waitFor(async () =>
      expect(await screen().findByRole('button', { name: 'Copied' })).toBeVisible()
    )
    await userEvent.click(screen().getByRole('button', { name: 'Stop sharing' }))
    await waitFor(async () =>
      expect(await screen().findByRole('button', { name: 'Create view link' })).toBeVisible()
    )
    copy.mockRestore()
  }
}

export const InTheDemo: Story = {
  args: { isDemo: true },
  play: async () => {
    await openDialog()
    await waitFor(async () =>
      expect(await linkField()).toHaveProperty(
        'value',
        `${new URL('.', window.location.href).href}?share=sample`
      )
    )
    await expect(screen().queryByRole('button', { name: 'Stop sharing' })).toBeNull()
  }
}

export const ServerFails: Story = {
  play: async () => {
    await openDialog()
    await expect(await screen().findByRole('alert')).toHaveTextContent(
      'The Designo server could not change sharing'
    )
  }
}

export const Refused: Story = {
  parameters: {
    server: { 'GET /api/files/file-1/share': () => new Response(null, { status: 403 }) }
  },
  play: async ({ args }) => {
    await openDialog()
    await expect(await screen().findByRole('dialog')).toBeInTheDocument()
    await expect(args.onAccessRefused).toHaveBeenCalled()
  }
}

export const Close: Story = {
  parameters: { server },
  play: async ({ args }) => {
    await openDialog()
    await userEvent.click(await screen().findByRole('button', { name: 'Close' }))
    await expect(args['onUpdate:open']).toHaveBeenCalledWith(false)
  }
}
