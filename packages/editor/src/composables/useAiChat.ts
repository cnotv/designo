import { applyOperations, createDocument, type DesignDocument } from '@designo/core'
import { buildChatRequestBody } from '../editing/aiChatRequest.ts'
import { exportNodeToSvg } from '@designo/exporter'
import { storedDocumentSchema } from '@designo/storage/schemas'
import { computed, ref, watch, type Ref } from 'vue'
import { z } from 'zod'
import {
  answerSkillTool,
  applyChatOperations,
  changedFileIdOf,
  createPlaceComponentOperations,
  canTryAnotherModel,
  describeChatStop,
  describeModelSwitch,
  nextModel,
  OPENROUTER_MODELS_URL,
  rankFreeModels,
  readChatModels,
  DEFAULT_CHAT_MODEL,
  MAX_TOOL_ROUNDS,
  MAX_FAILED_ROUNDS,
  isFailedRound,
  OPENROUTER_CHAT_URL,
  readChatCompletion,
  readToolInput
} from '../editing/aiChat.ts'
import type {
  ChatMessage,
  ChatModelFailure,
  ChatModelOption,
  ChatToolCall,
  ChatToolInput
} from '../editing/aiChatTypes.ts'
import { lightSvgDataUrl } from '../editing/previewImage.ts'
import { designoSkillFiles } from '../lib/designoSkills.ts'
import { createNodeId } from '../lib/nodeIds.ts'
import { readChatTabDocuments, writeChatTabDocuments } from './chatTabDocuments.ts'
import type { LibraryClient } from './types.ts'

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

const isJsonResponse = (response: Response | undefined): response is Response =>
  Boolean(response?.headers.get('content-type')?.includes('application/json'))

// The documents of a tab with no server behind it, as on the static demo, by file id.
type TabFiles = Ref<Readonly<Record<string, DesignDocument>>>

// An image of a document, as a data address an <img> can show: an image runs no script.
const svgDataUrl = (document: DesignDocument): string =>
  lightSvgDataUrl(exportNodeToSvg(document, document.rootId))

const readServerDocument = async (fileId: string): Promise<DesignDocument | undefined> => {
  const response = await fetch(`${FILES_ROUTE}/${encodeURIComponent(fileId)}`).catch(
    () => undefined
  )
  const document = storedDocumentSchema.safeParse(
    response?.ok ? await readJson(response) : undefined
  )
  return document.success ? document.data : undefined
}

const previewOf = async (fileId: string, tabFiles: TabFiles): Promise<string | undefined> => {
  const document = tabFiles.value[fileId] ?? (await readServerDocument(fileId))
  return document ? svgDataUrl(document) : undefined
}

// No server answered with JSON, so the file is made in the tab instead, as the demo editor does.
const createFile = async (fileName: string, tabFiles: TabFiles): Promise<string> => {
  const response = await postJson(FILES_ROUTE, { name: fileName })
  if (!isJsonResponse(response)) {
    const fileId = createNodeId('file')
    const pageId = createNodeId('page')
    tabFiles.value = { ...tabFiles.value, [fileId]: createDocument(fileId, fileName, pageId) }
    return JSON.stringify({ fileId, pageId })
  }
  const created = createdFileSchema.safeParse(response.ok ? await readJson(response) : undefined)
  return created.success ? JSON.stringify(created.data) : describeFailure(response)
}

const applyToFile = async (
  fileId: string,
  operations: readonly Record<string, unknown>[],
  tabFiles: TabFiles
): Promise<string> => {
  const tabDocument = tabFiles.value[fileId]
  if (tabDocument) {
    const applied = applyChatOperations(tabDocument, operations, createNodeId)
    if (!applied.ok) return `Failed: ${applied.message}`
    tabFiles.value = { ...tabFiles.value, [fileId]: applied.document }
    return JSON.stringify({ createdNodeIds: applied.createdNodeIds })
  }
  // The server takes any edit a person could make, so the chat's own rules are checked on a copy
  // first: a batch that would set two printed pages on one page is refused here.
  const serverDocument = await readServerDocument(fileId)
  const checked = serverDocument && applyChatOperations(serverDocument, operations, createNodeId)
  if (checked && !checked.ok) return `Failed: ${checked.message}`
  const route = `${FILES_ROUTE}/${encodeURIComponent(fileId)}/operations`
  const response = await postJson(route, { operations })
  return response?.ok ? JSON.stringify(await readJson(response)) : describeFailure(response)
}

const failureOf = (failure: unknown): string =>
  `Failed: ${failure instanceof Error ? failure.message : 'the library is not answering'}`

const listLibraries = (libraries: LibraryClient): Promise<string> =>
  libraries.list().then((files) => JSON.stringify(files), failureOf)

const placeComponent = async (
  input: Extract<ChatToolInput, { name: 'place_component' }>,
  tabFiles: TabFiles,
  libraries: LibraryClient
): Promise<string> => {
  const read = await libraries.read(input.source).then(
    (component) => ({ ok: true as const, component }),
    (failure: unknown) => ({ ok: false as const, failure })
  )
  if (!read.ok) return failureOf(read.failure)
  const { component } = read
  const isTabFile = Boolean(tabFiles.value[input.fileId])
  const serverDocument = isTabFile ? undefined : await readServerDocument(input.fileId)
  // A tab file is read after the last wait, so calls of one round placing in it all land.
  const document = tabFiles.value[input.fileId] ?? serverDocument
  if (!document) return `Failed: there is no file ${input.fileId}`
  const instanceId = createNodeId('instance')
  const placed = createPlaceComponentOperations(document, component, {
    ...input,
    instanceId,
    libraryPageId: createNodeId('page')
  })
  if (!placed.ok) return `Failed: ${placed.message}`
  const answer = JSON.stringify({ instanceId })
  if (isTabFile) {
    const applied = applyOperations(document, placed.operations)
    if (!applied.ok) return `Failed: ${applied.error}`
    tabFiles.value = { ...tabFiles.value, [input.fileId]: applied.document }
    return answer
  }
  const route = `${FILES_ROUTE}/${encodeURIComponent(input.fileId)}/operations`
  const response = await postJson(route, { operations: placed.operations })
  return response?.ok ? answer : describeFailure(response)
}

const runTool = (
  call: ChatToolCall,
  tabFiles: TabFiles,
  libraries: LibraryClient
): Promise<string> => {
  const read = readToolInput(call.name, call.argumentsJson)
  if (!read.ok) return Promise.resolve(`Failed: ${read.message}`)
  const { input } = read
  switch (input.name) {
    case 'create_file':
      return createFile(input.fileName, tabFiles)
    case 'apply_operations':
      return applyToFile(input.fileId, input.operations, tabFiles)
    case 'list_skills':
    case 'get_skill':
      return Promise.resolve(answerSkillTool(designoSkillFiles, input))
    case 'list_libraries':
      return listLibraries(libraries)
    default:
      return placeComponent(input, tabFiles, libraries)
  }
}

// OpenRouter lists its models without a key.
const fetchChatModels = async (): Promise<readonly ChatModelOption[]> => {
  const response = await fetch(OPENROUTER_MODELS_URL).catch(() => undefined)
  return response?.ok ? readChatModels(await readJson(response)) : []
}

const HTTP_REQUEST_TIMEOUT = 408
// Free models can take long, but a reply that never comes would leave the chat waiting for good.
const REPLY_TIMEOUT_MILLISECONDS = 120_000

const isTimeout = (error: unknown): boolean =>
  error instanceof DOMException && error.name === 'TimeoutError'

const askModel = async (
  key: string,
  model: string,
  messages: readonly ChatMessage[],
  stopSignal: AbortSignal
): Promise<ReturnType<typeof readChatCompletion>> => {
  const response = await fetch(OPENROUTER_CHAT_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
    body: JSON.stringify(buildChatRequestBody(model, messages)),
    signal: AbortSignal.any([stopSignal, AbortSignal.timeout(REPLY_TIMEOUT_MILLISECONDS)])
  }).catch((error: unknown) => (isTimeout(error) ? HTTP_REQUEST_TIMEOUT : undefined))
  if (response === HTTP_REQUEST_TIMEOUT) {
    const seconds = REPLY_TIMEOUT_MILLISECONDS / 1000
    return { kind: 'error', status: response, message: `No answer within ${seconds} seconds.` }
  }
  if (stopSignal.aborted) return { kind: 'error', status: 0, message: 'Stopped.' }
  return response
    ? readChatCompletion(response.status, await readJson(response))
    : { kind: 'error', status: 0, message: 'OpenRouter could not be reached.' }
}

// OpenRouter's list, read once, for the picker and the free models to fall back on.
const useChatModels = () => {
  const models = ref<readonly ChatModelOption[]>([])
  const loadModels = async (): Promise<readonly ChatModelOption[]> => {
    if (models.value.length === 0) models.value = await fetchChatModels()
    return models.value
  }
  return { models, loadModels }
}

// The free model to try after the last of these failures, unless no other model could answer.
const nextFreeModel = async (
  failures: readonly ChatModelFailure[],
  loadModels: () => Promise<readonly ChatModelOption[]>
): Promise<string | undefined> => {
  const last = failures.at(-1)
  if (!last || !canTryAnotherModel(last)) return undefined
  const tried = failures.map((failure) => failure.model)
  return nextModel(rankFreeModels(await loadModels()), tried)
}

const runToolCalls = (
  toolCalls: readonly ChatToolCall[],
  runStep: (call: ChatToolCall) => Promise<string>
): Promise<ChatMessage[]> =>
  Promise.all(
    toolCalls.map(async (call) => ({
      role: 'tool' as const,
      toolCallId: call.id,
      content: await runStep(call)
    }))
  )

const FAILED_ROUNDS_MESSAGE = `Every change failed ${MAX_FAILED_ROUNDS} times in a row, so the chat stopped. Try another model, or ask again in other words.`

// A setting kept in this browser; an empty value falls back.
const useStoredText = (name: string, fallback: string) => {
  const value = ref(readStored(name) ?? fallback)
  const save = (next: string): void => {
    value.value = next.trim() || fallback
    localStorage.setItem(name, value.value)
  }
  return { value, save }
}

/**
 * The AI chat: a conversation with a model on OpenRouter, using the visitor's own key, whose
 * tools create a file and change it through the same endpoints the editor saves with, read the
 * Designo skills, and place components of the account's libraries.
 * @param libraries - Where library components come from: the server, or the demo's files.
 * @returns The key, the conversation and the ways to change them.
 */
export const useAiChat = (libraries: () => LibraryClient) => {
  const { value: key, save: saveKey } = useStoredText(KEY_STORAGE_NAME, '')
  const { value: model, save: saveModel } = useStoredText(MODEL_STORAGE_NAME, DEFAULT_CHAT_MODEL)
  const messages = ref<readonly ChatMessage[]>([])
  // Keyed by the id of the tool call that changed the file.
  const previews = ref<Readonly<Record<string, string>>>({})
  const isBusy = ref(false)
  const error = ref<string>()
  const { models, loadModels } = useChatModels()
  // Says which model the chat moved to, and why, after one failed.
  const notice = ref<string>()
  // Stops the reply being waited for, and the steps after it.
  const stopper = ref<AbortController>()
  const tabFiles: TabFiles = ref(readChatTabDocuments())
  watch(tabFiles, writeChatTabDocuments)
  // True once a file was made in the tab: there is no server file to open in the editor.
  const isTabOnly = computed(() => Object.keys(tabFiles.value).length > 0)

  // A change that went through leaves a picture of its file under its step.
  const runStep = async (call: ChatToolCall): Promise<string> => {
    const result = await runTool(call, tabFiles, libraries())
    const read = readToolInput(call.name, call.argumentsJson)
    const fileId = read.ok ? changedFileIdOf(read.input) : undefined
    if (result.startsWith('Failed:') || !fileId) return result
    const preview = await previewOf(fileId, tabFiles)
    if (preview) previews.value = { ...previews.value, [call.id]: preview }
    return result
  }

  // Asks, runs the tools the model called, and asks again, until it answers in words. A model that
  // fails (no credit, busy, gone) gives way to the next free one, which then stays chosen.
  const converse = async (
    round: number,
    failures: readonly ChatModelFailure[],
    failedRounds: number,
    stopSignal: AbortSignal
  ): Promise<void> => {
    const completion = await askModel(key.value, model.value, messages.value, stopSignal)
    if (completion.kind === 'error') {
      const { status, message } = completion
      const failed = [...failures, { model: model.value, status, message }]
      const fallback = await nextFreeModel(failed, loadModels)
      if (!fallback) {
        error.value = describeChatStop(failed)
        return
      }
      notice.value = describeModelSwitch(model.value, fallback, completion)
      saveModel(fallback)
      await converse(round, failed, failedRounds, stopSignal)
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
    const results = await runToolCalls(toolCalls, runStep)
    messages.value = [...messages.value, ...results]
    const failed = isFailedRound(results.map((result) => result.content)) ? failedRounds + 1 : 0
    if (failed >= MAX_FAILED_ROUNDS) {
      error.value = FAILED_ROUNDS_MESSAGE
      return
    }
    if (!stopSignal.aborted) await converse(round + 1, [], failed, stopSignal)
  }

  const send = async (text: string): Promise<void> => {
    if (isBusy.value || text.trim() === '' || key.value === '') return
    isBusy.value = true
    error.value = undefined
    notice.value = undefined
    messages.value = [...messages.value, { role: 'user', content: text.trim() }]
    stopper.value = new AbortController()
    await converse(1, [], 0, stopper.value.signal)
    isBusy.value = false
  }

  // Shows another conversation, or a new one when given none.
  const replaceMessages = (
    next: readonly ChatMessage[],
    nextPreviews: Readonly<Record<string, string>> = {}
  ): void => {
    messages.value = next
    previews.value = nextPreviews
    error.value = undefined
    notice.value = undefined
  }

  return {
    key,
    model,
    messages,
    previews,
    models,
    notice,
    loadModels,
    isTabOnly,
    isBusy,
    error,
    saveKey,
    clearKey: () => saveKey(''),
    saveModel,
    send,
    stop: () => stopper.value?.abort(),
    replaceMessages
  }
}
