import { describe, expect, it } from 'vitest'
import { toImageLookups } from './images.ts'

const bytesOfLength = (length: number): Uint8Array =>
  Uint8Array.from({ length }, (_, index) => index % 256)

describe('toImageLookups', () => {
  it('gives a loaded picture as a data URI and as its bytes', () => {
    const bytes = bytesOfLength(3)
    const lookups = toImageLookups(new Map([['a.png', { bytes, mimeType: 'image/png' }]]))
    expect(lookups.getImageHref('a.png')).toBe('data:image/png;base64,AAEC')
    expect(lookups.getImageBytes('a.png')).toBe(bytes)
  })

  it('encodes a picture larger than one chunk the same as Node does', () => {
    const bytes = bytesOfLength(100_000)
    const lookups = toImageLookups(new Map([['b.jpg', { bytes, mimeType: 'image/jpeg' }]]))
    expect(lookups.getImageHref('b.jpg')).toBe(
      `data:image/jpeg;base64,${Buffer.from(bytes).toString('base64')}`
    )
  })

  it('gives nothing for a picture that was not loaded', () => {
    const lookups = toImageLookups(new Map())
    expect(lookups.getImageHref('missing.png')).toBeUndefined()
    expect(lookups.getImageBytes('missing.png')).toBeUndefined()
  })
})
