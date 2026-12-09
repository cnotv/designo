import { describe, expect, it } from 'vitest'
import {
  fileIdFromSearch,
  fileLink,
  filesViewLink,
  isFilesViewSearch,
  signInLink,
  thumbnailPath
} from './fileLinks.ts'

describe('file links', () => {
  it.each([
    ['?file=file-8b41d07a', 'file-8b41d07a'],
    ['?a=1&file=file%2F1', 'file/1'],
    ['', undefined],
    ['?file=', undefined]
  ])('reads the file named by %j', (search, fileId) => {
    expect(fileIdFromSearch(search)).toBe(fileId)
  })

  it('names the file in the address, keeping the rest and dropping a failed sign-in', () => {
    expect(fileLink('https://designo.test/?file=old&a=1&sign_in=failed', 'new id')).toBe(
      'https://designo.test/?file=new+id&a=1'
    )
  })

  it('comes back to the linked file after sign-in', () => {
    expect(signInLink('?file=file-8b41d07a')).toBe(
      '/auth/google?return_to=%2F%3Ffile%3Dfile-8b41d07a'
    )
    expect(signInLink('?sign_in=failed')).toBe('/auth/google')
    expect(signInLink('?share=abc')).toBe('/auth/google?return_to=%2F%3Fshare%3Dabc')
    expect(signInLink('?share=abc&page=back')).toBe(
      '/auth/google?return_to=%2F%3Fshare%3Dabc%26page%3Dback'
    )
  })

  it('opens and closes the files view in the address, keeping the open file', () => {
    const open = filesViewLink('https://designo.test/?file=file-1', true)
    expect(open).toBe('https://designo.test/?file=file-1&view=files')
    expect(isFilesViewSearch(new URL(open).search)).toBe(true)
    expect(filesViewLink(open, false)).toBe('https://designo.test/?file=file-1')
    expect(isFilesViewSearch('?file=file-1')).toBe(false)
  })

  it('puts the save time in the thumbnail address', () => {
    expect(thumbnailPath({ id: 'file 1', updatedAt: 42 })).toBe(
      '/api/files/file%201/thumbnail?v=42'
    )
  })
})
