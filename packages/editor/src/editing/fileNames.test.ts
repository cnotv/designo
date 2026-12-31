import { describe, expect, it } from 'vitest'
import {
  fileIdsInFolder,
  fileNameOfPdf,
  folderOperationFor,
  listFolders,
  moveSummaryToFolder,
  renameOperationFor,
  renameOpenFolder,
  renameSummary,
  toggleFolderOpen
} from './fileNames.ts'

describe('folder helpers', () => {
  const list = [
    { id: 'a', name: 'A', nodeCount: 1, updatedAt: 1, folder: 'Strudel' },
    { id: 'b', name: 'B', nodeCount: 1, updatedAt: 1 },
    { id: 'c', name: 'C', nodeCount: 1, updatedAt: 1, folder: 'Games' },
    { id: 'd', name: 'D', nodeCount: 1, updatedAt: 1, folder: 'Strudel' }
  ]

  it('makes an operation only when the folder changes', () => {
    expect(folderOperationFor(undefined, ' Games ')).toEqual({
      kind: 'setDocumentFolder',
      folder: 'Games'
    })
    expect(folderOperationFor('Games', 'Games')).toBeUndefined()
    expect(folderOperationFor(undefined, '  ')).toBeUndefined()
    expect(folderOperationFor('Games', '')).toEqual({ kind: 'setDocumentFolder', folder: '' })
  })

  it('moves a summary into a folder and out of it', () => {
    expect(moveSummaryToFolder(list, 'b', 'Games')[1]?.folder).toBe('Games')
    expect(moveSummaryToFolder(list, 'a', '')[0]?.folder).toBeUndefined()
  })

  it('finds the files of a folder', () => {
    expect(fileIdsInFolder(list, 'Strudel')).toEqual(['a', 'd'])
    expect(fileIdsInFolder(list, 'Nope')).toEqual([])
  })

  it('opens and closes a folder', () => {
    expect(toggleFolderOpen([], 'Games')).toEqual(['Games'])
    expect(toggleFolderOpen(['Games', 'Strudel'], 'Games')).toEqual(['Strudel'])
  })

  it('moves the open mark to the new name of a folder', () => {
    expect(renameOpenFolder(['Games'], 'Games', 'Play')).toEqual(['Play'])
    expect(renameOpenFolder(['Games', 'Play'], 'Games', 'Play')).toEqual(['Play'])
    expect(renameOpenFolder(['Strudel'], 'Games', 'Play')).toEqual(['Strudel'])
  })

  it('lists each folder once, by name', () => {
    expect(listFolders(list)).toEqual(['Games', 'Strudel'])
  })
})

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
