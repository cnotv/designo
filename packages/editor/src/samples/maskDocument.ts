import type { DesignDocument } from '@designo/core'
import { buildSample } from './sampleBuilder.ts'

/**
 * Builds the sample for masks: a gradient photo cut to a circle, and a bar cut to a rounded
 * rectangle, each with a mask to select, move or release from the layer menu.
 * @returns The sample document.
 */
export const createMaskDocument = (): DesignDocument =>
  buildSample('file-7e2b9d41', 'Sample: masks', 'Select a mask, move it or choose Release mask', [
    {
      id: 'photo',
      type: 'rectangle',
      properties: {
        name: 'Photo',
        x: 32,
        y: 100,
        width: 180,
        height: 110,
        gradient: {
          kind: 'linear',
          angle: 45,
          stops: [
            { offset: 0, color: '#f59e0b' },
            { offset: 1, color: '#ec4899' }
          ]
        },
        maskedBy: 'circle'
      }
    },
    {
      id: 'circle',
      type: 'ellipse',
      properties: { name: 'Circle', x: 72, y: 90, width: 130, height: 130, isMask: true }
    },
    {
      id: 'bar',
      type: 'rectangle',
      properties: {
        name: 'Bar',
        x: 252,
        y: 100,
        width: 180,
        height: 110,
        fill: '#3b82f6',
        maskedBy: 'pill'
      }
    },
    {
      id: 'pill',
      type: 'rectangle',
      properties: {
        name: 'Pill',
        x: 272,
        y: 130,
        width: 140,
        height: 50,
        cornerRadius: 25,
        rotation: -8,
        isMask: true
      }
    }
  ])
