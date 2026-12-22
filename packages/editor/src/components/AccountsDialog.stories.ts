// The admin's list of accounts: approve, block, unblock, and what a server can answer.
import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect, fn, waitFor, within } from 'storybook/test'
import { userEvent } from '../testing/userEvent.ts'
import type { AccountSummary } from '../editing/types.ts'
import type { ServerAnswers } from '../testing/types.ts'
import AccountMenu from './AccountMenu.vue'

const meta = {
  title: 'Screens/Accounts',
  // The list is read as the dialog opens, so it is opened from the account menu, as a person does.
  component: AccountMenu,
  args: {
    account: { email: 'ada@example.test', name: 'Ada', isAdmin: true },
    onAccessRefused: fn()
  }
} satisfies Meta<typeof AccountMenu>

export default meta
type Story = StoryObj<typeof meta>

const account = (
  id: string,
  status: AccountSummary['status'],
  isAdmin = false
): AccountSummary => ({
  id,
  email: `${id}@example.test`,
  name: id,
  status,
  createdAt: '2026-01-02T03:04:05Z',
  isAdmin
})

const accounts = [
  account('ada', 'approved', true),
  account('new', 'pending'),
  account('old', 'approved'),
  account('out', 'blocked')
]

const changes = (id: string, status: AccountSummary['status']): ServerAnswers => ({
  [`POST /api/admin/accounts/${id}/status`]: () => Response.json(account(id, status))
})

const server: ServerAnswers = {
  'GET /api/admin/accounts': () => Response.json({ accounts }),
  ...changes('new', 'approved'),
  ...changes('old', 'blocked'),
  ...changes('out', 'approved')
}

const screen = () => within(document.body)

const openDialog = async (): Promise<void> => {
  await userEvent.click(screen().getByRole('button', { name: /account menu/ }))
  await userEvent.click(await screen().findByRole('menuitem', { name: 'Accounts' }))
}

const press = async (name: string): Promise<void> => {
  await userEvent.click(await screen().findByRole('button', { name }))
}

const rowOf = (id: string) =>
  within(screen().getByText(`${id}@example.test`).closest('tr') ?? document.body)

const changesStatus = (button: string, id: string, status: string): Story => ({
  parameters: { server },
  play: async () => {
    await openDialog()
    await press(`${button} ${id}@example.test`)
    await waitFor(() => expect(rowOf(id).getByText(status)).toBeVisible())
  }
})

export const Approve: Story = changesStatus('Approve', 'new', 'approved')
export const Block: Story = changesStatus('Block', 'old', 'blocked')
export const Unblock: Story = changesStatus('Unblock', 'out', 'approved')

export const Close: Story = {
  parameters: { server },
  play: async () => {
    await openDialog()
    await waitFor(async () =>
      expect(await screen().findByText('1 waiting for a decision.')).toBeVisible()
    )
    await userEvent.click(screen().getByRole('button', { name: 'Close' }))
    await waitFor(() => expect(screen().queryByRole('dialog')).toBeNull())
  }
}

export const NobodyYet: Story = {
  parameters: {
    server: { 'GET /api/admin/accounts': () => Response.json({ accounts: [] }) }
  },
  play: async () => {
    await openDialog()
    await waitFor(async () =>
      expect(await screen().findByText('Nobody has signed in yet.')).toBeVisible()
    )
  }
}

export const NotAnAdmin: Story = {
  play: async ({ args }) => {
    await openDialog()
    await expect(await screen().findByRole('alert')).toHaveTextContent(
      'The accounts could not be loaded.'
    )
    await expect(args.onAccessRefused).toHaveBeenCalled()
  }
}

export const ChangeRefused: Story = {
  parameters: {
    server: {
      ...server,
      'POST /api/admin/accounts/new/status': () =>
        Response.json({ error: 'The last admin stays.' }, { status: 409 })
    }
  },
  play: async () => {
    await openDialog()
    await press('Approve new@example.test')
    await expect(await screen().findByRole('alert')).toHaveTextContent('The last admin stays.')
  }
}
