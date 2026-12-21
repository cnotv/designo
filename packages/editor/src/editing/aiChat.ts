import {
  applyOperations,
  checkOneArtboardPerPage,
  type DesignDocument,
  type DesignOperation,
  type LibraryComponent
} from '@designo/core'
import { readSkillFile, summarizeSkills } from '@designo/mcp/skillFiles'
import type { SkillFiles } from '@designo/mcp/types'
import { prepareOperations } from '@designo/storage/prepareOperations'
import { fileOperationBatchSchema } from '@designo/storage/schemas'
import { z } from 'zod'
import type {
  ChatCompletion,
  ChatMessage,
  ChatModelFailure,
  ChatModelOption,
  ChatStep,
  ChatToolCall,
  ChatToolInput,
  ChatTranscriptEntry
} from './aiChatTypes.ts'
import { createInsertLibraryOperations } from './components.ts'

export const OPENROUTER_CHAT_URL = 'https://openrouter.ai/api/v1/chat/completions'
export const OPENROUTER_MODELS_URL = 'https://openrouter.ai/api/v1/models'
// Free models are tried in this order when the chosen one fails: the first word an id or name holds.
export const FREE_MODEL_PREFERENCE = ['deepseek', 'sonnet', 'flash'] as const
export const DEFAULT_CHAT_MODEL = 'anthropic/claude-sonnet-4.5'
export const MAX_TOOL_ROUNDS = 12
// Without a cap OpenRouter reserves the model's whole output limit (64,000 tokens for some) against
// the key's credit, and refuses a key with little credit left. A layout batch fits well within this.
export const MAX_REPLY_TOKENS = 8192
const HTTP_PAYMENT_REQUIRED = 402
const CREDIT_HINT = ' Choose a cheaper model in the list below, or a free one, marked free.'

const HTTP_OK = 200

/** The tools the model may call, in OpenRouter's function format. */
export const CHAT_TOOLS = [
  {
    type: 'function',
    function: {
      name: 'create_file',
      description: 'Create an empty file with one page. Returns its fileId and pageId.',
      parameters: {
        type: 'object',
        properties: { name: { type: 'string', description: 'The file name' } },
        required: ['name']
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'apply_operations',
      description:
        'Apply a batch of create, update, move and delete operations to a file as one change. If one fails, nothing is saved.',
      parameters: {
        type: 'object',
        properties: {
          fileId: { type: 'string' },
          operations: { type: 'array', items: { type: 'object' } }
        },
        required: ['fileId', 'operations']
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'list_skills',
      description: 'List the Designo skills: how to build a template, a component set and more.',
      parameters: { type: 'object', properties: {} }
    }
  },
  {
    type: 'function',
    function: {
      name: 'get_skill',
      description: 'Read a skill, or one of the files it lists. Follow it.',
      parameters: {
        type: 'object',
        properties: {
          name: { type: 'string', description: 'The skill name, as list_skills gives it' },
          file: { type: 'string', description: 'A file of the skill; SKILL.md when left out' }
        },
        required: ['name']
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'list_libraries',
      description:
        'List the files whose components can be placed in a design, each with its components.',
      parameters: { type: 'object', properties: {} }
    }
  },
  {
    type: 'function',
    function: {
      name: 'place_component',
      description:
        'Place an instance of a library component in a file, copying the component in first. Returns the instance id.',
      parameters: {
        type: 'object',
        properties: {
          fileId: { type: 'string', description: 'The file to place it in' },
          sourceFileId: { type: 'string', description: 'The library file, from list_libraries' },
          componentId: { type: 'string', description: 'The component, from list_libraries' },
          accountId: {
            type: 'string',
            description: 'The account of the library, when list_libraries gives one'
          },
          parentId: { type: 'string', description: 'The page or frame to place it in' },
          x: { type: 'number' },
          y: { type: 'number' }
        },
        required: ['fileId', 'sourceFileId', 'componentId', 'parentId', 'x', 'y']
      }
    }
  }
] as const

const completionSchema = z.object({
  choices: z
    .array(
      z.object({
        finish_reason: z.string().nullish(),
        message: z.object({
          content: z.string().nullish(),
          reasoning: z.string().nullish(),
          tool_calls: z
            .array(
              z.object({
                id: z.string(),
                function: z.object({ name: z.string(), arguments: z.string() })
              })
            )
            .nullish()
        })
      })
    )
    .min(1)
})

const errorSchema = z.object({
  error: z.object({
    message: z.string(),
    metadata: z.object({ raw: z.unknown() }).partial().optional()
  })
})

// OpenRouter wraps what the model's provider refused as "Provider returned error", with the
// provider's own words, such as a context too long, in metadata.raw.
const MAX_RAW_REASON_LENGTH = 300
const readErrorMessage = (error: z.infer<typeof errorSchema>['error']): string => {
  const raw = error.metadata?.raw
  return typeof raw === 'string' && raw.trim()
    ? `${error.message}: ${raw.trim().slice(0, MAX_RAW_REASON_LENGTH)}`
    : error.message
}

// A reply with neither words nor a tool call leaves the chat with nothing to do: some free models
// stop that way, or a reply is cut at the token cap in the middle of a tool call.
const describeEmptyReply = (
  content: string | null | undefined,
  toolCalls: readonly unknown[] | null | undefined,
  finishReason: string | null | undefined
): string | undefined => {
  if (content?.trim() || (toolCalls ?? []).length > 0) return undefined
  if (finishReason === 'length')
    return `The reply was cut at the limit of ${MAX_REPLY_TOKENS} tokens.`
  return `The model returned an empty reply${finishReason ? ` (${finishReason})` : ''}.`
}

/**
 * Reads OpenRouter's answer. Anything that is not clearly a completion is an error to show.
 * @param status - The HTTP status of the answer.
 * @param body - The parsed JSON body, or undefined when there was none.
 * @returns The assistant's text and tool calls, or the message to show.
 */
export const readChatCompletion = (status: number, body: unknown): ChatCompletion => {
  const completion = completionSchema.safeParse(body)
  const first = completion.success ? completion.data.choices[0] : undefined
  if (status === HTTP_OK && first) {
    const { content, reasoning, tool_calls: toolCalls } = first.message
    const emptyReason = describeEmptyReply(content, toolCalls, first.finish_reason)
    if (emptyReason) return { kind: 'error', status, message: emptyReason }
    return {
      kind: 'reply',
      content: content ?? '',
      ...(reasoning ? { reasoning } : {}),
      toolCalls: (toolCalls ?? []).map((call) => ({
        id: call.id,
        name: call.function.name,
        argumentsJson: call.function.arguments
      }))
    }
  }
  const failure = errorSchema.safeParse(body)
  const message = failure.success
    ? readErrorMessage(failure.data.error)
    : `OpenRouter answered with status ${status}.`
  return {
    kind: 'error',
    status,
    message: status === HTTP_PAYMENT_REQUIRED ? `${message}${CREDIT_HINT}` : message
  }
}

const identifierSchema = z.string().min(1)

// Each tool's arguments, read into what the chat runs. A tool with no arguments takes whatever came.
const toolInputSchemas: Readonly<Record<ChatToolInput['name'], z.ZodType<ChatToolInput>>> = {
  create_file: z
    .object({ name: z.string().trim().min(1).max(200) })
    .transform(({ name }) => ({ name: 'create_file' as const, fileName: name })),
  apply_operations: z
    .object({
      fileId: identifierSchema,
      operations: z.array(z.record(z.string(), z.unknown())).min(1)
    })
    .transform((input) => ({ name: 'apply_operations' as const, ...input })),
  list_skills: z.unknown().transform(() => ({ name: 'list_skills' as const })),
  get_skill: z
    .object({ name: identifierSchema, file: identifierSchema.optional() })
    .transform(({ name, file }) => ({
      name: 'get_skill' as const,
      skillName: name,
      ...(file ? { file } : {})
    })),
  list_libraries: z.unknown().transform(() => ({ name: 'list_libraries' as const })),
  place_component: z
    .object({
      fileId: identifierSchema,
      sourceFileId: identifierSchema,
      componentId: identifierSchema,
      accountId: identifierSchema.optional(),
      parentId: identifierSchema,
      x: z.number(),
      y: z.number()
    })
    .transform(({ sourceFileId, componentId, accountId, ...rest }) => ({
      name: 'place_component' as const,
      source: { fileId: sourceFileId, componentId, ...(accountId ? { accountId } : {}) },
      ...rest
    }))
}

const isToolName = (name: string): name is ChatToolInput['name'] =>
  Object.hasOwn(toolInputSchemas, name)

const parseJson = (text: string): unknown => {
  try {
    return JSON.parse(text)
  } catch {
    return undefined
  }
}

/**
 * Reads what the model asked a tool to do. The server checks the operations themselves.
 * @param name - The tool's name.
 * @param argumentsJson - The arguments as the model wrote them.
 * @returns The validated input, or the reason it is not valid, which goes back to the model.
 */
export const readToolInput = (
  name: string,
  argumentsJson: string
): { ok: true; input: ChatToolInput } | { ok: false; message: string } => {
  if (!isToolName(name)) return { ok: false, message: `There is no tool named ${name}.` }
  const read = toolInputSchemas[name].safeParse(parseJson(argumentsJson))
  return read.success
    ? { ok: true, input: read.data }
    : { ok: false, message: `The arguments of ${name} are not valid. Check the tool's schema.` }
}

const FAILURE_PREFIX = 'Failed:'

/**
 * Words for a tool call, as the chat shows it while the assistant works.
 * @param call - The call the model made.
 * @returns A short label.
 */
export const describeToolCall = (call: ChatToolCall): string => {
  const read = readToolInput(call.name, call.argumentsJson)
  if (!read.ok) return call.name
  const { input } = read
  switch (input.name) {
    case 'create_file':
      return `Create the file "${input.fileName}"`
    case 'apply_operations':
      return `Apply ${input.operations.length} ${input.operations.length === 1 ? 'operation' : 'operations'}`
    case 'list_skills':
      return 'List the skills'
    case 'get_skill':
      return `Read the skill ${input.skillName}${input.file ? `, ${input.file}` : ''}`
    case 'list_libraries':
      return 'List the libraries'
    default:
      return `Place the component ${input.source.componentId}`
  }
}

/**
 * The file a tool call changes, which leaves a picture of it under the step.
 * @param input - What the model asked the tool to do.
 * @returns The file's id; undefined for a call that changes no existing file.
 */
export const changedFileIdOf = (input: ChatToolInput): string | undefined =>
  input.name === 'apply_operations' || input.name === 'place_component' ? input.fileId : undefined

const createdFileIdSchema = z.object({ fileId: z.string() })

// A new file's id is in the result of the call that made it; a change names its file itself.
const fileIdOfStep = (call: ChatToolCall, result: string | undefined): string | undefined => {
  const read = readToolInput(call.name, call.argumentsJson)
  if (!read.ok || result === undefined || result.startsWith(FAILURE_PREFIX)) return undefined
  const changed = changedFileIdOf(read.input)
  if (changed) return changed
  if (read.input.name !== 'create_file') return undefined
  const created = createdFileIdSchema.safeParse(parseJson(result))
  return created.success ? created.data.fileId : undefined
}

const toStep = (
  call: ChatToolCall,
  messages: readonly ChatMessage[],
  previews: Readonly<Record<string, string>>
): ChatStep => {
  const result = messages.find(
    (message) => message.role === 'tool' && message.toolCallId === call.id
  )?.content
  const status =
    result === undefined ? 'running' : result.startsWith(FAILURE_PREFIX) ? 'failed' : 'done'
  const previewUrl = previews[call.id]
  const fileId = fileIdOfStep(call, result)
  return {
    id: call.id,
    label: describeToolCall(call),
    status,
    ...(fileId ? { fileId } : {}),
    ...(previewUrl ? { previewUrl } : {})
  }
}

/**
 * Turns the conversation into what the chat shows: what the user asked, then for each turn of the
 * assistant what it said while working, the steps it took with the preview each left, and its answer.
 * @param messages - The conversation, in order.
 * @param previews - Images of the file after a step, by the id of its tool call.
 * @returns The entries to draw; tool results are folded into their steps.
 */
export const buildChatTranscript = (
  messages: readonly ChatMessage[],
  previews: Readonly<Record<string, string>>
): readonly ChatTranscriptEntry[] =>
  messages.flatMap((message): readonly ChatTranscriptEntry[] => {
    if (message.role === 'user') return [{ kind: 'user', text: message.content }]
    if (message.role !== 'assistant') return []
    const isWorking = message.toolCalls.length > 0
    return [
      {
        kind: 'assistant',
        thinking: [message.reasoning, isWorking ? message.content : ''].filter(
          (text): text is string => Boolean(text)
        ),
        steps: message.toolCalls.map((call) => toStep(call, messages, previews)),
        answer: isWorking ? '' : message.content
      }
    ]
  })

/**
 * Applies the operations of a chat step to a document held in the tab, as the server would to a
 * file: checked by the same schema, nothing applied if one fails. The static demo has no server.
 * Also checks a copy of a server file before it is sent, since the server takes any batch a person
 * could make: two printed pages on one design page are refused, as the MCP server refuses them.
 * @param document - The document as it is.
 * @param operations - The operations as the model wrote them.
 * @param generateId - Makes ids for created nodes that came without one.
 * @returns The changed document and the ids it created, or the reason it was refused.
 */
export const applyChatOperations = (
  document: DesignDocument,
  operations: readonly Record<string, unknown>[],
  generateId: (prefix: string) => string
):
  | { ok: true; document: DesignDocument; createdNodeIds: string[] }
  | { ok: false; message: string } => {
  const parsed = fileOperationBatchSchema.safeParse(operations)
  if (!parsed.success) {
    const issue = parsed.error.issues[0]
    return { ok: false, message: `${issue?.path.join('.') ?? ''}: ${issue?.message ?? 'invalid'}` }
  }
  const prepared = prepareOperations(parsed.data, generateId)
  const result = applyOperations(document, prepared.operations)
  if (!result.ok) return { ok: false, message: result.error }
  const crowded = checkOneArtboardPerPage(document, result.document)
  return crowded
    ? { ok: false, message: crowded }
    : { ok: true, document: result.document, createdNodeIds: prepared.createdNodeIds }
}

const HTTP_UNAUTHORIZED = 401
const HTTP_FORBIDDEN = 403

const HTTP_TOO_MANY_REQUESTS = 429
// OpenRouter's daily cap on free requests counts the whole key, not one model.
const DAILY_FREE_LIMIT_PATTERN = /free-models-per-day/i
const CONTEXT_TOO_LONG_PATTERN = /context (length|window)|too many tokens|prompt is too long/i

const isKeyRefused = (status: number): boolean =>
  status === 0 || status === HTTP_UNAUTHORIZED || status === HTTP_FORBIDDEN

const isOutOfCredit = (failure: { status: number; message: string }): boolean =>
  failure.status === HTTP_PAYMENT_REQUIRED ||
  (failure.status === HTTP_TOO_MANY_REQUESTS && DAILY_FREE_LIMIT_PATTERN.test(failure.message))

/**
 * Whether another model could answer where this one failed. A rejected key, or a key out of free
 * requests for the day, fails on every model.
 * @param failure - What OpenRouter answered.
 * @param failure.status - Its status; 0 when it could not be reached.
 * @param failure.message - Its message.
 * @returns True when trying the next model makes sense.
 */
export const canTryAnotherModel = (failure: { status: number; message: string }): boolean =>
  !isKeyRefused(failure.status) && !DAILY_FREE_LIMIT_PATTERN.test(failure.message)

const OUT_OF_CREDIT_MESSAGE =
  "Your OpenRouter credit or today's free requests have run out, so no model could answer. Add credit at https://openrouter.ai/settings/credits, or try again tomorrow."
const CONTEXT_TOO_LONG_MESSAGE =
  'The conversation is too long for the models to read. Start a new chat and name the file to change.'

/**
 * What the chat says when it stops because no model is left to answer.
 * @param failures - Each model that failed for this message, in the order tried; at least one.
 * @returns The cause in words the visitor can act on, out of credit first.
 */
export const describeChatStop = (failures: readonly ChatModelFailure[]): string => {
  const last = failures.at(-1)
  if (!last) return 'No model could answer.'
  if (isKeyRefused(last.status)) return last.message
  if (failures.some(isOutOfCredit)) return OUT_OF_CREDIT_MESSAGE
  if (failures.some((failure) => CONTEXT_TOO_LONG_PATTERN.test(failure.message)))
    return CONTEXT_TOO_LONG_MESSAGE
  return `No model could answer. The last one tried, ${last.model}, said: ${last.message}`
}

const modelListSchema = z.object({
  data: z.array(
    z.object({
      id: z.string(),
      name: z.string().optional(),
      created: z.number().optional(),
      pricing: z.object({ prompt: z.string(), completion: z.string() }).partial().optional(),
      supported_parameters: z.array(z.string()).optional()
    })
  )
})

const isFree = (price: string | undefined): boolean => price !== undefined && Number(price) === 0

/**
 * Reads OpenRouter's model list into the models the chat can use: those that call tools, newest
 * first, as the model picker lists them.
 * @param body - The parsed answer of the models endpoint.
 * @returns The models; none when the answer is not a model list.
 */
export const readChatModels = (body: unknown): readonly ChatModelOption[] => {
  const parsed = modelListSchema.safeParse(body)
  if (!parsed.success) return []
  return parsed.data.data
    .filter((model) => (model.supported_parameters ?? []).includes('tools'))
    .toSorted((first, second) => (second.created ?? 0) - (first.created ?? 0))
    .map((model) => ({
      id: model.id,
      name: model.name ?? model.id,
      isFree: isFree(model.pricing?.prompt) && isFree(model.pricing?.completion)
    }))
}

/**
 * The free models to fall back on, in order of preference.
 * @param models - The models the chat can use, newest first.
 * @param preference - Words to look for in a model's id or name; earlier words come first.
 * @returns Model ids, preferred first; within a word, and for models that match none, newest first.
 */
export const rankFreeModels = (
  models: readonly ChatModelOption[],
  preference: readonly string[] = FREE_MODEL_PREFERENCE
): readonly string[] => {
  const rankOf = (text: string): number => {
    const index = preference.findIndex((word) => text.toLowerCase().includes(word))
    return index === -1 ? preference.length : index
  }
  return models
    .filter((model) => model.isFree)
    .map((model, order) => ({ id: model.id, rank: rankOf(`${model.id} ${model.name}`), order }))
    .toSorted((first, second) => first.rank - second.rank || first.order - second.order)
    .map((model) => model.id)
}

const MAX_LISTED_MODELS = 60

/**
 * The models the picker shows for what was typed in its search.
 * @param models - The models the chat can use, newest first.
 * @param search - The search text; empty shows the newest.
 * @returns Up to sixty models whose id or name holds the text.
 */
export const searchChatModels = (
  models: readonly ChatModelOption[],
  search: string
): readonly ChatModelOption[] => {
  const needle = search.trim().toLowerCase()
  return models
    .filter((model) => `${model.id} ${model.name}`.toLowerCase().includes(needle))
    .slice(0, MAX_LISTED_MODELS)
}

/**
 * The model to try after one failed.
 * @param candidates - Free models in order of preference.
 * @param tried - Models already tried for this message.
 * @returns The first candidate not yet tried, or undefined when none is left.
 */
export const nextModel = (
  candidates: readonly string[],
  tried: readonly string[]
): string | undefined => candidates.find((candidate) => !tried.includes(candidate))

/**
 * The note the chat shows when it moves to another model.
 * @param failedModel - The model that could not answer.
 * @param nextModelId - The free model the chat moved to.
 * @param failure - What the failed model answered.
 * @param failure.status - Its HTTP status.
 * @param failure.message - Its message.
 * @returns One sentence naming both models and why.
 */
export const describeModelSwitch = (
  failedModel: string,
  nextModelId: string,
  failure: { status: number; message: string }
): string => {
  // An empty or cut reply arrives with status 200, so its own words say more than the status.
  const reason = failure.status === HTTP_OK ? failure.message : `status ${failure.status}`
  return `${failedModel} could not answer (${reason}), so the chat switched to the free model ${nextModelId}.`
}

export const MAX_FAILED_ROUNDS = 3

/**
 * Whether every tool call of a round failed, which a model that keeps sending what the file
 * refuses does round after round.
 * @param results - What each tool call of the round answered.
 * @returns True when there were calls and all of them failed.
 */
export const isFailedRound = (results: readonly string[]): boolean =>
  results.length > 0 && results.every((result) => result.startsWith('Failed:'))

/**
 * Answers list_skills and get_skill from the bundled skill files, as the MCP server answers them.
 * @param files - The skill files.
 * @param input - The call.
 * @returns The answer as JSON, or the reason it failed.
 */
export const answerSkillTool = (
  files: SkillFiles,
  input: Extract<ChatToolInput, { name: 'list_skills' | 'get_skill' }>
): string => {
  if (input.name === 'list_skills') return JSON.stringify(summarizeSkills(files))
  try {
    const request = { name: input.skillName, ...(input.file ? { file: input.file } : {}) }
    return JSON.stringify(readSkillFile(files, request))
  } catch (failure) {
    return `${FAILURE_PREFIX} ${failure instanceof Error ? failure.message : 'no such skill'}`
  }
}

/**
 * The operations that place a library component where the model asked: the component is copied
 * into the file unless it is there already, then an instance of it is made, its corner at x and y.
 * @param document - The file as it is.
 * @param component - The component as its library has it.
 * @param request - The parent, the corner, the instance id and an id for a new library page.
 * @returns The operations, or the reason nothing can be placed.
 */
export const createPlaceComponentOperations = (
  document: DesignDocument,
  component: LibraryComponent,
  request: { parentId: string; x: number; y: number; instanceId: string; libraryPageId: string }
): { ok: true; operations: DesignOperation[] } | { ok: false; message: string } => {
  if (!document.nodes[request.parentId]) {
    return { ok: false, message: `There is no node ${request.parentId} to place it in.` }
  }
  const root = component.nodes.find((node) => node.id === component.componentId)
  const { operations } = createInsertLibraryOperations(document, component, {
    pageId: request.parentId,
    center: {
      x: request.x + (root?.width ?? 0) / 2,
      y: request.y + (root?.height ?? 0) / 2
    },
    instanceId: request.instanceId,
    libraryPageId: request.libraryPageId
  })
  return operations.length > 0
    ? { ok: true, operations }
    : { ok: false, message: `${component.componentId} could not be placed.` }
}
