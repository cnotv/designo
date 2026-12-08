import {
  applyOperations,
  createDocument,
  type DesignDocument,
  type DesignOperation
} from '@designo/core'
import { earlierTagOperations } from './brandDocument.ts'

// Repeats of the button: a row of three and a grid of six, each one folded layer in Layers.
const repeatOperations = (): DesignOperation[] => [
  // A repeat: one layer holding three copies of the button, folded in Layers until opened.
  {
    kind: 'create',
    id: 'button-row',
    type: 'frame',
    parentId: 'page',
    properties: {
      name: 'Button repeat',
      x: 40,
      y: 120,
      fill: null,
      layoutGap: 16,
      widthSizing: 'hug',
      heightSizing: 'hug'
    }
  },
  {
    kind: 'update',
    id: 'button-row',
    patch: { repeatOf: 'library-button', repeatCount: 3, repeatColumns: 3 }
  },
  // The same repeat as a grid: six copies in three columns.
  {
    kind: 'create',
    id: 'button-grid',
    type: 'frame',
    parentId: 'page',
    properties: {
      name: 'Button grid',
      x: 40,
      y: 200,
      fill: null,
      layoutGap: 16,
      widthSizing: 'hug',
      heightSizing: 'hug'
    }
  },
  {
    kind: 'update',
    id: 'button-grid',
    patch: { repeatOf: 'library-button', repeatCount: 6, repeatColumns: 3 }
  }
]

// A button designed on a component page, with one instance on the default page that keeps its own
// label. It sits right of the page frames, clear of everything else.
const componentLibraryOperations = (): DesignOperation[] => [
  { kind: 'createPage', id: 'buttons', properties: { name: 'Buttons', isComponentPage: true } },
  {
    kind: 'create',
    id: 'library-button',
    type: 'frame',
    parentId: 'buttons',
    properties: {
      name: 'Primary button',
      x: 80,
      y: 80,
      width: 160,
      height: 48,
      fill: '#2d6a4f',
      cornerRadius: 24
    }
  },
  {
    kind: 'create',
    id: 'library-button-label',
    type: 'text',
    parentId: 'library-button',
    properties: {
      name: 'Label',
      x: 104,
      y: 95,
      width: 112,
      height: 18,
      textWrap: true,
      textAlign: 'center',
      text: 'Button',
      fontSize: 14,
      fill: '#ffffff'
    }
  },
  { kind: 'update', id: 'library-button', patch: { isComponent: true } },
  {
    kind: 'createInstance',
    id: 'order-button',
    componentId: 'library-button',
    parentId: 'page',
    x: 40,
    y: 40
  },
  {
    kind: 'update',
    id: 'order-button:library-button-label',
    patch: { text: 'Order prints' }
  },
  ...repeatOperations(),
  // A component page holding only loose layers, so the section says how to make a component of them.
  { kind: 'createPage', id: 'drafts', properties: { name: 'Drafts', isComponentPage: true } },
  {
    kind: 'create',
    id: 'draft-badge',
    type: 'rectangle',
    parentId: 'drafts',
    properties: { x: 80, y: 80, width: 120, height: 40, fill: '#f4a261', cornerRadius: 8 }
  },
  {
    kind: 'create',
    id: 'draft-badge-label',
    type: 'text',
    parentId: 'drafts',
    properties: { x: 112, y: 92, text: 'Draft', fontSize: 14, fill: '#111111' }
  }
]

/**
 * Builds the components sample: a button on a component page with an instance and repeats of it, a page of loose layers, and a copy of the brand file's tag that has an update to accept.
 * @returns The sample document.
 */
export const createComponentsDocument = (): DesignDocument => {
  const base = applyOperations(createDocument('file-b6f2c801', 'Sample: components', 'page'), [
    { kind: 'update', id: 'page', patch: { name: 'Instances' } },
    ...componentLibraryOperations()
  ])
  if (!base.ok) throw new Error(base.error)
  const result = applyOperations(
    base.document,
    earlierTagOperations(base.document, { parentId: 'page', x: 240, y: 40 })
  )
  if (!result.ok) throw new Error(result.error)
  return result.document
}
