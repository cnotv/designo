import { describe, expect, it } from 'vitest'
import {
  conversationOfFile,
  mergeChatHistories,
  newestPreviews,
  placeInAccount,
  readChatHistory,
  saveConversation,
  titleOfConversation
} from './aiChatHistory.ts'
import type { ChatConversation } from './aiChatTypes.ts'

const conversation = (id: string, updatedAt: number): ChatConversation => ({
  id,
  title: id,
  updatedAt,
  messages: [{ role: 'user', content: id }]
})

describe('chat history', () => {
  it('titles a conversation by its first question, shortened', () => {
    expect(titleOfConversation([{ role: 'user', content: '  a   CV\nplease ' }])).toBe(
      'a CV please'
    )
    expect(titleOfConversation([{ role: 'user', content: 'x'.repeat(80) }])).toBe(
      `${'x'.repeat(60)}…`
    )
    expect(titleOfConversation([])).toBe('New chat')
  })

  it('saves a conversation on top, replacing its earlier copy, and keeps fifty', () => {
    const history = [conversation('a', 2), conversation('b', 1)]
    expect(saveConversation(history, conversation('b', 3)).map((saved) => saved.id)).toEqual([
      'b',
      'a'
    ])
    const full = Array.from({ length: 50 }, (_, index) => conversation(`c${index}`, index))
    expect(saveConversation(full, conversation('new', 100))).toHaveLength(50)
  })

  it('merges two histories keeping the newest copy of each', () => {
    const merged = mergeChatHistories(
      [conversation('a', 5), conversation('b', 1)],
      [conversation('b', 4), conversation('c', 3)]
    )
    expect(merged.map((saved) => [saved.id, saved.updatedAt])).toEqual([
      ['a', 5],
      ['b', 4],
      ['c', 3]
    ])
  })

  it('places conversations in the account, all of them or only those without a place', () => {
    const history = [conversation('a', 2), { ...conversation('b', 1), isInAccount: false }]
    expect(placeInAccount(history, true).map((saved) => saved.isInAccount)).toEqual([true, true])
    expect(placeInAccount(history, true, true).map((saved) => saved.isInAccount)).toEqual([
      true,
      false
    ])
  })

  it('reads anything that is not a history as empty', () => {
    expect(readChatHistory([conversation('a', 1)])).toHaveLength(1)
    expect(readChatHistory({ nope: true })).toEqual([])
    expect(readChatHistory([{ id: 'a' }])).toEqual([])
  })
})

describe('newestPreviews', () => {
  it('keeps only the newest picture of each file', () => {
    const apply = (id: string, fileId: string) => ({
      id,
      name: 'apply_operations',
      argumentsJson: JSON.stringify({ fileId, operations: [{ kind: 'deleteNode', nodeId: 'n' }] })
    })
    const messages = [
      { role: 'user' as const, content: 'two posters' },
      {
        role: 'assistant' as const,
        content: '',
        toolCalls: [apply('call-1', 'file-a'), apply('call-2', 'file-a'), apply('call-3', 'file-b')]
      },
      { role: 'tool' as const, toolCallId: 'call-1', content: '{}' },
      { role: 'tool' as const, toolCallId: 'call-2', content: '{}' },
      { role: 'tool' as const, toolCallId: 'call-3', content: '{}' }
    ]
    expect(
      newestPreviews(messages, { 'call-1': 'old', 'call-2': 'new', 'call-3': 'other' })
    ).toEqual({ 'call-2': 'new', 'call-3': 'other' })
  })
})

describe('conversationOfFile', () => {
  it('finds the newest chat with a step on the file, and none for a file no chat touched', () => {
    const changing = (id: string, fileId: string): ChatConversation => ({
      ...conversation(id, 1),
      messages: [
        { role: 'user', content: id },
        {
          role: 'assistant',
          content: '',
          toolCalls: [
            {
              id: `${id}-call`,
              name: 'apply_operations',
              argumentsJson: JSON.stringify({
                fileId,
                operations: [{ kind: 'deleteNode', nodeId: 'n' }]
              })
            }
          ]
        },
        { role: 'tool', toolCallId: `${id}-call`, content: '{}' }
      ]
    })
    const history = [
      changing('newer', 'file-a'),
      changing('older', 'file-a'),
      changing('b', 'file-b')
    ]
    expect(conversationOfFile(history, 'file-a')?.id).toBe('newer')
    expect(conversationOfFile(history, 'file-b')?.id).toBe('b')
    expect(conversationOfFile(history, 'file-c')).toBeUndefined()
  })
})
