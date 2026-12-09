import { z } from 'zod'
import type { ChatCompletion, ChatMessage, ChatToolInput } from './aiChatTypes.ts'

export const OPENROUTER_CHAT_URL = 'https://openrouter.ai/api/v1/chat/completions'
export const DEFAULT_CHAT_MODEL = 'anthropic/claude-sonnet-4.5'
export const MAX_TOOL_ROUNDS = 12

const HTTP_OK = 200

/** The instruction every conversation starts with: what Designo is and how a layout is described. */
export const SYSTEM_PROMPT = `You design in Designo, a Figma like tool. The user describes a design; you build it as a new file.
Call create_file once, then apply_operations with the layout. It returns the ids of the nodes it created, or the reason it failed: fix it and call again.
Operations: {"kind":"create","id":"hero","type":"frame|rectangle|ellipse|text|group|path","parentId":"<page id or frame id>","properties":{...}}, {"kind":"update","id":"hero","patch":{...}}, {"kind":"move","id":"hero","parentId":"...","order":0}, {"kind":"delete","id":"hero"}.
Properties: x, y, width, height (absolute on the page, not relative to the parent), fill (a #rrggbb colour), stroke, strokeWidth, cornerRadius, opacity, rotation, name; text nodes also text, fontSize, fontFamily, fontWeight, textAlign, lineHeight, textWrap (true for a fixed width box that wraps).
Give each create your own id so later nodes in the same batch can use it as parentId. Create parents before children. Keep text inside its frame.
When the design is done, say in one or two sentences what you made.`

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
  }
] as const

const completionSchema = z.object({
  choices: z
    .array(
      z.object({
        message: z.object({
          content: z.string().nullish(),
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

const errorSchema = z.object({ error: z.object({ message: z.string() }) })

const toWireMessage = (message: ChatMessage): Record<string, unknown> => {
  if (message.role === 'tool') {
    return { role: 'tool', tool_call_id: message.toolCallId, content: message.content }
  }
  if (message.role === 'assistant' && message.toolCalls.length > 0) {
    return {
      role: 'assistant',
      content: message.content,
      tool_calls: message.toolCalls.map((call) => ({
        id: call.id,
        type: 'function',
        function: { name: call.name, arguments: call.argumentsJson }
      }))
    }
  }
  return { role: message.role, content: message.content }
}

/**
 * Builds the body of a chat completion request.
 * @param model - The OpenRouter model id.
 * @param messages - The conversation so far, without the system prompt.
 * @returns The JSON body to send.
 */
export const buildChatRequestBody = (
  model: string,
  messages: readonly ChatMessage[]
): Record<string, unknown> => ({
  model,
  tools: CHAT_TOOLS,
  messages: [{ role: 'system' as const, content: SYSTEM_PROMPT }, ...messages].map(toWireMessage)
})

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
    const { content, tool_calls: toolCalls } = first.message
    return {
      kind: 'reply',
      content: content ?? '',
      toolCalls: (toolCalls ?? []).map((call) => ({
        id: call.id,
        name: call.function.name,
        argumentsJson: call.function.arguments
      }))
    }
  }
  const failure = errorSchema.safeParse(body)
  return {
    kind: 'error',
    message: failure.success
      ? failure.data.error.message
      : `OpenRouter answered with status ${status}.`
  }
}

const createFileInputSchema = z.object({ name: z.string().trim().min(1).max(200) })
const applyOperationsInputSchema = z.object({
  fileId: z.string().min(1),
  operations: z.array(z.record(z.string(), z.unknown())).min(1)
})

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
  const parsed = parseJson(argumentsJson)
  const create = name === 'create_file' && createFileInputSchema.safeParse(parsed)
  if (create && create.success) {
    return { ok: true, input: { name: 'create_file', fileName: create.data.name } }
  }
  const apply = name === 'apply_operations' && applyOperationsInputSchema.safeParse(parsed)
  if (apply && apply.success)
    return { ok: true, input: { name: 'apply_operations', ...apply.data } }
  return { ok: false, message: `The arguments of ${name} are not valid. Check the tool's schema.` }
}
