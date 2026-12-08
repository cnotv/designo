import { describe, expect, it } from 'vitest'
import { matchFontFamily } from './matchFontFamily.ts'

const AVAILABLE = ['Open Sans', 'Roboto', 'Roboto Mono', 'Lora']

describe('matchFontFamily', () => {
  it('finds a family whatever the case, spaces or hyphens', () => {
    expect(matchFontFamily('OpenSans, sans-serif', AVAILABLE)).toEqual({
      fontFamily: '"Open Sans", sans-serif',
      status: 'found'
    })
    expect(matchFontFamily('roboto, sans-serif', AVAILABLE).status).toBe('found')
  })

  it('prefers the longest family a name starts with', () => {
    expect(matchFontFamily('RobotoMono, monospace', AVAILABLE).fontFamily).toBe(
      '"Roboto Mono", monospace'
    )
  })

  it('knows a font the API cannot serve but has an open stand-in for', () => {
    expect(matchFontFamily('Helvetica, sans-serif', AVAILABLE).status).toBe('substituted')
  })

  it('says not found for a family nobody serves', () => {
    expect(matchFontFamily('Zapfino, serif', AVAILABLE).status).toBe('not-found')
  })

  it('says nothing without a list, or when the PDF named no font', () => {
    expect(matchFontFamily('Zapfino, serif', undefined).status).toBe('unchecked')
    expect(matchFontFamily('sans-serif', AVAILABLE).status).toBe('unchecked')
  })
})
