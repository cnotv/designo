// Turning a file into an app on GitHub: the token the first time, then the repository.
import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { h, ref } from 'vue'
import { Button } from '../components/ui/button'
import { expect, fn, waitFor, within } from 'storybook/test'
import { userEvent } from '../testing/userEvent.ts'
import type { ServerAnswers } from '../testing/types.ts'
import CreateAppDialog from './CreateAppDialog.vue'

const meta = {
  title: 'Screens/Create app dialog',
  component: CreateAppDialog,
  args: {
    open: false,
    fileId: 'file-1',
    fileName: 'My Shop: landing',
    'onUpdate:open': fn(),
    onAccessRefused: fn()
  },
  // The dialog reads the token setting as it opens, so it starts closed behind a button.
  render: (args) => ({
    setup: () => {
      const open = ref(false)
      const setOpen = (value: boolean): void => {
        open.value = value
        args['onUpdate:open']?.(value)
      }
      return () => [
        h(Button, { onClick: () => setOpen(true) }, () => 'Create app'),
        h(CreateAppDialog, { ...args, open: open.value, 'onUpdate:open': setOpen })
      ]
    }
  })
} satisfies Meta<typeof CreateAppDialog>

export default meta
type Story = StoryObj<typeof meta>

const created = {
  repositoryUrl: 'https://github.com/ada/my-shop-landing',
  pagesUrl: 'https://ada.github.io/my-shop-landing/'
}

const withToken = (hasToken: boolean): ServerAnswers => ({
  'GET /api/github-token': () => Response.json({ hasToken }),
  'PUT /api/github-token': () => Response.json({ hasToken: true }),
  'POST /api/files/file-1/app': () => Response.json(created)
})

const screen = () => within(document.body)

const openDialog = async (): Promise<void> => {
  await userEvent.click(screen().getByRole('button', { name: 'Create app' }))
}

export const FirstTimeWithAToken: Story = {
  parameters: { server: withToken(false) },
  play: async () => {
    await openDialog()
    await expect(await screen().findByRole('textbox', { name: 'Repository name' })).toHaveValue(
      'my-shop-landing'
    )
    const create = screen().getByRole('button', { name: 'Create' })
    await expect(create).toBeDisabled()
    await userEvent.click(screen().getByRole('tab', { name: 'React' }))
    await expect(screen().getByRole('tab', { name: 'React' })).toHaveAttribute(
      'aria-selected',
      'true'
    )
    await userEvent.type(await screen().findByLabelText('GitHub token'), 'github_pat_secret')
    await waitFor(() => expect(create).toBeEnabled())
    await userEvent.click(create)
    await expect(await screen().findByText('App created')).toBeVisible()
    await expect(screen().getByRole('link', { name: created.pagesUrl })).toHaveAttribute(
      'href',
      created.pagesUrl
    )
    await expect(screen().getByRole('link', { name: 'Open' })).toHaveAttribute(
      'href',
      created.repositoryUrl
    )
  }
}

export const WithATokenAlreadySaved: Story = {
  parameters: { server: withToken(true) },
  play: async () => {
    await openDialog()
    await waitFor(async () =>
      expect(await screen().findByRole('textbox', { name: 'Repository name' })).toBeVisible()
    )
    await waitFor(() => expect(screen().getByRole('button', { name: 'Create' })).toBeEnabled())
    await expect(screen().queryByLabelText('GitHub token')).toBeNull()
    await userEvent.click(screen().getByRole('button', { name: 'Create' }))
    await expect(await screen().findByText('App created')).toBeVisible()
  }
}

export const NameTakenOnGithub: Story = {
  parameters: {
    server: {
      ...withToken(true),
      'POST /api/files/file-1/app': () =>
        Response.json(
          { error: 'GitHub refused POST /user/repos (422): name already exists' },
          { status: 502 }
        )
    }
  },
  play: async () => {
    await openDialog()
    await waitFor(() => expect(screen().getByRole('button', { name: 'Create' })).toBeEnabled())
    await userEvent.click(screen().getByRole('button', { name: 'Create' }))
    await expect(await screen().findByRole('alert')).toHaveTextContent('name already exists')
  }
}

export const InvalidName: Story = {
  parameters: { server: withToken(true) },
  play: async () => {
    await openDialog()
    const name = await screen().findByRole('textbox', { name: 'Repository name' })
    await userEvent.clear(name)
    await userEvent.type(name, 'my shop')
    await expect(name).toHaveAttribute('aria-invalid', 'true')
    await expect(screen().getByRole('button', { name: 'Create' })).toBeDisabled()
  }
}
