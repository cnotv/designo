import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  canonicalAddress,
  fileIdFromAddress,
  fileLink,
  folderLink,
  folderSegmentFromAddress,
  filesListLink,
  chatIdFromSearch,
  chatLink,
  isChatPath,
  pageViewFromSearch,
  pageViewLink,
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
    ['https://designo.test/?share=abc', undefined],
    ['https://designo.test/?view=chat', 'https://designo.test/chat'],
    ['https://designo.test/chat', undefined]
  ])('moves %j to its path', (href, canonical) => {
    expect(canonicalAddress(href)).toBe(canonical)
  })

  it('comes back to the linked file after sign-in', () => {
    expect(signInLink('/files/file-8b41d07a', '')).toBe(
      '/auth/google?return_to=%2Ffiles%2Ffile-8b41d07a'
    )
    expect(signInLink('/files', '?sign_in=failed')).toBe('/auth/google')
    expect(signInLink('/chat', '')).toBe('/auth/google?return_to=%2Fchat')
    expect(signInLink('/', '?share=abc')).toBe('/auth/google?return_to=%2F%3Fshare%3Dabc')
    expect(signInLink('/', '?share=abc&page=back')).toBe(
      '/auth/google?return_to=%2F%3Fshare%3Dabc%26page%3Dback'
    )
  })

  it('knows the chat page by its path', () => {
    expect(isChatPath('/chat')).toBe(true)
    expect(isChatPath('/chat/')).toBe(true)
    expect(chatLink('https://x.test/files/a?page=all', 'c-1')).toBe('https://x.test/chat?chat=c-1')
    expect(chatLink('https://x.test/files')).toBe('https://x.test/chat')
    expect(chatIdFromSearch('?chat=c-1')).toBe('c-1')
    expect(chatIdFromSearch('')).toBeUndefined()
    expect(filesListLink('https://x.test/chat?chat=c-1')).toBe('https://x.test/files')
    expect(isChatPath('/files')).toBe(false)
  })

  it('puts the save time in the thumbnail address', () => {
    expect(thumbnailPath({ id: 'file 1', updatedAt: 42 })).toBe(
      '/api/files/file%201/thumbnail?v=42'
    )
  })
})

describe('page links', () => {
  it('reads and writes the page or all pages in the query', () => {
    expect(pageViewFromSearch('?page=all')).toEqual({ kind: 'all' })
    expect(pageViewFromSearch('?page=page-2')).toEqual({ kind: 'page', pageId: 'page-2' })
    expect(pageViewFromSearch('')).toBeUndefined()
    expect(pageViewLink('https://designo.test/files/f?a=1', { kind: 'all' })).toBe(
      'https://designo.test/files/f?a=1&page=all'
    )
    expect(
      pageViewLink('https://designo.test/files/f?page=all', { kind: 'page', pageId: 'p 2' })
    ).toBe('https://designo.test/files/f?page=p+2')
  })

  it('leaves the page behind when another file or the list opens', () => {
    expect(fileLink('https://designo.test/files/a?page=all', 'b')).toBe(
      'https://designo.test/files/b'
    )
    expect(filesListLink('https://designo.test/files/a?page=p1')).toBe('https://designo.test/files')
  })
})

describe('folder links', () => {
  it.each([
    ['/folders/Games', 'Games'],
    ['/folders/Play%20time/', 'Play time'],
    ['/folders/-', '-'],
    ['/files/file-1', undefined],
    ['/folders', undefined]
  ])('reads the folder named by %j', (pathname, segment) => {
    expect(folderSegmentFromAddress(pathname)).toBe(segment)
  })

  it('builds the address of a folder and keeps it through sign-in', () => {
    expect(folderLink('https://designo.test/files', 'Play time')).toBe(
      'https://designo.test/folders/Play%20time'
    )
    expect(signInLink('/folders/Play%20time', '')).toContain('return_to=%2Ffolders%2FPlay%2520time')
  })

  it('leaves a folder address as it is', () => {
    expect(canonicalAddress('https://designo.test/folders/Games')).toBeUndefined()
  })
})

describe('links of an editor served from a folder', () => {
  const demo = 'https://cnotv.github.io/designo/demo'
  const serveFromFolder = (): unknown => vi.stubEnv('BASE_URL', '/designo/demo/')

  afterEach(() => vi.unstubAllEnvs())

  it.each([
    [`${demo}/`, `${demo}/files`],
    [demo, `${demo}/files`],
    [`${demo}/?file=file-1&page=all`, `${demo}/files/file-1?page=all`],
    [`${demo}/?view=chat`, `${demo}/chat`],
    [`${demo}/files/file-1`, undefined],
    [`${demo}/folders/posters`, undefined]
  ])('moves %j to %j', (href, canonical) => {
    serveFromFolder()
    expect(canonicalAddress(href)).toBe(canonical)
  })

  it('reads and builds every route inside the folder', () => {
    serveFromFolder()
    expect(fileIdFromAddress('/designo/demo/files/file-1', '')).toBe('file-1')
    expect(folderSegmentFromAddress('/designo/demo/folders/posters')).toBe('posters')
    expect(isChatPath('/designo/demo/chat')).toBe(true)
    expect(fileLink(`${demo}/files`, 'file-1')).toBe(`${demo}/files/file-1`)
    expect(folderLink(`${demo}/files`, 'posters')).toBe(`${demo}/folders/posters`)
    expect(filesListLink(`${demo}/chat`)).toBe(`${demo}/files`)
    expect(chatLink(`${demo}/files`, 'chat-1')).toBe(`${demo}/chat?chat=chat-1`)
  })
})
