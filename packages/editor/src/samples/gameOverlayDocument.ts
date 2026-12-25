import { applyOperations, createDocument, type DesignDocument } from '@designo/core'
import { createBackgroundOperation } from './background.ts'

/**
 * Builds the sample for a game overlay: white text with a dark outline, a button with a hard
 * offset shadow, and a frame that casts a grey drop shadow like a drawing canvas. Select the text
 * and change its stroke to change the outline; the shadows are the Effects section of the button
 * and of the frame.
 * @returns The sample document.
 */
export const createGameOverlayDocument = (): DesignDocument => {
  const result = applyOperations(
    createDocument('file-5c1d8e47', 'Sample: game overlay', 'overlay'),
    [
      createBackgroundOperation('overlay', '#8a93b8'),
      {
        kind: 'create',
        id: 'overlay-button',
        type: 'rectangle',
        parentId: 'overlay',
        properties: {
          name: 'Button',
          x: 40,
          y: 120,
          width: 200,
          height: 56,
          cornerRadius: 20,
          fill: '#ffffff33',
          stroke: '#ffffff',
          strokeWidth: 3,
          shadow: { x: 3, y: 3, blur: 0, color: '#000000' }
        }
      },
      {
        kind: 'create',
        id: 'overlay-canvas',
        type: 'frame',
        parentId: 'overlay',
        properties: {
          name: 'Canvas',
          x: 320,
          y: 24,
          width: 296,
          height: 212,
          cornerRadius: 24,
          fill: '#ffffff',
          shadow: { x: 4, y: 5, blur: 0, color: '#00000066' }
        }
      },
      {
        kind: 'create',
        id: 'overlay-label',
        type: 'text',
        parentId: 'overlay',
        properties: {
          name: 'Button label',
          x: 88,
          y: 134,
          text: 'START',
          fontSize: 28,
          fill: '#ffffff',
          stroke: '#111111',
          strokeWidth: 4,
          shadow: { x: 3, y: 4, blur: 0, color: '#111111' }
        }
      },
      {
        kind: 'create',
        id: 'overlay-title',
        type: 'text',
        parentId: 'overlay',
        properties: {
          name: 'Title',
          x: 40,
          y: 40,
          text: 'ROUND 2 / 5',
          fontSize: 40,
          fontWeight: 700,
          fill: '#ffd700',
          stroke: '#111111',
          strokeWidth: 6,
          shadow: { x: 4, y: 5, blur: 0, color: '#111111' }
        }
      }
    ]
  )
  if (!result.ok) throw new Error(result.error)
  return result.document
}
