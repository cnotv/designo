import { applyOperations, createDocument, type DesignDocument } from '@designo/core'
import { createBackgroundOperation } from './background.ts'

const PAGES = [
  { id: 'cover', name: 'Cover', fill: '#2d6a4f' },
  { id: 'poster', name: 'Poster', fill: '#40916c' },
  { id: 'back', name: 'Back', fill: '#1b4332' }
]

const pageOperations = ({ id, fill }: (typeof PAGES)[number]) => [
  createBackgroundOperation(id, '#ffffff'),
  {
    kind: 'create' as const,
    id: `${id}-card`,
    type: 'rectangle' as const,
    parentId: id,
    properties: { name: 'Card', x: 40, y: 40, width: 240, height: 160, cornerRadius: 8, fill }
  }
]

/**
 * Builds the sample for page navigation: three pages, so the pager in the corner of the canvas
 * has a previous and a next page to go to, and Page Up and Page Down step through them.
 * @returns The sample document.
 */
export const createPageStepDocument = (): DesignDocument => {
  const [first, ...others] = PAGES
  if (!first) throw new Error('No pages')
  const result = applyOperations(
    createDocument('file-7c3e1a58', 'Sample: page navigation', first.id),
    [
      { kind: 'update', id: first.id, patch: { name: first.name } },
      ...pageOperations(first),
      ...others.flatMap((page) => [
        { kind: 'createPage' as const, id: page.id, properties: { name: page.name } },
        ...pageOperations(page)
      ])
    ]
  )
  if (!result.ok) throw new Error(result.error)
  return result.document
}
