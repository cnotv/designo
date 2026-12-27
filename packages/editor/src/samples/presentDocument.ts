import { applyOperations, createDocument, type DesignDocument } from '@designo/core'
import { createBackgroundOperation } from './background.ts'

const slide = (id: string, name: string, x: number, fill: string, text: string) => [
  {
    kind: 'create' as const,
    id,
    type: 'frame' as const,
    parentId: 'page',
    properties: { name, x, y: 80, width: 240, height: 140, cornerRadius: 8, fill }
  },
  {
    kind: 'create' as const,
    id: `${id}-text`,
    type: 'text' as const,
    parentId: id,
    properties: { x: x + 24, y: 130, text, fill: '#ffffff' }
  }
]

/**
 * Builds the sample for present mode: three slides side by side, so Present in the zoom menu
 * shows them one at a time and the arrows step through.
 * @returns The sample document.
 */
export const createPresentDocument = (): DesignDocument => {
  const result = applyOperations(createDocument('file-4b8e2a91', 'Sample: present', 'page'), [
    createBackgroundOperation('page', '#ffffff'),
    {
      kind: 'create',
      id: 'title',
      type: 'text',
      parentId: 'page',
      properties: {
        x: 24,
        y: 24,
        text: 'Zoom menu, Present: the three slides show one at a time',
        fill: '#111111'
      }
    },
    ...slide('slide-one', 'Slide one', 24, '#2d6a4f', 'First slide'),
    ...slide('slide-two', 'Slide two', 288, '#40916c', 'Second slide'),
    ...slide('slide-three', 'Slide three', 552, '#1b4332', 'Third slide')
  ])
  if (!result.ok) throw new Error(result.error)
  return result.document
}
