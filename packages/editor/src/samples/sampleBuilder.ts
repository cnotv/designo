import { applyOperations, createDocument, type DesignDocument } from '@designo/core'
import { createBackgroundOperation } from './background.ts'
import type { SampleLayer } from './builderTypes.ts'

/**
 * Builds a small feature sample: a grey page with a title that says what to try, and the layers to
 * try it on. Every feature's sample is this shape, so each module only lists its own layers.
 * @param fileId - The sample file's own id.
 * @param name - The sample's name.
 * @param title - What to try, written as the page's title.
 * @param layers - The layers to try the feature on.
 * @returns The sample document.
 */
export const buildSample = (
  fileId: string,
  name: string,
  title: string,
  layers: readonly SampleLayer[]
): DesignDocument => {
  const result = applyOperations(createDocument(fileId, name, 'page'), [
    createBackgroundOperation('page', '#f1f1f1'),
    {
      kind: 'create',
      id: 'title',
      type: 'text',
      parentId: 'page',
      properties: { x: 32, y: 32, text: title, fill: '#111111' }
    },
    ...layers.map(
      (layer) =>
        ({
          kind: 'create',
          id: layer.id,
          type: layer.type,
          parentId: layer.parentId ?? 'page',
          properties: layer.properties
        }) as const
    )
  ])
  if (!result.ok) throw new Error(result.error)
  return result.document
}
