import { describe, expect, it } from 'vitest'
import { chooseChunk, describeFileTooLarge, getImportLimits } from './importLimits.ts'

const GIGABYTE = 1_073_741_824

describe('getImportLimits', () => {
  it('grows with free memory up to a fixed ceiling', () => {
    const small = getImportLimits(GIGABYTE / 4)
    const large = getImportLimits(64 * GIGABYTE)
    expect(small.maxFileBytes).toBeLessThan(large.maxFileBytes)
    expect(large).toEqual({ maxFileBytes: 21 * 1_048_576, maxPagesPerChunk: 50 })
  })

  it('always allows a page, even with no memory to spare', () => {
    expect(getImportLimits(0).maxPagesPerChunk).toBe(1)
    expect(getImportLimits(-5).maxFileBytes).toBe(0)
  })
})

describe('chooseChunk', () => {
  const limits = { maxFileBytes: 1, maxPagesPerChunk: 10 }

  it('takes the whole file when it fits', () => {
    expect(chooseChunk({}, 8, limits)).toEqual({ firstPage: 1, lastPage: 8 })
  })

  it('cuts at the limit and says where to continue', () => {
    expect(chooseChunk({}, 25, limits)).toEqual({ firstPage: 1, lastPage: 10, nextPage: 11 })
    expect(chooseChunk({ firstPage: 11 }, 25, limits)).toEqual({
      firstPage: 11,
      lastPage: 20,
      nextPage: 21
    })
  })

  it('honours a smaller range and keeps it inside the file', () => {
    expect(chooseChunk({ firstPage: 3, lastPage: 4 }, 25, limits)).toEqual({
      firstPage: 3,
      lastPage: 4,
      nextPage: 5
    })
    expect(chooseChunk({ firstPage: 99, lastPage: 120 }, 25, limits)).toEqual({
      firstPage: 25,
      lastPage: 25
    })
  })
})

describe('describeFileTooLarge', () => {
  it('names both sizes, and is silent for a file that fits', () => {
    const limits = { maxFileBytes: 5 * 1_048_576, maxPagesPerChunk: 5 }
    expect(describeFileTooLarge(12 * 1_048_576, limits)).toContain('12 MB')
    expect(describeFileTooLarge(1_000, limits)).toBeUndefined()
  })
})
