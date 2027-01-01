import { describe, expect, it } from 'vitest'
import { demoAddressFor } from './demoAddress.ts'

const demoPath = '/designo/demo/'

describe('demoAddressFor', () => {
  it.each([
    ['/designo/demo/files/file-1', '?page=all', '/designo/demo/?file=file-1&page=all'],
    ['/designo/demo/files/file%2F1/', '', '/designo/demo/?file=file%2F1'],
    ['/designo/demo/chat', '', '/designo/demo/?view=chat'],
    ['/designo/demo/files', '', demoPath],
    ['/designo/demo/files/', '?share=sample', '/designo/demo/?share=sample'],
    ['/designo/demo/folders/posters', '', demoPath],
    [demoPath, '', undefined],
    ['/designo/guides/missing', '', undefined]
  ])('sends %j %j to %j', (pathname, search, address) => {
    expect(demoAddressFor(pathname, search, demoPath)).toBe(address)
  })
})
