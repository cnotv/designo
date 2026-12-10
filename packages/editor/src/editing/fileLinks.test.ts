import { describe, expect, it } from 'vitest'
import {
  canonicalAddress,
  fileIdFromAddress,
  fileLink,
  filesListLink,
  signInLink,
  thumbnailPath
} from './fileLinks.ts'

describe('file links', () => {
  it.each([
    ['/files/file-8b41d07a', '', 'file-8b41d07a'],
    ['/files/file%2F1/', '', 'file/1'],
    ['/', '?a=1&file=file-old', 'file-old'],
    ['/files', '', undefined],
    ['/', '', undefined],
    ['/', '?file=', undefined]
  ])('reads the file named by %j %j', (pathname, search, fileId) => {
    expect(fileIdFromAddress(pathname, search)).toBe(fileId)
  })

  it('names the file in the path, keeping the rest and dropping a failed sign-in', () => {
    expect(fileLink('https://designo.test/files/old?a=1&sign_in=failed', 'new id')).toBe(
      'https://designo.test/files/new%20id?a=1'
    )
    expect(filesListLink('https://designo.test/files/file-1?view=files')).toBe(
      'https://designo.test/files'
    )
  })

  it.each([
    ['https://designo.test/?file=file-1', 'https://designo.test/files/file-1'],
    ['https://designo.test/?file=file-1&view=files', 'https://designo.test/files'],
    ['https://designo.test/', 'https://designo.test/files'],
    ['https://designo.test/?sign_in=failed', 'https://designo.test/files?sign_in=failed'],
    ['https://designo.test/files/file-1', undefined],
    ['https://designo.test/files', undefined],
    ['https://designo.test/?share=abc', undefined]
  ])('moves %j to its path', (href, canonical) => {
    expect(canonicalAddress(href)).toBe(canonical)
  })

  it('comes back to the linked file after sign-in', () => {
    expect(signInLink('/files/file-8b41d07a', '')).toBe(
      '/auth/google?return_to=%2Ffiles%2Ffile-8b41d07a'
    )
    expect(signInLink('/files', '?sign_in=failed')).toBe('/auth/google')
    expect(signInLink('/', '?share=abc')).toBe('/auth/google?return_to=%2F%3Fshare%3Dabc')
    expect(signInLink('/', '?share=abc&page=back')).toBe(
      '/auth/google?return_to=%2F%3Fshare%3Dabc%26page%3Dback'
    )
  })

  it('puts the save time in the thumbnail address', () => {
    expect(thumbnailPath({ id: 'file 1', updatedAt: 42 })).toBe(
      '/api/files/file%201/thumbnail?v=42'
    )
  })
})
