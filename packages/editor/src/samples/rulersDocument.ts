import { applyOperations, createDocument, type DesignDocument } from '@designo/core'
import { createBackgroundOperation } from './background.ts'

/**
 * Builds the sample for rulers and guides: a frame and a card a little off its left edge, so
 * turning Rulers on and dragging a guide to x 100 shows the card snapping to it.
 * @returns The sample document.
 */
export const createRulersDocument = (): DesignDocument => {
  const result = applyOperations(createDocument('file-6e0d4f27', 'Sample: rulers', 'page'), [
    createBackgroundOperation('page', '#ffffff'),
    {
      kind: 'create',
      id: 'title',
      type: 'text',
      parentId: 'page',
      properties: {
        x: 24,
        y: 24,
        text: 'Zoom menu, Rulers: drag from a ruler to add a guide, then drag the card to it',
        fill: '#111111'
      }
    },
    {
      kind: 'create',
      id: 'card',
      type: 'rectangle',
      parentId: 'page',
      properties: {
        name: 'Card',
        x: 112,
        y: 120,
        width: 160,
        height: 100,
        cornerRadius: 8,
        fill: '#2d6a4f'
      }
    },
    {
      kind: 'create',
      id: 'photo',
      type: 'rectangle',
      parentId: 'page',
      properties: {
        name: 'Photo',
        x: 340,
        y: 180,
        width: 160,
        height: 100,
        cornerRadius: 8,
        fill: '#74c69d'
      }
    }
  ])
  if (!result.ok) throw new Error(result.error)
  return result.document
}
