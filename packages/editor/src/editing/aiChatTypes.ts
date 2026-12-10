/** One call the model asks for, as OpenRouter returns it. */
export interface ChatToolCall {
  id: string
  name: string
  /** The arguments as the JSON text the model wrote; read it with `readToolInput`. */
  argumentsJson: string
}

export type ChatMessage =
  | { role: 'system' | 'user'; content: string }
  | {
      role: 'assistant'
      content: string
      /** The model's own account of its thinking, when the model returns one. */
      reasoning?: string
      /** The model that wrote this turn, as OpenRouter names it. */
      model?: string
      toolCalls: readonly ChatToolCall[]
    }
  | { role: 'tool'; toolCallId: string; content: string }

export type ChatCompletion =
  | {
      kind: 'reply'
      content: string
      reasoning?: string
      model?: string
      toolCalls: readonly ChatToolCall[]
    }
  | { kind: 'error'; status: number; message: string }

export type ChatToolInput =
  | { name: 'create_file'; fileName: string }
  | { name: 'apply_operations'; fileId: string; operations: readonly Record<string, unknown>[] }

/** One thing the assistant did while working: a tool call, as it is shown in the chat. */
export interface ChatStep {
  id: string
  label: string
  status: 'running' | 'done' | 'failed'
  /** The file the step made or changed, to open it in the editor. */
  fileId?: string
  /** An image of the file after this step changed it, as a data address. */
  previewUrl?: string
}

export type ChatTranscriptEntry =
  | { kind: 'user'; text: string }
  | {
      kind: 'assistant'
      /** What the model said while it worked, shown apart from its answer. */
      thinking: readonly string[]
      /** The model that did the thinking, when it is known. */
      model?: string
      steps: readonly ChatStep[]
      /** The answer: the words of a turn that called no tool. */
      answer: string
    }

/** A model the chat can use: one that calls tools, from OpenRouter's list. */
export interface ChatModelOption {
  id: string
  name: string
  isFree: boolean
}

/** One saved chat, as the history beside the chat lists it. */
export interface ChatConversation {
  id: string
  /** The first thing the user asked, shortened. */
  title: string
  /** Milliseconds since the epoch, of the last message. */
  updatedAt: number
  messages: readonly ChatMessage[]
  /** The newest picture of each file, by the id of the tool call that made it. */
  previews?: Readonly<Record<string, string>>
  /** Whether the chat is kept on the account too; missing for chats saved before the choice. */
  isInAccount?: boolean
}
