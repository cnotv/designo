import {
  applyOperations,
  createDocument,
  type DesignDocument,
  type DesignOperation
} from '@designo/core'

// One card, designed once on a component page and placed on both posters.
const cardComponentOperations = (): DesignOperation[] => [
  { kind: 'createPage', id: 'cards', properties: { name: 'Cards', isComponentPage: true } },
  {
    kind: 'create',
    id: 'card',
    type: 'frame',
    parentId: 'cards',
    properties: {
      name: 'Card',
      x: 40,
      y: 40,
      width: 300,
      height: 96,
      fill: '#ffffff',
      cornerRadius: 12,
      layoutMode: 'vertical',
      layoutGap: 8,
      layoutPadding: 16
    }
  },
  {
    kind: 'create',
    id: 'card-title',
    type: 'text',
    parentId: 'card',
    properties: {
      name: 'Title',
      text: 'Card title',
      fontSize: 18,
      fontWeight: 700,
      fill: '#1b2a41'
    }
  },
  {
    kind: 'create',
    id: 'card-body',
    type: 'text',
    parentId: 'card',
    properties: { name: 'Body', text: 'One component, placed on every poster.', fill: '#44506a' }
  },
  { kind: 'update', id: 'card', patch: { isComponent: true } }
]

// A poster is a design page holding one artboard; inside it, frames only lay out the cards.
const posterOperations = (
  pageId: string,
  name: string,
  pdfPage: number,
  cards: readonly string[]
): DesignOperation[] => [
  {
    kind: 'create',
    id: `${pageId}-artboard`,
    type: 'frame',
    parentId: pageId,
    properties: { name, x: 0, y: 0, width: 420, height: 595, fill: '#e8eef7', pdfPage }
  },
  {
    kind: 'create',
    id: `${pageId}-heading`,
    type: 'text',
    parentId: `${pageId}-artboard`,
    properties: { x: 40, y: 40, text: name, fontSize: 28, fontWeight: 700, fill: '#1b2a41' }
  },
  {
    kind: 'create',
    id: `${pageId}-note`,
    type: 'text',
    parentId: `${pageId}-artboard`,
    properties: {
      x: 40,
      y: 84,
      width: 340,
      textWrap: true,
      text: 'Each poster has its own page. Dropping one poster into the other is refused: an artboard cannot sit inside another.',
      fill: '#44506a'
    }
  },
  {
    kind: 'create',
    id: `${pageId}-column`,
    type: 'frame',
    parentId: `${pageId}-artboard`,
    properties: {
      name: 'Cards column',
      x: 40,
      y: 160,
      width: 340,
      fill: null,
      layoutMode: 'vertical',
      layoutGap: 16,
      heightSizing: 'hug'
    }
  },
  ...cards.flatMap((title, index): DesignOperation[] => [
    {
      kind: 'createInstance',
      id: `${pageId}-card-${index}`,
      componentId: 'card',
      parentId: `${pageId}-column`
    },
    { kind: 'update', id: `${pageId}-card-${index}:card-title`, patch: { text: title } }
  ])
]

/**
 * Builds the sample file for artboards: two posters, each an artboard on its own design page,
 * sharing a card component from the Cards component page.
 * @returns The sample document.
 */
export const createArtboardsDocument = (): DesignDocument => {
  const result = applyOperations(createDocument('file-9c3e5a71', 'Sample: artboards', 'front'), [
    { kind: 'update', id: 'front', patch: { name: 'Poster front' } },
    ...cardComponentOperations(),
    ...posterOperations('front', 'Poster front', 1, ['Capture', 'Plan']),
    { kind: 'createPage', id: 'back', properties: { name: 'Poster back' } },
    ...posterOperations('back', 'Poster back', 2, ['Build', 'Review', 'Ship'])
  ])
  if (!result.ok) throw new Error(result.error)
  return result.document
}
