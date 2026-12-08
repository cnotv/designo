import {
  applyOperations,
  createDocument,
  type DesignDocument,
  type DesignOperation
} from '@designo/core'
import { createBackgroundOperation } from './background.ts'

// A page with a coloured band, a heading and three lines, so no sample page opens empty.
const notePageOperations = (
  id: string,
  name: string,
  bandColor: string,
  backgroundColor: string,
  lines: readonly string[]
): DesignOperation[] => [
  { kind: 'createPage', id, properties: { name } },
  createBackgroundOperation(id, backgroundColor),
  {
    kind: 'create',
    id: `${id}-band`,
    type: 'rectangle',
    parentId: id,
    properties: { x: 40, y: 40, width: 560, height: 12, fill: bandColor, cornerRadius: 6 }
  },
  {
    kind: 'create',
    id: `${id}-title`,
    type: 'text',
    parentId: id,
    properties: { x: 40, y: 72, text: name, fontSize: 28, fontWeight: 700, fill: '#111111' }
  },
  ...lines.map((text, index): DesignOperation => ({
    kind: 'create',
    id: `${id}-line-${index}`,
    type: 'text',
    parentId: id,
    properties: { x: 40, y: 124 + index * 32, text, fontSize: 16, fill: '#333333' }
  }))
]

// A second design page, so the view link has a page switcher and a page its address can name.
const sharedPageOperations = (): DesignOperation[] => [
  { kind: 'createPage', id: 'notes', properties: { name: 'Notes' } },
  createBackgroundOperation('notes', '#fff4d6'),
  {
    kind: 'create',
    id: 'notes-link',
    type: 'text',
    parentId: 'notes',
    properties: {
      x: 40,
      y: 40,
      text: '/?share=sample&page=notes opens the viewer here',
      fill: '#111111'
    }
  },
  // Enough long names that the viewer's page list overflows a phone and has to scroll.
  ...notePageOperations('art-direction', 'Art direction', '#2f6b3c', '#e4f1e6', [
    'Mood: deep forest, mist and warm lamplight.',
    'Light comes from low and to the left.',
    'Keep shapes soft and let colour carry the scene.'
  ]),
  ...notePageOperations('character-sheet', 'Character sheet', '#8a5a2b', '#f6ebdc', [
    'Name: Wren, a lantern keeper.',
    'Palette: moss green, bark brown, ember orange.',
    'Silhouette: round hood, long scarf, small boots.'
  ]),
  ...notePageOperations('printing', 'Printing notes', '#3d4f7a', '#e4e9f5', [
    'Print at A4 with 3 mm bleed.',
    'Export the PDF in CMYK for the print shop.',
    'Check the proof against the screen colours.'
  ])
]

/**
 * Builds the sample the view link opens: several design pages, enough that the viewer's page list has to scroll on a phone.
 * @returns The sample document.
 */
export const createViewLinkDocument = (): DesignDocument => {
  const result = applyOperations(createDocument('file-f40d9c57', 'Sample: view link', 'page'), [
    { kind: 'update', id: 'page', patch: { name: 'Overview' } },
    createBackgroundOperation('page', '#e8f5ee'),
    {
      kind: 'create',
      id: 'overview-title',
      type: 'text',
      parentId: 'page',
      properties: {
        x: 40,
        y: 40,
        text: 'View link sample',
        fontSize: 28,
        fontWeight: 700,
        fill: '#111111'
      }
    },
    {
      kind: 'create',
      id: 'overview-line',
      type: 'text',
      parentId: 'page',
      properties: {
        x: 40,
        y: 92,
        text: 'Switch page in the viewer: each page has its own ground.',
        fontSize: 16,
        fill: '#333333'
      }
    },
    ...sharedPageOperations()
  ])
  if (!result.ok) throw new Error(result.error)
  return result.document
}
