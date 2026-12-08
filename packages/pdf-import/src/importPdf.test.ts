import { describe, expect, it } from 'vitest'
import { applyOperations, createDocument } from '@designo/core'
import { exportDocumentToPdf } from '@designo/exporter/pdf'
import { createTextEngine, loadTextLayout, toTextLayoutRequest } from '@designo/text'
import {
  FIXTURE_FONT_CATALOG,
  createFixtureFontLibrary,
  readFixtureFontBytes
} from '@designo/text/fixtures'
import { importPdf } from './importPdf.ts'

const library = createFixtureFontLibrary()
const engine = createTextEngine({ library })
const fontBytes = new Map(
  await Promise.all(
    FIXTURE_FONT_CATALOG.fonts.map(
      async (font) => [font.id, await readFixtureFontBytes(font.url)] as const
    )
  )
)
const TWO_BY_ONE_PNG = Uint8Array.from(
  atob(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=='
  ),
  (character) => character.charCodeAt(0)
)

const exportSample = async (): Promise<Uint8Array> => {
  const result = applyOperations(createDocument('f', 'Resume', 'page'), [
    {
      kind: 'create',
      id: 'box',
      type: 'rectangle',
      parentId: 'page',
      properties: { x: 20, y: 20, width: 200, height: 40, fill: '#ff0000' }
    },
    {
      kind: 'create',
      id: 'tri',
      type: 'path',
      parentId: 'page',
      properties: {
        x: 20,
        y: 100,
        width: 50,
        height: 50,
        pathData: 'M0 0 L50 0 L25 50 Z',
        fill: '#123456'
      }
    },
    {
      kind: 'create',
      id: 'name',
      type: 'text',
      parentId: 'page',
      properties: { x: 40, y: 200, width: 300, height: 24, text: 'Jane Doe', fill: '#336699' }
    },
    {
      kind: 'create',
      id: 'job',
      type: 'text',
      parentId: 'page',
      properties: {
        x: 40,
        y: 240,
        width: 300,
        height: 24,
        text: 'Experience here',
        fill: '#aa0000'
      }
    },
    {
      kind: 'create',
      id: 'photo',
      type: 'image',
      parentId: 'page',
      properties: { x: 100, y: 300, width: 80, height: 60, imageAsset: 'photo.png' }
    }
  ])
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
    getImageBytes: () => TWO_BY_ONE_PNG
  })
}

const counts = new Map<string, number>()
const generateId = (prefix: string): string => {
  counts.set(prefix, (counts.get(prefix) ?? 0) + 1)
  return `${prefix}-${counts.get(prefix)}`
}

describe('importPdf', () => {
  it('turns an exported PDF back into a frame holding its shapes, picture and text', async () => {
    const { operations, report } = await importPdf(await exportSample(), {
      generateId,
      parentId: 'page',
      startX: 0,
      storePicture: async () => 'stored-picture',
      freeMemoryBytes: 8_000_000_000
    })
    const result = applyOperations(createDocument('g', 'Imported', 'page'), operations)
    if (!result.ok) throw new Error(result.error)
    const nodes = Object.values(result.document.nodes)
    expect(nodes.filter((node) => node.type === 'frame')).toHaveLength(1)
    expect(nodes.find((node) => node.type === 'rectangle')).toMatchObject({
      fill: '#ff0000',
      width: 200,
      height: 40
    })
    expect(nodes.find((node) => node.type === 'path')).toMatchObject({ fill: '#123456' })
    expect(
      nodes.filter((node) => node.type === 'text').map((node) => [node.text, node.fill])
    ).toEqual([
      ['Jane Doe', '#336699'],
      ['Experience here', '#aa0000']
    ])
    expect(nodes.find((node) => node.type === 'image')).toMatchObject({
      imageAsset: 'stored-picture'
    })
    expect(result.document.metadata?.title).toBe('Resume')
    expect(report).toMatchObject({ pages: 1, texts: 2, shapes: 2, pictures: 1 })
  })

  it('refuses a file larger than the memory allows, before reading it', async () => {
    await expect(
      importPdf(await exportSample(), {
        generateId,
        parentId: 'page',
        startX: 0,
        storePicture: async () => 'x',
        freeMemoryBytes: 1_000
      })
    ).rejects.toThrow('free memory')
  })

  it('imports the page range asked for and reports the whole file', async () => {
    const { report } = await importPdf(await exportSample(), {
      generateId,
      parentId: 'page',
      startX: 0,
      storePicture: async () => 'x',
      freeMemoryBytes: 8_000_000_000,
      firstPage: 1,
      lastPage: 1
    })
    expect(report).toMatchObject({ firstPage: 1, lastPage: 1, totalPages: 1 })
    expect(report.nextPage).toBeUndefined()
  })
})
