import { applyOperations, createDocument, type DesignDocument } from '@designo/core'
import { createBackgroundOperation } from './background.ts'

/**
 * Builds the sample for locking a layer's proportions: a wide card and a square, to resize by
 * typing a width or a height with Lock proportions on and off.
 * @returns The sample document.
 */
export const createRatioDocument = (): DesignDocument => {
  const result = applyOperations(
    createDocument('file-5c2e8b90', 'Sample: lock proportions', 'page'),
    [
      createBackgroundOperation('page', '#f1f1f1'),
      {
        kind: 'create',
        id: 'title',
        type: 'text',
        parentId: 'page',
        properties: { x: 32, y: 32, text: 'Lock proportions, then type a width', fill: '#111111' }
      },
      {
        kind: 'create',
        id: 'wide-card',
        type: 'rectangle',
        parentId: 'page',
        properties: {
          name: 'Wide card',
          x: 32,
          y: 88,
          width: 200,
          height: 100,
          cornerRadius: 8,
          fill: '#2d6a4f'
        }
      },
      {
        kind: 'create',
        id: 'square',
        type: 'rectangle',
        parentId: 'page',
        properties: {
          name: 'Square',
          x: 280,
          y: 88,
          width: 100,
          height: 100,
          cornerRadius: 8,
          fill: '#f4a261'
        }
      }
    ]
  )
  if (!result.ok) throw new Error(result.error)
  return result.document
}
