import { describe, expect, it } from 'vitest'
import { applyOperations, createDocument, getChildren, getPageNodes } from '@designo/core'
import { buildImportOperations } from './buildImportOperations.ts'
import type { RawPage, RawPdf, RawTextItem } from './types.ts'

const text = (value: string, x: number, baselineY: number, overrides: Partial<RawTextItem> = {}) =>
  ({
    text: value,
    x,
    baselineY,
    width: value.length * 6,
    fontSize: 12,
    fontKey: 'f1',
    fontFamily: 'Inter, sans-serif',
    fontWeight: 400,
    fontStyle: 'normal',
    fill: '#000000',
    isRotated: false,
    ...overrides
  }) satisfies RawTextItem

const page = (overrides: Partial<RawPage> = {}): RawPage => ({
  width: 595,
  height: 842,
  texts: [],
  shapes: [],
  pictures: [],
  notImported: [],
  ...overrides
})

const counter = () => {
  const counts = new Map<string, number>()
  return (prefix: string) => {
    const next = (counts.get(prefix) ?? 0) + 1
    counts.set(prefix, next)
    return `${prefix}-${next}`
  }
}

type PdfInput = Pick<RawPdf, 'pages'> & Partial<RawPdf>

const complete = (input: PdfInput): RawPdf => ({
  firstPage: 1,
  lastPage: input.pages.length,
  totalPages: input.pages.length,
  ...input
})

const build = (input: PdfInput, pictureAssetIds: (string | undefined)[][] = []) =>
  buildImportOperations(complete(input), {
    generateId: counter(),
    pictureAssetIds
  })

const applied = (pdf: PdfInput, pictureAssetIds: (string | undefined)[][] = []) => {
  const { operations, report } = buildImportOperations(complete(pdf), {
    generateId: counter(),
    reusePageId: 'page',
    pictureAssetIds
  })
  const result = applyOperations(createDocument('f', 'Imported', 'page'), operations)
  if (!result.ok) throw new Error(result.error)
  return { document: result.document, report }
}

describe('buildImportOperations', () => {
  it('makes a design page for each PDF page, each with one frame the size of the page', () => {
    const { document } = applied({ pages: [page(), page({ width: 300 })] })
    const pages = getPageNodes(document)
    expect(pages.map((designPage) => designPage.name)).toEqual(['Page 1', 'Page 2'])
    const frames = pages.map((designPage) => getChildren(document, designPage.id))
    expect(frames.map(([frame]) => [frame?.type, frame?.pdfPage, frame?.x, frame?.width])).toEqual([
      ['frame', 1, 0, 595],
      ['frame', 2, 0, 300]
    ])
  })

  it('reuses the empty page it is given for the first PDF page, and adds the rest', () => {
    const { operations } = build({ pages: [page(), page()] })
    expect(operations.filter((operation) => operation.kind === 'createPage')).toHaveLength(2)
    const reused = buildImportOperations(complete({ pages: [page(), page()] }), {
      generateId: counter(),
      reusePageId: 'page',
      pictureAssetIds: []
    })
    expect(reused.operations.filter((operation) => operation.kind === 'createPage')).toHaveLength(1)
    expect(reused.operations[0]).toEqual({ kind: 'update', id: 'page', patch: { name: 'Page 1' } })
  })

  it('puts text in as text nodes with its font, size and colour', () => {
    const { document, report } = applied({
      pages: [page({ texts: [text('Jane', 40, 60, { fontWeight: 700, fill: '#112233' })] })]
    })
    const node = Object.values(document.nodes).find((candidate) => candidate.type === 'text')
    expect(node).toMatchObject({
      text: 'Jane',
      fontWeight: 700,
      fill: '#112233',
      fontSize: 12,
      x: 40
    })
    expect(report.texts).toBe(1)
  })

  it('keeps one line of mixed fonts as one text, with spans for the other family and size', () => {
    const { document, report } = applied({
      pages: [
        page({
          texts: [
            text('Title', 40, 60, { fontFamily: 'Georgia, serif', fontSize: 24, width: 60 }),
            text('and some body words', 106, 60)
          ]
        })
      ]
    })
    const nodes = Object.values(document.nodes).filter((candidate) => candidate.type === 'text')
    expect(nodes).toHaveLength(1)
    expect(nodes[0]).toMatchObject({
      text: 'Title and some body words',
      fontSize: 12,
      height: 24 * 1.2,
      spans: [{ start: 0, end: 5, fontFamily: 'Georgia, serif', fontSize: 24 }]
    })
    expect(report.texts).toBe(1)
  })

  it('leaves a span family the font API lacks to the text, so the line still shapes', () => {
    const { operations } = buildImportOperations(
      complete({
        pages: [
          page({
            texts: [
              text('Odd', 40, 60, {
                fontFamily: 'Zzzfont, sans-serif',
                fontWeight: 700,
                width: 20
              }),
              text('and some body words', 66, 60)
            ]
          })
        ]
      }),
      { generateId: counter(), availableFamilies: ['Inter'], pictureAssetIds: [] }
    )
    const created = operations.find(
      (operation) => operation.kind === 'create' && operation.type === 'text'
    )
    expect(created).toMatchObject({
      properties: { spans: [{ start: 0, end: 3, fontWeight: 700 }] }
    })
    expect(JSON.stringify(created)).not.toContain('Zzzfont')
  })

  it('reads a page filling rectangle as the page colour, not a layer', () => {
    const { document, report } = applied({
      pages: [
        page({
          shapes: [
            {
              commands: [0, 0, 0, 1, 595, 0, 1, 595, 842, 1, 0, 842, 4],
              fill: '#eeeeee',
              stroke: null,
              strokeWidth: 0
            },
            {
              commands: [0, 10, 10, 1, 60, 10, 1, 35, 50, 4],
              fill: '#123456',
              stroke: null,
              strokeWidth: 0
            }
          ]
        })
      ]
    })
    const frame = Object.values(document.nodes).find((node) => node.type === 'frame')
    expect(frame?.fill).toBe('#eeeeee')
    expect(report.shapes).toBe(1)
    expect(Object.values(document.nodes).filter((node) => node.type === 'path')).toHaveLength(1)
  })

  it('places a stored picture and lists one that was not stored', () => {
    const pictures = [
      { x: 10, y: 20, width: 80, height: 60 },
      { x: 100, y: 20, width: 30, height: 30 }
    ]
    const { document, report } = applied({ pages: [page({ pictures })] }, [['asset-1', undefined]])
    const image = Object.values(document.nodes).find((node) => node.type === 'image')
    expect(image).toMatchObject({ imageAsset: 'asset-1', width: 80 })
    expect(report.notImported).toEqual(['Page 1: 1 pictures that could not be decoded'])
  })

  it('lists what the reader skipped and rotated text', () => {
    const { report } = build({
      pages: [
        page({ notImported: ['2 gradients'], texts: [text('Up', 10, 10, { isRotated: true })] })
      ]
    })
    expect(report.notImported).toEqual(['Page 1: 2 gradients', 'Page 1: 1 rotated text pieces'])
  })

  it('carries the title and author into the metadata', () => {
    const { operations } = build({ pages: [page()], title: 'Resume', author: 'Jane' })
    expect(operations.at(-1)).toEqual({
      kind: 'updateMetadata',
      patch: { title: 'Resume', author: 'Jane' }
    })
  })

  it('numbers the frames of a later chunk by their place in the PDF, and says where to go on', () => {
    const { operations, report } = build({
      pages: [page(), page()],
      firstPage: 11,
      lastPage: 12,
      totalPages: 30,
      nextPage: 13
    })
    const frames = operations.flatMap((operation) =>
      operation.kind === 'create' && operation.type === 'frame'
        ? [[operation.properties?.name, operation.properties?.pdfPage]]
        : []
    )
    expect(frames).toEqual([
      ['Page 11', 11],
      ['Page 12', 12]
    ])
    expect(report).toMatchObject({ firstPage: 11, lastPage: 12, totalPages: 30, nextPage: 13 })
  })
})
