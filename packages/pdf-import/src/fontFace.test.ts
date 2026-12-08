import { describe, expect, it } from 'vitest'
import { readFontFace } from './fontFace.ts'

describe('readFontFace', () => {
  it('drops the subset prefix and reads weight and style from the name', () => {
    expect(readFontFace('ABCDEF+Helvetica-BoldOblique', 'sans-serif')).toEqual({
      fontFamily: 'Helvetica, sans-serif',
      fontWeight: 700,
      fontStyle: 'italic'
    })
  })

  it('splits a joined family name and drops the PostScript suffix', () => {
    expect(readFontFace('TimesNewRomanPSMT', 'serif').fontFamily).toBe('Times New Roman, serif')
  })

  it('falls back to the generic family when the name says nothing', () => {
    expect(readFontFace('', 'monospace').fontFamily).toBe('monospace')
  })
})
