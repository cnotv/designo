import type { DesignDocument } from '@designo/core'
import { buildSample } from './sampleBuilder.ts'

/**
 * Builds the sample for Clip content: two frames, one cutting off its overflowing circle and one
 * letting it show, to switch either way.
 * @returns The sample document.
 */
export const createClipContentDocument = (): DesignDocument =>
  buildSample('file-4c8e2a71', 'Sample: clip content', 'Select a frame, toggle Clip content', [
    {
      id: 'clipped',
      type: 'frame',
      properties: { name: 'Clipped', x: 40, y: 100, width: 120, height: 90, fill: '#e5e7eb' }
    },
    {
      id: 'clipped-circle',
      type: 'ellipse',
      parentId: 'clipped',
      properties: { name: 'Circle', x: 110, y: 60, width: 80, height: 80, fill: '#3b82f6' }
    },
    {
      id: 'open',
      type: 'frame',
      properties: {
        name: 'Open',
        x: 260,
        y: 100,
        width: 120,
        height: 90,
        fill: '#e5e7eb',
        clipContent: false
      }
    },
    {
      id: 'open-circle',
      type: 'ellipse',
      parentId: 'open',
      properties: { name: 'Circle', x: 330, y: 60, width: 80, height: 80, fill: '#f97316' }
    }
  ])
