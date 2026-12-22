// The AI chat with a stubbed model: the key, a design built by tool calls, and the history.
import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect, spyOn, waitFor, within } from 'storybook/test'
import { userEvent } from '../testing/userEvent.ts'
import type { ServerAnswer, ServerAnswers } from '../testing/types.ts'
import AiChatPage from './AiChatPage.vue'

const meta = {
  title: 'Screens/AI chat',
  component: AiChatPage,
  args: { isSignedIn: false }
} satisfies Meta<typeof AiChatPage>

export default meta
type Story = StoryObj<typeof meta>

const CHAT = 'POST https://openrouter.ai/api/v1/chat/completions'
const MODELS = 'GET https://openrouter.ai/api/v1/models'

const models: ServerAnswer = () =>
  Response.json({
    data: [
      { id: 'anthropic/claude-sonnet-4.5', name: 'Claude', supported_parameters: ['tools'] },
      {
        id: 'free/model',
        name: 'Free model',
        pricing: { prompt: '0', completion: '0' },
        supported_parameters: ['tools']
      }
    ]
  })

const reply = (content: string, calls: readonly [string, unknown][] = []): Response =>
  Response.json({
    choices: [
      {
        message: {
          content,
          reasoning: 'Thinking it over',
          tool_calls: calls.map(([name, input], position) => ({
            id: `${name}-${position}`,
            function: { name, arguments: JSON.stringify(input) }
          }))
        }
      }
    ]
  })

// Creates a file, draws a rectangle in it, then answers in words, as a model would.
const designer: ServerAnswer = (init) => {
  const { messages }: { messages: { role: string; content: string }[] } = JSON.parse(
    String(init?.body)
  )
  const results = messages.filter((message) => message.role === 'tool')
  if (results.length === 0) return reply('', [['create_file', { name: 'Coffee' }]])
  if (results.length > 1) return reply('Your hero is ready.')
  const { fileId, pageId }: { fileId: string; pageId: string } = JSON.parse(results[0]!.content)
  const rectangle = {
    kind: 'create',
    type: 'rectangle',
    parentId: pageId,
    properties: { x: 0, y: 0, width: 200, height: 100, fill: '#6f4e37' }
  }
  return reply('', [['apply_operations', { fileId, operations: [rectangle] }]])
}

const talking = (answer: ServerAnswer): ServerAnswers => ({ [MODELS]: models, [CHAT]: answer })

const screen = () => within(document.body)

const saveKey = async (): Promise<void> => {
  await userEvent.type(screen().getByLabelText('OpenRouter API key'), 'sk-or-story')
  await userEvent.click(screen().getByRole('button', { name: 'Save key' }))
}

const promptField = () => screen().getByRole('textbox', { name: 'Describe the design' })

const ask = async (text: string): Promise<void> => {
  await saveKey()
  await userEvent.type(promptField(), text)
  await userEvent.click(screen().getByRole('button', { name: 'Send' }))
}

const history = () => within(screen().getByRole('complementary', { name: 'Chat history' }))

export const SaveAndRemoveTheKey: Story = {
  parameters: { server: talking(designer) },
  play: async () => {
    await expect(screen().getByRole('button', { name: 'Save key' })).toBeDisabled()
    await saveKey()
    await expect(promptField()).toBeVisible()
    await userEvent.click(screen().getByRole('button', { name: 'Remove key' }))
    await expect(screen().getByLabelText('OpenRouter API key')).toHaveValue('')
  }
}

export const BuildADesign: Story = {
  parameters: { server: talking(designer) },
  play: async () => {
    await ask('A coffee hero')
    await waitFor(async () =>
      expect(await screen().findByText('Your hero is ready.')).toBeVisible()
    )
    const preview = await screen().findByRole('button', { name: 'Show the preview full size' })
    await userEvent.click(preview)
    const dialog = within(await screen().findByRole('dialog'))
    await waitFor(() => expect(dialog.getByAltText('The design full size')).toBeVisible())
    await userEvent.keyboard('{Escape}')
    await waitFor(() => expect(screen().queryByRole('dialog')).toBeNull())
    await userEvent.click(screen().getAllByText('Thinking')[0]!)
    await expect(screen().getAllByText('Thinking it over')[0]).toBeVisible()
    await expect(screen().getByRole('link', { name: 'Open in Designo' })).toHaveAttribute(
      'href',
      expect.stringContaining('file')
    )
  }
}

export const SendWithEnterAndStop: Story = {
  parameters: {
    server: talking(
      (init) =>
        new Promise((_, reject) => {
          init?.signal?.addEventListener('abort', () => reject(new DOMException('', 'AbortError')))
        })
    )
  },
  play: async () => {
    await saveKey()
    await userEvent.type(promptField(), 'Anything{Enter}')
    await waitFor(async () => expect(await screen().findByText('Designing')).toBeVisible())
    await userEvent.click(screen().getByRole('button', { name: 'Stop' }))
    await expect(await screen().findByRole('button', { name: 'Send' })).toBeInTheDocument()
  }
}

export const RejectedKey: Story = {
  parameters: {
    server: talking(() =>
      Response.json({ error: { message: 'No auth credentials found' } }, { status: 401 })
    )
  },
  play: async () => {
    await ask('Anything')
    await expect(await screen().findByRole('alert')).toHaveTextContent('No auth credentials found')
  }
}

export const PickAModel: Story = {
  parameters: { server: talking(designer) },
  play: async () => {
    await saveKey()
    await userEvent.click(screen().getByRole('combobox', { name: 'Model' }))
    await userEvent.type(await screen().findByPlaceholderText('Search models'), 'free')
    await userEvent.click(await screen().findByRole('option', { name: /Free model/ }))
    await waitFor(() =>
      expect(screen().getByRole('combobox', { name: 'Model' })).toHaveTextContent('free/model')
    )
    await waitFor(() => expect(screen().queryByRole('listbox')).toBeNull())
  }
}

export const History: Story = {
  parameters: { server: talking(() => reply('Done.')) },
  play: async () => {
    await ask('First idea')
    await waitFor(async () => expect(await screen().findByText('Done.')).toBeVisible())
    await userEvent.click(history().getByRole('button', { name: 'New chat' }))
    await expect(screen().queryByText('Done.')).toBeNull()
    await userEvent.click(history().getByRole('button', { name: /^First idea/ }))
    await waitFor(async () => expect(await screen().findByText('Done.')).toBeVisible())
    await userEvent.click(history().getByRole('button', { name: 'Where the history is kept' }))
    await waitFor(() =>
      expect(screen().getAllByText(/Stored only in this browser/)[0]).toBeVisible()
    )
    await userEvent.click(history().getByRole('button', { name: 'Delete First idea' }))
    await expect(await history().findByText('No saved chats yet.')).toBeVisible()
  }
}

export const SaveToTheAccount: Story = {
  args: { isSignedIn: true },
  parameters: {
    server: {
      ...talking(designer),
      'GET /api/chat-history': () => Response.json([]),
      'PUT /api/chat-history': () => Response.json({})
    }
  },
  play: async () => {
    const sent = spyOn(window, 'fetch')
    await saveKey()
    const box = history().getByRole('checkbox', { name: 'Save to my account' })
    await userEvent.click(box)
    await expect(box).toBeChecked()
    await waitFor(() =>
      expect(sent).toHaveBeenCalledWith(
        '/api/chat-history',
        expect.objectContaining({ method: 'PUT' })
      )
    )
    sent.mockRestore()
  }
}

export const BackToTheFiles: Story = {
  play: async () => {
    const link = screen().getByRole('link', { name: 'Back to the editor' })
    // The path alone: the query is the test page's own, which names the story.
    await expect(new URL(link.getAttribute('href') ?? '', window.location.href).pathname).toBe(
      '/files'
    )
  }
}
