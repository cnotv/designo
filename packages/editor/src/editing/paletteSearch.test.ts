import { describe, expect, it } from 'vitest'
import { searchPalette } from './paletteSearch.ts'
import type { PaletteEntry } from './types.ts'

const entry = (
  id: string,
  label: string,
  group: PaletteEntry['group'] = 'Actions'
): PaletteEntry => ({
  id,
  label,
  group,
  run: () => {}
})

const entries = [
  entry('rotate', 'Rotate 90 degrees'),
  entry('copy-rotate', 'Rotate copy of selection'),
  entry('layer', 'Rotated label', 'Layers'),
  entry('page', 'Rotation tests', 'Pages'),
  entry('zoom', 'Zoom to fit'),
  entry('undo', 'Undo')
]

describe('searchPalette', () => {
  it('lists everything, actions first, for an empty search', () => {
    expect(searchPalette(entries, '  ').map((found) => found.id)).toEqual([
      'rotate',
      'copy-rotate',
      'zoom',
      'undo',
      'page',
      'layer'
    ])
  })

  it('keeps what contains the text, ignoring case, best match first', () => {
    expect(searchPalette(entries, 'ROT').map((found) => found.id)).toEqual([
      'rotate',
      'copy-rotate',
      'page',
      'layer'
    ])
  })

  it('matches words in any order', () => {
    expect(searchPalette(entries, 'fit zoom').map((found) => found.id)).toEqual(['zoom'])
  })

  it('finds nothing for text no label has', () => {
    expect(searchPalette(entries, 'xyz')).toEqual([])
  })

  it('caps the list', () => {
    const many = Array.from({ length: 80 }, (_, index) => entry(`a${index}`, `Action ${index}`))
    expect(searchPalette(many, '')).toHaveLength(30)
  })
})
