import type { DesignDocument } from '@designo/core'
import { buildSample } from './sampleBuilder.ts'

/**
 * Builds the sample for stepping with Tab: a frame with a layer inside it, and a lone box, to tab
 * through, and to pick the parent of.
 * @returns The sample document.
 */
export const createTabStepDocument = (): DesignDocument =>
  buildSample('file-2e7a54c9', 'Sample: Tab through layers', 'Press Tab, then Shift+Tab', [
    {
      id: 'card',
      type: 'frame',
      properties: { name: 'Card', x: 32, y: 88, width: 160, height: 110, fill: '#ffffff' }
    },
    {
      id: 'badge',
      type: 'ellipse',
      parentId: 'card',
      properties: { name: 'Badge', x: 48, y: 104, width: 40, height: 40, fill: '#ef4444' }
    },
    {
      id: 'lone',
      type: 'rectangle',
      properties: { name: 'Lone box', x: 220, y: 88, width: 100, height: 110, fill: '#3b82f6' }
    }
  ])
