import { applyOperations, createDocument, type DesignDocument } from '@designo/core'
import { createBackgroundOperation } from './background.ts'

const frame = (id: string, name: string, x: number, width: number, fill: string) => ({
  kind: 'create' as const,
  id,
  type: 'frame' as const,
  parentId: 'page',
  properties: { name, x, y: 80, width, height: 120, cornerRadius: 8, fill }
})

/**
 * Builds the sample for exporting every frame: three frames with two of the same name, so the
 * Export section's ZIP button offers three files and numbers the repeated one.
 * @returns The sample document.
 */
export const createFramesDocument = (): DesignDocument => {
  const result = applyOperations(createDocument('file-7a1d3c58', 'Sample: frames', 'page'), [
    createBackgroundOperation('page', '#ffffff'),
    {
      kind: 'create',
      id: 'title',
      type: 'text',
      parentId: 'page',
      properties: {
        x: 24,
        y: 24,
        text: 'Export, All frames: one ZIP with a file for each frame',
        fill: '#111111'
      }
    },
    frame('frame-banner', 'Banner', 24, 200, '#2d6a4f'),
    frame('frame-card', 'Card', 260, 120, '#40916c'),
    frame('frame-card-again', 'Card', 410, 120, '#74c69d')
  ])
  if (!result.ok) throw new Error(result.error)
  return result.document
}
