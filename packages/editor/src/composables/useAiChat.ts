import { exportNodeToSvg } from '@designo/exporter'
import { storedDocumentSchema } from '@designo/storage/schemas'
import { ref } from 'vue'
import { z } from 'zod'
import {
  buildChatRequestBody,
  DEFAULT_CHAT_MODEL,
  MAX_TOOL_ROUNDS,
  OPENROUTER_CHAT_URL,
  readChatCompletion,
  readToolInput
} from '../editing/aiChat.ts'
import type { ChatMessage, ChatToolCall } from '../editing/aiChatTypes.ts'

// The key never leaves this browser except in the request to OpenRouter itself.
const KEY_STORAGE_NAME = 'designo.openrouterKey'
const MODEL_STORAGE_NAME = 'designo.openrouterModel'
const FILES_ROUTE = '/api/files'

// The workspace's stores are also created where there is no browser storage, as in tests.
const readStored = (name: string): string | null =>
  typeof localStorage === 'undefined' ? null : localStorage.getItem(name)

const createdFileSchema = z.object({ fileId: z.string(), pageId: z.string() })

const readJson = (response: Response): Promise<unknown> => response.json().catch(() => undefined)

const postJson = (route: string, body: unknown): Promise<Response | undefined> =>
  fetch(route, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  }).catch(() => undefined)

const describeFailure = async (response: Response | undefined): Promise<string> => {
  const body = response ? await readJson(response) : undefined
  const reason = z.object({ error: z.string() }).safeParse(body)
  return `Failed: ${reason.success ? reason.data.error : 'the server could not be reached'}`
}

// An image of the file as it is now, as a data address an <img> can show: an image runs no script.
const previewOf = async (fileId: string): Promise<string | undefined> => {
  const response = await fetch(`${FILES_ROUTE}/${encodeURIComponent(fileId)}`).catch(
    () => undefined
  )
  const document = storedDocumentSchema.safeParse(
    response?.ok ? await readJson(response) : undefined
  )
  if (!document.success) return undefined
  const svg = exportNodeToSvg(document.data, document.data.rootId)
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
}

const runTool = async (
  call: ChatToolCall,
  onFileCreated: (fileId: string) => void,
  onChanged: (callId: string, fileId: string) => Promise<void>
): Promise<string> => {
  const read = readToolInput(call.name, call.argumentsJson)
  if (!read.ok) return `Failed: ${read.message}`
  if (read.input.name === 'create_file') {
    const response = await postJson(FILES_ROUTE, { name: read.input.fileName })
    const created = createdFileSchema.safeParse(response?.ok ? await readJson(response) : undefined)
    if (!created.success) return describeFailure(response)
    onFileCreated(created.data.fileId)
    return JSON.stringify(created.data)
  }
  const route = `${FILES_ROUTE}/${encodeURIComponent(read.input.fileId)}/operations`
  const response = await postJson(route, { operations: read.input.operations })
  if (!response?.ok) return describeFailure(response)
  const result = JSON.stringify(await readJson(response))
  await onChanged(call.id, read.input.fileId)
  return result
}

const askModel = async (
  key: string,
  model: string,
  messages: readonly ChatMessage[]
): Promise<ReturnType<typeof readChatCompletion>> => {
  const response = await fetch(OPENROUTER_CHAT_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
    body: JSON.stringify(buildChatRequestBody(model, messages))
  }).catch(() => undefined)
  return response
    ? readChatCompletion(response.status, await readJson(response))
    : { kind: 'error', message: 'OpenRouter could not be reached.' }
}

/**
 * The AI chat: a conversation with a model on OpenRouter, using the visitor's own key, whose
 * tools create a file and change it through the same endpoints the editor saves with.
 * @param onFileCreated - Called with the id of each file the assistant creates, to open it.
 * @returns The key, the conversation and the ways to change them.
 */
export const useAiChat = (onFileCreated: (fileId: string) => void) => {
  const key = ref(readStored(KEY_STORAGE_NAME) ?? '')
  const model = ref(readStored(MODEL_STORAGE_NAME) ?? DEFAULT_CHAT_MODEL)
  const messages = ref<readonly ChatMessage[]>([])
  // Keyed by the id of the tool call that changed the file.
  const previews = ref<Readonly<Record<string, string>>>({})
  const isBusy = ref(false)
  const error = ref<string>()

  const saveKey = (value: string): void => {
    key.value = value.trim()
    localStorage.setItem(KEY_STORAGE_NAME, key.value)
  }

  const clearKey = (): void => {
    key.value = ''
    localStorage.removeItem(KEY_STORAGE_NAME)
  }

  const saveModel = (value: string): void => {
    model.value = value.trim() || DEFAULT_CHAT_MODEL
    localStorage.setItem(MODEL_STORAGE_NAME, model.value)
  }

  const recordPreview = async (callId: string, fileId: string): Promise<void> => {
    const preview = await previewOf(fileId)
    if (preview) previews.value = { ...previews.value, [callId]: preview }
  }

  // Asks, runs the tools the model called, and asks again, until it answers in words.
  const converse = async (round: number): Promise<void> => {
    const completion = await askModel(key.value, model.value, messages.value)
    if (completion.kind === 'error') {
      error.value = completion.message
      return
    }
    const { content, reasoning, toolCalls } = completion
    messages.value = [
      ...messages.value,
      { role: 'assistant', content, toolCalls, ...(reasoning ? { reasoning } : {}) }
    ]
    if (toolCalls.length === 0) return
    if (round >= MAX_TOOL_ROUNDS) {
      error.value = 'The assistant stopped after too many steps. Ask it to continue.'
      return
    }
    const results = await Promise.all(
      toolCalls.map(async (call) => ({
        role: 'tool' as const,
        toolCallId: call.id,
        content: await runTool(call, onFileCreated, recordPreview)
      }))
    )
    messages.value = [...messages.value, ...results]
    await converse(round + 1)
  }

  const send = async (text: string): Promise<void> => {
    if (isBusy.value || text.trim() === '' || key.value === '') return
    isBusy.value = true
    error.value = undefined
    messages.value = [...messages.value, { role: 'user', content: text.trim() }]
    await converse(1)
    isBusy.value = false
  }

  return { key, model, messages, previews, isBusy, error, saveKey, clearKey, saveModel, send }
}
