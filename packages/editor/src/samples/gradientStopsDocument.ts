import type { DesignDocument } from '@designo/core'
import { buildSample } from './sampleBuilder.ts'

/**
 * Builds the sample for gradient stops: a banner with five stops, a radial glow with four, and a
 * two stop bar to click, drag and remove stops on.
 * @returns The sample document.
 */
export const createGradientStopsDocument = (): DesignDocument =>
  buildSample(
    'file-5d2c8e07',
    'Sample: gradient stops',
    'Select a layer, click its gradient bar to add a stop and drag a handle to move it',
    [
      {
        id: 'banner',
        type: 'rectangle',
        properties: {
          name: 'Banner',
          x: 32,
          y: 80,
          width: 300,
          height: 90,
          cornerRadius: 12,
          gradient: {
            kind: 'linear',
            angle: 0,
            stops: [
              { offset: 0, color: '#f59e0b' },
              { offset: 0.25, color: '#ec4899' },
              { offset: 0.5, color: '#8b5cf6' },
              { offset: 0.75, color: '#38bdf8' },
              { offset: 1, color: '#22c55e' }
            ]
          }
        }
      },
      {
        id: 'glow',
        type: 'ellipse',
        properties: {
          name: 'Glow',
          x: 32,
          y: 190,
          width: 140,
          height: 140,
          gradient: {
            kind: 'radial',
            angle: 0,
            stops: [
              { offset: 0, color: '#ffffff' },
              { offset: 0.3, color: '#fde047' },
              { offset: 0.7, color: '#f97316' },
              { offset: 1, color: '#f9731600' }
            ]
          }
        }
      },
      {
        id: 'bar',
        type: 'rectangle',
        properties: {
          name: 'Two stops',
          x: 192,
          y: 220,
          width: 140,
          height: 80,
          cornerRadius: 12,
          gradient: {
            kind: 'linear',
            angle: 90,
            stops: [
              { offset: 0, color: '#3b82f6' },
              { offset: 1, color: '#1e3a8a' }
            ]
          }
        }
      }
    ]
  )
