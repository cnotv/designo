import type { DesignDocument } from '@designo/core'
import { buildSample } from './sampleBuilder.ts'

/**
 * Builds the sample for the Each corner switch: a card rounded on one corner, one on two, and one
 * with all four different, to select and change.
 * @returns The sample document.
 */
export const createCornerRadiiDocument = (): DesignDocument =>
  buildSample('file-5a3d7c82', 'Sample: each corner', 'Select a card, press Each corner', [
    {
      id: 'one-corner',
      type: 'rectangle',
      properties: {
        name: 'One corner',
        x: 32,
        y: 100,
        width: 100,
        height: 70,
        fill: '#3b82f6',
        cornerRadius: 0,
        cornerRadii: [0, 28, 0, 0]
      }
    },
    {
      id: 'two-corners',
      type: 'rectangle',
      properties: {
        name: 'Two corners',
        x: 152,
        y: 100,
        width: 100,
        height: 70,
        fill: '#f97316',
        cornerRadius: 0,
        cornerRadii: [20, 20, 0, 0]
      }
    },
    {
      id: 'four-corners',
      type: 'rectangle',
      properties: {
        name: 'Four corners',
        x: 272,
        y: 100,
        width: 100,
        height: 70,
        fill: '#10b981',
        cornerRadius: 0,
        cornerRadii: [4, 14, 24, 34]
      }
    }
  ])
