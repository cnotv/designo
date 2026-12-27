import { describe, expect, it } from 'vitest'
import { splitPinnedFiles, togglePinned } from './pinnedFiles.ts'

const file = (id: string, name: string) => ({ id, name, nodeCount: 1, updatedAt: 1 })
const files = [file('a', 'Alpha'), file('b', 'Beta'), file('c', 'Gamma')]

describe('splitPinnedFiles', () => {
  it('lists the pinned files in the order they are known, and leaves them out of the rest', () => {
    const { pinned, rest } = splitPinnedFiles(files, files, ['c', 'a'], '')
    expect(pinned.map((item) => item.id)).toEqual(['a', 'c'])
    expect(rest.map((item) => item.id)).toEqual(['b'])
  })

  it('ignores a pin whose file is gone', () => {
    expect(splitPinnedFiles(files, files, ['gone'], '').pinned).toEqual([])
  })

  it('keeps only the pinned files that match a search', () => {
    const { pinned } = splitPinnedFiles(files, files, ['a', 'c'], 'gam')
    expect(pinned.map((item) => item.id)).toEqual(['c'])
  })

  it('takes the rest from the page it is given, not from every file', () => {
    const { rest } = splitPinnedFiles(files, [files[1]!], ['a'], '')
    expect(rest.map((item) => item.id)).toEqual(['b'])
  })
})

describe('togglePinned', () => {
  it('adds a file and removes it again', () => {
    expect(togglePinned(['a'], 'b')).toEqual(['a', 'b'])
    expect(togglePinned(['a', 'b'], 'a')).toEqual(['b'])
  })
})
