import { describe, expect, it } from 'vitest'
import { applyOperations, createDocument } from '@designo/core'
import { createSamplePdf } from './fixtures/samplePdf.ts'
import { importPdf } from './importPdf.ts'

const options = {
  generateId: (prefix: string) => `${prefix}-${crypto.randomUUID().slice(0, 8)}`,
  reusePageId: 'page',
  storePicture: async () => 'stored-picture',
  freeMemoryBytes: 8_000_000_000
}

describe('importPdf', () => {
  it('turns a PDF page back into a frame holding its shapes, picture and text', async () => {
    const { operations, report } = await importPdf(await createSamplePdf(1), options)
    const result = applyOperations(createDocument('g', 'Imported', 'page'), operations)
    if (!result.ok) throw new Error(result.error)
    const nodes = Object.values(result.document.nodes)
    expect(nodes.filter((node) => node.type === 'frame')).toHaveLength(1)
    expect(nodes.find((node) => node.type === 'rectangle')).toMatchObject({
      fill: '#2b5fa5',
      width: 400,
      height: 60
    })
    expect(nodes.find((node) => node.type === 'path')).toMatchObject({ fill: '#d9534f' })
    expect(nodes.find((node) => node.type === 'text')).toMatchObject({
      text: 'Page 1',
      fill: '#ffffff'
    })
    expect(nodes.find((node) => node.type === 'image')).toMatchObject({
      imageAsset: 'stored-picture'
    })
    expect(result.document.metadata?.title).toBe('Sample PDF')
    expect(report).toMatchObject({ pages: 1, texts: 2, shapes: 2, pictures: 1 })
  })

  it('brings a line with a larger, coloured word back as one text with a span', async () => {
    const { operations } = await importPdf(await createSamplePdf(1), options)
    const result = applyOperations(createDocument('g', 'Imported', 'page'), operations)
    if (!result.ok) throw new Error(result.error)
    const texts = Object.values(result.document.nodes).filter((node) => node.type === 'text')
    const rich = texts.find((node) => node.text.includes('BIG'))
    expect(texts.map((node) => node.text)).toEqual(expect.arrayContaining(['Page 1']))
    expect(rich).toMatchObject({
      text: 'small BIG small',
      fontSize: 16,
      spans: [{ start: 6, end: 9, fontSize: 36, fill: '#d62828' }]
    })
  })

  it('reads the real font name from the PDF, not the generic family of the reader', async () => {
    const { operations } = await importPdf(await createSamplePdf(1), options)
    const result = applyOperations(createDocument('g', 'Imported', 'page'), operations)
    if (!result.ok) throw new Error(result.error)
    const heading = Object.values(result.document.nodes).find((node) => node.text === 'Page 1')
    expect(heading?.fontFamily).toMatch(/^Inter/)
  })

  it('refuses a file larger than the memory allows, before reading it', async () => {
    await expect(
      importPdf(await createSamplePdf(1), { ...options, freeMemoryBytes: 1_000 })
    ).rejects.toThrow('free memory')
  })

  it('refuses bytes that are not a PDF with a sentence a person can act on', async () => {
    await expect(importPdf(new TextEncoder().encode('hello'), options)).rejects.toThrow(
      'could not be read as a PDF'
    )
  })
})
