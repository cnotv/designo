import { describe, expect, it } from 'vitest'
import { applyOperations, createDocument, getChildren } from '@designo/core'
import type { DesignDocument } from '@designo/core'
import { createSamplePdf } from './fixtures/samplePdf.ts'
import { importPdf } from './importPdf.ts'

const PAGES = 3
const ENOUGH_MEMORY = 8_000_000_000

const counts = new Map<string, number>()
const generateId = (prefix: string): string => {
  counts.set(prefix, (counts.get(prefix) ?? 0) + 1)
  return `${prefix}-${counts.get(prefix)}`
}

const run = async (extra: { firstPage?: number; lastPage?: number; freeMemoryBytes?: number }) => {
  const { operations, report } = await importPdf(await createSamplePdf(PAGES), {
    generateId,
    parentId: 'page',
    startX: 0,
    storePicture: async () => 'stored-picture',
    freeMemoryBytes: ENOUGH_MEMORY,
    ...extra
  })
  const result = applyOperations(createDocument('g', 'Imported', 'page'), operations)
  if (!result.ok) throw new Error(result.error)
  return { document: result.document, report }
}

const framesOf = (document: DesignDocument) =>
  getChildren(document, document.rootId).filter((node) => node.type === 'frame')

describe('importPdf of several pages', () => {
  it('makes one frame for each page, side by side, none on another', async () => {
    const { document } = await run({})
    const frames = framesOf(document)
    expect(frames.map((frame) => [frame.name, frame.pdfPage])).toEqual([
      ['Page 1', 1],
      ['Page 2', 2],
      ['Page 3', 3]
    ])
    frames.slice(1).forEach((frame, index) => {
      const previous = frames[index]
      expect(frame.x).toBeGreaterThanOrEqual((previous?.x ?? 0) + (previous?.width ?? 0))
    })
  })

  it('keeps what a page holds inside that page, not on the first one', async () => {
    const { document } = await run({})
    framesOf(document).forEach((frame) => {
      const children = getChildren(document, frame.id)
      expect(children.length).toBeGreaterThan(0)
      children.forEach((child) => {
        expect(child.x).toBeGreaterThanOrEqual(frame.x)
        expect(child.x + child.width).toBeLessThanOrEqual(frame.x + frame.width + 0.01)
      })
    })
  })

  it('reads the heading of each page onto its own frame', async () => {
    const { document } = await run({})
    const headings = framesOf(document).map((frame) =>
      getChildren(document, frame.id).find((child) => child.type === 'text')
    )
    expect(headings.map((heading) => heading?.text)).toEqual(['Page 1', 'Page 2', 'Page 3'])
  })

  it('comes in chunks that continue where the last stopped', async () => {
    const first = await run({ lastPage: 2 })
    expect(first.report).toMatchObject({
      firstPage: 1,
      lastPage: 2,
      totalPages: PAGES,
      nextPage: 3
    })
    const rest = await run({ firstPage: first.report.nextPage })
    expect(rest.report).toMatchObject({ firstPage: 3, lastPage: 3 })
    expect(rest.report.nextPage).toBeUndefined()
    expect(framesOf(rest.document).map((frame) => frame.pdfPage)).toEqual([3])
  })

  it('cuts at the pages the memory allows', async () => {
    // Half of the memory is the budget, and a page is budgeted at 24 MB: room for two pages.
    const { report } = await run({ freeMemoryBytes: 4 * 24 * 1_048_576 })
    expect(report).toMatchObject({ lastPage: 2, totalPages: PAGES, nextPage: 3 })
  })
})
