// The signed in person's menu: the accounts, the agents and signing out.
import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect, fn, waitFor, within } from 'storybook/test'
import { userEvent } from '../testing/userEvent.ts'
import type { ServerAnswers } from '../testing/types.ts'
import AccountMenu from './AccountMenu.vue'

const meta = {
  title: 'Screens/Account menu',
  component: AccountMenu,
  args: {
    account: { email: 'ada@example.test', name: 'Ada', isAdmin: true },
    onSignOut: fn(),
    onAccessRefused: fn()
  }
} satisfies Meta<typeof AccountMenu>

export default meta
type Story = StoryObj<typeof meta>

const server: ServerAnswers = {
  'GET /api/admin/accounts': () => Response.json({ accounts: [] }),
  'GET /api/connections': () => Response.json({ connections: [] })
}

const screen = () => within(document.body)

const choose = async (item: string): Promise<void> => {
  await userEvent.click(screen().getByRole('button', { name: /account menu/ }))
  await userEvent.click(await screen().findByRole('menuitem', { name: item }))
}

const opens = (item: string): Story => ({
  parameters: { server },
  play: async () => {
    await choose(item)
    await expect(await screen().findByRole('dialog', { name: item })).toBeInTheDocument()
  }
})

export const OpenAccounts: Story = opens('Accounts')
export const OpenConnectedAgents: Story = opens('Connected agents')

export const SignOut: Story = {
  play: async ({ args }) => {
    await choose('Sign out')
    await expect(args.onSignOut).toHaveBeenCalled()
    await waitFor(() => expect(screen().queryByRole('menu')).toBeNull())
  }
}

export const NoAccountsForOthers: Story = {
  args: { account: { email: 'bo@example.test', name: 'Bo', isAdmin: false } },
  play: async () => {
    await userEvent.click(screen().getByRole('button', { name: /account menu/ }))
    await waitFor(async () =>
      expect(await screen().findByRole('menuitem', { name: 'Sign out' })).toBeVisible()
    )
    await expect(screen().queryByRole('menuitem', { name: 'Accounts' })).toBeNull()
    await userEvent.keyboard('{Escape}')
    await waitFor(() => expect(screen().queryByRole('menu')).toBeNull())
  }
}
