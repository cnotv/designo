import type { DesignDocument } from '@designo/core'
import { buildSample } from './sampleBuilder.ts'

/**
 * Builds the sample for the Gap field: four boxes spaced unevenly, to select and give one gap.
 * @returns The sample document.
 */
export const createLayerGapDocument = (): DesignDocument =>
  buildSample('file-7e2f9b10', 'Sample: gap between layers', 'Select the boxes, type a Gap', [
    {
      id: 'one',
      type: 'rectangle',
      properties: { name: 'One', x: 32, y: 88, width: 60, height: 60, fill: '#3b82f6' }
    },
    {
      id: 'two',
      type: 'rectangle',
      properties: { name: 'Two', x: 110, y: 88, width: 80, height: 60, fill: '#f97316' }
    },
    {
      id: 'three',
      type: 'rectangle',
      properties: { name: 'Three', x: 260, y: 88, width: 50, height: 60, fill: '#10b981' }
    },
    {
      id: 'four',
      type: 'rectangle',
      properties: { name: 'Four', x: 330, y: 88, width: 70, height: 60, fill: '#8b5cf6' }
    }
  ])
