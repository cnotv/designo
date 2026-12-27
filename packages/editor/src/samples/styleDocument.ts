import { applyOperations, createDocument, type DesignDocument } from '@designo/core'
import { createBackgroundOperation } from './background.ts'

// A styled swatch and two plain ones: copy the style of the first, select the others and paste it.
/**
 * Builds the sample for copying one layer's style onto others.
 * @returns The sample document.
 */
export const createStyleDocument = (): DesignDocument => {
  const result = applyOperations(createDocument('file-8a5d3c47', 'Sample: copy style', 'page'), [
    createBackgroundOperation('page', '#f1f1f1'),
    {
      kind: 'create',
      id: 'title',
      type: 'text',
      parentId: 'page',
      properties: {
        x: 32,
        y: 32,
        text: 'Copy style from the green card, paste it onto the others',
        fill: '#111111'
      }
    },
    {
      kind: 'create',
      id: 'styled',
      type: 'rectangle',
      parentId: 'page',
      properties: {
        name: 'Styled card',
        x: 32,
        y: 88,
        width: 120,
        height: 80,
        fill: '#2d6a4f',
        stroke: '#081c15',
        strokeWidth: 3,
        cornerRadius: 16,
        opacity: 0.9,
        shadow: { x: 0, y: 6, blur: 12, color: '#00000055' }
      }
    },
    ...['plain-small', 'plain-wide'].map((id, position) => ({
      kind: 'create' as const,
      id,
      type: 'rectangle' as const,
      parentId: 'page',
      properties: {
        name: position === 0 ? 'Plain small' : 'Plain wide',
        x: 184 + position * 120,
        y: 88,
        width: position === 0 ? 80 : 160,
        height: 80,
        fill: '#d9d9d9'
      }
    }))
  ])
  if (!result.ok) throw new Error(result.error)
  return result.document
}
