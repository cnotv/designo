import { describe, expect, it } from 'vitest'
import {
  filesRouteFor,
  sharedPageFromSearch,
  sharedPageLink,
  shareTokenFromSearch
} from './shareLinks.ts'

describe('view links', () => {
  it('reads the token a page address carries', () => {
    expect(shareTokenFromSearch('?share=abc_-1')).toBe('abc_-1')
    expect(shareTokenFromSearch('?share=')).toBeUndefined()
    expect(shareTokenFromSearch('?file=file-1')).toBeUndefined()
  })

  it('loads pictures and fonts through the link while a link is being viewed', () => {
    expect(filesRouteFor('')).toBe('/api/files')
    expect(filesRouteFor('?share=a%2Fb')).toBe('/api/shared/a%2Fb')
  })

  it('reads and writes the page a view link opens on', () => {
    expect(sharedPageFromSearch('?share=abc&page=back')).toBe('back')
    expect(sharedPageFromSearch('?share=abc&page=')).toBeUndefined()
    expect(sharedPageFromSearch('?share=abc')).toBeUndefined()
    expect(sharedPageLink('https://designo.test/?share=abc&page=old', 'a b')).toBe(
      'https://designo.test/?share=abc&page=a+b'
    )
  })
})
