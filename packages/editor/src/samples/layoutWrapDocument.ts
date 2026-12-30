import type { DesignDocument } from '@designo/core'
import { buildSample } from './sampleBuilder.ts'

/**
 * Builds the sample for wrapping auto layout: a row of tags that wraps to a new line, with a
 * different padding on each side, to resize, to turn Wrap off or to pad differently.
 * @returns The sample document.
 */
export const createLayoutWrapDocument = (): DesignDocument =>
  buildSample('file-8a3d5e17', 'Sample: wrapping layout', 'Resize the frame, or turn Wrap off', [
    {
      id: 'tags',
      type: 'frame',
      properties: {
        name: 'Tags',
        x: 32,
        y: 90,
        width: 300,
        height: 100,
        fill: '#ffffff',
        layoutMode: 'horizontal',
        layoutWrap: true,
        layoutGap: 8,
        layoutPaddings: [8, 16, 8, 8],
        heightSizing: 'hug'
      }
    },
    {
      id: 'chip-0',
      type: 'rectangle',
      parentId: 'tags',
      properties: { name: 'Design', width: 84, height: 32, cornerRadius: 16, fill: '#dbeafe' }
    },
    {
      id: 'chip-1',
      type: 'rectangle',
      parentId: 'tags',
      properties: { name: 'Mobile', width: 84, height: 32, cornerRadius: 16, fill: '#dbeafe' }
    },
    {
      id: 'chip-2',
      type: 'rectangle',
      parentId: 'tags',
      properties: { name: 'Icons', width: 72, height: 32, cornerRadius: 16, fill: '#dbeafe' }
    },
    {
      id: 'chip-3',
      type: 'rectangle',
      parentId: 'tags',
      properties: { name: 'Docs', width: 64, height: 32, cornerRadius: 16, fill: '#dbeafe' }
    },
    {
      id: 'chip-4',
      type: 'rectangle',
      parentId: 'tags',
      properties: { name: 'Components', width: 116, height: 32, cornerRadius: 16, fill: '#dbeafe' }
    },
    {
      id: 'chip-5',
      type: 'rectangle',
      parentId: 'tags',
      properties: { name: 'Prototypes', width: 108, height: 32, cornerRadius: 16, fill: '#dbeafe' }
    }
  ])
