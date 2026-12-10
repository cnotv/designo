import { describe, expect, it } from 'vitest'
import {
  mergeChatHistories,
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

  it('reads anything that is not a history as empty', () => {
    expect(readChatHistory([conversation('a', 1)])).toHaveLength(1)
    expect(readChatHistory({ nope: true })).toEqual([])
    expect(readChatHistory([{ id: 'a' }])).toEqual([])
  })
})
