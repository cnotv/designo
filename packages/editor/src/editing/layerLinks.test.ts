import { describe, expect, it } from 'vitest'
import { layerFromSearch, layerLink, withoutLayer } from './layerLinks.ts'

const FILE_ADDRESS = 'https://designo.test/files/file-1?page=page-2'

describe('layer links', () => {
  it('adds the layer to the address and keeps the page', () => {
    expect(layerLink(FILE_ADDRESS, 'box')).toBe(
      'https://designo.test/files/file-1?page=page-2&layer=box'
    )
  })

  it('reads the layer back from the query', () => {
    expect(layerFromSearch('?page=page-2&layer=box')).toBe('box')
    expect(layerFromSearch('?page=page-2')).toBeUndefined()
  })

  it('takes the layer out and keeps the rest', () => {
    expect(withoutLayer(layerLink(FILE_ADDRESS, 'box'))).toBe(FILE_ADDRESS)
  })
})
