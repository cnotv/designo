import type { DesignDocument } from '@designo/core'
import { buildSample } from './sampleBuilder.ts'

/**
 * Builds the sample for dragging with Alt held: a card to copy by dragging it with Alt pressed.
 * @returns The sample document.
 */
export const createAltDragDocument = (): DesignDocument =>
  buildSample('file-9c41b7d3', 'Sample: Alt-drag to copy', 'Hold Alt and drag the card', [
    {
      id: 'card',
      type: 'rectangle',
      properties: {
        name: 'Card',
        x: 32,
        y: 88,
        width: 120,
        height: 90,
        cornerRadius: 12,
        fill: '#8b5cf6'
      }
    }
  ])
