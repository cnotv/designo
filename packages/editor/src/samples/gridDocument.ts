import { applyOperations, createDocument, type DesignDocument } from '@designo/core'
import { createBackgroundOperation } from './background.ts'

const CELL = 48

const card = (id: string, name: string, column: number, row: number, span: number) => ({
  kind: 'create' as const,
  id,
  type: 'rectangle' as const,
  parentId: 'page',
  properties: {
    name,
    x: column * CELL,
    y: row * CELL,
    width: span * CELL,
    height: CELL * 2,
    cornerRadius: 8,
    fill: '#2d6a4f'
  }
})

/**
 * Builds the sample for the canvas grid: cards laid out on 48px cells, so turning the grid on in
 * the view menu shows their edges on its lines.
 * @returns The sample document.
 */
export const createGridDocument = (): DesignDocument => {
  const result = applyOperations(createDocument('file-0c9d52e7', 'Sample: grid', 'page'), [
    createBackgroundOperation('page', '#ffffff'),
    {
      kind: 'create',
      id: 'title',
      type: 'text',
      parentId: 'page',
      properties: {
        x: 48,
        y: 24,
        text: 'View menu, Grid: the cards sit on 48 px cells',
        fill: '#111111'
      }
    },
    card('card-wide', 'Wide card', 1, 2, 3),
    card('card-narrow', 'Narrow card', 5, 2, 2),
    card('card-low', 'Low card', 2, 5, 3)
  ])
  if (!result.ok) throw new Error(result.error)
  return result.document
}
