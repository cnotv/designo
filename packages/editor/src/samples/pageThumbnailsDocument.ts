import { applyOperations, createDocument, type DesignDocument } from '@designo/core'
import { createBackgroundOperation } from './background.ts'

const PAGES = [
  { id: 'colour', name: 'Colour', fill: '#74b49b' },
  { id: 'print', name: 'Print', fill: '#2d6a4f' },
  { id: 'export', name: 'Export', fill: '#d4a574' },
  { id: 'combine', name: 'Combine', fill: '#e07a5f' }
]

const pageOperations = ({ id, fill }: (typeof PAGES)[number]) => [
  createBackgroundOperation(id, '#ffffff'),
  {
    kind: 'create' as const,
    id: `${id}-swatch`,
    type: 'rectangle' as const,
    parentId: id,
    properties: { name: 'Swatch', x: 40, y: 40, width: 160, height: 100, cornerRadius: 8, fill }
  }
]

/**
 * Builds the sample for page pictures: four pages, each with one coloured box, so the Pages
 * panel's pictures button shows four different small pictures to drag into another order.
 * @returns The sample document.
 */
export const createPageThumbnailsDocument = (): DesignDocument => {
  const [first, ...others] = PAGES
  if (!first) throw new Error('No pages')
  const result = applyOperations(createDocument('file-4d8f2b60', 'Sample: pictures', first.id), [
    { kind: 'update', id: first.id, patch: { name: first.name } },
    ...pageOperations(first),
    ...others.flatMap((page) => [
      { kind: 'createPage' as const, id: page.id, properties: { name: page.name } },
      ...pageOperations(page)
    ])
  ])
  if (!result.ok) throw new Error(result.error)
  return result.document
}
