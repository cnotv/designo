import { applyOperations, createDocument, type DesignDocument } from '@designo/core'
import { createBackgroundOperation } from './background.ts'

/**
 * Builds the sample for the search palette: a few named layers, one of them turned, so typing rot
 * in the palette finds the Rotate entries, the page and the layer together.
 * @returns The sample document.
 */
export const createSearchDocument = (): DesignDocument => {
  const result = applyOperations(createDocument('file-8c3a5e17', 'Sample: search', 'page'), [
    createBackgroundOperation('page', '#ffffff'),
    {
      kind: 'create',
      id: 'title',
      type: 'text',
      parentId: 'page',
      properties: {
        x: 24,
        y: 24,
        text: 'Search, Ctrl K: type rot, or the name of a layer',
        fill: '#111111'
      }
    },
    {
      kind: 'create',
      id: 'rotated-label',
      type: 'rectangle',
      parentId: 'page',
      properties: {
        name: 'Rotated label',
        x: 80,
        y: 120,
        width: 160,
        height: 60,
        rotation: 12,
        cornerRadius: 8,
        fill: '#2d6a4f'
      }
    },
    {
      kind: 'create',
      id: 'plain-label',
      type: 'rectangle',
      parentId: 'page',
      properties: {
        name: 'Plain label',
        x: 300,
        y: 120,
        width: 160,
        height: 60,
        cornerRadius: 8,
        fill: '#74c69d'
      }
    }
  ])
  if (!result.ok) throw new Error(result.error)
  return result.document
}
