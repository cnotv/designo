import type { DesignDocument } from '@designo/core'
import { buildSample } from './sampleBuilder.ts'

/**
 * Builds the sample for a fill's own opacity: a dark box with a stroke, half over a blue circle, to
 * lower its Fill opacity and see the stroke stay solid.
 * @returns The sample document.
 */
export const createFillOpacityDocument = (): DesignDocument =>
  buildSample('file-3ba96d12', 'Sample: fill opacity', 'Lower the Fill opacity of the dark box', [
    {
      id: 'circle',
      type: 'ellipse',
      properties: { name: 'Circle', x: 32, y: 88, width: 150, height: 150, fill: '#3b82f6' }
    },
    {
      id: 'box',
      type: 'rectangle',
      properties: {
        name: 'Box',
        x: 110,
        y: 148,
        width: 120,
        height: 100,
        cornerRadius: 12,
        fill: '#17171766',
        stroke: '#171717',
        strokeWidth: 2
      }
    }
  ])
