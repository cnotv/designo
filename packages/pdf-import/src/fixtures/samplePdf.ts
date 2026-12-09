import { applyOperations, createDocument } from '@designo/core'
import type { DesignOperation } from '@designo/core'
import { exportDocumentToPdf } from '@designo/exporter/pdf'
import { createTextEngine, loadTextLayout, toTextLayoutRequest } from '@designo/text'
import {
  FIXTURE_FONT_CATALOG,
  createFixtureFontLibrary,
  readFixtureFontBytes
} from '@designo/text/fixtures'

const PAGE_WIDTH = 400
const PAGE_HEIGHT = 300
const PAGE_GAP = 40
const ONE_PIXEL_PNG = Uint8Array.from(
  atob(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=='
  ),
  (character) => character.charCodeAt(0)
)

const library = createFixtureFontLibrary()
const engine = createTextEngine({ library })
const fontBytes = new Map(
  await Promise.all(
    FIXTURE_FONT_CATALOG.fonts.map(
      async (font) => [font.id, await readFixtureFontBytes(font.url)] as const
    )
  )
)

// Each page has its own colours and heading, and the first also a picture, so a test can tell
// the pages apart and see that none lands on another.
const pageOperations = (pageNumber: number): DesignOperation[] => {
  const frameId = `sheet-${pageNumber}`
  const left = (pageNumber - 1) * (PAGE_WIDTH + PAGE_GAP)
  const inside = (id: string, type: 'rectangle' | 'path' | 'text' | 'image') => ({
    kind: 'create' as const,
    id: `${id}-${pageNumber}`,
    type,
    parentId: frameId
  })
  return [
    {
      kind: 'create',
      id: frameId,
      type: 'frame',
      parentId: 'page',
      properties: {
        x: left,
        width: PAGE_WIDTH,
        height: PAGE_HEIGHT,
        pdfPage: pageNumber,
        fill: '#fffbe6'
      }
    },
    {
      ...inside('band', 'rectangle'),
      properties: { x: left, width: PAGE_WIDTH, height: 60, fill: '#2b5fa5' }
    },
    {
      ...inside('triangle', 'path'),
      properties: {
        x: left + 300,
        y: 120,
        width: 60,
        height: 60,
        pathData: 'M0 0 L60 0 L30 60 Z',
        fill: '#d9534f'
      }
    },
    {
      ...inside('heading', 'text'),
      properties: {
        x: left + 30,
        y: 20,
        width: 300,
        height: 30,
        text: `Page ${pageNumber}`,
        fontSize: 24,
        fill: '#ffffff'
      }
    },
    ...(pageNumber === 1
      ? [
          {
            ...inside('rich', 'text'),
            properties: {
              x: left + 30,
              y: 200,
              width: 300,
              height: 48,
              text: 'small BIG small',
              fontSize: 16,
              fill: '#111111',
              spans: [{ start: 6, end: 9, fontSize: 36, fill: '#d62828' }]
            }
          },
          {
            ...inside('photo', 'image'),
            properties: { x: left + 30, y: 120, width: 80, height: 60, imageAsset: 'photo.png' }
          }
        ]
      : [])
  ]
}

/**
 * Makes a PDF of several pages, each its own frame laid side by side, for tests of the import.
 * @param pageCount - How many pages the PDF has.
 * @returns The PDF.
 */
export const createSamplePdf = async (pageCount: number): Promise<Uint8Array> => {
  const pages = Array.from({ length: pageCount }, (_unused, index) => index + 1)
  const result = applyOperations(
    createDocument('sample', 'Sample PDF', 'page'),
    pages.flatMap(pageOperations)
  )
  if (!result.ok) throw new Error(result.error)
  const texts = Object.values(result.document.nodes).filter((node) => node.type === 'text')
  const layouts = new Map(
    await Promise.all(
      texts.map(
        async (node) =>
          [node.id, await loadTextLayout({ library, engine }, toTextLayoutRequest(node))] as const
      )
    )
  )
  return exportDocumentToPdf(result.document, {
    getTextLayout: (node) => layouts.get(node.id),
    getFontBytes: (fontId) => fontBytes.get(fontId),
    getImageBytes: () => ONE_PIXEL_PNG
  })
}
