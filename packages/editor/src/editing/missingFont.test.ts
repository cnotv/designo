import { describe, expect, it } from 'vitest'
import { findMissingFontFamily, toFamilyLookup } from './missingFont.ts'

const available = toFamilyLookup(['Inter', 'Lora', 'Gelasio'])

describe('findMissingFontFamily', () => {
  it('has nothing for a family that is available, in any case', () => {
    expect(findMissingFontFamily('"lora", serif', available)).toBeUndefined()
  })

  it('names the first family when nothing serves it', () => {
    expect(findMissingFontFamily('"Nonexistent Font", Inter, sans-serif', available)).toBe(
      'Nonexistent Font'
    )
  })

  it('counts a generic family and a font with a stand-in as drawn', () => {
    expect(findMissingFontFamily('sans-serif', available)).toBeUndefined()
    expect(findMissingFontFamily('Georgia, serif', available)).toBeUndefined()
  })

  it('has nothing for an empty list', () => {
    expect(findMissingFontFamily('', available)).toBeUndefined()
  })
})
