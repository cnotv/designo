import type { DesignDocument } from '@designo/core'
import { buildSample } from './sampleBuilder.ts'

/**
 * Builds the sample for Add auto layout: three loose boxes to select and wrap in a layout frame.
 * @returns The sample document.
 */
export const createAddAutoLayoutDocument = (): DesignDocument =>
  buildSample('file-b6d03a58', 'Sample: add auto layout', 'Select the boxes, press Shift+A', [
    {
      id: 'one',
      type: 'rectangle',
      properties: { name: 'One', x: 32, y: 88, width: 80, height: 60, fill: '#3b82f6' }
    },
    {
      id: 'two',
      type: 'rectangle',
      properties: { name: 'Two', x: 140, y: 100, width: 80, height: 60, fill: '#f97316' }
    },
    {
      id: 'three',
      type: 'rectangle',
      properties: { name: 'Three', x: 250, y: 92, width: 80, height: 60, fill: '#10b981' }
    }
  ])
