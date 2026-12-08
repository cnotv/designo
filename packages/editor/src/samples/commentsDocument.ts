import {
  applyOperations,
  createDocument,
  type DesignDocument,
  type DesignOperation
} from '@designo/core'

// Two open comments and a resolved one, so the pins and the Comments panel show in the demo.
const commentOperations = (): DesignOperation[] => [
  {
    kind: 'setComment',
    comment: {
      id: 'comment-title',
      nodeId: 'comment-title-text',
      x: 0,
      y: -8,
      text: 'Could the title use the display weight?',
      author: 'Ada',
      createdAt: '2026-11-20T09:00:00.000Z',
      resolved: false
    }
  },
  {
    kind: 'setComment',
    comment: {
      id: 'comment-star',
      nodeId: 'comment-box',
      x: 0,
      y: 0,
      text: 'The star reads well at this size.',
      author: 'Agent',
      createdAt: '2026-11-20T09:05:00.000Z',
      resolved: false
    }
  },
  {
    kind: 'setComment',
    comment: {
      id: 'comment-resolved',
      nodeId: null,
      x: 20,
      y: 20,
      text: 'Swatches are now bound to the palette.',
      author: 'Ada',
      createdAt: '2026-11-20T08:00:00.000Z',
      resolved: true
    }
  }
]

const nodeOperations = (): DesignOperation[] => [
  {
    kind: 'create',
    id: 'comment-title-text',
    type: 'text',
    parentId: 'page',
    properties: { x: 40, y: 40, text: 'Forest palette', fontSize: 24, fill: '#111111' }
  },
  {
    kind: 'create',
    id: 'comment-box',
    type: 'rectangle',
    parentId: 'page',
    properties: { x: 40, y: 100, width: 120, height: 80, fill: '#52b788', cornerRadius: 12 }
  }
]

/**
 * Builds the comments sample: two open pins on a heading and a box, and a resolved one on the page.
 * @returns The sample document.
 */
export const createCommentsDocument = (): DesignDocument => {
  const result = applyOperations(createDocument('file-2c9e7b64', 'Sample: comments', 'page'), [
    ...nodeOperations(),
    ...commentOperations()
  ])
  if (!result.ok) throw new Error(result.error)
  return result.document
}
