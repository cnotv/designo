import { describe, expect, it } from 'vitest'
import { folderFromSegment, folderSegment, pageDocumentSummaries } from './filesPage.ts'
import type { DocumentSummary } from './types.ts'
import { filesPageRequestSchema } from './schemas.ts'

const summary = (id: string, name: string, updatedAt: number) => ({
  id,
  name,
  nodeCount: 1,
  updatedAt
})

const files = [
  summary('file-a', 'Alpha poster', 3),
  summary('file-b', 'Beta card', 1),
  summary('file-c', 'Gamma poster', 2)
]

describe('pageDocumentSummaries', () => {
  it('lists the most recently saved first by default', () => {
    const page = pageDocumentSummaries(files, filesPageRequestSchema.parse({}))
    expect(page.items.map((item) => item.id)).toEqual(['file-a', 'file-c', 'file-b'])
    expect(page).toMatchObject({ total: 3, page: 1, pageSize: 24 })
  })

  it('lists each folder whole, by name, before the files in no folder', () => {
    const filed = [
      { ...summary('file-a', 'Alpha', 9), folder: 'Strudel' },
      summary('file-b', 'Beta', 8),
      { ...summary('file-c', 'Gamma', 1), folder: 'Games' },
      { ...summary('file-d', 'Delta', 5), folder: 'Strudel' }
    ]
    const page = pageDocumentSummaries(filed, filesPageRequestSchema.parse({}))
    expect(page.items.map((item) => item.id)).toEqual(['file-c', 'file-a', 'file-d', 'file-b'])
  })

  it('cuts the page asked for out of the sorted list', () => {
    const request = filesPageRequestSchema.parse({ page: '2', pageSize: '2', sort: 'name' })
    const page = pageDocumentSummaries(files, request)
    expect(page.items.map((item) => item.id)).toEqual(['file-c'])
    expect(page.total).toBe(3)
  })

  it('keeps the files whose name contains the query, case ignored', () => {
    const request = filesPageRequestSchema.parse({ query: ' POSTER ', sort: 'name' })
    expect(pageDocumentSummaries(files, request).items.map((item) => item.id)).toEqual([
      'file-a',
      'file-c'
    ])
  })

  it('refuses a page size past the limit', () => {
    expect(filesPageRequestSchema.safeParse({ pageSize: '500' }).success).toBe(false)
  })
})

describe('folder scope', () => {
  const file = (id: string, folder?: string): DocumentSummary => ({
    id,
    name: id,
    nodeCount: 1,
    updatedAt: 1,
    ...(folder === undefined ? {} : { folder })
  })
  const request = (folder?: string) => ({
    page: 1,
    pageSize: 50,
    sort: 'name' as const,
    query: '',
    ...(folder === undefined ? {} : { folder })
  })
  const summaries = [file('a', 'Games'), file('b'), file('c', '-'), file('d', 'Games')]

  it('lists the files of one folder', () => {
    const page = pageDocumentSummaries(summaries, request('Games'))
    expect(page.items.map((item) => item.id)).toEqual(['a', 'd'])
    expect(page.total).toBe(2)
  })

  it('lists the files in no folder for the placeholder', () => {
    expect(pageDocumentSummaries(summaries, request('-')).items.map((item) => item.id)).toEqual([
      'b'
    ])
  })

  it('reaches a folder named like the placeholder with one more dash', () => {
    expect(folderSegment('-')).toBe('--')
    expect(pageDocumentSummaries(summaries, request('--')).items.map((item) => item.id)).toEqual([
      'c'
    ])
  })

  it('round-trips folder names and the placeholder', () => {
    const names = [undefined, 'Games', '-', '--', 'a-b', '---']
    names.forEach((name) => expect(folderFromSegment(folderSegment(name))).toBe(name))
  })

  it('still lists every file with no folder in the request', () => {
    expect(pageDocumentSummaries(summaries, request()).total).toBe(4)
  })
})
