import { applyOperations, createDocument, type DesignDocument } from '@designo/core'
import { createBackgroundOperation } from './background.ts'

type Box = { x: number; y: number; width: number; height: number; fill?: string }

const box = (id: string, name: string, size: Box) => ({
  kind: 'create' as const,
  id,
  type: 'rectangle' as const,
  parentId: 'page',
  properties: { name, cornerRadius: 8, fill: '#2d6a4f', ...size }
})

/**
 * Builds the sample for measuring gaps: a card, a photo 100 px to its right, and a small tag
 * inside a panel, so Alt or Measure gaps shows a gap and the four margins of a nested layer.
 * @returns The sample document.
 */
export const createGapsDocument = (): DesignDocument => {
  const result = applyOperations(createDocument('file-b5c7d9e1', 'Sample: gaps', 'page'), [
    createBackgroundOperation('page', '#ffffff'),
    {
      kind: 'create',
      id: 'title',
      type: 'text',
      parentId: 'page',
      properties: {
        x: 24,
        y: 24,
        text: 'Select Card, hold Alt and point at Photo: the gap is 100',
        fill: '#111111'
      }
    },
    box('card', 'Card', { x: 40, y: 100, width: 160, height: 100 }),
    box('photo', 'Photo', { x: 300, y: 140, width: 160, height: 100 }),
    box('panel', 'Panel', { x: 40, y: 280, width: 420, height: 140 }),
    box('tag', 'Tag', { x: 80, y: 320, width: 120, height: 50, fill: '#74c69d' })
  ])
  if (!result.ok) throw new Error(result.error)
  return result.document
}
