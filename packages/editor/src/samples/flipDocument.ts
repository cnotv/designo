import { applyOperations, createDocument, type DesignDocument } from '@designo/core'
import { createBackgroundOperation } from './background.ts'

/**
 * Builds the sample for flipping layers: a wedge path, a group whose children sit on different
 * sides, and a card with a gradient, a shadow and a turn, each of which shows its mirror.
 * @returns The sample document.
 */
export const createFlipDocument = (): DesignDocument => {
  const result = applyOperations(createDocument('file-b3d71e20', 'Sample: flip', 'page'), [
    createBackgroundOperation('page', '#f1f1f1'),
    {
      kind: 'create',
      id: 'title',
      type: 'text',
      parentId: 'page',
      properties: {
        x: 32,
        y: 32,
        text: 'Select a layer, then Flip horizontal (Shift H)',
        fill: '#111111'
      }
    },
    {
      kind: 'create',
      id: 'wedge',
      type: 'path',
      parentId: 'page',
      properties: {
        name: 'Wedge',
        x: 32,
        y: 88,
        width: 120,
        height: 80,
        fill: '#2d6a4f',
        pathData: 'M0 0L120 0L0 80Z'
      }
    },
    {
      kind: 'create',
      id: 'pair',
      type: 'group',
      parentId: 'page',
      properties: { name: 'Pair', x: 200, y: 88, width: 160, height: 80 }
    },
    {
      kind: 'create',
      id: 'pair-small',
      type: 'rectangle',
      parentId: 'pair',
      properties: { name: 'Small', x: 200, y: 88, width: 50, height: 80, fill: '#f4a261' }
    },
    {
      kind: 'create',
      id: 'pair-wide',
      type: 'rectangle',
      parentId: 'pair',
      properties: { name: 'Wide', x: 280, y: 88, width: 80, height: 80, fill: '#264653' }
    },
    {
      kind: 'create',
      id: 'tilted-card',
      type: 'rectangle',
      parentId: 'page',
      properties: {
        name: 'Tilted card',
        x: 420,
        y: 88,
        width: 140,
        height: 80,
        rotation: 12,
        cornerRadius: 8,
        gradient: {
          kind: 'linear',
          angle: 20,
          stops: [
            { offset: 0, color: '#e76f51' },
            { offset: 1, color: '#f4a261' }
          ]
        },
        shadow: { x: 10, y: 8, blur: 8, color: '#00000055' }
      }
    }
  ])
  if (!result.ok) throw new Error(result.error)
  return result.document
}
