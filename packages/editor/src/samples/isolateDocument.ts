import { applyOperations, createDocument, type DesignDocument } from '@designo/core'
import { createBackgroundOperation } from './background.ts'

/**
 * Builds the sample for isolating a layer: a circle that overlaps a card and a photo block, so
 * isolating the circle makes the overlap easy to see.
 * @returns The sample document.
 */
export const createIsolateDocument = (): DesignDocument => {
  const result = applyOperations(createDocument('file-d94c0a16', 'Sample: isolate', 'page'), [
    createBackgroundOperation('page', '#f1f1f1'),
    {
      kind: 'create',
      id: 'title',
      type: 'text',
      parentId: 'page',
      properties: {
        x: 32,
        y: 32,
        text: 'Right-click the circle and choose Isolate',
        fill: '#111111'
      }
    },
    {
      kind: 'create',
      id: 'backdrop',
      type: 'rectangle',
      parentId: 'page',
      properties: {
        name: 'Background',
        x: 32,
        y: 80,
        width: 300,
        height: 140,
        cornerRadius: 8,
        fill: '#d9d9d9'
      }
    },
    {
      kind: 'create',
      id: 'photo',
      type: 'rectangle',
      parentId: 'page',
      properties: {
        name: 'Photo',
        x: 190,
        y: 110,
        width: 120,
        height: 80,
        cornerRadius: 8,
        fill: '#a7c4b5'
      }
    },
    {
      kind: 'create',
      id: 'circle',
      type: 'ellipse',
      parentId: 'page',
      properties: { name: 'Circle', x: 60, y: 100, width: 110, height: 110, fill: '#2d6a4f' }
    }
  ])
  if (!result.ok) throw new Error(result.error)
  return result.document
}
