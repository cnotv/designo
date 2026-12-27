import type { DesignDocument } from '@designo/core'
import { buildSample } from './sampleBuilder.ts'

/**
 * Builds the sample for snapping: a row of boxes with their tops a few units apart, so a drag has an
 * edge to be pulled to, and the zoom menu's Snap to layers can be ticked off to feel the difference.
 * @returns The sample document.
 */
export const createSnappingDocument = (): DesignDocument =>
  buildSample(
    'file-91e4b7c3',
    'Sample: snapping',
    'Drag a box near another, then untick Snap to layers',
    [
      {
        id: 'anchor',
        type: 'rectangle',
        properties: {
          name: 'Anchor',
          x: 32,
          y: 96,
          width: 120,
          height: 80,
          cornerRadius: 8,
          fill: '#2d6a4f'
        }
      },
      {
        id: 'mover',
        type: 'rectangle',
        properties: {
          name: 'Mover',
          x: 200,
          y: 103,
          width: 120,
          height: 80,
          cornerRadius: 8,
          fill: '#52b788'
        }
      },
      {
        id: 'tall',
        type: 'rectangle',
        properties: {
          name: 'Tall',
          x: 360,
          y: 96,
          width: 80,
          height: 140,
          cornerRadius: 8,
          fill: '#f4a261'
        }
      }
    ]
  )
