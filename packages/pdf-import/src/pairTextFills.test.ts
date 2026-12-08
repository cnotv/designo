import { describe, expect, it } from 'vitest'
import { pairTextFills } from './pairTextFills.ts'

describe('pairTextFills', () => {
  it('lines pieces up with operators cut differently, by visible characters', () => {
    const draws = [
      { fill: '#ffffff', text: 'Jane' },
      { fill: '#ffffff', text: 'Doe' },
      { fill: '#222222', text: 'Experience' }
    ]
    expect(pairTextFills(draws, ['Jane Doe', 'Experience'])).toEqual(['#ffffff', '#222222'])
  })

  it('gives up when the characters do not add up', () => {
    expect(pairTextFills([{ fill: '#000000', text: 'ab' }], ['abc'])).toBeUndefined()
  })
})
