import { applyOperations, createDocument, type DesignDocument } from '@designo/core'
import { createBackgroundOperation } from './background.ts'

/**
 * Builds the sample for Copy as: a button with a radius, a shadow and a label, so the code a
 * developer copies from the layer menu has something worth reading.
 * @returns The sample document.
 */
export const createCopyAsDocument = (): DesignDocument => {
  const result = applyOperations(createDocument('file-2d8e7b51', 'Sample: copy as', 'page'), [
    createBackgroundOperation('page', '#f1f1f1'),
    {
      kind: 'create',
      id: 'title',
      type: 'text',
      parentId: 'page',
      properties: {
        x: 32,
        y: 32,
        text: 'Right-click the button: Copy as CSS, Vue or SVG',
        fill: '#111111'
      }
    },
    {
      kind: 'create',
      id: 'buy-now',
      type: 'frame',
      parentId: 'page',
      properties: {
        name: 'Buy now',
        x: 32,
        y: 88,
        width: 160,
        height: 48,
        cornerRadius: 8,
        fill: '#2d6a4f',
        shadow: { x: 0, y: 4, blur: 8, color: '#00000040' }
      }
    },
    {
      kind: 'create',
      id: 'buy-now-label',
      type: 'text',
      parentId: 'buy-now',
      properties: { x: 62, y: 102, text: 'Buy now', fill: '#ffffff' }
    }
  ])
  if (!result.ok) throw new Error(result.error)
  return result.document
}
