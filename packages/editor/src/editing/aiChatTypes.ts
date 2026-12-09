/** One call the model asks for, as OpenRouter returns it. */
export interface ChatToolCall {
  id: string
  name: string
  /** The arguments as the JSON text the model wrote; read it with `readToolInput`. */
  argumentsJson: string
}

export type ChatMessage =
  | { role: 'system' | 'user'; content: string }
  | { role: 'assistant'; content: string; toolCalls: readonly ChatToolCall[] }
  | { role: 'tool'; toolCallId: string; content: string }

export type ChatCompletion =
  | { kind: 'reply'; content: string; toolCalls: readonly ChatToolCall[] }
  | { kind: 'error'; message: string }

export type ChatToolInput =
  | { name: 'create_file'; fileName: string }
  | { name: 'apply_operations'; fileId: string; operations: readonly Record<string, unknown>[] }
