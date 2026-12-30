import type { DesignDocument } from '@designo/core'
import { buildSample } from './sampleBuilder.ts'

/**
 * Builds the sample for several fills on one layer: a colour with a glow and a shine over it, and a
 * circle with a stroke that stays above its two fills.
 * @returns The sample document.
 */
export const createExtraFillsDocument = (): DesignDocument =>
  buildSample(
    'file-8a4e1c63',
    'Sample: more fills',
    'Select a layer and press the plus under More fills to lay another fill over it',
    [
      {
        id: 'card',
        type: 'rectangle',
        properties: {
          name: 'Card',
          x: 32,
          y: 80,
          width: 220,
          height: 140,
          cornerRadius: 16,
          fill: '#6366f1',
          extraFills: [
            {
              fill: null,
              gradient: {
                kind: 'radial',
                angle: 0,
                stops: [
                  { offset: 0, color: '#ec4899' },
                  { offset: 1, color: '#ec489900' }
                ]
              },
              opacity: 0.8
            },
            {
              fill: null,
              gradient: {
                kind: 'linear',
                angle: 90,
                stops: [
                  { offset: 0, color: '#ffffff' },
                  { offset: 1, color: '#ffffff00' }
                ]
              },
              opacity: 0.4
            }
          ]
        }
      },
      {
        id: 'disc',
        type: 'ellipse',
        properties: {
          name: 'Disc',
          x: 280,
          y: 100,
          width: 120,
          height: 120,
          fill: '#f59e0b',
          stroke: '#7c2d12',
          strokeWidth: 8,
          extraFills: [{ fill: '#ef4444', gradient: null, opacity: 0.5 }]
        }
      }
    ]
  )
