// The agents an account has approved, and disconnecting them.
import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect, fn, waitFor, within } from 'storybook/test'
import { userEvent } from '../testing/userEvent.ts'
import type { ServerAnswers } from '../testing/types.ts'
import AccountMenu from './AccountMenu.vue'

const meta = {
  title: 'Screens/Connected agents',
  // The list is read as the dialog opens, so it is opened from the account menu, as a person does.
  component: AccountMenu,
  args: {
    account: { email: 'ada@example.test', name: 'Ada', isAdmin: false },
    onAccessRefused: fn()
  }
} satisfies Meta<typeof AccountMenu>

export default meta
type Story = StoryObj<typeof meta>

const connection = {
  id: 'agent-1',
  clientName: 'Claude Code',
  connectedAt: '2026-01-02T03:04:05Z',
  expiresAt: '2027-01-02T03:04:05Z'
}

const server = (status: number): ServerAnswers => ({
  'GET /api/connections': () => Response.json({ connections: [connection] }),
  'DELETE /api/connections/agent-1': () => new Response(null, { status })
})

const screen = () => within(document.body)

const openDialog = async (): Promise<void> => {
  await userEvent.click(screen().getByRole('button', { name: /account menu/ }))
  await userEvent.click(await screen().findByRole('menuitem', { name: 'Connected agents' }))
}

const disconnect = async (): Promise<void> => {
  await openDialog()
  await userEvent.click(await screen().findByRole('button', { name: 'Disconnect Claude Code' }))
}

export const Disconnect: Story = {
  parameters: { server: server(204) },
  play: async () => {
    await disconnect()
    await waitFor(async () =>
      expect(await screen().findByText('No agent is connected.')).toBeVisible()
    )
  }
}

export const DisconnectRefused: Story = {
  parameters: { server: server(401) },
  play: async ({ args }) => {
    await disconnect()
    await expect(await screen().findByRole('alert')).toHaveTextContent(
      'The agent could not be disconnected.'
    )
    await expect(args.onAccessRefused).toHaveBeenCalled()
  }
}

export const DoesNotLoad: Story = {
  play: async () => {
    await openDialog()
    await expect(await screen().findByRole('alert')).toHaveTextContent(
      'The connected agents could not be loaded.'
    )
  }
}

export const Close: Story = {
  parameters: { server: server(204) },
  play: async () => {
    await openDialog()
    await userEvent.click(await screen().findByRole('button', { name: 'Close' }))
    await waitFor(() => expect(screen().queryByRole('dialog')).toBeNull())
  }
}

const agent = (id: string, clientName: string, connectedAt: string) => ({
  ...connection,
  id,
  clientName,
  connectedAt
})

export const NewestFirstAndOnlyTheOneLeaves: Story = {
  parameters: {
    server: {
      'GET /api/connections': () =>
        Response.json({
          connections: [
            agent('a', 'Oldest', '2026-01-01T00:00:00Z'),
            agent('b', 'Newest', '2026-03-01T00:00:00Z'),
            agent('c', 'Middle', '2026-02-01T00:00:00Z')
          ]
        }),
      'DELETE /api/connections/c': () => new Response(null, { status: 404 })
    }
  },
  play: async () => {
    await openDialog()
    const names = (): string[] =>
      screen()
        .queryAllByRole('button', { name: /^Disconnect / })
        .map((button) => button.getAttribute('aria-label')?.replace('Disconnect ', '') ?? '')
    await waitFor(() => expect(names()).toEqual(['Newest', 'Middle', 'Oldest']))
    // Already gone on the server, so it goes from the list too.
    await userEvent.click(screen().getByRole('button', { name: 'Disconnect Middle' }))
    await waitFor(() => expect(names()).toEqual(['Newest', 'Oldest']))
  }
}
