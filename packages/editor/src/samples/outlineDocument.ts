import { applyOperations, createDocument, type DesignDocument } from '@designo/core'
import { createBackgroundOperation } from './background.ts'

const card = (id: string, name: string, x: number, y: number, fill: string) => ({
  kind: 'create' as const,
  id,
  type: 'rectangle' as const,
  parentId: 'page',
  properties: {
    name,
    x,
    y,
    width: 160,
    height: 100,
    cornerRadius: 10,
    fill,
    shadow: { x: 0, y: 6, blur: 12, color: '#00000040' }
  }
})

/**
 * Builds the sample for the outline view: three cards of one colour that overlap, which merge into
 * one shape until Outline in the zoom menu draws each as a line.
 * @returns The sample document.
 */
export const createOutlineDocument = (): DesignDocument => {
  const result = applyOperations(createDocument('file-93a1d6b4', 'Sample: outline', 'page'), [
    createBackgroundOperation('page', '#f1f1f1'),
    {
      kind: 'create',
      id: 'title',
      type: 'text',
      parentId: 'page',
      properties: {
        x: 32,
        y: 32,
        text: 'Same colour, overlapping: try Outline in the zoom menu',
        fill: '#111111'
      }
    },
    card('card-back', 'Back card', 40, 90, '#2d6a4f'),
    card('card-middle', 'Middle card', 120, 140, '#2d6a4f'),
    card('card-front', 'Front card', 200, 190, '#2d6a4f')
  ])
  if (!result.ok) throw new Error(result.error)
  return result.document
}
