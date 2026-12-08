import { describe, expect, it } from 'vitest'
import { applyOperations, createDocument, getChildren, getPageNodes } from '@designo/core'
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
    reusePageId: 'page',
    storePicture: async () => 'stored-picture',
    freeMemoryBytes: ENOUGH_MEMORY,
    ...extra
  })
  const result = applyOperations(createDocument('g', 'Imported', 'page'), operations)
  if (!result.ok) throw new Error(result.error)
  return { document: result.document, report }
}

const pagesOf = (document: DesignDocument) => getPageNodes(document)
const frameOf = (document: DesignDocument, pageId: string) =>
  getChildren(document, pageId).find((node) => node.type === 'frame')

describe('importPdf of several pages', () => {
  it('makes a design page for each PDF page, not frames on one page', async () => {
    const { document } = await run({})
    const pages = pagesOf(document)
    expect(pages.map((designPage) => designPage.name)).toEqual(['Page 1', 'Page 2', 'Page 3'])
    pages.forEach((designPage, index) => {
      const frames = getChildren(document, designPage.id)
      expect(frames).toHaveLength(1)
      expect(frames[0]).toMatchObject({ type: 'frame', x: 0, y: 0, pdfPage: index + 1 })
    })
  })

  it('keeps what a page holds inside its own page and frame', async () => {
    const { document } = await run({})
    pagesOf(document).forEach((designPage) => {
      const frame = frameOf(document, designPage.id)
      const children = getChildren(document, frame?.id ?? '')
      expect(children.length).toBeGreaterThan(0)
      children.forEach((child) => {
        expect(child.x).toBeGreaterThanOrEqual(0)
        expect(child.x + child.width).toBeLessThanOrEqual((frame?.width ?? 0) + 0.01)
      })
    })
  })

  it('reads the heading of each page onto its own page', async () => {
    const { document } = await run({})
    const headings = pagesOf(document).map((designPage) =>
      getChildren(document, frameOf(document, designPage.id)?.id ?? '').find(
        (child) => child.type === 'text'
      )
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
    expect(pagesOf(rest.document).map((designPage) => designPage.name)).toEqual(['Page 3'])
  })

  it('cuts at the pages the memory allows', async () => {
    // Half of the memory is the budget, and a page is budgeted at 24 MB: room for two pages.
    const { report } = await run({ freeMemoryBytes: 4 * 24 * 1_048_576 })
    expect(report).toMatchObject({ lastPage: 2, totalPages: PAGES, nextPage: 3 })
  })
})
