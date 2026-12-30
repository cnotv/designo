import type { DesignDocument } from '@designo/core'
import { buildSample } from './sampleBuilder.ts'

/**
 * Builds the sample for constraints: a panel holding one layer for each way to hold on, to resize
 * the panel and watch them follow, or to change in the panel's constraint fields.
 * @returns The sample document.
 */
export const createConstraintDocument = (): DesignDocument =>
  buildSample(
    'file-5d1b7c93',
    'Sample: constraints',
    'Resize the panel, then change a constraint',
    [
      {
        id: 'panel',
        type: 'frame',
        properties: { name: 'Panel', x: 32, y: 90, width: 360, height: 220, fill: '#ffffff' }
      },
      {
        id: 'logo',
        type: 'rectangle',
        parentId: 'panel',
        properties: {
          name: 'Logo, left and top',
          x: 48,
          y: 106,
          width: 36,
          height: 36,
          fill: '#111111'
        }
      },
      {
        id: 'button',
        type: 'rectangle',
        parentId: 'panel',
        properties: {
          name: 'Button, right and top',
          x: 316,
          y: 108,
          width: 60,
          height: 32,
          cornerRadius: 6,
          fill: '#2563eb',
          constraintHorizontal: 'right'
        }
      },
      {
        id: 'dot',
        type: 'ellipse',
        parentId: 'panel',
        properties: {
          name: 'Dot, centre',
          x: 202,
          y: 190,
          width: 28,
          height: 28,
          fill: '#f97316',
          constraintHorizontal: 'center',
          constraintVertical: 'center'
        }
      },
      {
        id: 'bar',
        type: 'rectangle',
        parentId: 'panel',
        properties: {
          name: 'Bar, left and right, bottom',
          x: 48,
          y: 268,
          width: 328,
          height: 24,
          cornerRadius: 6,
          fill: '#10b981',
          constraintHorizontal: 'left-right',
          constraintVertical: 'bottom'
        }
      }
    ]
  )
