import {
  applyOperations,
  createDocument,
  createImportOperation,
  readLibraryComponent,
  type DesignDocument,
  type DesignOperation
} from '@designo/core'
import { createBackgroundOperation } from './background.ts'

const BRAND_FILE_ID = 'file-a7d4e2b9'

const tagOperations = (accent: string, label: string): DesignOperation[] => [
  { kind: 'setVariable', variable: { id: 'accent', name: 'Accent', kind: 'color', value: accent } },
  {
    kind: 'create',
    id: 'tag',
    type: 'frame',
    parentId: 'tags',
    properties: {
      name: 'Tag',
      x: 40,
      y: 40,
      width: 120,
      height: 48,
      cornerRadius: 8,
      fill: accent,
      bindings: { fill: 'accent' }
    }
  },
  {
    kind: 'create',
    id: 'tag-label',
    type: 'text',
    parentId: 'tag',
    properties: {
      name: 'Label',
      x: 52,
      y: 55,
      width: 96,
      height: 18,
      textWrap: true,
      textAlign: 'center',
      text: label,
      fontSize: 14,
      fill: '#ffffff'
    }
  },
  { kind: 'update', id: 'tag', patch: { isComponent: true } }
]

const buildBrandDocument = (accent: string, label: string): DesignDocument => {
  const result = applyOperations(createDocument(BRAND_FILE_ID, 'Sample: brand', 'page'), [
    createBackgroundOperation('page', '#f3e8fb'),
    {
      kind: 'create',
      id: 'brand-title',
      type: 'text',
      parentId: 'page',
      properties: {
        x: 40,
        y: 40,
        text: 'Brand library: the Tags page holds the tag',
        fontSize: 18,
        fill: '#111111'
      }
    },
    { kind: 'createPage', id: 'tags', properties: { name: 'Tags', isComponentPage: true } },
    createBackgroundOperation('tags', '#f3e8fb'),
    ...tagOperations(accent, label),
    { kind: 'setSharedLibrary', shared: true }
  ])
  if (!result.ok) throw new Error(result.error)
  return result.document
}

/**
 * Builds the sample library file, whose tag the palette sample copies.
 * @returns The sample document.
 */
export const createBrandDocument = (): DesignDocument => buildBrandDocument('#9d4edd', 'New in')

/**
 * Copies the tag into a file as it was before the brand file last changed, so the demo opens with
 * an update to accept, and places one instance of it.
 * @param document - The file to copy into.
 * @param placement - Where the instance goes.
 * @returns The operations, in order.
 */
export const earlierTagOperations = (
  document: DesignDocument,
  placement: { parentId: string; x: number; y: number }
): DesignOperation[] => {
  const component = readLibraryComponent(buildBrandDocument('#e76f51', 'Sale'), {
    fileId: BRAND_FILE_ID,
    componentId: 'tag'
  })
  if (!component) throw new Error('The sample brand file has no tag')
  return [
    createImportOperation(document, component, 'brand-library'),
    { kind: 'createInstance', id: 'brand-tag', componentId: component.componentId, ...placement }
  ]
}
