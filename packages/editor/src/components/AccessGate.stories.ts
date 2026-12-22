// The screens in front of the editor: signed out, waiting for approval and refused.
import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect, fn, within } from 'storybook/test'
import { userEvent } from '../testing/userEvent.ts'
import AccessGate from './AccessGate.vue'

const meta = {
  title: 'Screens/Access gate',
  component: AccessGate,
  args: { screen: { screen: 'signed-out', signInFailed: false }, onSignOut: fn() }
} satisfies Meta<typeof AccessGate>

export default meta
type Story = StoryObj<typeof meta>

export const SignedOut: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(canvas.getByRole('link', { name: 'Sign in with Google' })).toHaveAttribute(
      'href',
      expect.stringContaining('/auth/google')
    )
    await expect(canvas.queryByText('Sign-in did not work')).toBeNull()
  }
}

export const SignInFailed: Story = {
  args: { screen: { screen: 'signed-out', signInFailed: true } },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByRole('alert')).toHaveTextContent('Sign-in did not work')
  }
}

const signsOut = (heading: string, screen: 'pending' | 'blocked'): Story => ({
  args: { screen: { screen, email: 'someone@example.test' } },
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(canvas.getByText(heading)).toBeVisible()
    await expect(canvas.getByText('someone@example.test')).toBeVisible()
    await userEvent.click(canvas.getByRole('button', { name: 'Sign out' }))
    await expect(args.onSignOut).toHaveBeenCalled()
  }
})

export const Pending: Story = signsOut('Waiting for approval', 'pending')
export const Blocked: Story = signsOut('Access refused', 'blocked')
