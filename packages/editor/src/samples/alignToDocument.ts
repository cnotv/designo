import { applyOperations, createDocument, type DesignDocument } from '@designo/core'
import { createBackgroundOperation } from './background.ts'

/**
 * Builds the sample for choosing what align is relative to: two cards inside a frame, so the same
 * Align left either lines them up with the frame's edge or with each other.
 * @returns The sample document.
 */
export const createAlignToDocument = (): DesignDocument => {
  const result = applyOperations(createDocument('file-e5b68a03', 'Sample: align to', 'page'), [
    createBackgroundOperation('page', '#f1f1f1'),
    {
      kind: 'create',
      id: 'title',
      type: 'text',
      parentId: 'page',
      properties: { x: 32, y: 32, text: 'Select both cards, then switch Align to', fill: '#111111' }
    },
    {
      kind: 'create',
      id: 'room',
      type: 'frame',
      parentId: 'page',
      properties: {
        name: 'Room',
        x: 32,
        y: 80,
        width: 320,
        height: 200,
        cornerRadius: 8,
        fill: '#ffffff'
      }
    },
    {
      kind: 'create',
      id: 'card-small',
      type: 'rectangle',
      parentId: 'room',
      properties: {
        name: 'Small card',
        x: 60,
        y: 110,
        width: 80,
        height: 50,
        cornerRadius: 6,
        fill: '#74b49b'
      }
    },
    {
      kind: 'create',
      id: 'card-large',
      type: 'rectangle',
      parentId: 'room',
      properties: {
        name: 'Large card',
        x: 180,
        y: 190,
        width: 120,
        height: 60,
        cornerRadius: 6,
        fill: '#2d6a4f'
      }
    }
  ])
  if (!result.ok) throw new Error(result.error)
  return result.document
}
