import {
  applyOperations,
  createDocument,
  type DesignDocument,
  type DesignOperation
} from '@designo/core'

/** How many spreads the sample has, each one a page of the PDF. */
export const BOOK_SAMPLE_PAGE_COUNT = 12

const PAGE_SIZE = 480
const MARGIN = 48
const PAGE_COLORS = ['#f5f1e3', '#dfe9d8', '#d5e4e1', '#f1e1bb', '#f0d5d0', '#d6dde9']
const BOARD_PAGE_ID = 'art-direction'

// Each spread is a design page of its own holding one frame, as the editor's Pages section lists
// them; coordinates are absolute on each page, so every spread sits at the origin.
const pageOperations = (index: number): DesignOperation[] => {
  const pageId = `page-${index + 1}`
  const id = `spread-${index + 1}`
  return [
    { kind: 'createPage', id: pageId, properties: { name: `Page ${index + 1}` } },
    {
      kind: 'create',
      id,
      type: 'frame',
      parentId: pageId,
      properties: {
        name: `Page ${index + 1}`,
        width: PAGE_SIZE,
        height: PAGE_SIZE,
        fill: PAGE_COLORS[index % PAGE_COLORS.length] ?? '#ffffff',
        pdfPage: index + 1
      }
    },
    {
      kind: 'create',
      id: `${id}-title`,
      type: 'text',
      parentId: id,
      properties: { x: MARGIN, y: MARGIN, text: `Page ${index + 1}`, fontSize: 34, fill: '#2b3a2f' }
    }
  ]
}

// Left out of the PDF on purpose: it has no pdfPage, as an art direction board would not.
const boardOperations = (): DesignOperation[] => [
  {
    kind: 'create',
    id: 'board',
    type: 'frame',
    parentId: BOARD_PAGE_ID,
    properties: {
      name: 'Art direction (not a page)',
      width: PAGE_SIZE * 2,
      height: PAGE_SIZE,
      fill: '#ffffff'
    }
  },
  {
    kind: 'create',
    id: 'board-title',
    type: 'text',
    parentId: 'board',
    properties: {
      x: MARGIN,
      y: MARGIN,
      text: 'Art direction: not in the PDF',
      fontSize: 28,
      fill: '#2b3a2f'
    }
  }
]

/**
 * Builds a picture book to try the PDF export with: a design page for each spread, holding one
 * frame numbered with `pdfPage` in reading order, after a first page with a board that is no page.
 * The export should have exactly BOOK_SAMPLE_PAGE_COUNT pages, each as large as its frame.
 * @returns The document.
 */
export const createBookSampleDocument = (): DesignDocument => {
  const result = applyOperations(createDocument('book-sample', 'Book sample', BOARD_PAGE_ID), [
    { kind: 'update', id: BOARD_PAGE_ID, patch: { name: 'Art direction' } },
    ...boardOperations(),
    ...Array.from({ length: BOOK_SAMPLE_PAGE_COUNT }, (_, index) => pageOperations(index)).flat()
  ])
  if (!result.ok) throw new Error(result.error)
  return result.document
}
