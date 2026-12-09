import { describe, expect, it } from 'vitest'
import { buildChatRequestBody, readChatCompletion, readToolInput } from './aiChat.ts'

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
