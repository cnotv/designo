import { describe, expect, it } from 'vitest'
import { fileNameOfPdf, renameOperationFor, renameSummary } from './fileNames.ts'

describe('renameOperationFor', () => {
  it('saves nothing for a blank or unchanged name', () => {
    expect(renameOperationFor('Untitled', '   ')).toBeUndefined()
    expect(renameOperationFor('Untitled', 'Untitled ')).toBeUndefined()
  })
})

describe('renameSummary', () => {
  it('renames only the given file', () => {
    const summaries = [
      { id: 'a', name: 'One', nodeCount: 1, updatedAt: 0 },
      { id: 'b', name: 'Two', nodeCount: 3, updatedAt: 0 }
    ]
    expect(renameSummary(summaries, 'b', 'Poster')).toEqual([
      { id: 'a', name: 'One', nodeCount: 1, updatedAt: 0 },
      { id: 'b', name: 'Poster', nodeCount: 3, updatedAt: 0 }
    ])
  })
})

describe('fileNameOfPdf', () => {
  it.each([
    ['Jane Doe CV.pdf', 'Jane Doe CV'],
    ['report.PDF', 'report'],
    ['notes', 'notes'],
    ['.pdf', undefined]
  ])('names the file for %j', (pdfName, name) => {
    expect(fileNameOfPdf(pdfName)).toBe(name)
  })
})
