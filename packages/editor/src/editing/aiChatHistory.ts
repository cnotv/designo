import { z } from 'zod'
import { buildChatTranscript } from './aiChat.ts'
import type { ChatConversation, ChatMessage } from './aiChatTypes.ts'

export const CHAT_HISTORY_ROUTE = '/api/chat-history'
export const MAX_SAVED_CONVERSATIONS = 50
const MAX_TITLE_LENGTH = 60

const toolCallSchema = z.object({ id: z.string(), name: z.string(), argumentsJson: z.string() })

const messageSchema = z.union([
  z.object({ role: z.enum(['system', 'user']), content: z.string() }),
  z.object({
    role: z.literal('assistant'),
    content: z.string(),
    reasoning: z.string().optional(),
    model: z.string().optional(),
    toolCalls: z.array(toolCallSchema)
  }),
  z.object({ role: z.literal('tool'), toolCallId: z.string(), content: z.string() })
])

/** What one saved conversation must look like, in the browser and on the server alike. */
export const chatConversationSchema = z.object({
  id: z.string().min(1).max(100),
  title: z.string().max(200),
  updatedAt: z.number(),
  messages: z.array(messageSchema),
  previews: z.record(z.string(), z.string()).optional(),
  isInAccount: z.boolean().optional()
})

/** What a saved history must look like, in the browser and on the server alike. */
export const chatHistorySchema = z.array(chatConversationSchema).max(MAX_SAVED_CONVERSATIONS)

/**
 * Where one conversation of the history is saved or deleted.
 * @param id - The conversation's id.
 * @returns The route.
 */
export const chatConversationRoute = (id: string): string =>
  `${CHAT_HISTORY_ROUTE}/${encodeURIComponent(id)}`

/**
 * Reads a saved history; anything that is not one reads as empty.
 * @param body - The parsed JSON, from the browser's storage or the server.
 * @returns The conversations, newest first as they were saved.
 */
export const readChatHistory = (body: unknown): readonly ChatConversation[] => {
  const parsed = chatHistorySchema.safeParse(body)
  return parsed.success ? parsed.data : []
}

/**
 * The name a conversation is listed under: the first thing the user asked.
 * @param messages - The conversation.
 * @returns The first user message on one line, shortened; "New chat" when there is none.
 */
export const titleOfConversation = (messages: readonly ChatMessage[]): string => {
  const first = messages.find((message) => message.role === 'user')
  const text = first ? first.content.replace(/\s+/g, ' ').trim() : ''
  if (text === '') return 'New chat'
  return text.length > MAX_TITLE_LENGTH ? `${text.slice(0, MAX_TITLE_LENGTH).trimEnd()}…` : text
}

// Sorted newest first, the first copy of an id is its newest one.
const newestFirst = (conversations: readonly ChatConversation[]): readonly ChatConversation[] =>
  conversations
    .toSorted((first, second) => second.updatedAt - first.updatedAt)
    .filter(
      (conversation, index, all) => all.findIndex((other) => other.id === conversation.id) === index
    )
    .slice(0, MAX_SAVED_CONVERSATIONS)

/**
 * Puts a conversation in the history, replacing its earlier copy.
 * @param history - The saved conversations.
 * @param conversation - The one to save.
 * @returns The history, newest first, keeping at most fifty conversations.
 */
export const saveConversation = (
  history: readonly ChatConversation[],
  conversation: ChatConversation
): readonly ChatConversation[] => newestFirst([conversation, ...history])

/**
 * Joins two histories, as when the browser's history first goes to the account.
 * @param first - One history.
 * @param second - The other.
 * @returns Every conversation once, its newest copy, newest first, at most fifty.
 */
export const mergeChatHistories = (
  first: readonly ChatConversation[],
  second: readonly ChatConversation[]
): readonly ChatConversation[] => newestFirst([...first, ...second])

/**
 * Marks where conversations are kept.
 * @param history - The conversations.
 * @param isInAccount - Whether they are kept on the account too.
 * @param onlyUndecided - Leave alone the conversations that already have a place.
 * @returns The conversations, in the same order.
 */
export const placeInAccount = (
  history: readonly ChatConversation[],
  isInAccount: boolean,
  onlyUndecided = false
): readonly ChatConversation[] =>
  history.map((conversation) =>
    onlyUndecided && conversation.isInAccount !== undefined
      ? conversation
      : { ...conversation, isInAccount }
  )

/**
 * The pictures worth keeping with a saved conversation: the newest of each file, as a chat that is
 * opened again shows the design as it was left.
 * @param messages - The conversation.
 * @param previews - Every picture taken, by the id of the tool call that made it.
 * @returns The newest picture of each file, by the same ids.
 */
export const newestPreviews = (
  messages: readonly ChatMessage[],
  previews: Readonly<Record<string, string>>
): Readonly<Record<string, string>> => {
  const steps = buildChatTranscript(messages, previews).flatMap((entry) =>
    entry.kind === 'assistant' ? entry.steps : []
  )
  const newestStepOfFile = new Map(
    steps.filter((step) => step.fileId && step.previewUrl).map((step) => [step.fileId, step])
  )
  return Object.fromEntries(
    [...newestStepOfFile.values()].map((step) => [step.id, step.previewUrl ?? ''])
  )
}

/**
 * Finds the chat that made or changed a file, so the file can lead back to it.
 * @param history - The saved conversations, newest first.
 * @param fileId - The file.
 * @returns The newest conversation with a step on the file, or undefined when none is left.
 */
export const conversationOfFile = (
  history: readonly ChatConversation[],
  fileId: string
): ChatConversation | undefined =>
  history.find((conversation) =>
    buildChatTranscript(conversation.messages, {}).some(
      (entry) => entry.kind === 'assistant' && entry.steps.some((step) => step.fileId === fileId)
    )
  )
