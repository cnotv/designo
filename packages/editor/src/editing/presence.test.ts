import { applyOperations, createDocument, type DesignDocument } from '@designo/core'
import { describe, expect, it } from 'vitest'
import { createCommentsDocument } from '../samples/commentsDocument.ts'
import { getCommentPins, guestName, toRemoteMarks } from './presence.ts'

const documentWithBox = (): DesignDocument => {
  const result = applyOperations(createDocument('doc', 'Doc', 'page'), [
    {
      kind: 'create',
      id: 'box',
      type: 'rectangle',
      parentId: 'page',
      properties: { x: 100, y: 50, width: 80, height: 40 }
    }
  ])
  if (!result.ok) throw new Error(result.error)
  return result.document
}

describe('presence and comments in the editor', () => {
  it('keeps only the remote selection that is on the shown page', () => {
    const marks = toRemoteMarks(
      [
        {
          clientId: 3,
          user: { name: 'Ada', color: '#0090ff', kind: 'person' },
          selection: ['box', 'elsewhere'],
          cursor: { x: 1, y: 2 }
        }
      ],
      documentWithBox()
    )
    expect(marks).toEqual([
      { clientId: 3, name: 'Ada', color: '#0090ff', selection: ['box'], cursor: { x: 1, y: 2 } }
    ])
  })

  it('shows the two open comments of the comments sample as pins', () => {
    const pins = getCommentPins(createCommentsDocument(), { offsetX: 0, offsetY: 0, scale: 1 })
    expect(pins.map((pin) => pin.comment.id)).toEqual(['comment-title', 'comment-star'])
  })

  it('names a guest the same way for the same seed', () => {
    expect(guestName(9)).toBe(guestName(9))
    expect(guestName(9)).toMatch(/^Guest \w+$/)
  })
})
