import { describe, expect, it } from 'vitest'
import { createDocument } from '@designo/core'
import {
  applyChatOperations,
  buildChatRequestBody,
  buildChatTranscript,
  readChatCompletion,
  readToolInput
} from './aiChat.ts'
import type { ChatMessage } from './aiChatTypes.ts'

describe('buildChatRequestBody', () => {
  it('starts with the system prompt and sends tool results with their call id', () => {
    const body = buildChatRequestBody('model-x', [
      { role: 'user', content: 'a poster' },
      {
        role: 'assistant',
        content: '',
        toolCalls: [{ id: 'call-1', name: 'create_file', argumentsJson: '{"name":"Poster"}' }]
      },
      { role: 'tool', toolCallId: 'call-1', content: '{"fileId":"f"}' }
    ])
    expect(body.model).toBe('model-x')
    expect(body.messages).toMatchObject([
      { role: 'system' },
      { role: 'user', content: 'a poster' },
      {
        role: 'assistant',
        tool_calls: [{ id: 'call-1', type: 'function', function: { name: 'create_file' } }]
      },
      { role: 'tool', tool_call_id: 'call-1' }
    ])
  })
})

describe('readChatCompletion', () => {
  it('reads text and tool calls', () => {
    const body = {
      choices: [
        {
          message: {
            content: null,
            tool_calls: [{ id: 'c', function: { name: 'create_file', arguments: '{}' } }]
          }
        }
      ]
    }
    expect(readChatCompletion(200, body)).toEqual({
      kind: 'reply',
      content: '',
      toolCalls: [{ id: 'c', name: 'create_file', argumentsJson: '{}' }]
    })
  })

  it("shows OpenRouter's own message, such as a rejected key", () => {
    expect(readChatCompletion(401, { error: { message: 'No auth credentials found' } })).toEqual({
      kind: 'error',
      message: 'No auth credentials found'
    })
  })

  it('names the status when the answer is not a completion', () => {
    expect(readChatCompletion(502, undefined)).toEqual({
      kind: 'error',
      message: 'OpenRouter answered with status 502.'
    })
  })
})

describe('readToolInput', () => {
  it('accepts a named file and a batch', () => {
    expect(readToolInput('create_file', '{"name":" Poster "}')).toEqual({
      ok: true,
      input: { name: 'create_file', fileName: 'Poster' }
    })
    expect(
      readToolInput('apply_operations', '{"fileId":"f","operations":[{"kind":"delete","id":"a"}]}')
    ).toMatchObject({ ok: true, input: { name: 'apply_operations', fileId: 'f' } })
  })

  it.each([
    ['create_file', 'not json'],
    ['create_file', '{"name":""}'],
    ['apply_operations', '{"fileId":"f","operations":[]}'],
    ['delete_everything', '{}']
  ])('refuses %s with %s', (name, text) => {
    expect(readToolInput(name, text).ok).toBe(false)
  })
})

describe('buildChatTranscript', () => {
  const create = { id: 'c1', name: 'create_file', argumentsJson: '{"name":"Poster"}' }
  const apply = {
    id: 'c2',
    name: 'apply_operations',
    argumentsJson:
      '{"fileId":"f","operations":[{"kind":"delete","id":"a"},{"kind":"delete","id":"b"}]}'
  }
  const conversation: readonly ChatMessage[] = [
    { role: 'user', content: 'a poster' },
    {
      role: 'assistant',
      content: 'I will make the file.',
      reasoning: 'A poster needs a frame.',
      toolCalls: [create]
    },
    { role: 'tool', toolCallId: 'c1', content: '{"fileId":"f","pageId":"p"}' },
    { role: 'assistant', content: '', toolCalls: [apply] },
    { role: 'tool', toolCallId: 'c2', content: 'Failed: Unknown node a' },
    { role: 'assistant', content: 'Done.', toolCalls: [] }
  ]

  it('folds results into steps and keeps the words of a working turn as thinking', () => {
    const transcript = buildChatTranscript(conversation, { c2: 'data:image/svg+xml,x' })
    expect(transcript).toEqual([
      { kind: 'user', text: 'a poster' },
      {
        kind: 'assistant',
        thinking: ['A poster needs a frame.', 'I will make the file.'],
        steps: [{ id: 'c1', label: 'Create the file "Poster"', status: 'done', fileId: 'f' }],
        answer: ''
      },
      {
        kind: 'assistant',
        thinking: [],
        steps: [
          {
            id: 'c2',
            label: 'Apply 2 operations',
            status: 'failed',
            previewUrl: 'data:image/svg+xml,x'
          }
        ],
        answer: ''
      },
      { kind: 'assistant', thinking: [], steps: [], answer: 'Done.' }
    ])
  })

  it('shows a step as running until its result arrives', () => {
    const [, working] = buildChatTranscript(conversation.slice(0, 2), {})
    expect(working).toMatchObject({ steps: [{ status: 'running' }] })
  })
})

describe('applyChatOperations', () => {
  const empty = createDocument('file-1', 'Poster', 'page-1')
  let counter = 0
  const generateId = (prefix: string): string => `${prefix}-${(counter += 1)}`

  it('applies a batch, giving ids to nodes that came without one', () => {
    const applied = applyChatOperations(
      empty,
      [
        {
          kind: 'create',
          id: 'hero',
          type: 'frame',
          parentId: 'page-1',
          properties: { width: 100 }
        },
        { kind: 'create', type: 'rectangle', parentId: 'hero' }
      ],
      generateId
    )
    expect(applied).toMatchObject({ ok: true, createdNodeIds: ['hero', 'rectangle-1'] })
    expect(applied.ok && applied.document.nodes.hero?.width).toBe(100)
  })

  it('refuses an operation the schema rejects, and one the document cannot take', () => {
    expect(applyChatOperations(empty, [{ kind: 'explode' }], generateId).ok).toBe(false)
    expect(
      applyChatOperations(empty, [{ kind: 'delete', id: 'missing' }], generateId)
    ).toMatchObject({ ok: false })
  })
})
