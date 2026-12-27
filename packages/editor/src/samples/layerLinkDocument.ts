import type { DesignDocument } from '@designo/core'
import { buildSample } from './sampleBuilder.ts'

/**
 * Builds the sample for links to a layer: a few layers to right-click, and choose Copy link to layer.
 * @returns The sample document.
 */
export const createLayerLinkDocument = (): DesignDocument =>
  buildSample('file-5d2c8e41', 'Sample: link to a layer', 'Right-click a box, Copy link to layer', [
    {
      id: 'first',
      type: 'rectangle',
      properties: { name: 'First box', x: 32, y: 88, width: 120, height: 90, fill: '#3b82f6' }
    },
    {
      id: 'second',
      type: 'rectangle',
      properties: { name: 'Second box', x: 176, y: 88, width: 120, height: 90, fill: '#f97316' }
    }
  ])
